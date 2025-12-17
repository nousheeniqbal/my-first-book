---
sidebar_position: 5
---

# Lab Exercise 1: Whisper Integration for Voice Commands

## Objective

In this lab exercise, you will learn to integrate OpenAI's Whisper speech recognition model with ROS 2 for processing voice commands in humanoid robotics applications. You will create a complete voice command pipeline that captures speech, transcribes it, interprets the command, and executes robot actions.

## Prerequisites

- ROS 2 Humble Hawksbill installed
- Python 3.8 or higher
- Microphone access for audio capture
- OpenAI API key (for Whisper API) or local Whisper model
- Completed Modules 1-3 (ROS 2, simulation, AI fundamentals)

## Duration

Estimated time: 120-150 minutes

## Lab Setup

### Step 1: Create Voice Command Package

First, create a package for voice command processing:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python robot_voice_lab --dependencies rclpy std_msgs geometry_msgs sensor_msgs cv_bridge
```

### Step 2: Install Additional Dependencies

```bash
# Install Whisper and audio processing libraries
pip3 install openai
pip3 install pyaudio
pip3 install speechrecognition
pip3 install torch torchaudio
pip3 install faster-whisper  # For local Whisper inference

# Install additional dependencies
pip3 install transformers
pip3 install datasets
```

### Step 3: Create Directory Structure

```bash
cd ~/ros2_ws/src/robot_voice_lab
mkdir -p config models scripts launch
```

## Lab Exercise 1: Setting up Audio Capture

### Step 1: Create Audio Capture Node

Create a file called `audio_capture_node.py` in the robot_voice_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
import pyaudio
import wave
import threading
import queue
import time
import numpy as np

class AudioCaptureNode(Node):
    def __init__(self):
        super().__init__('audio_capture_node')

        # Audio parameters
        self.format = pyaudio.paInt16
        self.channels = 1
        self.rate = 16000  # Whisper works well with 16kHz
        self.chunk = 1024
        self.record_seconds = 5  # Maximum recording time
        self.silence_threshold = 500  # Threshold for voice activity detection

        # Initialize PyAudio
        self.audio = pyaudio.PyAudio()

        # Create audio stream
        self.stream = self.audio.open(
            format=self.format,
            channels=self.channels,
            rate=self.rate,
            input=True,
            frames_per_buffer=self.chunk
        )

        # Create subscribers and publishers
        self.listen_trigger_sub = self.create_subscription(
            Bool,
            '/start_listening',
            self.listen_trigger_callback,
            10
        )

        self.audio_data_pub = self.create_publisher(
            String,
            '/raw_audio_path',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/audio_status',
            10
        )

        # Control variables
        self.recording = False
        self.listening_active = False
        self.audio_queue = queue.Queue()

        # Create timer for continuous listening
        self.listen_timer = self.create_timer(0.1, self.check_listening_status)

        self.get_logger().info('Audio Capture Node initialized')

    def listen_trigger_callback(self, msg):
        """Start or stop listening based on trigger message"""
        self.listening_active = msg.data
        if self.listening_active:
            self.get_logger().info('Starting to listen...')
            self.status_pub.publish(String(data='LISTENING'))
        else:
            self.get_logger().info('Stopped listening')
            self.status_pub.publish(String(data='NOT_LISTENING'))

    def check_listening_status(self):
        """Check if we should start/stop recording"""
        if self.listening_active and not self.recording:
            # Start recording in a separate thread
            self.recording = True
            record_thread = threading.Thread(target=self.record_audio)
            record_thread.start()
        elif not self.listening_active:
            self.recording = False

    def record_audio(self):
        """Record audio from microphone with voice activity detection"""
        frames = []
        silence_frames = 0
        max_silence_frames = int(self.rate / self.chunk * 1.0)  # 1 second of silence to stop
        recording_started = False

        self.get_logger().info('Recording started...')

        for i in range(0, int(self.rate / self.chunk * self.record_seconds)):
            if not self.listening_active:
                break

            data = self.stream.read(self.chunk)
            frames.append(data)

            # Convert to numpy array for analysis
            audio_data = np.frombuffer(data, dtype=np.int16)
            amplitude = np.abs(audio_data).mean()

            if amplitude > self.silence_threshold:
                silence_frames = 0
                recording_started = True
            elif recording_started:
                silence_frames += 1

            # Stop recording if sufficient silence after voice detected
            if recording_started and silence_frames > max_silence_frames:
                self.get_logger().info(f'Stopped recording after {silence_frames} silent frames')
                break

        # Save recorded audio to file
        if len(frames) > 0:
            filename = f'/tmp/robot_audio_{int(time.time())}.wav'
            wf = wave.open(filename, 'wb')
            wf.setnchannels(self.channels)
            wf.setsampwidth(self.audio.get_sample_size(self.format))
            wf.setframerate(self.rate)
            wf.writeframes(b''.join(frames))
            wf.close()

            # Publish audio file path
            audio_path_msg = String()
            audio_path_msg.data = filename
            self.audio_data_pub.publish(audio_path_msg)

            self.get_logger().info(f'Audio saved to {filename}')

        self.recording = False

    def destroy_node(self):
        """Clean up audio resources"""
        self.stream.stop_stream()
        self.stream.close()
        self.audio.terminate()
        super().destroy_node()

def main(args=None):
    rclpy.init(args=args)
    node = AudioCaptureNode()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Exercise 2: Setting up Whisper Integration

### Step 1: Create Whisper Processing Node

Create a file called `whisper_processor_node.py` in the robot_voice_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from faster_whisper import WhisperModel
import os
import tempfile
import subprocess

class WhisperProcessorNode(Node):
    def __init__(self):
        super().__init__('whisper_processor_node')

        # Initialize Whisper model
        # Options: 'tiny', 'base', 'small', 'medium', 'large'
        self.get_logger().info('Loading Whisper model...')
        try:
            self.model = WhisperModel("base", device="cpu", compute_type="int8")
            self.get_logger().info('Whisper model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load Whisper model: {e}')
            self.model = None

        # Create subscribers and publishers
        self.audio_path_sub = self.create_subscription(
            String,
            '/raw_audio_path',
            self.audio_path_callback,
            10
        )

        self.transcription_pub = self.create_publisher(
            String,
            '/transcription',
            10
        )

        self.command_pub = self.create_publisher(
            String,
            '/voice_command',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/whisper_status',
            10
        )

        self.get_logger().info('Whisper Processor Node initialized')

    def audio_path_callback(self, msg):
        """Process audio file and transcribe speech"""
        audio_path = msg.data

        if not os.path.exists(audio_path):
            self.get_logger().error(f'Audio file does not exist: {audio_path}')
            return

        if self.model is None:
            self.get_logger().error('Whisper model not loaded')
            return

        try:
            self.get_logger().info(f'Transcribing audio: {audio_path}')

            # Transcribe audio using Whisper
            segments, info = self.model.transcribe(audio_path, beam_size=5)
            transcription = "".join(segment.text for segment in segments)

            # Clean up transcription
            transcription = transcription.strip()

            self.get_logger().info(f'Transcription: {transcription}')

            # Publish transcription
            transcription_msg = String()
            transcription_msg.data = transcription
            self.transcription_pub.publish(transcription_msg)

            # Also publish as voice command
            command_msg = String()
            command_msg.data = transcription
            self.command_pub.publish(command_msg)

            # Publish status
            status_msg = String()
            status_msg.data = f'TRANSCRIBED: {transcription[:50]}...' if len(transcription) > 50 else f'TRANSCRIBED: {transcription}'
            self.status_pub.publish(status_msg)

        except Exception as e:
            self.get_logger().error(f'Error in Whisper transcription: {e}')
            status_msg = String()
            status_msg.data = f'ERROR: {str(e)}'
            self.status_pub.publish(status_msg)

def main(args=None):
    rclpy.init(args=args)
    node = WhisperProcessorNode()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Exercise 3: Creating a Voice Command Interpreter

### Step 1: Create Command Interpreter Node

Create a file called `command_interpreter_node.py` in the robot_voice_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Twist
from typing import Dict, List
import re
import json

class CommandInterpreterNode(Node):
    def __init__(self):
        super().__init__('command_interpreter_node')

        # Define command patterns and mappings
        self.command_patterns = {
            # Navigation commands
            'move_forward': [
                r'go forward',
                r'move forward',
                r'go ahead',
                r'forward',
                r'straight'
            ],
            'move_backward': [
                r'go backward',
                r'move backward',
                r'go back',
                r'backward',
                r'back'
            ],
            'turn_left': [
                r'turn left',
                r'left',
                r'rotate left'
            ],
            'turn_right': [
                r'turn right',
                r'right',
                r'rotate right'
            ],
            'stop': [
                r'stop',
                r'halt',
                r'freeze',
                r'wait'
            ],
            'find_object': [
                r'find (.+)',
                r'look for (.+)',
                r'where is (.+)',
                r'search for (.+)'
            ],
            'follow_person': [
                r'follow (.+)',
                r'follow the (.+)',
                r'go after (.+)'
            ],
            'bring_object': [
                r'bring me (.+)',
                r'get me (.+)',
                r'fetch (.+)',
                r'pick up (.+)'
            ]
        }

        # Create subscribers and publishers
        self.command_sub = self.create_subscription(
            String,
            '/voice_command',
            self.command_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.action_pub = self.create_publisher(
            String,
            '/robot_action',
            10
        )

        self.response_pub = self.create_publisher(
            String,
            '/robot_response',
            10
        )

        self.get_logger().info('Command Interpreter Node initialized')

    def command_callback(self, msg):
        """Process voice command and generate appropriate action"""
        command = msg.data.lower().strip()
        self.get_logger().info(f'Received command: {command}')

        # Interpret command
        interpreted_command = self.interpret_command(command)

        if interpreted_command:
            action_type = interpreted_command['action']
            parameters = interpreted_command.get('parameters', {})

            self.get_logger().info(f'Interpreted action: {action_type}, params: {parameters}')

            # Execute action based on type
            if action_type in ['move_forward', 'move_backward', 'turn_left', 'turn_right', 'stop']:
                self.execute_navigation_command(action_type, parameters)
            elif action_type == 'find_object':
                self.execute_find_object_command(parameters)
            elif action_type == 'follow_person':
                self.execute_follow_command(parameters)
            elif action_type == 'bring_object':
                self.execute_bring_command(parameters)

            # Generate response
            response = self.generate_response(action_type, parameters)
            response_msg = String()
            response_msg.data = response
            self.response_pub.publish(response_msg)

            # Publish action for other nodes
            action_msg = String()
            action_msg.data = json.dumps(interpreted_command)
            self.action_pub.publish(action_msg)

        else:
            # Unknown command
            response_msg = String()
            response_msg.data = "I didn't understand that command. Could you please repeat?"
            self.response_pub.publish(response_msg)

    def interpret_command(self, command: str) -> Dict:
        """Interpret natural language command and return structured action"""
        for action_type, patterns in self.command_patterns.items():
            for pattern in patterns:
                match = re.search(pattern, command)
                if match:
                    params = {}
                    if match.groups():
                        params['target'] = match.group(1).strip()

                    return {
                        'action': action_type,
                        'parameters': params,
                        'original_command': command
                    }

        return None  # Command not recognized

    def execute_navigation_command(self, action_type: str, parameters: Dict):
        """Execute navigation commands"""
        cmd_vel = Twist()

        if action_type == 'move_forward':
            cmd_vel.linear.x = 0.3
        elif action_type == 'move_backward':
            cmd_vel.linear.x = -0.3
        elif action_type == 'turn_left':
            cmd_vel.angular.z = 0.5
        elif action_type == 'turn_right':
            cmd_vel.angular.z = -0.5
        elif action_type == 'stop':
            cmd_vel.linear.x = 0.0
            cmd_vel.angular.z = 0.0

        self.cmd_vel_pub.publish(cmd_vel)
        self.get_logger().info(f'Navigation command executed: {action_type}')

    def execute_find_object_command(self, parameters: Dict):
        """Execute find object command"""
        target_object = parameters.get('target', 'object')
        self.get_logger().info(f'Searching for: {target_object}')

        # In a real system, this would trigger object detection
        # For simulation, we'll just log the action
        action_msg = String()
        action_msg.data = f'find_object: {target_object}'
        # This would trigger object detection system

    def execute_follow_command(self, parameters: Dict):
        """Execute follow command"""
        target = parameters.get('target', 'person')
        self.get_logger().info(f'Following: {target}')

        # In a real system, this would start person following
        action_msg = String()
        action_msg.data = f'follow: {target}'

    def execute_bring_command(self, parameters: Dict):
        """Execute bring object command"""
        target_object = parameters.get('target', 'object')
        self.get_logger().info(f'Bringing: {target_object}')

        # In a real system, this would trigger fetch and carry sequence
        action_msg = String()
        action_msg.data = f'bring_object: {target_object}'

    def generate_response(self, action_type: str, parameters: Dict) -> str:
        """Generate natural language response to acknowledge command"""
        responses = {
            'move_forward': "Okay, moving forward.",
            'move_backward': "Okay, moving backward.",
            'turn_left': "Turning left.",
            'turn_right': "Turning right.",
            'stop': "Stopping now.",
            'find_object': f"I'll look for the {parameters.get('target', 'object')}.",
            'follow_person': f"I'll follow the {parameters.get('target', 'person')}.",
            'bring_object': f"I'll get the {parameters.get('target', 'object')} for you."
        }

        return responses.get(action_type, "I understand.")

def main(args=None):
    rclpy.init(args=args)
    node = CommandInterpreterNode()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Exercise 4: Creating a Complete Voice Control System

### Step 1: Create Integrated Voice Control Node

Create a file called `integrated_voice_control_node.py` that combines all components:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from geometry_msgs.msg import Twist
from sensor_msgs.msg import Image
from cv_bridge import CvBridge
import pyaudio
import wave
import threading
import queue
import time
import numpy as np
import json
from faster_whisper import WhisperModel
import re

class IntegratedVoiceControlNode(Node):
    def __init__(self):
        super().__init__('integrated_voice_control_node')

        # Initialize components
        self.bridge = CvBridge()

        # Audio parameters
        self.format = pyaudio.paInt16
        self.channels = 1
        self.rate = 16000
        self.chunk = 1024
        self.silence_threshold = 500

        # Initialize Whisper model
        self.get_logger().info('Loading Whisper model...')
        try:
            self.whisper_model = WhisperModel("base", device="cpu", compute_type="int8")
            self.get_logger().info('Whisper model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load Whisper model: {e}')
            self.whisper_model = None

        # Initialize PyAudio
        self.audio = pyaudio.PyAudio()
        self.stream = self.audio.open(
            format=self.format,
            channels=self.channels,
            rate=self.rate,
            input=True,
            frames_per_buffer=self.chunk
        )

        # Command patterns
        self.command_patterns = {
            'move_forward': [r'go forward', r'move forward', r'forward'],
            'move_backward': [r'go backward', r'move backward', r'backward', r'back'],
            'turn_left': [r'turn left', r'left'],
            'turn_right': [r'turn right', r'right'],
            'stop': [r'stop', r'wait'],
            'find_object': [r'find (.+)', r'look for (.+)', r'where is (.+)'],
            'bring_object': [r'bring (.+)', r'get (.+)', r'fetch (.+)']
        }

        # Create subscribers and publishers
        self.listen_control_sub = self.create_subscription(
            Bool,
            '/voice_listen_control',
            self.listen_control_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/voice_control_status',
            10
        )

        self.response_pub = self.create_publisher(
            String,
            '/voice_response',
            10
        )

        # Control variables
        self.listening_active = False
        self.recording = False
        self.command_history = []

        # Create timer for continuous processing
        self.process_timer = self.create_timer(0.1, self.process_audio)

        self.get_logger().info('Integrated Voice Control Node initialized')

    def listen_control_callback(self, msg):
        """Control listening activation"""
        self.listening_active = msg.data
        status_msg = String()
        status_msg.data = f'LISTENING: {self.listening_active}'
        self.status_pub.publish(status_msg)

    def process_audio(self):
        """Continuously process audio if listening is active"""
        if self.listening_active and not self.recording:
            # Start recording in a separate thread
            self.recording = True
            record_thread = threading.Thread(target=self.record_and_process_audio)
            record_thread.start()

    def record_and_process_audio(self):
        """Record audio and process it with Whisper"""
        frames = []
        silence_frames = 0
        max_silence_frames = int(self.rate / self.chunk * 1.0)  # 1 second of silence
        recording_started = False

        self.get_logger().info('Recording audio...')

        for i in range(0, int(self.rate / self.chunk * 5)):  # 5 second max recording
            if not self.listening_active:
                break

            data = self.stream.read(self.chunk)
            frames.append(data)

            # Voice activity detection
            audio_data = np.frombuffer(data, dtype=np.int16)
            amplitude = np.abs(audio_data).mean()

            if amplitude > self.silence_threshold:
                silence_frames = 0
                recording_started = True
            elif recording_started:
                silence_frames += 1

            if recording_started and silence_frames > max_silence_frames:
                break

        if len(frames) > 10:  # Make sure we have some audio
            # Save to temporary file
            with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as temp_file:
                wf = wave.open(temp_file.name, 'wb')
                wf.setnchannels(self.channels)
                wf.setsampwidth(self.audio.get_sample_size(self.format))
                wf.setframerate(self.rate)
                wf.writeframes(b''.join(frames))
                wf.close()

                # Transcribe audio
                if self.whisper_model:
                    try:
                        segments, info = self.whisper_model.transcribe(temp_file.name, beam_size=5)
                        transcription = "".join(segment.text for segment in segments).strip()

                        self.get_logger().info(f'Transcribed: {transcription}')

                        # Process command
                        self.process_transcribed_command(transcription)

                    except Exception as e:
                        self.get_logger().error(f'Whisper transcription error: {e}')

        self.recording = False

    def process_transcribed_command(self, command: str):
        """Process the transcribed command"""
        if not command:
            return

        # Add to command history
        self.command_history.append({
            'command': command,
            'timestamp': time.time()
        })

        # Limit history size
        if len(self.command_history) > 10:
            self.command_history.pop(0)

        # Interpret command
        interpreted = self.interpret_command(command.lower())

        if interpreted:
            action_type = interpreted['action']
            params = interpreted.get('parameters', {})

            self.get_logger().info(f'Executing: {action_type} with params: {params}')

            # Execute action
            success = self.execute_action(action_type, params)

            # Generate response
            response = self.generate_response(action_type, params, success)
            response_msg = String()
            response_msg.data = response
            self.response_pub.publish(response_msg)

            status_msg = String()
            status_msg.data = f'EXECUTED: {action_type} - {response}'
            self.status_pub.publish(status_msg)
        else:
            # Unknown command
            response_msg = String()
            response_msg.data = "I didn't understand that command."
            self.response_pub.publish(response_msg)

            status_msg = String()
            status_msg.data = f'UNKNOWN: {command}'
            self.status_pub.publish(status_msg)

    def interpret_command(self, command: str):
        """Interpret natural language command"""
        for action_type, patterns in self.command_patterns.items():
            for pattern in patterns:
                match = re.search(pattern, command)
                if match:
                    params = {}
                    if match.groups():
                        params['target'] = match.group(1).strip()
                    return {
                        'action': action_type,
                        'parameters': params
                    }
        return None

    def execute_action(self, action_type: str, parameters: Dict) -> bool:
        """Execute the interpreted action"""
        cmd_vel = Twist()

        try:
            if action_type == 'move_forward':
                cmd_vel.linear.x = 0.3
            elif action_type == 'move_backward':
                cmd_vel.linear.x = -0.3
            elif action_type == 'turn_left':
                cmd_vel.angular.z = 0.5
            elif action_type == 'turn_right':
                cmd_vel.angular.z = -0.5
            elif action_type == 'stop':
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.0
            else:
                # For other actions, we might trigger different systems
                self.get_logger().info(f'Triggering complex action: {action_type}')
                return True

            # Publish velocity command
            self.cmd_vel_pub.publish(cmd_vel)
            return True

        except Exception as e:
            self.get_logger().error(f'Action execution error: {e}')
            return False

    def generate_response(self, action_type: str, parameters: Dict, success: bool) -> str:
        """Generate response based on action execution"""
        if not success:
            return "Sorry, I couldn't execute that command."

        responses = {
            'move_forward': "Moving forward.",
            'move_backward': "Moving backward.",
            'turn_left': "Turning left.",
            'turn_right': "Turning right.",
            'stop': "Stopping.",
            'find_object': f"I'll look for the {parameters.get('target', 'object')}.",
            'bring_object': f"I'll get the {parameters.get('target', 'object')} for you."
        }

        return responses.get(action_type, "Command received.")

    def destroy_node(self):
        """Clean up resources"""
        self.stream.stop_stream()
        self.stream.close()
        self.audio.terminate()
        super().destroy_node()

def main(args=None):
    rclpy.init(args=args)
    node = IntegratedVoiceControlNode()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Exercise 5: Creating Launch Files

### Step 1: Create Voice Command Launch File

Create a file called `voice_command_system.launch.py` in the launch directory:

```python
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare
import os

def generate_launch_description():
    # Declare launch arguments
    use_sim_time = DeclareLaunchArgument(
        'use_sim_time',
        default_value='false',
        description='Use simulation (Gazebo) clock if true'
    )

    # Audio Capture Node
    audio_capture_node = Node(
        package='robot_voice_lab',
        executable='audio_capture_node',
        name='audio_capture_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Whisper Processor Node
    whisper_processor_node = Node(
        package='robot_voice_lab',
        executable='whisper_processor_node',
        name='whisper_processor_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Command Interpreter Node
    command_interpreter_node = Node(
        package='robot_voice_lab',
        executable='command_interpreter_node',
        name='command_interpreter_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Integrated Voice Control Node
    integrated_voice_node = Node(
        package='robot_voice_lab',
        executable='integrated_voice_control_node',
        name='integrated_voice_control_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    return LaunchDescription([
        use_sim_time,
        audio_capture_node,
        whisper_processor_node,
        command_interpreter_node,
        integrated_voice_node,
    ])
```

## Lab Exercise 6: Creating a Simple Voice Command Tester

### Step 1: Create Test Script

Create a file called `voice_command_tester.py` in the scripts directory:

```python
#!/usr/bin/env python3
"""
Test script for voice command system
This script allows manual testing of the voice command pipeline
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
import time

class VoiceCommandTester(Node):
    def __init__(self):
        super().__init__('voice_command_tester')

        # Create publishers
        self.listen_control_pub = self.create_publisher(
            Bool,
            '/voice_listen_control',
            10
        )

        self.command_pub = self.create_publisher(
            String,
            '/voice_command',
            10
        )

        self.status_sub = self.create_subscription(
            String,
            '/voice_control_status',
            self.status_callback,
            10
        )

        self.response_sub = self.create_subscription(
            String,
            '/voice_response',
            self.response_callback,
            10
        )

        # Create timer for testing
        self.test_timer = self.create_timer(5.0, self.run_tests)

        self.test_commands = [
            "move forward",
            "turn left",
            "turn right",
            "stop",
            "find ball",
            "bring cup"
        ]

        self.test_index = 0
        self.get_logger().info('Voice Command Tester initialized')

    def status_callback(self, msg):
        """Handle status messages"""
        self.get_logger().info(f'Status: {msg.data}')

    def response_callback(self, msg):
        """Handle response messages"""
        self.get_logger().info(f'Response: {msg.data}')

    def run_tests(self):
        """Run automated tests"""
        if self.test_index < len(self.test_commands):
            command = self.test_commands[self.test_index]
            self.get_logger().info(f'Sending test command: {command}')

            # Send command
            cmd_msg = String()
            cmd_msg.data = command
            self.command_pub.publish(cmd_msg)

            self.test_index += 1
        else:
            self.get_logger().info('All tests completed')
            self.test_index = 0  # Reset for continuous testing

    def manual_test(self, command_text):
        """Send a manual command for testing"""
        cmd_msg = String()
        cmd_msg.data = command_text
        self.command_pub.publish(cmd_msg)
        self.get_logger().info(f'Manual command sent: {command_text}')

def main(args=None):
    rclpy.init(args=args)
    tester = VoiceCommandTester()

    print("Voice Command Tester")
    print("Commands will be sent automatically every 5 seconds")
    print("Available commands:", tester.test_commands)
    print("Press Ctrl+C to stop")

    try:
        rclpy.spin(tester)
    except KeyboardInterrupt:
        pass
    finally:
        tester.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Running the Voice Command System

### Step 1: Update setup.py

Update the `setup.py` file in the robot_voice_lab package:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

package_name = 'robot_voice_lab'

setup(
    name=package_name,
    version='0.0.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        # Include launch files
        (os.path.join('share', package_name, 'launch'), glob('launch/*.launch.py')),
        # Include scripts
        (os.path.join('share', package_name, 'scripts'), glob('scripts/*.py')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='your_name',
    maintainer_email='your_email@example.com',
    description='Voice command lab package for robotics',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'audio_capture_node = robot_voice_lab.audio_capture_node:main',
            'whisper_processor_node = robot_voice_lab.whisper_processor_node:main',
            'command_interpreter_node = robot_voice_lab.command_interpreter_node:main',
            'integrated_voice_control_node = robot_voice_lab.integrated_voice_control_node:main',
            'voice_command_tester = robot_voice_lab.scripts.voice_command_tester:main',
        ],
    },
)
```

### Step 2: Build the Package

```bash
cd ~/ros2_ws
colcon build --packages-select robot_voice_lab
source install/setup.bash
```

### Step 3: Run the Voice Command System

```bash
# Terminal 1: Source workspace
source ~/ros2_ws/install/setup.bash

# Terminal 2: Run the voice command system
ros2 launch robot_voice_lab voice_command_system.launch.py
```

### Step 4: Test Voice Commands

You can trigger voice commands in several ways:

```bash
# Method 1: Send direct command
ros2 topic pub /voice_command std_msgs/String "data: 'move forward'"

# Method 2: Control listening
ros2 topic pub /voice_listen_control std_msgs/Bool "data: true"

# Method 3: Use the tester
ros2 run robot_voice_lab voice_command_tester
```

## Verification Steps

1. Verify that all voice command nodes start without errors
2. Check that audio is being captured properly
3. Confirm that Whisper is transcribing speech accurately
4. Verify that commands are being interpreted correctly
5. Test that robot actions are executed based on voice commands
6. Ensure proper error handling for unrecognized commands

## Expected Outcome

After completing this lab, you should be able to:

- Capture audio from a microphone using PyAudio
- Integrate Whisper speech recognition with ROS 2
- Interpret natural language voice commands
- Execute robot actions based on voice input
- Handle errors and unrecognized commands gracefully
- Test and debug the complete voice command pipeline

## Troubleshooting Tips

- Ensure microphone permissions are properly set
- Check that Whisper model downloads completely
- Verify audio format compatibility (16kHz recommended)
- Monitor CPU usage as Whisper can be resource-intensive
- Test with clear, slow speech initially for better recognition
- Use the tester script to verify system functionality

## Next Steps

In the next lab, you'll implement Large Language Model (LLM) integration for more sophisticated command interpretation and natural language understanding in your humanoid robot system.