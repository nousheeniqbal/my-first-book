---
sidebar_position: 3
---

# Chapter 1: ROS 2 Architecture Fundamentals

## Concept Overview

ROS 2 (Robot Operating System 2) is not an actual operating system but rather a flexible framework for writing robotic software. It provides a collection of libraries, tools, and conventions that facilitate the development of complex robotic systems by handling communication, hardware abstraction, device drivers, and package management.

### Core Architecture Components

ROS 2 follows a distributed architecture where multiple processes (nodes) communicate with each other through a publish-subscribe messaging model. The key architectural components include:

1. **Nodes**: Processes that perform computation. Nodes are organized into packages for code and resource management.
2. **Topics**: Named buses over which nodes exchange messages.
3. **Messages**: ROS data types used when publishing or subscribing to a topic.
4. **Services**: Synchronous request/response communication between nodes.
5. **Actions**: Asynchronous request/goal-based communication with feedback and status updates.
6. **Parameters**: Configuration values that nodes can share and modify at runtime.
7. **Launch files**: XML or Python files that start multiple nodes with specific configurations.

### Communication Patterns

ROS 2 supports multiple communication patterns to suit different robotic applications:

- **Publish/Subscribe (Topics)**: Many-to-many, asynchronous communication ideal for sensor data and status updates
- **Request/Response (Services)**: One-to-one, synchronous communication for actions that require immediate responses
- **Goal/Feedback/Result (Actions)**: One-to-one, asynchronous communication for long-running tasks with intermediate feedback

### Architecture Diagram

```
┌─────────────────┐    Publish    ┌─────────────────┐
│   Sensor Node   │ ────────────▶ │   Topic Bus     │
│                 │               │   (Lidar Data)  │
└─────────────────┘               └─────────────────┘
                                        │
                                        │ Subscribe
                                        ▼
                              ┌─────────────────┐
                              │  Processing     │
                              │    Node         │
                              └─────────────────┘
                                        │
                                        │ Service Call
                                        ▼
                              ┌─────────────────┐
                              │   Control       │
                              │     Node        │
                              └─────────────────┘
                                        │
                                        │ Action Goal
                                        ▼
                              ┌─────────────────┐
                              │   Hardware      │
                              │   Interface     │
                              │     Node        │
                              └─────────────────┘
```

### DDS Middleware

ROS 2 uses Data Distribution Service (DDS) as its middleware. DDS provides:
- Reliable message delivery
- Quality of Service (QoS) policies
- Language and platform independence
- Real-time performance guarantees

## Code Snippets

### Basic Node Structure

Here's a minimal ROS 2 node structure in Python:

```python
import rclpy
from rclpy.node import Node

class MinimalNode(Node):
    def __init__(self):
        super().__init__('minimal_node')
        self.get_logger().info('Hello from minimal node!')

def main(args=None):
    rclpy.init(args=args)
    node = MinimalNode()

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

### Publisher Example

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String

class MinimalPublisher(Node):
    def __init__(self):
        super().__init__('minimal_publisher')
        self.publisher_ = self.create_publisher(String, 'topic', 10)
        timer_period = 0.5  # seconds
        self.timer = self.create_timer(timer_period, self.timer_callback)
        self.i = 0

    def timer_callback(self):
        msg = String()
        msg.data = f'Hello World: {self.i}'
        self.publisher_.publish(msg)
        self.get_logger().info(f'Publishing: "{msg.data}"')
        self.i += 1

def main(args=None):
    rclpy.init(args=args)
    minimal_publisher = MinimalPublisher()

    try:
        rclpy.spin(minimal_publisher)
    except KeyboardInterrupt:
        pass
    finally:
        minimal_publisher.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### Subscriber Example

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String

class MinimalSubscriber(Node):
    def __init__(self):
        super().__init__('minimal_subscriber')
        self.subscription = self.create_subscription(
            String,
            'topic',
            self.listener_callback,
            10)
        self.subscription  # prevent unused variable warning

    def listener_callback(self, msg):
        self.get_logger().info(f'I heard: "{msg.data}"')

def main(args=None):
    rclpy.init(args=args)
    minimal_subscriber = MinimalSubscriber()

    try:
        rclpy.spin(minimal_subscriber)
    except KeyboardInterrupt:
        pass
    finally:
        minimal_subscriber.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Instructions

### Lab 1.1: Setting up Your ROS 2 Environment

#### Objective
Set up your development environment and run your first ROS 2 nodes.

#### Prerequisites
- ROS 2 Humble Hawksbill installed
- Python 3.8+ with pip
- Git for version control

#### Steps

1. **Verify ROS 2 Installation**
   ```bash
   # Source ROS 2 environment
   source /opt/ros/humble/setup.bash  # Adjust for your ROS 2 version

   # Check if ROS 2 is properly installed
   ros2 --version
   ```

2. **Create a Workspace**
   ```bash
   # Create workspace directory
   mkdir -p ~/ros2_ws/src
   cd ~/ros2_ws

   # Source ROS 2 environment
   source /opt/ros/humble/setup.bash
   ```

3. **Build the Workspace**
   ```bash
   # Build the workspace (even if empty)
   colcon build --packages-select
   ```

4. **Source the Workspace**
   ```bash
   # Source the local setup
   source install/local_setup.bash
   ```

5. **Run Basic ROS 2 Commands**
   ```bash
   # List available ROS 2 commands
   ros2

   # List available topics (should be empty initially)
   ros2 topic list

   # List available services
   ros2 service list
   ```

### Lab 1.2: Running Publisher and Subscriber Nodes

#### Objective
Run the publisher and subscriber nodes to observe ROS 2 communication.

#### Steps

1. **Create Python Files**
   Create two files in your workspace:
   - `publisher.py` with the publisher code from above
   - `subscriber.py` with the subscriber code from above

2. **Run the Publisher**
   ```bash
   # Terminal 1: Run the publisher
   python3 publisher.py
   ```

3. **Run the Subscriber**
   ```bash
   # Terminal 2: Run the subscriber
   python3 subscriber.py
   ```

4. **Observe Communication**
   - The publisher should output messages every 0.5 seconds
   - The subscriber should receive and display these messages
   - Use `ros2 topic list` and `ros2 topic echo /topic` in another terminal to verify

#### Expected Results
- Publisher node outputs "Publishing: 'Hello World: X'" messages
- Subscriber node outputs "I heard: 'Hello World: X'" messages
- Communication occurs successfully between nodes

#### Troubleshooting
- If nodes can't communicate, ensure both terminals have the ROS 2 environment sourced
- Check that the topic names match between publisher and subscriber
- Verify network configuration if running nodes on different machines

## Key Takeaways

- ROS 2 provides a distributed architecture for robotic systems
- Nodes communicate through topics (publish/subscribe), services (request/response), and actions (goal/feedback/result)
- The DDS middleware ensures reliable communication with configurable QoS policies
- Understanding the basic node structure is essential for all ROS 2 development
- Proper environment setup is crucial for ROS 2 development

In the next chapter, we'll dive deeper into node development and communication patterns, building on these foundational concepts.