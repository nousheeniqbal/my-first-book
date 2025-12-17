---
sidebar_position: 3
---

# Chapter 2: ROS 2 Communication Patterns

This chapter explores the various communication patterns available in ROS 2 and how to implement them in Python using the rclpy library. These patterns form the backbone of robot communication systems, especially in humanoid robotics where multiple sensors and actuators need to coordinate effectively.

## Publisher-Subscriber Pattern

The publisher-subscriber pattern is the most common communication pattern in ROS 2. It enables asynchronous communication between nodes through topics.

### Creating a Publisher Node

Let's create a publisher node that simulates sensor data from a humanoid robot:

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Float32
from sensor_msgs.msg import JointState
import random

class RobotSensorPublisher(Node):
    def __init__(self):
        super().__init__('robot_sensor_publisher')

        # Publisher for joint states
        self.joint_pub = self.create_publisher(JointState, 'joint_states', 10)

        # Publisher for system status
        self.status_pub = self.create_publisher(String, 'robot_status', 10)

        # Timer to publish data at regular intervals
        self.timer = self.create_timer(0.1, self.publish_sensor_data)  # 10 Hz

        self.get_logger().info('Robot Sensor Publisher has been started')

    def publish_sensor_data(self):
        # Create and publish joint state message
        joint_msg = JointState()
        joint_msg.header.stamp = self.get_clock().now().to_msg()
        joint_msg.name = ['hip_joint', 'knee_joint', 'ankle_joint',
                         'shoulder_joint', 'elbow_joint', 'wrist_joint']

        # Simulate joint positions (in radians)
        joint_msg.position = [random.uniform(-1.5, 1.5) for _ in range(6)]
        joint_msg.velocity = [random.uniform(-0.5, 0.5) for _ in range(6)]
        joint_msg.effort = [random.uniform(-10.0, 10.0) for _ in range(6)]

        self.joint_pub.publish(joint_msg)

        # Publish robot status
        status_msg = String()
        status_msg.data = f"Operating normally - {self.get_clock().now().nanoseconds}"
        self.status_pub.publish(status_msg)

def main(args=None):
    rclpy.init(args=args)
    node = RobotSensorPublisher()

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

### Creating a Subscriber Node

Now, let's create a subscriber node that receives and processes the sensor data:

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from sensor_msgs.msg import JointState

class RobotDataSubscriber(Node):
    def __init__(self):
        super().__init__('robot_data_subscriber')

        # Subscriber for joint states
        self.joint_sub = self.create_subscription(
            JointState,
            'joint_states',
            self.joint_callback,
            10
        )

        # Subscriber for robot status
        self.status_sub = self.create_subscription(
            String,
            'robot_status',
            self.status_callback,
            10
        )

        self.get_logger().info('Robot Data Subscriber has been started')

    def joint_callback(self, msg):
        self.get_logger().info(f'Received joint data: {len(msg.name)} joints')

        # Process joint data (example: check for joint limits)
        for i, (name, pos) in enumerate(zip(msg.name, msg.position)):
            if abs(pos) > 1.4:
                self.get_logger().warn(f'Joint {name} approaching limit: {pos:.2f} rad')

    def status_callback(self, msg):
        self.get_logger().info(f'Robot status: {msg.data}')

def main(args=None):
    rclpy.init(args=args)
    node = RobotDataSubscriber()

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

## Service Pattern

The service pattern provides synchronous request-response communication, which is useful for configuration and control tasks.

### Creating a Service Server

Here's an example of a service server for robot configuration:

```python
import rclpy
from rclpy.node import Node
from example_interfaces.srv import SetBool

class RobotConfigService(Node):
    def __init__(self):
        super().__init__('robot_config_service')

        # Service to enable/disable robot
        self.srv = self.create_service(
            SetBool,
            'enable_robot',
            self.enable_robot_callback
        )

        self.robot_enabled = False
        self.get_logger().info('Robot Config Service has been started')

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
    node = RobotConfigService()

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

### Creating a Service Client

And here's how to create a client that calls the service:

```python
import rclpy
from rclpy.node import Node
from example_interfaces.srv import SetBool

class RobotConfigClient(Node):
    def __init__(self):
        super().__init__('robot_config_client')
        self.cli = self.create_client(SetBool, 'enable_robot')

        while not self.cli.wait_for_service(timeout_sec=1.0):
            self.get_logger().info('Service not available, waiting again...')

        self.req = SetBool.Request()

    def send_request(self, enable):
        self.req.data = enable
        self.future = self.cli.call_async(self.req)
        return self.future

def main(args=None):
    rclpy.init(args=args)
    client = RobotConfigClient()

    # Enable robot
    future = client.send_request(True)

    rclpy.spin_until_future_complete(client, future)

    try:
        response = future.result()
        client.get_logger().info(f'Response: {response.success}, {response.message}')
    except Exception as e:
        client.get_logger().error(f'Service call failed: {e}')
    finally:
        client.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Action Pattern

Actions are used for long-running tasks that provide feedback and can be canceled. They're perfect for humanoid robot navigation and manipulation tasks.

### Creating an Action Server

Here's an example of an action server for humanoid walking:

```python
import rclpy
from rclpy.action import ActionServer, CancelResponse
from rclpy.node import Node
from rclpy.callback_groups import ReentrantCallbackGroup
from rclpy.executors import MultiThreadedExecutor

from builtin_interfaces.msg import Duration
from rcl_interfaces.action import TestGoal

class HumanoidWalkActionServer(Node):
    def __init__(self):
        super().__init__('humanoid_walk_action_server')

        # Using reentrant callback group to handle multiple requests
        callback_group = ReentrantCallbackGroup()

        self._action_server = ActionServer(
            self,
            TestGoal,  # Replace with custom action type in real implementation
            'walk_forward',
            self.execute_callback,
            callback_group=callback_group,
            cancel_callback=self.cancel_callback
        )

        self.get_logger().info('Humanoid Walk Action Server has been started')

    def cancel_callback(self, goal_handle):
        self.get_logger().info('Received cancel request')
        return CancelResponse.ACCEPT

    def execute_callback(self, goal_handle):
        self.get_logger().info('Executing walk forward action...')

        # In a real implementation, this would control the robot's walking
        # For this example, we'll simulate the walking process
        feedback_msg = TestGoal.Feedback()

        for i in range(100):
            if goal_handle.is_cancel_requested:
                goal_handle.canceled()
                self.get_logger().info('Walk forward action canceled')
                return TestGoal.Result()

            # Publish feedback
            feedback_msg.period = Duration(sec=0, nanosec=i * 10000000)  # 10ms increments
            goal_handle.publish_feedback(feedback_msg)

            # Simulate walking step
            self.get_logger().info(f'Walking step {i+1}/100')

            # Sleep to simulate walking time (in a real robot, this would be actual movement)
            from time import sleep
            sleep(0.05)

        goal_handle.succeed()
        result = TestGoal.Result()
        result.result = True

        self.get_logger().info('Walk forward action completed successfully')
        return result

def main(args=None):
    rclpy.init(args=args)

    node = HumanoidWalkActionServer()

    executor = MultiThreadedExecutor()
    executor.add_node(node)

    try:
        executor.spin()
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Quality of Service (QoS) Settings

QoS settings allow you to fine-tune communication behavior for different use cases:

```python
from rclpy.qos import QoSProfile, ReliabilityPolicy, DurabilityPolicy, HistoryPolicy

# For sensor data (real-time, lose some data is OK)
sensor_qos = QoSProfile(
    depth=10,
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

# Example usage in publisher
publisher = self.create_publisher(JointState, 'joint_commands', control_qos)
```

## Launch Files

Launch files allow you to start multiple nodes with a single command:

```xml
<launch>
  <!-- Robot sensor publisher -->
  <node pkg="robot_bringup" exec="sensor_publisher" name="robot_sensor_publisher" output="screen">
    <param name="publish_rate" value="50.0"/>
  </node>

  <!-- Robot data processor -->
  <node pkg="robot_bringup" exec="data_processor" name="robot_data_processor" output="screen">
    <param name="processing_rate" value="30.0"/>
  </node>

  <!-- Robot configuration service -->
  <node pkg="robot_bringup" exec="config_service" name="robot_config_service" output="screen"/>
</launch>
```

## Summary

In this chapter, you've learned about the three main communication patterns in ROS 2:

- **Publisher-Subscriber**: For asynchronous, decoupled communication
- **Service-Client**: For synchronous request-response communication
- **Action-Server-Client**: For long-running tasks with feedback and cancellation

You've also learned about QoS settings and launch files, which are essential for creating robust robot systems. These patterns form the foundation of communication in humanoid robotics, enabling different components to work together effectively.

In the next chapter, we'll apply these concepts to practical humanoid robotics applications.