---
sidebar_position: 15
---

# Chapter 1: Voice Processing and Language Understanding

## Concept Overview

Voice processing and language understanding form the foundation of natural human-robot interaction. This chapter covers how to integrate speech recognition systems with robotic platforms, enabling robots to understand and respond to voice commands. We'll explore both offline and online speech recognition options, natural language processing techniques, and how to extract meaningful commands from spoken language.

### Key Voice Processing Concepts

1. **Automatic Speech Recognition (ASR)**: Converting speech to text
2. **Natural Language Understanding (NLU)**: Extracting meaning from text
3. **Intent Recognition**: Identifying the user's goal or request
4. **Entity Extraction**: Identifying specific objects, locations, or parameters
5. **Voice Activity Detection**: Distinguishing speech from background noise
6. **Wake Word Detection**: Activating the system when addressed

### Voice Processing Architecture

The voice processing system typically follows this pipeline:

```
┌─────────────────┐    Audio    ┌─────────────────┐
│   Microphone   │ ────────────▶ │ Voice Activity  │
│   Input        │               │ Detection       │
└─────────────────┘               └─────────────────┘
         │                                │
         │ Raw Audio                        │ Speech Detected
         ▼                                ▼
┌─────────────────┐    Speech    ┌─────────────────┐
│   Audio        │ ────────────▶ │ ASR (Speech    │
│   Preprocessing│   Recognition │   to Text)      │
└─────────────────┘               └─────────────────┘
         │                                │
         │ Cleaned Audio                    │ Transcribed Text
         ▼                                ▼
┌─────────────────┐    Process   ┌─────────────────┐
│   Wake Word     │ ────────────▶ │ Natural        │
│   Detection     │               │ Language       │
└─────────────────┘               │ Understanding  │
         │                        └─────────────────┘
         │ Wake Word                        │
         ▼                                │ Extracted Intent
┌─────────────────┐    Trigger    │ & Entities
│   ROS 2 Node    │ ────────────▶ │
│   (Voice Cmd)   │               │
└─────────────────┘               │
         │                        ▼
         │ Voice Command        ┌─────────────────┐
         ▼                      │ ROS 2 Actions   │
┌─────────────────┐             │ (Execution)     │
│   Command       │             └─────────────────┘
│   Processing    │
└─────────────────┘
```

## Code Snippets

### Speech Recognition Node with Whisper

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from sensor_msgs.msg import AudioData
from geometry_msgs.msg import Twist
import speech_recognition as sr
import pyaudio
import wave
import threading
import queue
import os
from openai import OpenAI

class VoiceRecognitionNode(Node):
    def __init__(self):
        super().__init__('voice_recognition_node')

        # Create publisher for recognized text
        self.text_pub = self.create_publisher(String, '/voice_commands', 10)

        # Create publisher for robot actions
        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Initialize speech recognizer
        self.recognizer = sr.Recognizer()
        self.recognizer.energy_threshold = 4000  # Adjust based on environment
        self.recognizer.dynamic_energy_threshold = True

        # Initialize microphone
        self.microphone = sr.Microphone()

        # Audio stream parameters
        self.chunk_size = 1024
        self.format = pyaudio.paInt16
        self.channels = 1
        self.rate = 16000

        # Wake word
        self.wake_word = "robot"
        self.listening_for_command = False

        # Audio queue for processing
        self.audio_queue = queue.Queue()

        # Start audio processing thread
        self.audio_thread = threading.Thread(target=self.audio_processing_loop)
        self.audio_thread.daemon = True
        self.audio_thread.start()

        # Start listening
        self.start_listening()

        self.get_logger().info('Voice recognition node initialized')

    def start_listening(self):
        """Start listening for audio input"""
        with self.microphone as source:
            self.recognizer.adjust_for_ambient_noise(source, duration=1)

        self.get_logger().info('Listening for voice commands...')

        # Start listening in the background
        self.stop_listening = self.recognizer.listen_in_background(
            self.microphone, self.audio_callback
        )

    def audio_callback(self, recognizer, audio):
        """Callback for audio input"""
        try:
            # Add audio to queue for processing
            self.audio_queue.put(audio)
        except Exception as e:
            self.get_logger().error(f'Error in audio callback: {e}')

    def audio_processing_loop(self):
        """Process audio from queue"""
        while rclpy.ok():
            try:
                # Get audio from queue
                audio = self.audio_queue.get(timeout=0.1)

                # Convert audio to text using whisper (offline)
                try:
                    text = recognizer.recognize_whisper(audio, model="base")
                    self.process_recognized_text(text)
                except sr.UnknownValueError:
                    # Text not recognized, continue
                    pass
                except sr.RequestError as e:
                    self.get_logger().error(f'Whisper error: {e}')

            except queue.Empty:
                # Queue is empty, continue
                continue

    def process_recognized_text(self, text):
        """Process recognized text for commands"""
        self.get_logger().info(f'Recognized: {text}')

        # Check for wake word
        text_lower = text.lower()
        if self.wake_word in text_lower:
            self.listening_for_command = True
            self.get_logger().info('Wake word detected, listening for command...')
            # Remove wake word from text
            command = text_lower.replace(self.wake_word, "").strip()
            self.process_command(command)
        elif self.listening_for_command:
            # Process command without wake word
            self.process_command(text_lower)
            self.listening_for_command = False

    def process_command(self, command):
        """Process voice command and publish to ROS"""
        # Publish recognized command
        cmd_msg = String()
        cmd_msg.data = command
        self.text_pub.publish(cmd_msg)

        # Simple command parsing
        if "forward" in command:
            self.move_robot("forward")
        elif "backward" in command:
            self.move_robot("backward")
        elif "left" in command or "turn left" in command:
            self.move_robot("left")
        elif "right" in command or "turn right" in command:
            self.move_robot("right")
        elif "stop" in command:
            self.move_robot("stop")
        elif "hello" in command or "hi" in command:
            self.get_logger().info('Hello! How can I help you?')
        else:
            self.get_logger().info(f'Command not recognized: {command}')

    def move_robot(self, direction):
        """Send movement command to robot"""
        cmd = Twist()

        if direction == "forward":
            cmd.linear.x = 0.3
        elif direction == "backward":
            cmd.linear.x = -0.3
        elif direction == "left":
            cmd.angular.z = 0.5
        elif direction == "right":
            cmd.angular.z = -0.5
        elif direction == "stop":
            cmd.linear.x = 0.0
            cmd.angular.z = 0.0

        self.cmd_pub.publish(cmd)
        self.get_logger().info(f'Moving robot: {direction}')

def main(args=None):
    rclpy.init(args=args)
    node = VoiceRecognitionNode()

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

### Natural Language Understanding Node

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Twist
from action_msgs.msg import GoalStatus
import re
import json
from typing import Dict, List, Tuple

class NaturalLanguageUnderstandingNode(Node):
    def __init__(self):
        super().__init__('nlu_node')

        # Create subscriber for voice commands
        self.command_sub = self.create_subscription(
            String,
            '/voice_commands',
            self.command_callback,
            10
        )

        # Create publisher for parsed commands
        self.parsed_pub = self.create_publisher(
            String,
            '/parsed_commands',
            10
        )

        # Create publisher for robot actions
        self.cmd_pub = self.create_publisher(Twwitch, '/cmd_vel', 10)

        # Define command patterns and intents
        self.command_patterns = {
            'move': [
                r'go\s+(?P<direction>forward|backward|left|right)',
                r'move\s+(?P<direction>forward|backward|left|right)',
                r'go\s+to\s+the\s+(?P<direction>left|right)',
                r'(?P<direction>forward|backward|left|right)',
            ],
            'action': [
                r'pick\s+up\s+(?P<object>\w+)',
                r'grasp\s+(?P<object>\w+)',
                r'pick\s+(?P<object>\w+)',
                r'bring\s+(?P<object>\w+)',
            ],
            'navigate': [
                r'go\s+to\s+(?P<location>\w+)',
                r'navigate\s+to\s+(?P<location>\w+)',
                r'go\s+to\s+the\s+(?P<location>\w+)',
                r'find\s+(?P<location>\w+)',
            ],
            'stop': [
                r'stop',
                r'hold',
                r'wait',
            ]
        }

        # Location mappings
        self.location_map = {
            'kitchen': (2.0, 2.0),
            'living room': (0.0, 0.0),
            'bedroom': (-2.0, 2.0),
            'office': (2.0, -2.0),
        }

        # Direction mappings
        self.direction_map = {
            'forward': (0.3, 0.0),
            'backward': (-0.3, 0.0),
            'left': (0.0, 0.5),
            'right': (0.0, -0.5),
        }

        self.get_logger().info('NLU node initialized')

    def command_callback(self, msg):
        """Process incoming voice command"""
        command_text = msg.data.lower().strip()
        self.get_logger().info(f'Processing command: {command_text}')

        # Parse the command
        intent, entities = self.parse_command(command_text)

        # Create result message
        result = {
            'intent': intent,
            'entities': entities,
            'original_command': command_text
        }

        # Publish parsed command
        result_msg = String()
        result_msg.data = json.dumps(result)
        self.parsed_pub.publish(result_msg)

        # Execute action based on intent
        self.execute_intent(intent, entities)

    def parse_command(self, command: str) -> Tuple[str, Dict]:
        """Parse command to extract intent and entities"""
        for intent, patterns in self.command_patterns.items():
            for pattern in patterns:
                match = re.search(pattern, command)
                if match:
                    entities = match.groupdict()
                    return intent, entities

        # If no pattern matches, return unknown intent
        return 'unknown', {}

    def execute_intent(self, intent: str, entities: Dict):
        """Execute action based on intent and entities"""
        if intent == 'move':
            direction = entities.get('direction')
            if direction and direction in self.direction_map:
                linear_vel, angular_vel = self.direction_map[direction]
                cmd = Twist()
                cmd.linear.x = linear_vel
                cmd.angular.z = angular_vel
                self.cmd_pub.publish(cmd)
                self.get_logger().info(f'Moving {direction}: linear={linear_vel}, angular={angular_vel}')
            else:
                self.get_logger().info(f'Unknown direction: {direction}')

        elif intent == 'navigate':
            location = entities.get('location')
            if location and location in self.location_map:
                target_x, target_y = self.location_map[location]
                self.get_logger().info(f'Navigating to {location} at ({target_x}, {target_y})')
                # In a real system, this would send a navigation goal
            else:
                self.get_logger().info(f'Unknown location: {location}')

        elif intent == 'stop':
            cmd = Twist()
            cmd.linear.x = 0.0
            cmd.angular.z = 0.0
            self.cmd_pub.publish(cmd)
            self.get_logger().info('Stopping robot')

        elif intent == 'action':
            obj = entities.get('object')
            if obj:
                self.get_logger().info(f'Attempting to {obj}')
                # In a real system, this would trigger manipulation
            else:
                self.get_logger().info('No object specified for action')

        elif intent == 'unknown':
            self.get_logger().info(f'Unknown command: {entities}')

def main(args=None):
    rclpy.init(args=args)
    node = NaturalLanguageUnderstandingNode()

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

### Advanced Voice Command Processor

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from geometry_msgs.msg import Twist
from sensor_msgs.msg import Image
from cv_bridge import CvBridge
import whisper
import torch
import numpy as np
from transformers import pipeline
import json
import time

class AdvancedVoiceProcessorNode(Node):
    def __init__(self):
        super().__init__('advanced_voice_processor')

        # Create subscribers
        self.voice_sub = self.create_subscription(
            String,
            '/voice_commands',
            self.voice_callback,
            10
        )

        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        # Create publishers
        self.response_pub = self.create_publisher(String, '/voice_response', 10)
        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.interaction_pub = self.create_publisher(Bool, '/interaction_active', 10)

        # Initialize components
        self.bridge = CvBridge()
        self.current_image = None

        # Initialize Whisper for speech recognition
        try:
            self.whisper_model = whisper.load_model("base")
            self.get_logger().info('Whisper model loaded')
        except Exception as e:
            self.get_logger().error(f'Failed to load Whisper model: {e}')
            self.whisper_model = None

        # Initialize transformer for text processing
        try:
            self.text_classifier = pipeline(
                "text-classification",
                model="microsoft/DialoGPT-medium"
            )
            self.get_logger().info('Text classification model loaded')
        except Exception as e:
            self.get_logger().error(f'Failed to load text model: {e}')
            self.text_classifier = None

        # State management
        self.conversation_history = []
        self.interaction_active = False

        # Command mappings
        self.command_map = {
            'move_forward': self.move_forward,
            'move_backward': self.move_backward,
            'turn_left': self.turn_left,
            'turn_right': self.turn_right,
            'stop': self.stop_robot,
            'take_picture': self.take_picture,
            'describe_scene': self.describe_scene,
        }

        self.get_logger().info('Advanced voice processor initialized')

    def voice_callback(self, msg):
        """Process voice command"""
        command = msg.data.lower().strip()
        self.get_logger().info(f'Processing voice command: {command}')

        # Add to conversation history
        self.conversation_history.append({'role': 'user', 'content': command})

        # Process command
        response = self.process_command(command)

        # Publish response
        response_msg = String()
        response_msg.data = response
        self.response_pub.publish(response_msg)

        # Add response to conversation history
        self.conversation_history.append({'role': 'assistant', 'content': response})

        # Limit conversation history size
        if len(self.conversation_history) > 10:
            self.conversation_history = self.conversation_history[-10:]

    def image_callback(self, msg):
        """Process incoming image"""
        try:
            self.current_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def process_command(self, command):
        """Process command using NLU and execute action"""
        # Simple command recognition
        command_type = self.recognize_command(command)

        if command_type in self.command_map:
            # Execute the command
            self.command_map[command_type]()
            return f"Executing {command_type.replace('_', ' ')}"
        else:
            # Try to classify the command using transformer
            if self.text_classifier:
                result = self.text_classifier(command)
                self.get_logger().info(f'Command classification: {result}')

            return f"I don't understand the command: {command}"

    def recognize_command(self, command):
        """Simple command recognition"""
        if any(word in command for word in ['forward', 'ahead', 'go forward']):
            return 'move_forward'
        elif any(word in command for word in ['backward', 'back', 'reverse']):
            return 'move_backward'
        elif any(word in command for word in ['left', 'turn left', 'go left']):
            return 'turn_left'
        elif any(word in command for word in ['right', 'turn right', 'go right']):
            return 'turn_right'
        elif any(word in command for word in ['stop', 'halt', 'freeze']):
            return 'stop'
        elif any(word in command for word in ['picture', 'photo', 'take picture']):
            return 'take_picture'
        elif any(word in command for word in ['describe', 'what do you see', 'scene']):
            return 'describe_scene'
        else:
            return 'unknown'

    def move_forward(self):
        """Move robot forward"""
        cmd = Twist()
        cmd.linear.x = 0.3
        self.cmd_pub.publish(cmd)
        self.get_logger().info('Moving forward')

    def move_backward(self):
        """Move robot backward"""
        cmd = Twist()
        cmd.linear.x = -0.3
        self.cmd_pub.publish(cmd)
        self.get_logger().info('Moving backward')

    def turn_left(self):
        """Turn robot left"""
        cmd = Twist()
        cmd.angular.z = 0.5
        self.cmd_pub.publish(cmd)
        self.get_logger().info('Turning left')

    def turn_right(self):
        """Turn robot right"""
        cmd = Twist()
        cmd.angular.z = -0.5
        self.cmd_pub.publish(cmd)
        self.get_logger().info('Turning right')

    def stop_robot(self):
        """Stop robot movement"""
        cmd = Twist()
        cmd.linear.x = 0.0
        cmd.angular.z = 0.0
        self.cmd_pub.publish(cmd)
        self.get_logger().info('Stopping robot')

    def take_picture(self):
        """Take a picture (just acknowledge for now)"""
        self.get_logger().info('Taking picture...')
        if self.current_image is not None:
            self.get_logger().info('Picture taken and stored')
        else:
            self.get_logger().info('No image available')

    def describe_scene(self):
        """Describe the current scene (simulated)"""
        if self.current_image is not None:
            # In a real implementation, this would use computer vision
            description = "I see a room with furniture, including a table and chairs. The lighting appears adequate."
            response_msg = String()
            response_msg.data = description
            self.response_pub.publish(response_msg)
            self.get_logger().info(f'Scene description: {description}')
        else:
            description = "I cannot see the environment right now."
            response_msg = String()
            response_msg.data = description
            self.response_pub.publish(response_msg)
            self.get_logger().info('No image available for scene description')

def main(args=None):
    rclpy.init(args=args)
    node = AdvancedVoiceProcessorNode()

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

## Lab Instructions

### Lab 4.1.1: Setting up Voice Recognition System

#### Objective
Install and configure speech recognition libraries, then create a basic voice command system.

#### Prerequisites
- ROS 2 Humble Hawksbill installed
- Python 3.8+ with pip
- Completed previous modules

#### Steps

1. **Install Speech Recognition Libraries**
   ```bash
   # Install required packages
   pip install SpeechRecognition pyaudio openai-whisper transformers torch

   # On Ubuntu, you might also need:
   sudo apt update
   sudo apt install portaudio19-dev python3-pyaudio
   ```

2. **Create Voice Processing Package**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python voice_processing
   cd ~/ros2_ws/src/voice_processing
   ```

3. **Update Package Dependencies**
   Edit `package.xml` to add required dependencies:
   ```xml
   <depend>rclpy</depend>
   <depend>std_msgs</depend>
   <depend>sensor_msgs</depend>
   <depend>geometry_msgs</depend>
   <depend>cv_bridge</depend>
   ```

4. **Create Basic Voice Recognition Node**
   Create `voice_processing/voice_recognition_node.py` with the Speech Recognition Node with Whisper code from above.

5. **Update setup.py**
   Add the script to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'voice_recognition = voice_processing.voice_recognition_node:main',
           'nlu_processor = voice_processing.nlu_node:main',
           'advanced_voice = voice_processing.advanced_voice_processor:main',
       ],
   },
   ```

6. **Build the Package**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select voice_processing
   source install/setup.bash
   ```

7. **Test Basic Voice Recognition**
   ```bash
   # Terminal 1: Run the voice recognition node
   ros2 run voice_processing voice_recognition

   # In another terminal, monitor the output
   ros2 topic echo /voice_commands
   ros2 topic echo /cmd_vel
   ```

#### Expected Results
- Voice recognition node running and listening for commands
- Recognized voice commands published to `/voice_commands` topic
- Robot movement commands published to `/cmd_vel` topic based on voice input

### Lab 4.1.2: Implementing Natural Language Understanding

#### Objective
Create and test a Natural Language Understanding (NLU) system that parses voice commands.

#### Steps

1. **Create NLU Node**
   Create `voice_processing/nlu_node.py` with the Natural Language Understanding Node code from above.

2. **Create Advanced Voice Processor**
   Create `voice_processing/advanced_voice_processor.py` with the Advanced Voice Command Processor code from above.

3. **Build Updated Package**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select voice_processing
   source install/setup.bash
   ```

4. **Test NLU System**
   ```bash
   # Terminal 1: Start Gazebo simulation with camera
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Run the voice recognition node
   ros2 run voice_processing voice_recognition

   # Terminal 3: Run the NLU processor
   ros2 run voice_processing nlu_processor

   # Terminal 4: Run the advanced voice processor
   ros2 run voice_processing advanced_voice

   # Terminal 5: Monitor parsed commands
   ros2 topic echo /parsed_commands
   ```

5. **Test Voice Commands**
   - Speak commands like "robot go forward", "robot turn left", etc.
   - Observe how commands are parsed and executed
   - Test different command variations to see how the NLU handles them

6. **Evaluate Performance**
   ```bash
   # Monitor all relevant topics
   ros2 topic echo /voice_commands
   ros2 topic echo /parsed_commands
   ros2 topic echo /cmd_vel
   ```

#### Expected Results
- NLU system correctly parsing various voice command formats
- Appropriate actions executed based on parsed commands
- Advanced processor handling more complex interactions
- System maintaining conversation context appropriately

## Key Takeaways

- Voice processing enables natural human-robot interaction
- Speech recognition converts audio to text for processing
- Natural Language Understanding extracts meaning and intent from commands
- Wake word detection helps manage active listening periods
- Context-aware processing improves command interpretation
- Multimodal systems combining voice and vision provide richer interaction

In the next chapter, we'll explore how to integrate Large Language Models for high-level task planning and reasoning.