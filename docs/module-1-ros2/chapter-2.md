---
sidebar_position: 4
---

# Chapter 2: Node Development and Communication

## Concept Overview

In this chapter, we'll explore advanced node development techniques and the various communication patterns available in ROS 2. Building on the fundamentals from Chapter 1, we'll implement more complex communication patterns including services and actions, which are essential for sophisticated robotic systems.

### Communication Patterns in Depth

ROS 2 provides several communication patterns, each suited for different use cases:

1. **Topics (Publish/Subscribe)**: Asynchronous, many-to-many communication ideal for sensor data and status updates
2. **Services (Request/Response)**: Synchronous, one-to-one communication for operations requiring immediate responses
3. **Actions (Goal/Feedback/Result)**: Asynchronous, one-to-one communication for long-running tasks with intermediate feedback

### Quality of Service (QoS) Settings

QoS settings allow you to fine-tune communication behavior for different requirements:
- **Reliability**: Best effort vs. reliable delivery
- **Durability**: Volatile vs. transient local (for late-joining subscribers)
- **History**: Keep last N messages vs. keep all messages
- **Deadline**: Maximum time between messages
- **Liveliness**: How to determine if a publisher is active

### Architecture Diagram

```
┌─────────────────┐              ┌─────────────────┐
│   Sensor Node   │              │   Service Node  │
│                 │              │                 │
│ ┌─────────────┐ │              │ ┌─────────────┐ │
│ │ Publisher   │ │              │ │ Server      │ │
│ │ (Topics)    │ │              │ │ (Services)  │ │
│ └─────────────┘ │              │ └─────────────┘ │
└─────────────────┘              └─────────────────┘
        │                                 │
        │ Sensor Data                     │ Service Requests
        ▼                                 ▼
┌─────────────────┐              ┌─────────────────┐
│   Topic Bus     │              │   Service Bus   │
│                 │              │                 │
└─────────────────┘              └─────────────────┘
        │                                 │
        │ Subscriptions                   │ Responses
        ▼                                 ▼
┌─────────────────┐              ┌─────────────────┐
│ Processing Node │              │ Client Node     │
│                 │              │                 │
│ ┌─────────────┐ │              │ ┌─────────────┐ │
│ │ Subscriber  │ │              │ │ Requestor   │ │
│ │ (Topics)    │ │              │ │ (Services)  │ │
│ └─────────────┘ │              │ └─────────────┘ │
└─────────────────┘              └─────────────────┘
```

## Code Snippets

### Service Server Example

```python
import rclpy
from rclpy.node import Node
from example_interfaces.srv import AddTwoInts

class MinimalService(Node):
    def __init__(self):
        super().__init__('minimal_service')
        self.srv = self.create_service(AddTwoInts, 'add_two_ints', self.add_two_ints_callback)

    def add_two_ints_callback(self, request, response):
        response.sum = request.a + request.b
        self.get_logger().info(f'Incoming request\na: {request.a}, b: {request.b}\n')
        return response

def main(args=None):
    rclpy.init(args=args)
    minimal_service = MinimalService()

    try:
        rclpy.spin(minimal_service)
    except KeyboardInterrupt:
        pass
    finally:
        minimal_service.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### Service Client Example

```python
import sys
import rclpy
from rclpy.node import Node
from example_interfaces.srv import AddTwoInts

class MinimalClient(Node):
    def __init__(self):
        super().__init__('minimal_client')
        self.cli = self.create_client(AddTwoInts, 'add_two_ints')
        while not self.cli.wait_for_service(timeout_sec=1.0):
            self.get_logger().info('Service not available, waiting again...')
        self.req = AddTwoInts.Request()

    def send_request(self, a, b):
        self.req.a = a
        self.req.b = b
        self.future = self.cli.call_async(self.req)
        rclpy.spin_until_future_complete(self, self.future)
        return self.future.result()

def main(args=None):
    rclpy.init(args=args)
    minimal_client = MinimalClient()

    try:
        response = minimal_client.send_request(int(sys.argv[1]), int(sys.argv[2]))
        minimal_client.get_logger().info(f'Result of add_two_ints: {response.sum}')
    except Exception as e:
        minimal_client.get_logger().error(f'Service call failed: {e}')
    finally:
        minimal_client.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### Action Server Example

```python
import time
import rclpy
from rclpy.action import ActionServer
from rclpy.node import Node
from example_interfaces.action import Fibonacci

class FibonacciActionServer(Node):
    def __init__(self):
        super().__init__('fibonacci_action_server')
        self._action_server = ActionServer(
            self,
            Fibonacci,
            'fibonacci',
            self.execute_callback)

    def execute_callback(self, goal_handle):
        self.get_logger().info('Executing goal...')

        feedback_msg = Fibonacci.Feedback()
        feedback_msg.sequence = [0, 1]

        for i in range(1, goal_handle.request.order):
            if goal_handle.is_cancel_requested:
                goal_handle.canceled()
                self.get_logger().info('Goal canceled')
                return Fibonacci.Result()

            feedback_msg.sequence.append(
                feedback_msg.sequence[i] + feedback_msg.sequence[i-1])

            goal_handle.publish_feedback(feedback_msg)
            time.sleep(1)

        goal_handle.succeed()
        result = Fibonacci.Result()
        result.sequence = feedback_msg.sequence
        self.get_logger().info(f'Result: {result.sequence}')

        return result

def main(args=None):
    rclpy.init(args=args)
    fibonacci_action_server = FibonacciActionServer()

    try:
        rclpy.spin(fibonacci_action_server)
    except KeyboardInterrupt:
        pass
    finally:
        fibonacci_action_server.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### Action Client Example

```python
import time
import rclpy
from rclpy.action import ActionClient
from rclpy.node import Node
from example_interfaces.action import Fibonacci

class FibonacciActionClient(Node):
    def __init__(self):
        super().__init__('fibonacci_action_client')
        self._action_client = ActionClient(
            self,
            Fibonacci,
            'fibonacci')

    def send_goal(self, order):
        goal_msg = Fibonacci.Goal()
        goal_msg.order = order

        self._action_client.wait_for_server()
        self._send_goal_future = self._action_client.send_goal_async(
            goal_msg,
            feedback_callback=self.feedback_callback)

        self._send_goal_future.add_done_callback(self.goal_response_callback)

    def goal_response_callback(self, future):
        goal_handle = future.result()
        if not goal_handle.accepted:
            self.get_logger().info('Goal rejected :(')
            return

        self.get_logger().info('Goal accepted :)')

        self._get_result_future = goal_handle.get_result_async()
        self._get_result_future.add_done_callback(self.get_result_callback)

    def feedback_callback(self, feedback_msg):
        feedback = feedback_msg.feedback
        self.get_logger().info(f'Received feedback: {feedback.sequence}')

    def get_result_callback(self, future):
        result = future.result().result
        self.get_logger().info(f'Result: {result.sequence}')
        rclpy.shutdown()

def main(args=None):
    rclpy.init(args=args)
    action_client = FibonacciActionClient()

    try:
        action_client.send_goal(10)
        rclpy.spin(action_client)
    except KeyboardInterrupt:
        pass
    finally:
        action_client.destroy_node()

if __name__ == '__main__':
    main()
```

## Lab Instructions

### Lab 2.1: Implementing Services

#### Objective
Create a service server and client to perform a custom operation.

#### Steps

1. **Create Service Definition**
   Create a file `custom_interfaces/srv/CalculateDistance.srv`:
   ```
   float64 x1
   float64 y1
   float64 x2
   float64 y2
   ---
   float64 distance
   ```

2. **Create Service Server**
   Create `distance_server.py`:
   ```python
   import rclpy
   from rclpy.node import Node
   from example_interfaces.srv import AddTwoInts  # Using example for simplicity
   import math

   class DistanceCalculator(Node):
       def __init__(self):
           super().__init__('distance_calculator')
           self.srv = self.create_service(AddTwoInts, 'calculate_distance', self.distance_callback)

       def distance_callback(self, request, response):
           # Using AddTwoInts as a placeholder - in practice, you'd use a custom service
           # Calculate Euclidean distance between two points (request.a, request.b) and (0, 0)
           distance = math.sqrt(request.a**2 + request.b**2)
           response.sum = distance
           self.get_logger().info(f'Distance between (0,0) and ({request.a}, {request.b}): {distance}')
           return response

   def main(args=None):
       rclpy.init(args=args)
       distance_calculator = DistanceCalculator()

       try:
           rclpy.spin(distance_calculator)
       except KeyboardInterrupt:
           pass
       finally:
           distance_calculator.destroy_node()
           rclpy.shutdown()

   if __name__ == '__main__':
       main()
   ```

3. **Create Service Client**
   Create `distance_client.py`:
   ```python
   import sys
   import rclpy
   from rclpy.node import Node
   from example_interfaces.srv import AddTwoInts
   import math

   class DistanceClient(Node):
       def __init__(self):
           super().__init__('distance_client')
           self.cli = self.create_client(AddTwoInts, 'calculate_distance')
           while not self.cli.wait_for_service(timeout_sec=1.0):
               self.get_logger().info('Service not available, waiting again...')
           self.req = AddTwoInts.Request()

       def calculate_distance(self, x, y):
           self.req.a = x
           self.req.b = y
           self.future = self.cli.call_async(self.req)
           rclpy.spin_until_future_complete(self, self.future)
           return self.future.result()

   def main(args=None):
       rclpy.init(args=args)
       distance_client = DistanceClient()

       try:
           if len(sys.argv) != 3:
               print("Usage: python distance_client.py <x> <y>")
               return

           x = float(sys.argv[1])
           y = float(sys.argv[2])

           response = distance_client.calculate_distance(x, y)
           print(f'Distance from origin to ({x}, {y}): {response.sum}')
       except Exception as e:
           print(f'Service call failed: {e}')
       finally:
           distance_client.destroy_node()
           rclpy.shutdown()

   if __name__ == '__main__':
       main()
   ```

4. **Run the Service Example**
   ```bash
   # Terminal 1: Start the service server
   python3 distance_server.py

   # Terminal 2: Call the service
   python3 distance_client.py 3.0 4.0
   ```

#### Expected Results
- Service server should calculate the distance between (0,0) and the provided coordinates
- Service client should receive and display the calculated distance
- Expected output for (3.0, 4.0): Distance of 5.0 (3-4-5 triangle)

### Lab 2.2: Implementing Actions

#### Objective
Create an action server and client for a long-running task.

#### Steps

1. **Create Action Client and Server Files**
   Using the Fibonacci action code from the examples above

2. **Run the Action Example**
   ```bash
   # Terminal 1: Start the action server
   python3 fibonacci_server.py

   # Terminal 2: Send an action goal
   python3 fibonacci_client.py
   ```

3. **Observe Feedback**
   - The client should receive feedback during execution
   - The server should provide intermediate results
   - The final result should be the Fibonacci sequence

#### Expected Results
- Action server processes the goal and sends feedback
- Action client receives intermediate feedback during execution
- Final result contains the complete Fibonacci sequence

## Key Takeaways

- Services are ideal for synchronous operations requiring immediate responses
- Actions are perfect for long-running tasks that need to provide feedback
- Quality of Service settings allow customization of communication behavior
- Different communication patterns serve different robotic needs
- Proper error handling is crucial for robust robotic systems

In the next chapter, we'll explore robot modeling using URDF (Unified Robot Description Format), which allows us to represent humanoid robots in simulation and real-world applications.