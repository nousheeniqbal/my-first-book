---
sidebar_position: 6
---

# Lab Exercise 2: Advanced ROS 2 Communication Patterns

## Objective

In this lab exercise, you will explore advanced ROS 2 communication patterns including actions for long-running tasks, quality of service (QoS) settings, and launch files for managing complex robot systems. You will also learn to work with custom messages and use ROS 2 tools for system introspection.

## Prerequisites

- Completion of Lab Exercise 1: ROS 2 Basics with rclpy
- ROS 2 workspace with robot_basics_lab package
- Understanding of basic ROS 2 concepts (nodes, topics, services)

## Duration

Estimated time: 60-75 minutes

## Lab Setup

### Step 1: Create Additional Directories

First, let's create a new package for this advanced lab:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python advanced_robot_lab --dependencies rclpy std_msgs geometry_msgs sensor_msgs action_msgs example_interfaces
```

### Step 2: Navigate to the Package

```bash
cd ~/ros2_ws/src/advanced_robot_lab/advanced_robot_lab
```

## Lab Exercise 1: Creating an Action Server

Actions are used for long-running tasks that provide feedback and can be canceled. Let's create an action for humanoid walking.

### Step 1: Define the Action

First, we need to create an action definition file. Create a directory for action files:

```bash
mkdir -p ~/ros2_ws/src/advanced_robot_lab/action
```

Create a file called `Walk.action` in the action directory:

```
# Define the goal for the walking action
float32 step_count
float32 step_size
---
# Define the result of the walking action
bool success
string message
int32 steps_completed
---
# Define the feedback during the walking action
float32 current_step
float32 progress_percentage
string status
```

### Step 2: Update package.xml

Edit the `package.xml` file to include the action_msgs dependency:

```xml
<?xml version="1.0"?>
<?xml-model href="http://download.ros.org/schema/package_format3.xsd" schematypens="http://www.w3.org/2001/XMLSchema"?>
<package format="3">
  <name>advanced_robot_lab</name>
  <version>0.0.0</version>
  <description>Advanced ROS 2 communication patterns lab</description>
  <maintainer email="your_email@example.com">Your Name</maintainer>
  <license>Apache License 2.0</license>

  <buildtool_depend>ament_python</buildtool_depend>

  <depend>rclpy</depend>
  <depend>std_msgs</depend>
  <depend>geometry_msgs</depend>
  <depend>sensor_msgs</depend>
  <depend>example_interfaces</depend>
  <depend>action_msgs</depend>

  <test_depend>ament_copyright</test_depend>
  <test_depend>ament_flake8</test_depend>
  <test_depend>ament_pep257</test_depend>
  <test_depend>python3-pytest</test_depend>

  <export>
    <build_type>ament_python</build_type>
  </export>
</package>
```

### Step 3: Create the Action Server

Create a file called `walking_action_server.py`:

```python
import time
import rclpy
from rclpy.action import ActionServer, CancelResponse
from rclpy.node import Node
from rclpy.qos import QoSProfile

# We'll use the example_interfaces.action.Fibonacci as a placeholder
# In a real implementation, you would generate the action from the .action file
from example_interfaces.action import Fibonacci


class WalkingActionServer(Node):
    def __init__(self):
        super().__init__('walking_action_server')
        self._action_server = ActionServer(
            self,
            Fibonacci,  # Replace with your custom action type
            'walk_forward',
            self.execute_callback,
            cancel_callback=self.cancel_callback
        )
        self.get_logger().info('Walking Action Server started')

    def cancel_callback(self, goal_handle):
        self.get_logger().info('Received cancel request')
        return CancelResponse.ACCEPT

    def execute_callback(self, goal_handle):
        self.get_logger().info('Executing walking action...')

        # Simulate walking steps
        feedback_msg = Fibonacci.Feedback()
        feedback_msg.sequence = [0, 1]  # Using Fibonacci sequence as placeholder

        for i in range(1, 10):  # Simulate 10 walking steps
            if goal_handle.is_cancel_requested:
                goal_handle.canceled()
                self.get_logger().info('Walking action canceled')
                return Fibonacci.Result(sequence=feedback_msg.sequence)

            # Publish feedback
            feedback_msg.sequence.append(feedback_msg.sequence[-1] + feedback_msg.sequence[-2])
            goal_handle.publish_feedback(feedback_msg)

            self.get_logger().info(f'Walking step {i}/10, feedback: {feedback_msg.sequence[-1]}')

            # Simulate walking time
            time.sleep(0.5)

        goal_handle.succeed()
        result = Fibonacci.Result()
        result.sequence = feedback_msg.sequence

        self.get_logger().info('Walking action completed successfully')
        return result


def main(args=None):
    rclpy.init(args=args)
    walking_action_server = WalkingActionServer()

    try:
        rclpy.spin(walking_action_server)
    except KeyboardInterrupt:
        pass
    finally:
        walking_action_server.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

### Step 4: Create the Action Client

Create a file called `walking_action_client.py`:

```python
import time
import rclpy
from rclpy.action import ActionClient
from rclpy.node import Node

from example_interfaces.action import Fibonacci  # Using Fibonacci as placeholder


class WalkingActionClient(Node):
    def __init__(self):
        super().__init__('walking_action_client')
        self._action_client = ActionClient(self, Fibonacci, 'walk_forward')

    def send_goal(self, order=10):
        goal_msg = Fibonacci.Goal()
        goal_msg.order = order

        self.get_logger().info('Waiting for action server...')
        self._action_client.wait_for_server()

        self.get_logger().info('Sending walking goal...')
        send_goal_future = self._action_client.send_goal_async(
            goal_msg,
            feedback_callback=self.feedback_callback
        )

        send_goal_future.add_done_callback(self.goal_response_callback)

    def goal_response_callback(self, future):
        goal_handle = future.result()
        if not goal_handle.accepted:
            self.get_logger().info('Goal rejected')
            return

        self.get_logger().info('Goal accepted')
        get_result_future = goal_handle.get_result_async()
        get_result_future.add_done_callback(self.get_result_callback)

    def feedback_callback(self, feedback_msg):
        feedback = feedback_msg.feedback
        self.get_logger().info(f'Received feedback: {feedback.sequence[-1] if feedback.sequence else 0}')

    def get_result_callback(self, future):
        result = future.result().result
        self.get_logger().info(f'Result: {result.sequence}')
        rclpy.shutdown()


def main(args=None):
    rclpy.init(args=args)
    action_client = WalkingActionClient()

    action_client.send_goal(10)

    try:
        rclpy.spin(action_client)
    except KeyboardInterrupt:
        pass
    finally:
        action_client.destroy_node()


if __name__ == '__main__':
    main()
```

## Lab Exercise 2: Quality of Service (QoS) Settings

QoS settings allow you to fine-tune communication behavior. Let's create examples with different QoS profiles.

### Step 1: Create QoS Publisher

Create a file called `qos_publisher.py`:

```python
import rclpy
from rclpy.node import Node
from rclpy.qos import QoSProfile, ReliabilityPolicy, DurabilityPolicy, HistoryPolicy
from std_msgs.msg import String


class QoSPublisher(Node):
    def __init__(self):
        super().__init__('qos_publisher')

        # Create different QoS profiles
        # For sensor data (real-time, lose some data is OK)
        sensor_qos = QoSProfile(
            depth=5,
            reliability=ReliabilityPolicy.BEST_EFFORT,
            durability=DurabilityPolicy.VOLATILE,
            history=HistoryPolicy.KEEP_LAST
        )

        # For critical control commands (must be delivered)
        control_qos = QoSProfile(
            depth=1,
            reliability=ReliabilityPolicy.RELIABLE,
            durability=DurabilityPolicy.VOLATILE,
            history=HistoryPolicy.KEEP_LAST
        )

        # For configuration data (keep last value)
        config_qos = QoSProfile(
            depth=1,
            reliability=ReliabilityPolicy.RELIABLE,
            durability=DurabilityPolicy.TRANSIENT_LOCAL,
            history=HistoryPolicy.KEEP_LAST
        )

        # Publishers with different QoS
        self.sensor_pub = self.create_publisher(String, 'sensor_data', sensor_qos)
        self.control_pub = self.create_publisher(String, 'control_commands', control_qos)
        self.config_pub = self.create_publisher(String, 'configuration', config_qos)

        # Timer to publish data
        self.timer = self.create_timer(0.5, self.publish_data)
        self.counter = 0

    def publish_data(self):
        # Publish sensor data (best effort)
        sensor_msg = String()
        sensor_msg.data = f'Sensor data {self.counter}'
        self.sensor_pub.publish(sensor_msg)

        # Publish control command (reliable)
        control_msg = String()
        control_msg.data = f'Control command {self.counter}'
        self.control_pub.publish(control_msg)

        # Publish configuration (transient local)
        config_msg = String()
        config_msg.data = f'Config value {self.counter}'
        self.config_pub.publish(config_msg)

        self.get_logger().info(f'Published: sensor={sensor_msg.data}, control={control_msg.data}, config={config_msg.data}')
        self.counter += 1


def main(args=None):
    rclpy.init(args=args)
    qos_publisher = QoSPublisher()

    try:
        rclpy.spin(qos_publisher)
    except KeyboardInterrupt:
        pass
    finally:
        qos_publisher.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

### Step 2: Create QoS Subscriber

Create a file called `qos_subscriber.py`:

```python
import rclpy
from rclpy.node import Node
from rclpy.qos import QoSProfile, ReliabilityPolicy, DurabilityPolicy, HistoryPolicy
from std_msgs.msg import String


class QoSSubscriber(Node):
    def __init__(self):
        super().__init__('qos_subscriber')

        # Use matching QoS profiles for subscribers
        sensor_qos = QoSProfile(
            depth=5,
            reliability=ReliabilityPolicy.BEST_EFFORT,
            durability=DurabilityPolicy.VOLATILE,
            history=HistoryPolicy.KEEP_LAST
        )

        control_qos = QoSProfile(
            depth=1,
            reliability=ReliabilityPolicy.RELIABLE,
            durability=DurabilityPolicy.VOLATILE,
            history=HistoryPolicy.KEEP_LAST
        )

        config_qos = QoSProfile(
            depth=1,
            reliability=ReliabilityPolicy.RELIABLE,
            durability=DurabilityPolicy.TRANSIENT_LOCAL,
            history=HistoryPolicy.KEEP_LAST
        )

        # Subscribers with matching QoS
        self.sensor_sub = self.create_subscription(
            String,
            'sensor_data',
            self.sensor_callback,
            sensor_qos
        )

        self.control_sub = self.create_subscription(
            String,
            'control_commands',
            self.control_callback,
            control_qos
        )

        self.config_sub = self.create_subscription(
            String,
            'configuration',
            self.config_callback,
            config_qos
        )

        self.get_logger().info('QoS Subscriber started')

    def sensor_callback(self, msg):
        self.get_logger().info(f'Received sensor data: {msg.data}')

    def control_callback(self, msg):
        self.get_logger().info(f'Received control command: {msg.data}')

    def config_callback(self, msg):
        self.get_logger().info(f'Received configuration: {msg.data}')


def main(args=None):
    rclpy.init(args=args)
    qos_subscriber = QoSSubscriber()

    try:
        rclpy.spin(qos_subscriber)
    except KeyboardInterrupt:
        pass
    finally:
        qos_subscriber.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

## Lab Exercise 3: Launch Files

Launch files allow you to start multiple nodes with a single command. Let's create launch files for our robot system.

### Step 1: Create Launch Directory

```bash
mkdir -p ~/ros2_ws/src/advanced_robot_lab/launch
```

### Step 2: Create a Launch File

Create a file called `robot_system.launch.py` in the launch directory:

```python
from launch import LaunchDescription
from launch_ros.actions import Node
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from ament_index_python.packages import get_package_share_directory
import os


def generate_launch_description():
    return LaunchDescription([
        # Declare launch arguments
        DeclareLaunchArgument(
            'use_sim_time',
            default_value='false',
            description='Use simulation (Gazebo) clock if true'
        ),

        # QoS publisher node
        Node(
            package='advanced_robot_lab',
            executable='qos_publisher',
            name='qos_publisher',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),

        # QoS subscriber node
        Node(
            package='advanced_robot_lab',
            executable='qos_subscriber',
            name='qos_subscriber',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),

        # Walking action server
        Node(
            package='advanced_robot_lab',
            executable='walking_action_server',
            name='walking_action_server',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),
    ])
```

## Lab Exercise 4: Using ROS 2 Tools

Let's explore various ROS 2 command-line tools for system introspection.

### Step 1: Create a Node Information Publisher

Create a file called `system_monitor.py`:

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from sensor_msgs.msg import JointState
from geometry_msgs.msg import Twist
import math


class SystemMonitor(Node):
    def __init__(self):
        super().__init__('system_monitor')

        # Publishers for different message types
        self.status_pub = self.create_publisher(String, 'system_status', 10)
        self.joint_pub = self.create_publisher(JointState, 'robot_joints', 10)
        self.cmd_pub = self.create_publisher(Twist, 'cmd_vel', 10)

        # Timer to publish data
        self.timer = self.create_timer(1.0, self.publish_system_info)
        self.counter = 0

    def publish_system_info(self):
        # Publish system status
        status_msg = String()
        status_msg.data = f'System operational - cycle {self.counter}'
        self.status_pub.publish(status_msg)

        # Publish joint states
        joint_msg = JointState()
        joint_msg.name = ['joint1', 'joint2', 'joint3']
        joint_msg.position = [
            math.sin(self.counter * 0.1),
            math.cos(self.counter * 0.1),
            math.sin(self.counter * 0.2)
        ]
        joint_msg.velocity = [0.0, 0.0, 0.0]
        joint_msg.effort = [0.0, 0.0, 0.0]
        self.joint_pub.publish(joint_msg)

        # Publish velocity command
        cmd_msg = Twist()
        cmd_msg.linear.x = 0.5  # Move forward
        cmd_msg.angular.z = 0.1  # Slight turn
        self.cmd_pub.publish(cmd_msg)

        self.get_logger().info(f'Published system info - cycle {self.counter}')
        self.counter += 1


def main(args=None):
    rclpy.init(args=args)
    system_monitor = SystemMonitor()

    try:
        rclpy.spin(system_monitor)
    except KeyboardInterrupt:
        pass
    finally:
        system_monitor.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

## Running the Examples

### Step 1: Update setup.py

Edit the `setup.py` file in the package root:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

package_name = 'advanced_robot_lab'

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
    description='Advanced ROS 2 communication patterns lab',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'walking_action_server = advanced_robot_lab.walking_action_server:main',
            'walking_action_client = advanced_robot_lab.walking_action_client:main',
            'qos_publisher = advanced_robot_lab.qos_publisher:main',
            'qos_subscriber = advanced_robot_lab.qos_subscriber:main',
            'system_monitor = advanced_robot_lab.system_monitor:main',
        ],
    },
)
```

### Step 2: Build the Package

```bash
cd ~/ros2_ws
colcon build --packages-select advanced_robot_lab
source install/setup.bash
```

### Step 3: Test Different Communication Patterns

Open multiple terminals and run:

Terminal 1 (QoS publisher and subscriber):
```bash
source ~/ros2_ws/install/setup.bash
ros2 run advanced_robot_lab qos_publisher
```

Terminal 2 (QoS subscriber):
```bash
source ~/ros2_ws/install/setup.bash
ros2 run advanced_robot_lab qos_subscriber
```

### Step 4: Test Actions

Terminal 1 (Action server):
```bash
source ~/ros2_ws/install/setup.bash
ros2 run advanced_robot_lab walking_action_server
```

Terminal 2 (Action client):
```bash
source ~/ros2_ws/install/setup.bash
ros2 run advanced_robot_lab walking_action_client
```

### Step 5: Use ROS 2 Tools for System Inspection

Run the system monitor:
```bash
source ~/ros2_ws/install/setup.bash
ros2 run advanced_robot_lab system_monitor
```

Then use these tools in separate terminals:

Check available topics:
```bash
ros2 topic list
```

Check topic types:
```bash
ros2 topic list -t
```

Echo a topic:
```bash
ros2 topic echo /system_status
```

Check available services:
```bash
ros2 service list
```

Check available actions:
```bash
ros2 action list
```

Check available nodes:
```bash
ros2 node list
```

### Step 6: Run with Launch File

```bash
source ~/ros2_ws/install/setup.bash
ros2 launch advanced_robot_lab robot_system.launch.py
```

## Verification Steps

1. Verify that action server and client communicate properly
2. Check that QoS settings work as expected (reliable vs best-effort)
3. Confirm that launch file starts all specified nodes
4. Use `ros2 doctor` to check system health
5. Verify that system monitor publishes different message types

## Expected Outcome

After completing this lab, you should be able to:

- Implement action servers and clients for long-running tasks
- Configure Quality of Service settings for different communication needs
- Create and use launch files to manage complex systems
- Use ROS 2 command-line tools for system inspection
- Understand when to use different communication patterns

## Troubleshooting Tips

- Make sure action files are properly defined and built if using custom actions
- Check that QoS profiles match between publishers and subscribers
- Verify launch file paths and executable names
- Use `ros2 doctor` to diagnose communication issues
- Check that all dependencies are properly declared in package.xml

## Next Steps

In the next lab, you'll work with URDF models and Gazebo simulation to create a complete humanoid robot system.