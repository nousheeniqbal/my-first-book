---
sidebar_position: 3
---

# Capstone Implementation Guide

## Introduction

This implementation guide provides a step-by-step approach to building your autonomous humanoid robot system. Follow these instructions in sequence to create a complete, integrated system that combines all the concepts learned throughout the course.

## Phase 1: Environment Setup and Basic Integration

### Step 1: Project Structure Setup

Create the project structure for your capstone implementation:

```bash
# Create capstone project directory
mkdir ~/ros2_ws/src/capstone_humanoid_robot
cd ~/ros2_ws/src/capstone_humanoid_robot

# Create package structure
mkdir -p {voice_system,vision_system,ai_planning,action_execution,system_integration}

# Create main package
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python capstone_robot --dependencies rclpy std_msgs geometry_msgs sensor_msgs cv_bridge action_msgs
```

### Step 2: Install Required Dependencies

```bash
# Navigate to your workspace
cd ~/ros2_ws

# Install all required packages
pip3 install openai
pip3 install pyaudio
pip3 install speechrecognition
pip3 install faster-whisper
pip3 install torch torchvision torchaudio
pip3 install transformers
pip3 install opencv-contrib-python
pip3 install open3d
pip3 install scikit-learn
pip3 install matplotlib
pip3 install numpy scipy
```

### Step 3: Create the Main System Node

Create `~/ros2_ws/src/capstone_robot/capstone_robot/main_system.py`:

```python
#!/usr/bin/env python3
"""
Main system node that integrates all capstone components
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from sensor_msgs.msg import Image, LaserScan
from geometry_msgs.msg import Twist
from cv_bridge import CvBridge
import json
import threading
import queue

class CapstoneSystemNode(Node):
    def __init__(self):
        super().__init__('capstone_system_node')

        # Initialize bridge
        self.bridge = CvBridge()

        # System state
        self.system_state = {
            'current_task': None,
            'task_queue': [],
            'robot_pose': None,
            'environment_map': {},
            'detected_objects': [],
            'battery_level': 1.0
        }

        # Create subscribers
        self.voice_command_sub = self.create_subscription(
            String, '/voice_command', self.voice_command_callback, 10)
        self.image_sub = self.create_subscription(
            Image, '/camera/image_raw', self.image_callback, 10)
        self.laser_sub = self.create_subscription(
            LaserScan, '/scan', self.laser_callback, 10)

        # Create publishers
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.system_status_pub = self.create_publisher(String, '/system_status', 10)
        self.response_pub = self.create_publisher(String, '/robot_response', 10)
        self.task_pub = self.create_publisher(String, '/high_level_task', 10)

        # Initialize subsystems
        self.initialize_subsystems()

        self.get_logger().info('Capstone System Node initialized')

    def initialize_subsystems(self):
        """Initialize all subsystems"""
        # This will be expanded as we implement each subsystem
        self.get_logger().info('Subsystems initialized')

    def voice_command_callback(self, msg):
        """Handle voice commands"""
        command = msg.data
        self.get_logger().info(f'Received voice command: {command}')

        # Process command through the full pipeline
        self.process_voice_command(command)

    def image_callback(self, msg):
        """Handle image data for vision system"""
        try:
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')
            # Process image for object detection, etc.
            self.process_vision_data(cv_image)
        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def laser_callback(self, msg):
        """Handle laser scan data for navigation"""
        # Process laser data for obstacle detection, mapping, etc.
        self.process_laser_data(msg)

    def process_voice_command(self, command):
        """Process voice command through the full pipeline"""
        # Step 1: Language Understanding
        task_plan = self.process_language(command)

        if task_plan:
            # Step 2: Task Planning
            executable_plan = self.create_executable_plan(task_plan)

            # Step 3: Execute Plan
            self.execute_plan(executable_plan)

            # Step 4: Generate Response
            response = self.generate_response(task_plan)
            response_msg = String()
            response_msg.data = response
            self.response_pub.publish(response_msg)

    def process_language(self, command):
        """Process natural language command"""
        # This will use LLM or rule-based parsing
        # For now, simple keyword matching
        command_lower = command.lower()

        if 'go to' in command_lower:
            location = self.extract_location(command_lower)
            return {
                'type': 'navigation',
                'target': location,
                'original_command': command
            }
        elif 'bring' in command_lower or 'get' in command_lower:
            obj = self.extract_object(command_lower)
            return {
                'type': 'fetch_object',
                'target_object': obj,
                'original_command': command
            }
        elif 'find' in command_lower:
            obj = self.extract_object(command_lower)
            return {
                'type': 'find_object',
                'target_object': obj,
                'original_command': command
            }
        else:
            return {
                'type': 'unknown',
                'original_command': command
            }

    def extract_location(self, command):
        """Extract location from command"""
        locations = ['kitchen', 'living room', 'bedroom', 'office', 'bathroom']
        for loc in locations:
            if loc in command:
                return loc
        return 'unknown'

    def extract_object(self, command):
        """Extract object from command"""
        objects = ['cup', 'book', 'keys', 'bottle', 'ball', 'phone']
        for obj in objects:
            if obj in command:
                return obj
        return 'unknown'

    def create_executable_plan(self, task_plan):
        """Create executable plan from high-level task"""
        task_type = task_plan['type']

        if task_type == 'navigation':
            return self.create_navigation_plan(task_plan)
        elif task_type == 'fetch_object':
            return self.create_fetch_plan(task_plan)
        elif task_type == 'find_object':
            return self.create_find_plan(task_plan)
        else:
            return []

    def create_navigation_plan(self, task_plan):
        """Create navigation plan"""
        return [
            {'action': 'navigate_to', 'target': task_plan['target']},
            {'action': 'arrive_at_destination'}
        ]

    def create_fetch_plan(self, task_plan):
        """Create fetch object plan"""
        return [
            {'action': 'find_object', 'target': task_plan['target_object']},
            {'action': 'navigate_to_object'},
            {'action': 'grasp_object', 'target': task_plan['target_object']},
            {'action': 'navigate_to', 'target': 'delivery_location'},
            {'action': 'place_object', 'target': task_plan['target_object']}
        ]

    def create_find_plan(self, task_plan):
        """Create find object plan"""
        return [
            {'action': 'search_for_object', 'target': task_plan['target_object']},
            {'action': 'report_location', 'target': task_plan['target_object']}
        ]

    def execute_plan(self, plan):
        """Execute the plan"""
        for action_step in plan:
            success = self.execute_action(action_step)
            if not success:
                self.get_logger().error(f'Action failed: {action_step}')
                break

    def execute_action(self, action_step):
        """Execute a single action"""
        action_type = action_step['action']

        if action_type == 'navigate_to':
            return self.execute_navigation(action_step)
        elif action_type == 'grasp_object':
            return self.execute_grasp(action_step)
        elif action_type == 'place_object':
            return self.execute_place(action_step)
        else:
            self.get_logger().info(f'Executing action: {action_type}')
            return True

    def execute_navigation(self, action_step):
        """Execute navigation action"""
        target = action_step.get('target', 'unknown')
        self.get_logger().info(f'Navigating to {target}')

        # Simple navigation - in real system, use navigation stack
        cmd_vel = Twist()
        cmd_vel.linear.x = 0.3  # Move forward
        for _ in range(10):  # Simulate movement
            self.cmd_vel_pub.publish(cmd_vel)
            # In real system, check for arrival
        cmd_vel.linear.x = 0.0
        self.cmd_vel_pub.publish(cmd_vel)

        return True

    def execute_grasp(self, action_step):
        """Execute grasp action"""
        target = action_step.get('target', 'object')
        self.get_logger().info(f'Grasping {target}')
        # Simulate grasp
        return True

    def execute_place(self, action_step):
        """Execute place action"""
        target = action_step.get('target', 'object')
        self.get_logger().info(f'Placing {target}')
        # Simulate place
        return True

    def generate_response(self, task_plan):
        """Generate natural language response"""
        task_type = task_plan['type']
        if task_type == 'navigation':
            return f"I'm going to the {task_plan.get('target', 'location')}."
        elif task_type == 'fetch_object':
            return f"I'll get the {task_plan.get('target_object', 'object')} for you."
        elif task_type == 'find_object':
            return f"I'll look for the {task_plan.get('target_object', 'object')}."
        else:
            return "I'll try to help with that."

    def process_vision_data(self, image):
        """Process vision data"""
        # This will be expanded with actual vision processing
        pass

    def process_laser_data(self, laser_msg):
        """Process laser data"""
        # This will be expanded with actual navigation processing
        pass

def main(args=None):
    rclpy.init(args=args)
    node = CapstoneSystemNode()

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

## Phase 2: Voice System Implementation

### Step 4: Create Voice Processing Components

Create `~/ros2_ws/src/capstone_robot/capstone_robot/voice_processor.py`:

```python
#!/usr/bin/env python3
"""
Voice processing system for the capstone robot
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
import pyaudio
import wave
import threading
import queue
import numpy as np
import time
from faster_whisper import WhisperModel
import re

class VoiceProcessorNode(Node):
    def __init__(self):
        super().__init__('voice_processor_node')

        # Audio parameters
        self.format = pyaudio.paInt16
        self.channels = 1
        self.rate = 16000
        self.chunk = 1024
        self.silence_threshold = 500

        # Initialize Whisper model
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

        # Control variables
        self.listening_active = False
        self.recording = False
        self.audio_queue = queue.Queue()

        # Create subscribers and publishers
        self.listen_control_sub = self.create_subscription(
            Bool,
            '/start_listening',
            self.listen_control_callback,
            10
        )

        self.command_pub = self.create_publisher(
            String,
            '/voice_command',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/voice_status',
            10
        )

        # Create timer for audio processing
        self.audio_timer = self.create_timer(0.1, self.process_audio)

        self.get_logger().info('Voice Processor Node initialized')

    def listen_control_callback(self, msg):
        """Control listening activation"""
        self.listening_active = msg.data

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
            import tempfile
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

                        # Publish transcription as command
                        command_msg = String()
                        command_msg.data = transcription
                        self.command_pub.publish(command_msg)

                        # Publish status
                        status_msg = String()
                        status_msg.data = f'TRANSCRIBED: {transcription[:50]}...' if len(transcription) > 50 else f'TRANSCRIBED: {transcription}'
                        self.status_pub.publish(status_msg)

                    except Exception as e:
                        self.get_logger().error(f'Whisper transcription error: {e}')

        self.recording = False

    def destroy_node(self):
        """Clean up audio resources"""
        self.stream.stop_stream()
        self.stream.close()
        self.audio.terminate()
        super().destroy_node()

def main(args=None):
    rclpy.init(args=args)
    node = VoiceProcessorNode()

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

## Phase 3: Vision System Implementation

### Step 5: Create Vision Processing Components

Create `~/ros2_ws/src/capstone_robot/capstone_robot/vision_processor.py`:

```python
#!/usr/bin/env python3
"""
Vision processing system for the capstone robot
"""
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, CameraInfo
from std_msgs.msg import String
from cv_bridge import CvBridge
import cv2
import numpy as np
import torch
import torchvision.transforms as transforms
from PIL import Image as PILImage
import json

class VisionProcessorNode(Node):
    def __init__(self):
        super().__init__('vision_processor_node')

        # Initialize components
        self.bridge = CvBridge()

        # Load pre-trained models
        self.get_logger().info('Loading vision models...')
        try:
            # Load YOLOv5 model for object detection
            self.yolo_model = torch.hub.load('ultralytics/yolov5', 'yolov5s', pretrained=True)
            self.yolo_model.eval()
            self.get_logger().info('YOLO model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load YOLO model: {e}')
            self.yolo_model = None

        # Semantic segmentation model
        try:
            self.seg_model = torch.hub.load('pytorch/vision:v0.10.0', 'deeplabv3_resnet50', pretrained=True)
            self.seg_model.eval()
            self.get_logger().info('Segmentation model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load segmentation model: {e}')
            self.seg_model = None

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.camera_info_sub = self.create_subscription(
            CameraInfo,
            '/camera/camera_info',
            self.camera_info_callback,
            10
        )

        self.detection_pub = self.create_publisher(
            String,
            '/object_detections',
            10
        )

        self.scene_pub = self.create_publisher(
            String,
            '/scene_description',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/vision_status',
            10
        )

        # Camera parameters
        self.camera_matrix = None
        self.dist_coeffs = None

        self.get_logger().info('Vision Processor Node initialized')

    def camera_info_callback(self, msg):
        """Store camera intrinsic parameters"""
        if self.camera_matrix is None:
            self.camera_matrix = np.array(msg.k).reshape(3, 3)
            self.dist_coeffs = np.array(msg.d)
            self.get_logger().info('Camera parameters set')

    def image_callback(self, msg):
        """Process incoming images"""
        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Perform object detection
            detections = self.detect_objects(cv_image)

            # Perform scene understanding
            scene_description = self.understand_scene(cv_image, detections)

            # Publish results
            if detections:
                detection_msg = String()
                detection_msg.data = json.dumps(detections)
                self.detection_pub.publish(detection_msg)

            if scene_description:
                scene_msg = String()
                scene_msg.data = json.dumps(scene_description)
                self.scene_pub.publish(scene_msg)

            # Update status
            status_msg = String()
            status_msg.data = f'PROCESSED: {len(detections)} objects detected' if detections else 'PROCESSED: no objects'
            self.status_pub.publish(status_msg)

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def detect_objects(self, image):
        """Detect objects in image using YOLO"""
        if self.yolo_model is None:
            return []

        try:
            # Run YOLO detection
            results = self.yolo_model(image)
            detections = results.pandas().xyxy[0].to_dict('records')

            # Process detections
            processed_detections = []
            for detection in detections:
                if detection['confidence'] > 0.5:  # Confidence threshold
                    processed_detections.append({
                        'name': detection['name'],
                        'confidence': detection['confidence'],
                        'bbox': [detection['xmin'], detection['ymin'], detection['xmax'], detection['ymax']],
                        'center': [(detection['xmin'] + detection['xmax']) / 2, (detection['ymin'] + detection['ymax']) / 2]
                    })

            return processed_detections

        except Exception as e:
            self.get_logger().error(f'Object detection error: {e}')
            return []

    def understand_scene(self, image, detections):
        """Understand the scene context"""
        scene_info = {
            'image_shape': image.shape,
            'objects': detections,
            'spatial_relations': [],
            'environment_context': 'indoor'  # Simplified
        }

        # Analyze spatial relationships between objects
        if len(detections) > 1:
            for i, obj1 in enumerate(detections):
                for j, obj2 in enumerate(detections[i+1:], i+1):
                    rel = self.analyze_spatial_relation(obj1, obj2)
                    if rel:
                        scene_info['spatial_relations'].append(rel)

        return scene_info

    def analyze_spatial_relation(self, obj1, obj2):
        """Analyze spatial relationship between two objects"""
        center1 = obj1['center']
        center2 = obj2['center']

        dx = center2[0] - center1[0]
        dy = center2[1] - center1[1]

        distance = np.sqrt(dx**2 + dy**2)

        # Determine spatial relationship based on relative positions
        if abs(dx) > abs(dy):
            if dx > 0:
                direction = 'right_of'
            else:
                direction = 'left_of'
        else:
            if dy > 0:
                direction = 'below'
            else:
                direction = 'above'

        return {
            'object1': obj1['name'],
            'object2': obj2['name'],
            'relation': direction,
            'distance': distance
        }

def main(args=None):
    rclpy.init(args=args)
    node = VisionProcessorNode()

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

## Phase 4: AI Planning System Implementation

### Step 6: Create AI Planning Components

Create `~/ros2_ws/src/capstone_robot/capstone_robot/ai_planner.py`:

```python
#!/usr/bin/env python3
"""
AI planning system for the capstone robot
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Pose
import openai
import json
import time
from typing import Dict, List

class AIPlannerNode(Node):
    def __init__(self):
        super().__init__('ai_planner_node')

        # Initialize OpenAI client
        self.client = openai.OpenAI()  # Uses OPENAI_API_KEY environment variable
        self.model = "gpt-4-turbo"

        # Robot capabilities and environment context
        self.robot_context = {
            "capabilities": {
                "navigation": ["move forward", "move backward", "turn left", "turn right", "go to location"],
                "manipulation": ["pick up object", "place object", "grasp", "release"],
                "perception": ["detect object", "recognize person", "find item"],
                "communication": ["speak", "listen"]
            },
            "environment": {
                "rooms": ["kitchen", "living room", "bedroom", "office", "bathroom"],
                "objects": ["bottle", "cup", "book", "phone", "keys", "ball"],
                "furniture": ["table", "chair", "sofa", "bed", "desk"]
            },
            "current_state": {
                "location": "unknown",
                "holding_object": False,
                "battery_level": 1.0
            }
        }

        # Create subscribers and publishers
        self.command_sub = self.create_subscription(
            String,
            '/high_level_command',
            self.command_callback,
            10
        )

        self.plan_pub = self.create_publisher(
            String,
            '/task_plan',
            10
        )

        self.response_pub = self.create_publisher(
            String,
            '/planner_response',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/planner_status',
            10
        )

        self.get_logger().info('AI Planner Node initialized')

    def command_callback(self, msg):
        """Process high-level command and generate plan"""
        command = msg.data
        self.get_logger().info(f'Received command: {command}')

        try:
            # Generate plan using LLM
            plan = self.generate_comprehensive_plan(command)

            if plan and 'actions' in plan and plan['actions']:
                # Publish the plan
                plan_msg = String()
                plan_msg.data = json.dumps(plan)
                self.plan_pub.publish(plan_msg)

                self.get_logger().info(f'Generated plan with {len(plan["actions"])} actions')

                # Generate response
                response = self.generate_response(plan, command)
                response_msg = String()
                response_msg.data = response
                self.response_pub.publish(response_msg)

                status_msg = String()
                status_msg.data = f'PLAN_GENERATED: {len(plan["actions"])} actions'
                self.status_pub.publish(status_msg)

            else:
                response_msg = String()
                response_msg.data = "I couldn't understand that command. Could you please rephrase?"
                self.response_pub.publish(response_msg)

                status_msg = String()
                status_msg.data = 'PLAN_FAILED'
                self.status_pub.publish(status_msg)

        except Exception as e:
            self.get_logger().error(f'Planning error: {e}')
            response_msg = String()
            response_msg.data = "I encountered an error processing your command."
            self.response_pub.publish(response_msg)

            status_msg = String()
            status_msg.data = f'ERROR: {str(e)}'
            self.status_pub.publish(status_msg)

    def generate_comprehensive_plan(self, command: str) -> Dict:
        """Generate comprehensive plan using LLM"""
        prompt = self.create_planning_prompt(command)

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": self.get_system_prompt()},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,
                max_tokens=800,
                response_format={"type": "json_object"}
            )

            content = response.choices[0].message.content
            plan = json.loads(content)

            return plan

        except json.JSONDecodeError:
            self.get_logger().error(f'Invalid JSON response: {content}')
            return None
        except Exception as e:
            self.get_logger().error(f'LLM API error: {e}')
            return None

    def create_planning_prompt(self, command: str) -> str:
        """Create detailed prompt for task planning"""
        prompt = f"""
Command: "{command}"

Robot Context:
Capabilities: {json.dumps(self.robot_context["capabilities"], indent=2)}
Environment: {json.dumps(self.robot_context["environment"], indent=2)}
Current State: {json.dumps(self.robot_context["current_state"], indent=2)}

Generate a detailed task plan in JSON format:
{{
    "command": "original command",
    "intent": "high-level intent",
    "context_used": "what context was used",
    "actions": [
        {{
            "id": "action identifier",
            "action_type": "navigation|manipulation|perception|communication",
            "action": "specific robot action",
            "parameters": {{"param": "value"}},
            "description": "what the robot should do",
            "preconditions": ["conditions that must be true"],
            "effects": ["effects of this action"],
            "estimated_duration": "seconds"
        }}
    ],
    "estimated_total_duration": "total estimated time",
    "confidence": "0-1 confidence level",
    "potential_issues": ["list of potential issues"]
}}

Consider the robot's current state and environmental constraints. Make the plan executable and safe.
"""

        return prompt

    def get_system_prompt(self) -> str:
        """Get system prompt for planning"""
        return """
You are an advanced task planning AI for a humanoid robot. Create detailed, executable plans that consider:
1. Robot capabilities and limitations
2. Environmental constraints
3. Safety requirements
4. Current robot state
5. Efficient execution sequence

Each action should be specific enough for the robot to execute directly. Include preconditions and effects to ensure plan feasibility. If the command is ambiguous, create a plan that asks for clarification or makes reasonable assumptions based on context.
"""

    def generate_response(self, plan: Dict, original_command: str) -> str:
        """Generate natural language response"""
        if not plan or 'actions' not in plan or not plan['actions']:
            return "I couldn't create a plan for that command."

        action_count = len(plan['actions'])
        intent = plan.get('intent', 'task')
        confidence = plan.get('confidence', 0.0)

        if confidence < 0.7:
            response = f"I'll try to {intent}, but I'm not completely sure about the details."
        else:
            response = f"I understand you want me to {intent}. I'm creating a plan with {action_count} steps."

        duration = plan.get('estimated_total_duration')
        if duration:
            response += f" It should take approximately {duration} seconds."

        return response

def main(args=None):
    rclpy.init(args=args)
    node = AIPlannerNode()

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

## Phase 5: Action Execution System Implementation

### Step 7: Create Action Execution Components

Create `~/ros2_ws/src/capstone_robot/capstone_robot/action_executor.py`:

```python
#!/usr/bin/env python3
"""
Action execution system for the capstone robot
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from geometry_msgs.msg import Twist, Pose
from sensor_msgs.msg import LaserScan
from typing import Dict, List
import json
import time
import threading

class ActionExecutorNode(Node):
    def __init__(self):
        super().__init__('action_executor_node')

        # Execution state
        self.current_plan = None
        self.current_action_index = 0
        self.execution_active = False
        self.execution_thread = None

        # Create subscribers and publishers
        self.plan_sub = self.create_subscription(
            String,
            '/task_plan',
            self.plan_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.laser_sub = self.create_subscription(
            LaserScan,
            '/scan',
            self.laser_callback,
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/execution_status',
            10
        )

        self.completion_pub = self.create_publisher(
            Bool,
            '/plan_completed',
            10
        )

        self.get_logger().info('Action Executor Node initialized')

    def plan_callback(self, msg):
        """Receive and execute task plan"""
        try:
            plan_data = json.loads(msg.data)
            self.get_logger().info(f'Received plan with {len(plan_data["actions"])} actions')

            # Store plan and execute in separate thread
            self.current_plan = plan_data
            self.current_action_index = 0
            self.execution_active = True

            if self.execution_thread and self.execution_thread.is_alive():
                self.execution_active = False
                self.execution_thread.join()

            self.execution_thread = threading.Thread(target=self.execute_plan)
            self.execution_thread.start()

        except json.JSONDecodeError:
            self.get_logger().error(f'Invalid JSON in plan: {msg.data}')
        except Exception as e:
            self.get_logger().error(f'Error receiving plan: {e}')

    def execute_plan(self):
        """Execute the plan in a separate thread"""
        if not self.current_plan:
            return

        actions = self.current_plan['actions']
        total_actions = len(actions)

        for i, action in enumerate(actions):
            if not self.execution_active:
                self.get_logger().info('Plan execution stopped')
                break

            self.current_action_index = i
            self.get_logger().info(f'Executing action {i+1}/{total_actions}: {action["action"]}')

            # Execute the action
            success = self.execute_action(action)

            if not success:
                self.get_logger().error(f'Action failed: {action["action"]}')
                break

            # Publish execution status
            status_msg = String()
            status_msg.data = f'EXECUTING: {action["action"]} ({i+1}/{total_actions})'
            self.status_pub.publish(status_msg)

        # Plan completed
        self.execution_active = False
        completion_msg = Bool()
        completion_msg.data = True
        self.completion_pub.publish(completion_msg)

        self.get_logger().info('Plan execution completed')

    def execute_action(self, action: Dict) -> bool:
        """Execute a single action"""
        action_type = action['action_type']
        action_name = action['action']
        parameters = action.get('parameters', {})

        try:
            if action_type == 'navigation':
                return self.execute_navigation_action(action_name, parameters)
            elif action_type == 'manipulation':
                return self.execute_manipulation_action(action_name, parameters)
            elif action_type == 'perception':
                return self.execute_perception_action(action_name, parameters)
            elif action_type == 'communication':
                return self.execute_communication_action(action_name, parameters)
            else:
                self.get_logger().warn(f'Unknown action type: {action_type}')
                return False

        except Exception as e:
            self.get_logger().error(f'Error executing action {action_name}: {e}')
            return False

    def execute_navigation_action(self, action_name: str, parameters: Dict) -> bool:
        """Execute navigation action"""
        cmd_vel = Twist()

        if 'forward' in action_name or 'ahead' in action_name:
            cmd_vel.linear.x = 0.3
        elif 'backward' in action_name or 'back' in action_name:
            cmd_vel.linear.x = -0.3
        elif 'left' in action_name:
            cmd_vel.angular.z = 0.5
        elif 'right' in action_name:
            cmd_vel.angular.z = -0.5
        elif 'go to' in action_name or 'navigate to' in action_name:
            # This would use navigation stack in real implementation
            # For simulation, move forward
            cmd_vel.linear.x = 0.2
        else:
            # Default forward movement
            cmd_vel.linear.x = 0.1

        # Execute movement with obstacle avoidance
        duration = parameters.get('duration', 2.0)
        steps = int(duration / 0.1)

        for _ in range(steps):
            if not self.execution_active:
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return False

            # Check for obstacles
            if hasattr(self, 'obstacle_detected') and self.obstacle_detected:
                self.get_logger().warn('Obstacle detected during navigation, stopping')
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return False

            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        # Stop robot
        cmd_vel.linear.x = 0.0
        cmd_vel.angular.z = 0.0
        self.cmd_vel_pub.publish(cmd_vel)

        return True

    def execute_manipulation_action(self, action_name: str, parameters: Dict) -> bool:
        """Execute manipulation action"""
        self.get_logger().info(f'Executing manipulation: {action_name}')

        # Simulate manipulation action
        # In real system, this would control robot arms/grippers
        time.sleep(1.0)  # Simulate action time
        return True

    def execute_perception_action(self, action_name: str, parameters: Dict) -> bool:
        """Execute perception action"""
        self.get_logger().info(f'Executing perception: {action_name}')

        # Simulate perception action
        # In real system, this would trigger sensors
        time.sleep(0.5)  # Simulate processing time
        return True

    def execute_communication_action(self, action_name: str, parameters: Dict) -> bool:
        """Execute communication action"""
        self.get_logger().info(f'Executing communication: {action_name}')

        # In real system, this would trigger speech synthesis
        # For simulation, just log
        return True

    def laser_callback(self, msg):
        """Process laser data for obstacle detection"""
        if len(msg.ranges) > 0:
            front_range = msg.ranges[len(msg.ranges)//2]  # Front reading
            self.obstacle_detected = front_range < 0.5  # 0.5m threshold

def main(args=None):
    rclpy.init(args=args)
    node = ActionExecutorNode()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        # Stop execution if active
        node.execution_active = False
        if node.execution_thread:
            node.execution_thread.join()
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Phase 6: System Integration

### Step 8: Create Integration Launch File

Create `~/ros2_ws/src/capstone_robot/launch/capstone_system.launch.py`:

```python
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node

def generate_launch_description():
    # Declare launch arguments
    use_sim_time = DeclareLaunchArgument(
        'use_sim_time',
        default_value='false',
        description='Use simulation (Gazebo) clock if true'
    )

    # Main system node
    main_system_node = Node(
        package='capstone_robot',
        executable='main_system',
        name='main_system_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Voice processor node
    voice_processor_node = Node(
        package='capstone_robot',
        executable='voice_processor',
        name='voice_processor_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Vision processor node
    vision_processor_node = Node(
        package='capstone_robot',
        executable='vision_processor',
        name='vision_processor_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # AI planner node
    ai_planner_node = Node(
        package='capstone_robot',
        executable='ai_planner',
        name='ai_planner_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Action executor node
    action_executor_node = Node(
        package='capstone_robot',
        executable='action_executor',
        name='action_executor_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    return LaunchDescription([
        use_sim_time,
        main_system_node,
        voice_processor_node,
        vision_processor_node,
        ai_planner_node,
        action_executor_node,
    ])
```

### Step 9: Update setup.py

Update `~/ros2_ws/src/capstone_robot/setup.py`:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

package_name = 'capstone_robot'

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
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='your_name',
    maintainer_email='your_email@example.com',
    description='Capstone robot system package',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'main_system = capstone_robot.main_system:main',
            'voice_processor = capstone_robot.voice_processor:main',
            'vision_processor = capstone_robot.vision_processor:main',
            'ai_planner = capstone_robot.ai_planner:main',
            'action_executor = capstone_robot.action_executor:main',
        ],
    },
)
```

## Phase 7: Build and Test

### Step 10: Build the System

```bash
cd ~/ros2_ws
colcon build --packages-select capstone_robot
source install/setup.bash
```

### Step 11: Run the Complete System

```bash
# Terminal 1: Source workspace
source ~/ros2_ws/install/setup.bash

# Terminal 2: Run the capstone system
ros2 launch capstone_robot capstone_system.launch.py
```

### Step 12: Test the System

```bash
# Send a test command
ros2 topic pub /voice_command std_msgs/String "data: 'Go to the kitchen and bring me a cup'"

# Or use the start listening command
ros2 topic pub /start_listening std_msgs/Bool "data: true"
```

This implementation guide provides a complete framework for building your autonomous humanoid robot system. The modular design allows you to test components individually before integrating them into the full system. Each component handles a specific aspect of the VLA system while communicating through ROS 2 messages, creating a robust and scalable architecture.