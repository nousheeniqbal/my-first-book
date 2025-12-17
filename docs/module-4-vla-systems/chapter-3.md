---
sidebar_position: 17
---

# Chapter 3: Action Execution and Integration

## Concept Overview

Action execution is the final component of Vision-Language-Action systems, where planned tasks are translated into concrete robot behaviors. This chapter focuses on implementing ROS 2 action interfaces, creating action servers and clients, and integrating all VLA components into a cohesive system. We'll explore how to execute planned actions reliably, handle failures, and provide feedback to the planning system.

### Key Action Execution Concepts

1. **ROS 2 Actions**: Asynchronous request/goal-based communication for long-running tasks
2. **Action Servers**: Implementations that execute requested actions
3. **Action Clients**: Interfaces that send action requests and monitor progress
4. **Goal Feedback**: Intermediate status updates during action execution
5. **Result Reporting**: Final outcomes of completed actions
6. **Recovery Behaviors**: Strategies for handling action failures

### Action Execution Architecture

The action execution system integrates with the VLA pipeline:

```
┌─────────────────┐    Action     ┌─────────────────┐
│   LLM Planner   │ ────────────▶ │ Action         │
│   (Task Plan)   │   Request     │ Client         │
└─────────────────┘               └─────────────────┘
         │                                 │
         │ Action Sequence                   │ Goal Request
         ▼                                 ▼
┌─────────────────┐               ┌─────────────────┐
│   Action       │◀──────────────│   Action        │
│   Executor     │   Goal Status   │   Server        │
│   (Monitor &   │               │   (Execute &    │
│   Manage)      │               │   Provide       │
│                │               │   Feedback)     │
└─────────────────┘               └─────────────────┘
         │                                 │
         │ Action Status                     │ Execute
         ▼                                 ▼
┌─────────────────┐               ┌─────────────────┐
│   Feedback &   │               │  Robot          │
│   Recovery     │               │  Controllers    │
│   System       │               │                 │
└─────────────────┘               │ ┌─────────────┐ │
         │                        │ │ Navigation  │ │
         │ Status Updates           │ │ (Nav2)      │ │
         ▼                        │ └─────────────┘ │
┌─────────────────┐               │ ┌─────────────┐ │
│   VLA System   │               │ │ Manipulation│ │
│   (Closed Loop)│               │ │ (MoveIt)    │ │
└─────────────────┘               │ └─────────────┘ │
                                  │ ┌─────────────┐ │
                                  │ │ Perception  │ │
                                  │ │ (OpenCV)    │ │
                                  │ └─────────────┘ │
                                  └─────────────────┘
```

## Code Snippets

### Action Execution Manager

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from action_msgs.msg import GoalStatus
from rclpy.action import ActionClient, ActionServer
from rclpy.callback_groups import ReentrantCallbackGroup
from rclpy.executors import MultiThreadedExecutor
import threading
import time
from typing import Dict, List, Any, Optional
from dataclasses import dataclass

@dataclass
class ActionStep:
    """Represents a single step in an action sequence"""
    step_id: str
    action_type: str
    parameters: Dict[str, Any]
    description: str
    priority: int = 1

class ActionExecutionManager(Node):
    def __init__(self):
        super().__init__('action_execution_manager')

        # Create subscriber for action sequences
        self.action_sequence_sub = self.create_subscription(
            String,
            '/action_sequence',
            self.action_sequence_callback,
            10
        )

        # Create publisher for execution status
        self.status_pub = self.create_publisher(
            String,
            '/action_execution_status',
            10
        )

        # Create publisher for feedback
        self.feedback_pub = self.create_publisher(
            String,
            '/action_feedback',
            10
        )

        # Initialize action execution state
        self.current_sequence = None
        self.current_step_index = 0
        self.execution_active = False
        self.action_results = {}
        self.execution_thread = None

        # Thread-safe execution state
        self.execution_lock = threading.Lock()

        self.get_logger().info('Action Execution Manager initialized')

    def action_sequence_callback(self, msg):
        """Process incoming action sequence"""
        try:
            sequence_data = msg.data
            action_sequence = eval(sequence_data)  # In practice, use json.loads

            with self.execution_lock:
                if self.execution_active:
                    self.get_logger().warn('Action sequence received while executing, queuing...')
                    # In a real system, you might queue or interrupt
                    return

                self.current_sequence = action_sequence
                self.current_step_index = 0
                self.execution_active = True

            self.get_logger().info(f'Starting execution of sequence with {len(action_sequence)} steps')

            # Start execution in a separate thread
            self.execution_thread = threading.Thread(target=self.execute_sequence)
            self.execution_thread.start()

        except Exception as e:
            self.get_logger().error(f'Error processing action sequence: {e}')

    def execute_sequence(self):
        """Execute the action sequence in a separate thread"""
        try:
            sequence = self.current_sequence
            total_steps = len(sequence)

            for i, step_data in enumerate(sequence):
                with self.execution_lock:
                    if not self.execution_active:
                        self.get_logger().info('Execution interrupted')
                        break

                self.current_step_index = i
                step = ActionStep(
                    step_id=f"step_{i}",
                    action_type=step_data.get("action", "unknown"),
                    parameters=step_data.get("parameters", {}),
                    description=step_data.get("description", ""),
                    priority=step_data.get("priority", 1)
                )

                self.get_logger().info(f'Executing step {i+1}/{total_steps}: {step.description}')

                # Publish feedback
                feedback_msg = String()
                feedback_msg.data = f"Executing: {step.description} ({i+1}/{total_steps})"
                self.feedback_pub.publish(feedback_msg)

                # Execute the step
                success = self.execute_action_step(step)

                if not success:
                    self.get_logger().error(f'Action step {i+1} failed: {step.description}')
                    # In a real system, you might have recovery behaviors
                    break

            # Mark execution as complete
            with self.execution_lock:
                self.execution_active = False

            # Publish completion status
            status_msg = String()
            status_msg.data = f"Execution completed: {total_steps} steps"
            self.status_pub.publish(status_msg)

        except Exception as e:
            self.get_logger().error(f'Error during sequence execution: {e}')
            with self.execution_lock:
                self.execution_active = False

    def execute_action_step(self, step: ActionStep) -> bool:
        """Execute a single action step"""
        try:
            # Map action type to execution method
            action_map = {
                "navigate": self.execute_navigate,
                "find_object": self.execute_find_object,
                "pick_up": self.execute_pick_up,
                "place_object": self.execute_place_object,
                "deliver": self.execute_deliver,
                "take_picture": self.execute_take_picture,
                "describe_scene": self.execute_describe_scene,
                "wait_and_assess": self.execute_wait_and_assess,
                "idle": self.execute_idle
            }

            if step.action_type in action_map:
                return action_map[step.action_type](step.parameters)
            else:
                self.get_logger().error(f'Unknown action type: {step.action_type}')
                return False

        except Exception as e:
            self.get_logger().error(f'Error executing step {step.step_id}: {e}')
            return False

    def execute_navigate(self, parameters: Dict[str, Any]) -> bool:
        """Execute navigation action"""
        target_location = parameters.get("target_location", "unknown")
        self.get_logger().info(f'Navigating to {target_location}')

        # In a real system, this would send navigation goals
        # Simulate navigation time
        time.sleep(3)

        return True

    def execute_find_object(self, parameters: Dict[str, Any]) -> bool:
        """Execute object finding action"""
        object_type = parameters.get("object_type", "unknown")
        self.get_logger().info(f'Finding object: {object_type}')

        # In a real system, this would use perception
        # Simulate search time
        time.sleep(2)

        return True

    def execute_pick_up(self, parameters: Dict[str, Any]) -> bool:
        """Execute object pickup action"""
        object_type = parameters.get("object_type", "unknown")
        self.get_logger().info(f'Picking up: {object_type}')

        # In a real system, this would use manipulation
        # Simulate pickup time
        time.sleep(2)

        return True

    def execute_place_object(self, parameters: Dict[str, Any]) -> bool:
        """Execute object placement action"""
        location = parameters.get("location", "default")
        self.get_logger().info(f'Placing object at: {location}')

        # In a real system, this would use manipulation
        # Simulate placement time
        time.sleep(2)

        return True

    def execute_deliver(self, parameters: Dict[str, Any]) -> bool:
        """Execute delivery action"""
        self.get_logger().info('Delivering object to user')

        # Simulate delivery
        time.sleep(1)

        return True

    def execute_take_picture(self, parameters: Dict[str, Any]) -> bool:
        """Execute picture taking action"""
        self.get_logger().info('Taking picture')

        # In a real system, this would trigger camera
        # Simulate capture time
        time.sleep(1)

        return True

    def execute_describe_scene(self, parameters: Dict[str, Any]) -> bool:
        """Execute scene description action"""
        self.get_logger().info('Describing scene')

        # In a real system, this would analyze camera data
        # Simulate analysis time
        time.sleep(2)

        return True

    def execute_wait_and_assess(self, parameters: Dict[str, Any]) -> bool:
        """Execute wait and assess action"""
        wait_time = parameters.get("wait_time", 5.0)
        self.get_logger().info(f'Waiting and assessing for {wait_time} seconds')

        time.sleep(wait_time)

        return True

    def execute_idle(self, parameters: Dict[str, Any]) -> bool:
        """Execute idle action"""
        wait_time = parameters.get("duration", 1.0)
        self.get_logger().info(f'Idling for {wait_time} seconds')

        time.sleep(wait_time)

        return True

    def cancel_execution(self):
        """Cancel current execution"""
        with self.execution_lock:
            self.execution_active = False

def main(args=None):
    rclpy.init(args=args)
    node = ActionExecutionManager()

    try:
        # Use multi-threaded executor to handle both subscriptions and execution
        executor = MultiThreadedExecutor()
        executor.add_node(node)
        executor.spin()
    except KeyboardInterrupt:
        pass
    finally:
        node.cancel_execution()
        if node.execution_thread and node.execution_thread.is_alive():
            node.execution_thread.join(timeout=5.0)
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### Custom Action Server for Navigation

```python
import rclpy
from rclpy.node import Node
from rclpy.action import ActionServer, GoalResponse, CancelResponse
from rclpy.action.server import ServerGoalHandle
from rclpy.callback_groups import ReentrantCallbackGroup
from rclpy.executors import MultiThreadedExecutor
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Path
from std_msgs.msg import String
import time
from typing import Optional

# Define a custom action message (in practice, you'd create .action files)
from rclpy.action import Action
from action_msgs.msg import GoalStatus

class NavigateToObjectAction:
    """Custom action definition for navigating to objects"""
    class Goal:
        def __init__(self):
            self.object_type = ""
            self.max_distance = 1.0
            self.approach_method = "closest_point"

    class Result:
        def __init__(self):
            self.success = False
            self.final_pose = PoseStamped()
            self.distance_traveled = 0.0

    class Feedback:
        def __init__(self):
            self.current_pose = PoseStamped()
            self.distance_to_object = 0.0
            self.status = ""

class NavigateToObjectServer(Node):
    def __init__(self):
        super().__init__('navigate_to_object_server')

        # Create action server
        self._action_server = ActionServer(
            self,
            NavigateToObjectAction,
            'navigate_to_object',
            execute_callback=self.execute_callback,
            goal_callback=self.goal_callback,
            cancel_callback=self.cancel_callback,
            callback_group=ReentrantCallbackGroup()
        )

        # Publishers for navigation
        self.path_pub = self.create_publisher(Path, '/planned_path', 10)
        self.status_pub = self.create_publisher(String, '/navigation_status', 10)

        self.get_logger().info('Navigate to Object Action Server initialized')

    def goal_callback(self, goal_request):
        """Accept or reject goal"""
        self.get_logger().info(f'Received navigation goal for object: {goal_request.object_type}')
        return GoalResponse.ACCEPT

    def cancel_callback(self, goal_handle):
        """Accept or reject cancel request"""
        self.get_logger().info('Received cancel request for navigation')
        return CancelResponse.ACCEPT

    def execute_callback(self, goal_handle):
        """Execute the navigation goal"""
        self.get_logger().info('Executing navigation goal')

        # Get goal parameters
        object_type = goal_handle.request.object_type
        max_distance = goal_handle.request.max_distance
        approach_method = goal_handle.request.approach_method

        # Initialize feedback
        feedback_msg = NavigateToObjectAction.Feedback()
        result = NavigateToObjectAction.Result()

        # Simulate navigation process
        for i in range(50):  # Simulate 50 steps of navigation
            if goal_handle.is_cancel_requested:
                goal_handle.canceled()
                result.success = False
                self.get_logger().info('Navigation canceled')
                return result

            # Simulate navigation progress
            distance_to_object = max_distance * (1.0 - i/50.0)
            feedback_msg.distance_to_object = distance_to_object
            feedback_msg.status = f"Approaching {object_type}, distance: {distance_to_object:.2f}m"

            # Publish feedback
            goal_handle.publish_feedback(feedback_msg)

            # Simulate movement
            time.sleep(0.2)

            # Check if close enough
            if distance_to_object <= 0.3:  # Within 30cm
                result.success = True
                result.distance_traveled = max_distance - distance_to_object
                self.get_logger().info(f'Successfully navigated to {object_type}')
                goal_handle.succeed()
                break

        if not result.success:
            result.success = False
            self.get_logger().info(f'Failed to navigate to {object_type}')
            goal_handle.abort()

        return result

def main(args=None):
    rclpy.init(args=args)
    node = NavigateToObjectServer()

    try:
        # Use multi-threaded executor for action server
        executor = MultiThreadedExecutor()
        executor.add_node(node)
        executor.spin()
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### VLA Integration Node

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from sensor_msgs.msg import Image, LaserScan
from geometry_msgs.msg import Twist
from cv_bridge import CvBridge
from rclpy.action import ActionClient
from rclpy.qos import QoSProfile, ReliabilityPolicy
import json
import threading
import time
from typing import Dict, Any

class VLAIntegrationNode(Node):
    def __init__(self):
        super().__init__('vla_integration_node')

        # QoS profile for sensor data
        sensor_qos = QoSProfile(
            depth=10,
            reliability=ReliabilityPolicy.BEST_EFFORT
        )

        # Create subscribers for all VLA components
        self.voice_sub = self.create_subscription(
            String,
            '/voice_commands',
            self.voice_callback,
            10
        )

        self.vision_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.vision_callback,
            sensor_qos
        )

        self.language_sub = self.create_subscription(
            String,
            '/parsed_commands',
            self.language_callback,
            10
        )

        self.action_sub = self.create_subscription(
            String,
            '/action_sequence',
            self.action_callback,
            10
        )

        # Create publishers for integrated output
        self.response_pub = self.create_publisher(
            String,
            '/vla_response',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/vla_status',
            10
        )

        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Initialize components
        self.bridge = CvBridge()
        self.latest_image = None
        self.latest_command = None
        self.system_state = {
            "voice_active": False,
            "vision_active": False,
            "language_active": False,
            "action_active": False,
            "current_task": None,
            "system_ready": True
        }

        # Integration state
        self.integration_active = True
        self.command_queue = []
        self.command_lock = threading.Lock()

        # Action clients
        self.navigate_client = ActionClient(
            self,
            # Use appropriate action type
            # NavigateToObjectAction,
            'navigate_to_object'
        )

        self.get_logger().info('VLA Integration Node initialized')

    def voice_callback(self, msg):
        """Process voice input"""
        command = msg.data
        self.get_logger().info(f'Voice input received: {command}')

        with self.command_lock:
            self.system_state["voice_active"] = True
            self.latest_command = command

        # Trigger integrated processing
        self.process_integrated_command(command)

    def vision_callback(self, msg):
        """Process vision input"""
        try:
            self.latest_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
            self.system_state["vision_active"] = True

            # In a real system, this might trigger scene analysis
            self.get_logger().info('Vision data updated')
        except Exception as e:
            self.get_logger().error(f'Error processing vision data: {e}')

    def language_callback(self, msg):
        """Process language input"""
        try:
            parsed_data = json.loads(msg.data)
            self.system_state["language_active"] = True

            self.get_logger().info(f'Language processed: {parsed_data}')
        except Exception as e:
            self.get_logger().error(f'Error processing language data: {e}')

    def action_callback(self, msg):
        """Process action sequence"""
        try:
            action_data = json.loads(msg.data)
            self.system_state["action_active"] = True
            self.system_state["current_task"] = action_data

            self.get_logger().info(f'Action sequence received: {len(action_data.get("actions", []))} steps')
        except Exception as e:
            self.get_logger().error(f'Error processing action data: {e}')

    def process_integrated_command(self, command: str):
        """Process command using integrated VLA system"""
        self.get_logger().info(f'Processing integrated command: {command}')

        # Update system status
        status_msg = String()
        status_msg.data = f"Processing: {command}"
        self.status_pub.publish(status_msg)

        # In a real system, this would coordinate all VLA components
        # For this example, we'll simulate the process

        # Step 1: Language understanding
        intent = self.understand_language(command)

        # Step 2: Vision processing (if needed)
        if self.should_process_vision(intent):
            vision_result = self.process_vision()

        # Step 3: Action planning and execution
        action_result = self.plan_and_execute_action(intent)

        # Step 4: Generate response
        response = self.generate_response(intent, action_result)

        # Publish response
        response_msg = String()
        response_msg.data = response
        self.response_pub.publish(response_msg)

        self.get_logger().info(f'VLA response: {response}')

    def understand_language(self, command: str) -> Dict[str, Any]:
        """Process natural language command"""
        # Simple intent recognition
        command_lower = command.lower()

        if any(word in command_lower for word in ["navigate", "go to", "move to"]):
            intent = "navigation"
        elif any(word in command_lower for word in ["find", "look for", "search for"]):
            intent = "object_search"
        elif any(word in command_lower for word in ["grasp", "pick up", "take"]):
            intent = "manipulation"
        else:
            intent = "unknown"

        # Extract parameters
        params = {"command": command, "intent": intent}

        return params

    def should_process_vision(self, intent: Dict[str, Any]) -> bool:
        """Determine if vision processing is needed"""
        vision_intents = ["object_search", "navigation", "manipulation"]
        return intent["intent"] in vision_intents

    def process_vision(self) -> Dict[str, Any]:
        """Process current vision data"""
        if self.latest_image is not None:
            # In a real system, this would run object detection, scene analysis, etc.
            result = {
                "objects_detected": ["table", "chair", "cup"],  # Simulated results
                "scene_description": "Indoor environment with furniture",
                "timestamp": time.time()
            }
            return result
        else:
            return {"objects_detected": [], "scene_description": "No image available"}

    def plan_and_execute_action(self, intent: Dict[str, Any]) -> Dict[str, Any]:
        """Plan and execute action based on intent"""
        self.get_logger().info(f'Planning action for intent: {intent["intent"]}')

        if intent["intent"] == "navigation":
            # Execute navigation
            cmd = Twist()
            cmd.linear.x = 0.3  # Move forward
            self.cmd_pub.publish(cmd)

            time.sleep(2)  # Simulate navigation

            cmd.linear.x = 0.0  # Stop
            self.cmd_pub.publish(cmd)

            return {"status": "completed", "action": "navigation"}

        elif intent["intent"] == "object_search":
            # Simulate object search
            time.sleep(3)  # Simulate search time
            return {"status": "completed", "action": "object_search", "found_objects": ["cup", "book"]}

        elif intent["intent"] == "manipulation":
            # Simulate manipulation
            time.sleep(2)  # Simulate manipulation time
            return {"status": "completed", "action": "manipulation"}

        else:
            return {"status": "unknown_intent", "action": "none"}

    def generate_response(self, intent: Dict[str, Any], action_result: Dict[str, Any]) -> str:
        """Generate natural language response"""
        if action_result["status"] == "completed":
            if intent["intent"] == "navigation":
                return "I have navigated to the requested location."
            elif intent["intent"] == "object_search":
                objects = ", ".join(action_result.get("found_objects", []))
                return f"I found the following objects: {objects}."
            elif intent["intent"] == "manipulation":
                return "I have completed the manipulation task."
            else:
                return "Task completed successfully."
        else:
            return "I encountered an issue while executing the task."

    def publish_system_status(self):
        """Publish current system status"""
        status_msg = String()
        status_msg.data = json.dumps(self.system_state)
        self.status_pub.publish(status_msg)

def main(args=None):
    rclpy.init(args=args)
    node = VLAIntegrationNode()

    # Timer for publishing system status
    node.create_timer(1.0, node.publish_system_status)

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

### Lab 4.3.1: Implementing Action Execution System

#### Objective
Create and test a complete action execution system with ROS 2 action interfaces.

#### Prerequisites
- Completed Module 4, Chapters 1-2
- ROS 2 with action support
- Understanding of action servers and clients

#### Steps

1. **Create Action Execution Package**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python action_execution
   cd ~/ros2_ws/src/action_execution
   ```

2. **Update Package Dependencies**
   Edit `package.xml` to add required dependencies:
   ```xml
   <depend>rclpy</depend>
   <depend>std_msgs</depend>
   <depend>geometry_msgs</depend>
   <depend>sensor_msgs</depend>
   <depend>nav_msgs</depend>
   <depend>action_msgs</depend>
   <depend>cv_bridge</depend>
   ```

3. **Create Action Execution Manager**
   Create `action_execution/action_execution_manager.py` with the Action Execution Manager code from above.

4. **Create Custom Action Server**
   Create `action_execution/navigate_to_object_server.py` with the Custom Action Server for Navigation code from above.

5. **Create VLA Integration Node**
   Create `action_execution/vla_integration_node.py` with the VLA Integration Node code from above.

6. **Update setup.py**
   Add the scripts to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'action_manager = action_execution.action_execution_manager:main',
           'nav_server = action_execution.navigate_to_object_server:main',
           'vla_integration = action_execution.vla_integration_node:main',
       ],
   },
   ```

7. **Build the Package**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select action_execution
   source install/setup.bash
   ```

8. **Test Action Execution**
   ```bash
   # Terminal 1: Run the action execution manager
   ros2 run action_execution action_manager

   # Terminal 2: Send a test action sequence
   ros2 topic pub /action_sequence std_msgs/String "data: '[{\"action\": \"navigate\", \"target_location\": \"kitchen\", \"description\": \"Go to kitchen\"}, {\"action\": \"find_object\", \"object_type\": \"cup\", \"description\": \"Find a cup\"}]'"

   # Terminal 3: Monitor execution status
   ros2 topic echo /action_execution_status
   ros2 topic echo /action_feedback
   ```

#### Expected Results
- Action execution manager running and processing action sequences
- Proper step-by-step execution of planned actions
- Status updates and feedback during execution
- Handling of action failures and recovery

### Lab 4.3.2: Testing Complete VLA Integration

#### Objective
Integrate all VLA components and test the complete system.

#### Steps

1. **Run Complete VLA System**
   ```bash
   # Terminal 1: Start Gazebo simulation
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Run voice processing (from Module 4, Chapter 1)
   ros2 run voice_processing voice_recognition

   # Terminal 3: Run NLU processing
   ros2 run voice_processing nlu_processor

   # Terminal 4: Run LLM planner (from Module 4, Chapter 2)
   ros2 run llm_planning llm_planner

   # Terminal 5: Run action execution manager
   ros2 run action_execution action_manager

   # Terminal 6: Run VLA integration node
   ros2 run action_execution vla_integration
   ```

2. **Test Complete Workflow**
   ```bash
   # Send a high-level command that should trigger the full VLA pipeline
   ros2 topic pub /high_level_commands std_msgs/String "data: 'Bring me a cup from the kitchen'"
   ```

3. **Monitor System Response**
   ```bash
   # Monitor the complete pipeline
   ros2 topic echo /voice_commands
   ros2 topic echo /parsed_commands
   ros2 topic echo /action_sequence
   ros2 topic echo /action_execution_status
   ros2 topic echo /vla_response
   ros2 topic echo /vla_status
   ```

4. **Test Different Scenarios**
   - "Go to the living room and take a picture"
   - "Find the red ball and bring it to me"
   - "Navigate to the office and wait there"

5. **Evaluate System Performance**
   - Check that commands flow correctly through all VLA components
   - Verify that actions are properly executed
   - Assess response quality and timing
   - Test error handling and recovery

6. **Stress Testing**
   ```bash
   # Send multiple commands in quick succession
   for i in {1..5}; do
     ros2 topic pub /high_level_commands std_msgs/String "data: 'Go to kitchen'" &
     sleep 1
   done
   ```

#### Expected Results
- Complete VLA pipeline functioning end-to-end
- Natural language commands processed through all components
- Actions executed successfully by the robot
- Proper error handling and system recovery
- Coherent responses from the integrated system

## Key Takeaways

- Action execution completes the VLA pipeline from language to behavior
- ROS 2 actions provide robust interfaces for long-running tasks
- Proper state management is crucial for reliable execution
- Integration requires careful coordination of all VLA components
- Feedback and status reporting enable closed-loop operation
- Error handling and recovery ensure system robustness

With this complete VLA system, you now have all the components needed for the final capstone project!