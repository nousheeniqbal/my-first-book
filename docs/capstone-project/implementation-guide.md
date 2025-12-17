---
sidebar_position: 20
---

# Capstone Project Implementation Guide

## Overview

This guide provides step-by-step instructions for implementing your autonomous humanoid robot capstone project. We'll integrate all the components developed in the previous modules into a cohesive system.

### Prerequisites

Before starting the capstone implementation, ensure you have completed:
- All modules and their respective chapters
- Working implementations of ROS 2 foundation, simulation, AI, and VLA components
- A development environment with all required dependencies

## Step-by-Step Implementation

### Phase 1: System Architecture Design

#### 1.1 Define the System Architecture

Create a system integration package that will coordinate all components:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python capstone_system
cd ~/ros2_ws/src/capstone_system
```

#### 1.2 Update Package Dependencies

Edit `package.xml`:
```xml
<?xml version="1.0"?>
<?xml-model href="http://download.ros.org/schema/package_format3.xsd" schematypens="http://www.w3.org/2001/XMLSchema"?>
<package format="3">
  <name>capstone_system</name>
  <version>0.1.0</version>
  <description>Capstone project integrating all course modules</description>
  <maintainer email="student@university.edu">Student Name</maintainer>
  <license>Apache-2.0</license>

  <depend>rclpy</depend>
  <depend>std_msgs</depend>
  <depend>geometry_msgs</depend>
  <depend>sensor_msgs</depend>
  <depend>nav_msgs</depend>
  <depend>action_msgs</depend>
  <depend>cv_bridge</depend>
  <depend>nav2_msgs</depend>
  <depend>voice_processing</depend>
  <depend>ai_perception</depend>
  <depend>llm_planning</depend>
  <depend>action_execution</depend>
  <depend>vslam_system</depend>

  <export>
    <build_type>ament_python</build_type>
  </export>
</package>
```

#### 1.3 Create System Integration Node

Create `capstone_system/system_integration_node.py`:

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from sensor_msgs.msg import Image, LaserScan
from geometry_msgs.msg import Twist
from nav_msgs.msg import Odometry
from cv_bridge import CvBridge
from rclpy.qos import QoSProfile, ReliabilityPolicy
import threading
import time
import json
from typing import Dict, Any, Optional

class CapstoneSystemIntegrationNode(Node):
    def __init__(self):
        super().__init__('capstone_system_integration')

        # QoS profile for sensor data
        sensor_qos = QoSProfile(
            depth=10,
            reliability=ReliabilityPolicy.BEST_EFFORT
        )

        # Create subscribers for all system components
        self.voice_cmd_sub = self.create_subscription(
            String,
            '/voice_commands',
            self.voice_command_callback,
            10
        )

        self.vision_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.vision_callback,
            sensor_qos
        )

        self.laser_sub = self.create_subscription(
            LaserScan,
            '/scan',
            self.laser_callback,
            10
        )

        self.odom_sub = self.create_subscription(
            Odometry,
            '/odom',
            self.odom_callback,
            10
        )

        self.parsed_cmd_sub = self.create_subscription(
            String,
            '/parsed_commands',
            self.parsed_command_callback,
            10
        )

        self.action_status_sub = self.create_subscription(
            String,
            '/action_execution_status',
            self.action_status_callback,
            10
        )

        # Create publishers for system coordination
        self.system_status_pub = self.create_publisher(
            String,
            '/capstone_system_status',
            10
        )

        self.feedback_pub = self.create_publisher(
            String,
            '/capstone_feedback',
            10
        )

        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Initialize components
        self.bridge = CvBridge()
        self.system_state = {
            'voice_active': False,
            'vision_active': False,
            'navigation_active': False,
            'action_active': False,
            'battery_level': 100.0,
            'current_task': None,
            'system_mode': 'idle',  # idle, active, emergency
            'last_command_time': 0.0
        }

        # Task queue and execution state
        self.task_queue = []
        self.current_task = None
        self.task_lock = threading.Lock()

        # Initialize timers
        self.status_timer = self.create_timer(1.0, self.publish_system_status)
        self.safety_timer = self.create_timer(0.1, self.safety_check)

        self.get_logger().info('Capstone System Integration Node initialized')

    def voice_command_callback(self, msg):
        """Handle voice commands from the VLA system"""
        command = msg.data
        self.get_logger().info(f'Received voice command: {command}')

        # Update system state
        self.system_state['voice_active'] = True
        self.system_state['last_command_time'] = time.time()

        # Add to task queue for processing
        with self.task_lock:
            self.task_queue.append({
                'type': 'voice_command',
                'data': command,
                'timestamp': time.time()
            })

        # Trigger task processing
        self.process_tasks()

    def vision_callback(self, msg):
        """Handle vision data from cameras"""
        try:
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
            self.system_state['vision_active'] = True

            # In a real system, this would trigger perception processing
            self.get_logger().info('Vision data received and processed')
        except Exception as e:
            self.get_logger().error(f'Error processing vision data: {e}')

    def laser_callback(self, msg):
        """Handle laser scan data for navigation"""
        # Check for immediate obstacles
        if len(msg.ranges) > 0:
            min_range = min([r for r in msg.ranges if 0 < r < float('inf')], default=float('inf'))
            if min_range < 0.5:  # Emergency stop if obstacle too close
                self.emergency_stop()

    def odom_callback(self, msg):
        """Handle odometry data"""
        # Update position and velocity information
        self.system_state['position'] = {
            'x': msg.pose.pose.position.x,
            'y': msg.pose.pose.position.y,
            'theta': self.quaternion_to_yaw(msg.pose.pose.orientation)
        }
        self.system_state['velocity'] = {
            'linear': msg.twist.twist.linear.x,
            'angular': msg.twist.twist.angular.z
        }

    def parsed_command_callback(self, msg):
        """Handle parsed commands from NLU system"""
        try:
            parsed_data = json.loads(msg.data)
            self.get_logger().info(f'Received parsed command: {parsed_data}')

            # Add to task queue
            with self.task_lock:
                self.task_queue.append({
                    'type': 'parsed_command',
                    'data': parsed_data,
                    'timestamp': time.time()
                })

            self.process_tasks()
        except Exception as e:
            self.get_logger().error(f'Error processing parsed command: {e}')

    def action_status_callback(self, msg):
        """Handle action execution status"""
        status = msg.data
        self.get_logger().info(f'Action status: {status}')

        # Update system state based on action status
        if 'completed' in status.lower():
            self.system_state['action_active'] = False
            self.current_task = None

    def process_tasks(self):
        """Process tasks in the queue"""
        with self.task_lock:
            if not self.task_queue:
                return

            task = self.task_queue.pop(0)
            self.current_task = task

        self.system_state['system_mode'] = 'active'

        # Process based on task type
        if task['type'] == 'voice_command':
            self.handle_voice_command(task['data'])
        elif task['type'] == 'parsed_command':
            self.handle_parsed_command(task['data'])

    def handle_voice_command(self, command: str):
        """Handle voice command by coordinating with other systems"""
        self.get_logger().info(f'Processing voice command: {command}')

        # Publish feedback
        feedback_msg = String()
        feedback_msg.data = f"Processing: {command}"
        self.feedback_pub.publish(feedback_msg)

        # In a real system, this would coordinate with LLM planner
        # For now, simulate the response
        response = f"Understood command: {command}. Planning and executing..."
        response_msg = String()
        response_msg.data = response
        self.feedback_pub.publish(response_msg)

    def handle_parsed_command(self, parsed_data: Dict[str, Any]):
        """Handle parsed command data"""
        intent = parsed_data.get('intent', 'unknown')
        entities = parsed_data.get('entities', {})

        self.get_logger().info(f'Processing parsed command: {intent}, entities: {entities}')

        # Execute based on intent
        if intent == 'navigate':
            location = entities.get('location', 'unknown')
            self.navigate_to_location(location)
        elif intent == 'move':
            direction = entities.get('direction', 'stop')
            self.move_robot(direction)
        elif intent == 'stop':
            self.emergency_stop()

    def navigate_to_location(self, location: str):
        """Navigate to a specific location"""
        self.get_logger().info(f'Navigating to {location}')
        self.system_state['navigation_active'] = True

        # In a real system, this would send navigation goals
        # For simulation, move forward briefly
        cmd = Twist()
        cmd.linear.x = 0.3
        cmd.angular.z = 0.0
        self.cmd_vel_pub.publish(cmd)

        # After 3 seconds, stop
        self.create_timer(3.0, self.stop_navigation)

    def move_robot(self, direction: str):
        """Move robot in specified direction"""
        cmd = Twist()

        if direction == 'forward':
            cmd.linear.x = 0.3
        elif direction == 'backward':
            cmd.linear.x = -0.3
        elif direction == 'left':
            cmd.angular.z = 0.5
        elif direction == 'right':
            cmd.angular.z = -0.5
        else:  # stop
            cmd.linear.x = 0.0
            cmd.angular.z = 0.0

        self.cmd_vel_pub.publish(cmd)
        self.get_logger().info(f'Moving robot: {direction}')

    def stop_navigation(self):
        """Stop robot navigation"""
        cmd = Twist()
        cmd.linear.x = 0.0
        cmd.angular.z = 0.0
        self.cmd_vel_pub.publish(cmd)
        self.system_state['navigation_active'] = False
        self.get_logger().info('Navigation stopped')

    def emergency_stop(self):
        """Emergency stop for safety"""
        cmd = Twist()
        cmd.linear.x = 0.0
        cmd.angular.z = 0.0
        self.cmd_vel_pub.publish(cmd)
        self.system_state['system_mode'] = 'emergency'
        self.get_logger().warn('EMERGENCY STOP ACTIVATED')

        # Publish emergency status
        feedback_msg = String()
        feedback_msg.data = "EMERGENCY STOP - System halted for safety"
        self.feedback_pub.publish(feedback_msg)

    def safety_check(self):
        """Regular safety checks"""
        current_time = time.time()

        # Check if system has been inactive too long
        if (current_time - self.system_state.get('last_command_time', current_time)) > 300:  # 5 minutes
            if self.system_state['system_mode'] == 'active':
                self.get_logger().info('System idle timeout - returning to idle mode')
                self.system_state['system_mode'] = 'idle'

        # Check for navigation timeout
        if (self.system_state.get('navigation_active', False) and
            (current_time - self.system_state.get('last_command_time', current_time)) > 60):  # 1 minute
            self.get_logger().warn('Navigation timeout - stopping')
            self.stop_navigation()

    def publish_system_status(self):
        """Publish current system status"""
        status_msg = String()
        status_msg.data = json.dumps(self.system_state)
        self.system_status_pub.publish(status_msg)

    def quaternion_to_yaw(self, quaternion):
        """Convert quaternion to yaw angle"""
        import math
        siny_cosp = 2 * (quaternion.w * quaternion.z + quaternion.x * quaternion.y)
        cosy_cosp = 1 - 2 * (quaternion.y * quaternion.y + quaternion.z * quaternion.z)
        return math.atan2(siny_cosp, cosy_cosp)

def main(args=None):
    rclpy.init(args=args)
    node = CapstoneSystemIntegrationNode()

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

### Phase 2: Create Launch Files

#### 2.1 Create Main Launch File

Create `capstone_system/launch/capstone_system.launch.py`:

```python
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, IncludeLaunchDescription
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare
import os

def generate_launch_description():
    # Declare launch arguments
    use_sim_time = DeclareLaunchArgument(
        'use_sim_time',
        default_value='true',
        description='Use simulation (Gazebo) clock if true'
    )

    # Launch Gazebo simulation
    gazebo_launch = IncludeLaunchDescription(
        PythonLaunchDescriptionSource([
            PathJoinSubstitution([
                FindPackageShare('gazebo_simulation'),
                'launch',
                'gazebo_simulation.launch.py'
            ])
        ]),
        launch_arguments={
            'use_sim_time': LaunchConfiguration('use_sim_time')
        }.items()
    )

    # Launch Navigation2
    nav2_launch = IncludeLaunchDescription(
        PythonLaunchDescriptionSource([
            PathJoinSubstitution([
                FindPackageShare('nav2_bringup'),
                'launch',
                'navigation_launch.py'
            ])
        ]),
        launch_arguments={
            'use_sim_time': LaunchConfiguration('use_sim_time')
        }.items()
    )

    # Launch voice processing system
    voice_processing_node = Node(
        package='voice_processing',
        executable='voice_recognition',
        name='voice_recognition',
        parameters=[{'use_sim_time': LaunchConfiguration('use_sim_time')}],
        output='screen'
    )

    # Launch NLU processor
    nlu_node = Node(
        package='voice_processing',
        executable='nlu_processor',
        name='nlu_processor',
        parameters=[{'use_sim_time': LaunchConfiguration('use_sim_time')}],
        output='screen'
    )

    # Launch LLM planner
    llm_planner_node = Node(
        package='llm_planning',
        executable='llm_planner',
        name='llm_planner',
        parameters=[{'use_sim_time': LaunchConfiguration('use_sim_time')}],
        output='screen'
    )

    # Launch action execution manager
    action_manager_node = Node(
        package='action_execution',
        executable='action_manager',
        name='action_manager',
        parameters=[{'use_sim_time': LaunchConfiguration('use_sim_time')}],
        output='screen'
    )

    # Launch capstone system integration
    capstone_system_node = Node(
        package='capstone_system',
        executable='system_integration',
        name='capstone_system_integration',
        parameters=[{'use_sim_time': LaunchConfiguration('use_sim_time')}],
        output='screen'
    )

    return LaunchDescription([
        use_sim_time,
        gazebo_launch,
        nav2_launch,
        voice_processing_node,
        nlu_node,
        llm_planner_node,
        action_manager_node,
        capstone_system_node
    ])
```

### Phase 3: Create System Documentation

#### 3.1 Create System Architecture Documentation

Create `capstone_system/docs/system_architecture.md`:

```markdown
# Capstone System Architecture

## Overview

The capstone system integrates all course modules into a unified autonomous humanoid robot system. The architecture follows a modular design with clear interfaces between components.

## Component Diagram

```
┌─────────────────┐    Voice     ┌─────────────────┐
│   Human User   │ ────────────▶ │  Voice          │
│                │   Commands    │  Processing     │
└─────────────────┘               └─────────────────┘
         │                                 │
         │ Natural Language                │ Recognized
         ▼                                 │ Commands
┌─────────────────┐    Parse      ┌─────────────────┐
│   Speech        │ ────────────▶ │  Natural        │
│   Input         │               │  Language       │
│                 │               │  Understanding  │
└─────────────────┘               └─────────────────┘
         │                                 │
         │ Processed                         │ Parsed
         │ Commands                          │ Intent
         ▼                                 ▼
┌─────────────────┐    Plan       ┌─────────────────┐
│   LLM Task      │ ────────────▶ │  Action         │
│   Planner       │               │  Execution      │
└─────────────────┘               │  Manager        │
         │                        └─────────────────┘
         │ Action Sequence                 │
         ▼                                 │ Execute
┌─────────────────┐    Coordinate         ▼
│   System        │ ────────────▶ ┌─────────────────┐
│   Integration   │               │  Robot          │
│   Node          │               │  Controllers    │
└─────────────────┘               └─────────────────┘
         │                                 │
         │ System Status                     │ Robot
         ▼                                 │ Actions
┌─────────────────┐               ┌─────────────────┐
│   Monitoring &  │               │  Hardware       │
│   Feedback      │               │  Interface      │
│   System        │               │                 │
└─────────────────┘               │ ┌─────────────┐ │
         │                        │ │ Navigation  │ │
         │ Status Updates           │ │ (Nav2)      │ │
         ▼                        │ └─────────────┘ │
┌─────────────────┐               │ ┌─────────────┐ │
│   Docusaurus    │               │ │ Perception  │ │
│   Book          │               │ │ (OpenCV)    │ │
└─────────────────┘               │ └─────────────┘ │
                                  │ ┌─────────────┐ │
                                  │ │ Manipulation│ │
                                  │ │ (MoveIt)    │ │
                                  │ └─────────────┘ │
                                  └─────────────────┘
```

## Data Flow

The system follows this data flow pattern:

1. **Input**: Voice commands from user
2. **Processing**: Speech recognition → NLU → LLM planning → Action execution
3. **Output**: Robot actions with feedback to user
4. **Monitoring**: Continuous system status and safety checks

## Safety Architecture

- **Emergency Stop**: Immediate halt on safety violations
- **Timeout Protection**: Automatic system reset after inactivity
- **Obstacle Detection**: Continuous monitoring via laser scanner
- **Mode Management**: Clear state transitions between modes

## Performance Considerations

- **Real-time Response**: 5-second maximum response time
- **Modular Design**: Components can be updated independently
- **Error Recovery**: Graceful degradation and recovery mechanisms
```

### Phase 4: Build and Test the System

#### 4.1 Update setup.py

Create or update `capstone_system/setup.py`:

```python
from setuptools import setup
import os
from glob import glob

package_name = 'capstone_system'

setup(
    name=package_name,
    version='0.1.0',
    packages=[package_name],
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        # Include launch files
        (os.path.join('share', package_name, 'launch'), glob('launch/*.launch.py')),
        # Include documentation
        (os.path.join('share', package_name, 'docs'), glob('docs/*.md')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='Student Name',
    maintainer_email='student@university.edu',
    description='Capstone project integrating all course modules',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'system_integration = capstone_system.system_integration_node:main',
        ],
    },
)
```

#### 4.2 Build the System

```bash
cd ~/ros2_ws
colcon build --packages-select capstone_system
source install/setup.bash
```

### Phase 5: Test the Complete System

#### 5.1 Run Integration Test

```bash
# Terminal 1: Launch the complete system
ros2 launch capstone_system capstone_system.launch.py

# Terminal 2: Send test commands
ros2 topic pub /high_level_commands std_msgs/String "data: 'Navigate to the kitchen'"

# Terminal 3: Monitor system status
ros2 topic echo /capstone_system_status

# Terminal 4: Monitor feedback
ros2 topic echo /capstone_feedback
```

This implementation guide provides the foundation for your capstone project. The system integrates all modules into a cohesive autonomous humanoid robot that can accept voice commands, process them through the VLA pipeline, and execute actions safely.