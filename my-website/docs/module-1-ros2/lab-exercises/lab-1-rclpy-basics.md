---
sidebar_position: 5
---

# Lab Exercise 1: ROS 2 Basics with rclpy

## Objective

In this lab exercise, you will learn the fundamentals of ROS 2 by creating simple publisher and subscriber nodes using Python (rclpy). You will gain hands-on experience with ROS 2 concepts including nodes, topics, messages, and the pub/sub communication pattern.

## Prerequisites

- ROS 2 installed (Humble Hawksbill or Iron Irwini)
- Python 3.8 or higher
- Basic Python programming knowledge
- Terminal/command line proficiency

## Duration

Estimated time: 45-60 minutes

## Lab Setup

### Step 1: Create a ROS 2 Workspace

First, create a workspace for your ROS 2 packages:

```bash
mkdir -p ~/ros2_ws/src
cd ~/ros2_ws
colcon build
source install/setup.bash
```

### Step 2: Create a Package

Create a new package for this lab:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python robot_basics_lab --dependencies rclpy std_msgs geometry_msgs
```

### Step 3: Navigate to the Package

```bash
cd ~/ros2_ws/src/robot_basics_lab/robot_basics_lab
```

## Lab Exercise 1: Simple Publisher

Create a simple publisher node that publishes messages to a topic.

### Step 1: Create the Publisher Script

Create a file called `simple_publisher.py`:

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String


class SimplePublisher(Node):
    def __init__(self):
        super().__init__('simple_publisher')
        self.publisher = self.create_publisher(String, 'chatter', 10)
        timer_period = 0.5  # seconds
        self.timer = self.create_timer(timer_period, self.timer_callback)
        self.i = 0

    def timer_callback(self):
        msg = String()
        msg.data = f'Hello World: {self.i}'
        self.publisher.publish(msg)
        self.get_logger().info(f'Publishing: "{msg.data}"')
        self.i += 1


def main(args=None):
    rclpy.init(args=args)
    simple_publisher = SimplePublisher()

    try:
        rclpy.spin(simple_publisher)
    except KeyboardInterrupt:
        pass
    finally:
        simple_publisher.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

## Lab Exercise 2: Simple Subscriber

Create a subscriber node that listens to messages from the publisher.

### Step 1: Create the Subscriber Script

Create a file called `simple_subscriber.py`:

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String


class SimpleSubscriber(Node):
    def __init__(self):
        super().__init__('simple_subscriber')
        self.subscription = self.create_subscription(
            String,
            'chatter',
            self.listener_callback,
            10)
        self.subscription  # prevent unused variable warning

    def listener_callback(self, msg):
        self.get_logger().info(f'I heard: "{msg.data}"')


def main(args=None):
    rclpy.init(args=args)
    simple_subscriber = SimpleSubscriber()

    try:
        rclpy.spin(simple_subscriber)
    except KeyboardInterrupt:
        pass
    finally:
        simple_subscriber.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

## Lab Exercise 3: Publisher with Custom Data

Now let's create a more complex publisher that sends robot joint data.

### Step 1: Create the Joint Publisher Script

Create a file called `joint_publisher.py`:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import JointState
from std_msgs.msg import Header
import math
import random


class JointPublisher(Node):
    def __init__(self):
        super().__init__('joint_publisher')
        self.publisher = self.create_publisher(JointState, 'joint_states', 10)
        timer_period = 0.1  # seconds (10 Hz)
        self.timer = self.create_timer(timer_period, self.timer_callback)
        self.joint_names = ['hip_joint', 'knee_joint', 'ankle_joint',
                           'shoulder_joint', 'elbow_joint']
        self.i = 0

    def timer_callback(self):
        msg = JointState()
        msg.header = Header()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.name = self.joint_names

        # Generate oscillating joint positions
        positions = []
        for j, name in enumerate(self.joint_names):
            # Create different oscillation patterns for each joint
            pos = math.sin(self.i * 0.1 + j) * 1.0
            positions.append(pos)

        msg.position = positions
        # Set velocities and efforts to zero for simplicity
        msg.velocity = [0.0] * len(self.joint_names)
        msg.effort = [0.0] * len(self.joint_names)

        self.publisher.publish(msg)
        self.get_logger().info(f'Published joint states: {positions}')
        self.i += 1


def main(args=None):
    rclpy.init(args=args)
    joint_publisher = JointPublisher()

    try:
        rclpy.spin(joint_publisher)
    except KeyboardInterrupt:
        pass
    finally:
        joint_publisher.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

## Lab Exercise 4: Service Server and Client

Create a service for controlling robot behavior.

### Step 1: Create the Service Server

Create a file called `robot_control_server.py`:

```python
import rclpy
from rclpy.node import Node
from example_interfaces.srv import SetBool


class RobotControlServer(Node):
    def __init__(self):
        super().__init__('robot_control_server')
        self.srv = self.create_service(
            SetBool,
            'enable_robot',
            self.enable_robot_callback
        )
        self.robot_enabled = False
        self.get_logger().info('Robot Control Server started')

    def enable_robot_callback(self, request, response):
        self.robot_enabled = request.data

        if self.robot_enabled:
            self.get_logger().info('Robot enabled')
            response.success = True
            response.message = 'Robot enabled successfully'
        else:
            self.get_logger().info('Robot disabled')
            response.success = True
            response.message = 'Robot disabled successfully'

        return response


def main(args=None):
    rclpy.init(args=args)
    robot_control_server = RobotControlServer()

    try:
        rclpy.spin(robot_control_server)
    except KeyboardInterrupt:
        pass
    finally:
        robot_control_server.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

### Step 2: Create the Service Client

Create a file called `robot_control_client.py`:

```python
import rclpy
from rclpy.node import Node
from example_interfaces.srv import SetBool


class RobotControlClient(Node):
    def __init__(self):
        super().__init__('robot_control_client')
        self.cli = self.create_client(SetBool, 'enable_robot')

        while not self.cli.wait_for_service(timeout_sec=1.0):
            self.get_logger().info('Service not available, waiting again...')

        self.req = SetBool.Request()

    def send_request(self, enable_robot):
        self.req.data = enable_robot
        self.future = self.cli.call_async(self.req)
        return self.future


def main(args=None):
    rclpy.init(args=args)
    client = RobotControlClient()

    # Enable the robot
    future = client.send_request(True)

    rclpy.spin_until_future_complete(client, future)

    try:
        response = future.result()
        client.get_logger().info(f'Result: {response.success}, {response.message}')
    except Exception as e:
        client.get_logger().error(f'Service call failed: {e}')
    finally:
        client.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
```

## Running the Examples

### Step 1: Make Scripts Executable

Navigate back to the package directory and make the scripts executable:

```bash
cd ~/ros2_ws/src/robot_basics_lab/robot_basics_lab
chmod +x *.py
```

### Step 2: Update setup.py

Edit the `setup.py` file in the package root to include your scripts:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

# Packages
package_name = 'robot_basics_lab'

setup(
    name=package_name,
    version='0.0.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='your_name',
    maintainer_email='your_email@example.com',
    description='Robot basics lab package',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'simple_publisher = robot_basics_lab.simple_publisher:main',
            'simple_subscriber = robot_basics_lab.simple_subscriber:main',
            'joint_publisher = robot_basics_lab.joint_publisher:main',
            'robot_control_server = robot_basics_lab.robot_control_server:main',
            'robot_control_client = robot_basics_lab.robot_control_client:main',
        ],
    },
)
```

### Step 3: Build and Source the Package

```bash
cd ~/ros2_ws
colcon build --packages-select robot_basics_lab
source install/setup.bash
```

### Step 4: Run the Publisher and Subscriber

Open two terminal windows and run:

Terminal 1:
```bash
source ~/ros2_ws/install/setup.bash
ros2 run robot_basics_lab simple_publisher
```

Terminal 2:
```bash
source ~/ros2_ws/install/setup.bash
ros2 run robot_basics_lab simple_subscriber
```

You should see the publisher sending messages and the subscriber receiving them.

### Step 5: Test the Joint Publisher

Run the joint publisher in one terminal and a simple subscriber in another:

Terminal 1:
```bash
source ~/ros2_ws/install/setup.bash
ros2 run robot_basics_lab joint_publisher
```

Terminal 2:
```bash
source ~/ros2_ws/install/setup.bash
ros2 topic echo /joint_states
```

### Step 6: Test the Service

Terminal 1 (server):
```bash
source ~/ros2_ws/install/setup.bash
ros2 run robot_basics_lab robot_control_server
```

Terminal 2 (client):
```bash
source ~/ros2_ws/install/setup.bash
ros2 run robot_basics_lab robot_control_client
```

## Verification Steps

1. Verify that the publisher and subscriber communicate correctly
2. Check that joint positions are published at 10Hz
3. Confirm that the service request is processed successfully
4. Use `ros2 topic list` and `ros2 service list` to see available topics and services
5. Use `ros2 node list` to see running nodes

## Expected Outcome

After completing this lab, you should be able to:

- Create ROS 2 publisher and subscriber nodes
- Understand the pub/sub communication pattern
- Work with different message types (String, JointState)
- Implement service-based communication
- Use ROS 2 command-line tools for debugging

## Troubleshooting Tips

- Make sure your workspace is properly sourced before running nodes
- Check that your Python scripts have proper permissions
- Verify that package names and executable names match in setup.py
- Use `ros2 doctor` to diagnose common issues

## Next Steps

In the next lab, you'll work with actions for long-running tasks and learn about launch files for managing multiple nodes.