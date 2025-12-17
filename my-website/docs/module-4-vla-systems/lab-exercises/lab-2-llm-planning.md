---
sidebar_position: 6
---

# Lab Exercise 2: LLM-Based Task Planning and Execution

## Objective

In this lab exercise, you will learn to integrate Large Language Models (LLMs) with ROS 2 for advanced task planning and execution in humanoid robotics. You will create a system that uses LLMs to interpret complex natural language commands, generate task plans, and execute them on a robot platform.

## Prerequisites

- ROS 2 Humble Hawksbill installed
- Python 3.8 or higher
- OpenAI API key or access to open-source LLMs
- Completed Modules 1-4 (including Lab 1 on Whisper integration)
- Basic understanding of task planning and execution

## Duration

Estimated time: 150-180 minutes

## Lab Setup

### Step 1: Create LLM Planning Package

First, create a package for LLM-based planning:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python robot_llm_lab --dependencies rclpy std_msgs geometry_msgs sensor_msgs action_msgs
```

### Step 2: Install Additional Dependencies

```bash
# Install LLM libraries
pip3 install openai
pip3 install transformers
pip3 install torch
pip3 install sentence-transformers
pip3 install langchain
pip3 install langchain-openai  # If using OpenAI models

# Install additional dependencies
pip3 install numpy scipy
pip3 install matplotlib
```

### Step 3: Create Directory Structure

```bash
cd ~/ros2_ws/src/robot_llm_lab
mkdir -p config models scripts launch
```

## Lab Exercise 1: Setting up LLM Interface

### Step 1: Create LLM Interface Node

Create a file called `llm_interface_node.py` in the robot_llm_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from action_msgs.msg import GoalStatus
import openai
import json
import time
from typing import Dict, List, Any

class LLMInterfaceNode(Node):
    def __init__(self):
        super().__init__('llm_interface_node')

        # Initialize OpenAI client
        # Set your API key in environment variable OPENAI_API_KEY
        # Or pass it directly: openai.api_key = "your-api-key"
        self.client = openai.OpenAI()  # Uses OPENAI_API_KEY environment variable
        self.model = "gpt-4-turbo"  # Or "gpt-3.5-turbo" for lower cost

        # Robot capabilities and environment context
        self.robot_capabilities = {
            "navigation": ["move forward", "move backward", "turn left", "turn right", "go to location"],
            "manipulation": ["pick up object", "place object", "grasp", "release"],
            "perception": ["detect object", "recognize person", "find item"],
            "communication": ["speak", "listen"]
        }

        # Environment knowledge
        self.environment_map = {
            "rooms": ["kitchen", "living room", "bedroom", "office", "bathroom"],
            "objects": ["bottle", "cup", "book", "phone", "keys", "ball"],
            "furniture": ["table", "chair", "sofa", "bed", "desk"]
        }

        # Create subscribers and publishers
        self.command_sub = self.create_subscription(
            String,
            '/natural_language_command',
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
            '/llm_response',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/llm_status',
            10
        )

        self.get_logger().info('LLM Interface Node initialized')

    def command_callback(self, msg):
        """Process natural language command using LLM"""
        command = msg.data
        self.get_logger().info(f'Received command: {command}')

        try:
            # Generate plan using LLM
            plan = self.generate_task_plan(command)

            if plan:
                # Publish the plan
                plan_msg = String()
                plan_msg.data = json.dumps(plan)
                self.plan_pub.publish(plan_msg)

                self.get_logger().info(f'Generated plan: {plan}')

                # Generate natural language response
                response = self.generate_response(plan, command)
                response_msg = String()
                response_msg.data = response
                self.response_pub.publish(response_msg)

                status_msg = String()
                status_msg.data = f'PLAN_GENERATED: {len(plan.get("actions", []))} actions'
                self.status_pub.publish(status_msg)

            else:
                # Failed to generate plan
                response_msg = String()
                response_msg.data = "I'm sorry, I couldn't understand that command."
                self.response_pub.publish(response_msg)

                status_msg = String()
                status_msg.data = 'PLAN_FAILED'
                self.status_pub.publish(status_msg)

        except Exception as e:
            self.get_logger().error(f'LLM processing error: {e}')
            response_msg = String()
            response_msg.data = "I encountered an error processing your command."
            self.response_pub.publish(response_msg)

            status_msg = String()
            status_msg.data = f'ERROR: {str(e)}'
            self.status_pub.publish(status_msg)

    def generate_task_plan(self, command: str) -> Dict:
        """Generate task plan using LLM"""
        # Create a detailed prompt for the LLM
        prompt = self.create_planning_prompt(command)

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": self.get_system_prompt()},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.3,  # Lower temperature for more consistent planning
                max_tokens=500,
                response_format={"type": "json_object"}  # Request JSON response
            )

            # Parse the response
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
        """Create prompt for task planning"""
        prompt = f"""
Command: {command}

Robot Capabilities:
{json.dumps(self.robot_capabilities, indent=2)}

Environment:
{json.dumps(self.environment_map, indent=2)}

Please generate a detailed task plan in JSON format with the following structure:
{{
    "command": "original command",
    "intent": "high-level intent",
    "actions": [
        {{
            "action_type": "navigation|manipulation|perception|communication",
            "action": "specific action",
            "parameters": {{"key": "value"}},
            "description": "human-readable description"
        }}
    ],
    "estimated_duration": "estimated time in seconds",
    "confidence": "confidence level 0-1"
}}

The plan should be executable by a household robot. Be specific about locations, objects, and actions.
"""

        return prompt

    def get_system_prompt(self) -> str:
        """Get system prompt for task planning"""
        return """
You are an intelligent task planning system for a household robot. Your role is to interpret natural language commands and generate detailed, executable task plans.

Each plan should include:
1. A clear sequence of actions the robot can perform
2. Specific parameters for each action
3. Appropriate action types (navigation, manipulation, perception, communication)
4. Consideration of the robot's capabilities and environment

Keep plans practical and executable. If a command is unclear, ask for clarification rather than making assumptions.
"""

    def generate_response(self, plan: Dict, original_command: str) -> str:
        """Generate natural language response to user"""
        if not plan or 'actions' not in plan or not plan['actions']:
            return "I couldn't create a plan for that command."

        action_count = len(plan['actions'])
        intent = plan.get('intent', 'task')

        response = f"I understand you want me to {intent}. I've created a plan with {action_count} steps."

        # Add estimated time if available
        duration = plan.get('estimated_duration')
        if duration:
            response += f" It should take approximately {duration} seconds."

        return response

def main(args=None):
    rclpy.init(args=args)
    node = LLMInterfaceNode()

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

## Lab Exercise 2: Creating Task Planner Node

### Step 1: Create Task Planner Node

Create a file called `task_planner_node.py` in the robot_llm_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Pose
from typing import Dict, List
import json

class TaskPlannerNode(Node):
    def __init__(self):
        super().__init__('task_planner_node')

        # Task decomposition rules
        self.task_decomposition = {
            'fetch_object': [
                {'action': 'navigate_to', 'description': 'Navigate to object location'},
                {'action': 'perceive_object', 'description': 'Locate the target object'},
                {'action': 'approach_object', 'description': 'Approach the object'},
                {'action': 'grasp_object', 'description': 'Grasp the object'},
                {'action': 'lift_object', 'description': 'Lift the object'},
                {'action': 'navigate_to', 'description': 'Navigate to destination'},
                {'action': 'place_object', 'description': 'Place object at destination'}
            ],
            'navigate_to_location': [
                {'action': 'localize', 'description': 'Determine current location'},
                {'action': 'plan_path', 'description': 'Plan path to destination'},
                {'action': 'execute_navigation', 'description': 'Execute navigation'}
            ],
            'follow_person': [
                {'action': 'detect_person', 'description': 'Detect person to follow'},
                {'action': 'maintain_distance', 'description': 'Maintain safe following distance'},
                {'action': 'avoid_obstacles', 'description': 'Avoid obstacles while following'}
            ]
        }

        # Location mapping
        self.location_poses = {
            'kitchen': Pose(),
            'living_room': Pose(),
            'bedroom': Pose(),
            'office': Pose(),
            'bathroom': Pose()
        }

        # Create subscribers and publishers
        self.plan_sub = self.create_subscription(
            String,
            '/task_plan',
            self.plan_callback,
            10
        )

        self.executable_plan_pub = self.create_publisher(
            String,
            '/executable_plan',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/planner_status',
            10
        )

        self.get_logger().info('Task Planner Node initialized')

    def plan_callback(self, msg):
        """Process high-level plan and create executable plan"""
        try:
            plan_data = json.loads(msg.data)
            self.get_logger().info(f'Received plan for: {plan_data.get("command", "unknown")}')

            # Decompose high-level plan into executable steps
            executable_plan = self.decompose_plan(plan_data)

            if executable_plan:
                # Publish executable plan
                plan_msg = String()
                plan_msg.data = json.dumps(executable_plan)
                self.executable_plan_pub.publish(plan_msg)

                self.get_logger().info(f'Created executable plan with {len(executable_plan["actions"])} steps')

                status_msg = String()
                status_msg.data = f'EXECUTABLE_PLAN_CREATED: {len(executable_plan["actions"])} steps'
                self.status_pub.publish(status_msg)

        except json.JSONDecodeError:
            self.get_logger().error(f'Invalid JSON in plan: {msg.data}')
        except Exception as e:
            self.get_logger().error(f'Error processing plan: {e}')

    def decompose_plan(self, plan_data: Dict) -> Dict:
        """Decompose high-level plan into executable actions"""
        high_level_actions = plan_data.get('actions', [])
        executable_actions = []

        for high_level_action in high_level_actions:
            action_type = high_level_action.get('action', '')
            parameters = high_level_action.get('parameters', {})

            # Map high-level action to executable actions
            if action_type in self.task_decomposition:
                # Decompose complex action
                sub_actions = self.task_decomposition[action_type]
                for sub_action in sub_actions:
                    executable_action = {
                        'action_type': sub_action['action'],
                        'description': sub_action['description'],
                        'parameters': parameters.copy(),  # Inherit parameters
                        'original_action': action_type
                    }
                    executable_actions.append(executable_action)
            else:
                # Simple action, convert directly
                executable_action = {
                    'action_type': action_type,
                    'description': high_level_action.get('description', action_type),
                    'parameters': parameters,
                    'original_action': action_type
                }
                executable_actions.append(executable_action)

        return {
            'original_command': plan_data.get('command', ''),
            'intent': plan_data.get('intent', ''),
            'actions': executable_actions,
            'created_at': self.get_clock().now().nanoseconds
        }

def main(args=None):
    rclpy.init(args=args)
    node = TaskPlannerNode()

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

## Lab Exercise 3: Creating Plan Execution Node

### Step 1: Create Plan Execution Node

Create a file called `plan_execution_node.py` in the robot_llm_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from geometry_msgs.msg import Twist, Pose
from typing import Dict, List
import json
import time
import threading

class PlanExecutionNode(Node):
    def __init__(self):
        super().__init__('plan_execution_node')

        # Plan execution state
        self.current_plan = None
        self.current_action_index = 0
        self.execution_active = False
        self.execution_thread = None

        # Create subscribers and publishers
        self.plan_sub = self.create_subscription(
            String,
            '/executable_plan',
            self.plan_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.execution_status_pub = self.create_publisher(
            String,
            '/execution_status',
            10
        )

        self.plan_complete_pub = self.create_publisher(
            Bool,
            '/plan_complete',
            10
        )

        self.get_logger().info('Plan Execution Node initialized')

    def plan_callback(self, msg):
        """Receive executable plan and start execution"""
        try:
            plan_data = json.loads(msg.data)
            self.get_logger().info(f'Received plan with {len(plan_data["actions"])} actions')

            # Store plan and start execution in separate thread
            self.current_plan = plan_data
            self.current_action_index = 0
            self.execution_active = True

            if self.execution_thread and self.execution_thread.is_alive():
                # Wait for previous execution to complete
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

        plan_actions = self.current_plan['actions']
        total_actions = len(plan_actions)

        for i, action in enumerate(plan_actions):
            if not self.execution_active:
                self.get_logger().info('Plan execution stopped')
                break

            self.current_action_index = i
            self.get_logger().info(f'Executing action {i+1}/{total_actions}: {action["action_type"]}')

            # Execute the action
            success = self.execute_action(action)

            if not success:
                self.get_logger().error(f'Action failed: {action["action_type"]}')
                break

            # Publish execution status
            status_msg = String()
            status_msg.data = f'EXECUTING: {action["action_type"]} ({i+1}/{total_actions})'
            self.execution_status_pub.publish(status_msg)

        # Plan completed
        self.execution_active = False
        complete_msg = Bool()
        complete_msg.data = True
        self.plan_complete_pub.publish(complete_msg)

        self.get_logger().info('Plan execution completed')

    def execute_action(self, action: Dict) -> bool:
        """Execute a single action"""
        action_type = action['action_type']
        parameters = action.get('parameters', {})

        try:
            if action_type == 'navigate_to':
                return self.execute_navigation(parameters)
            elif action_type == 'perceive_object':
                return self.execute_perception(parameters)
            elif action_type == 'approach_object':
                return self.execute_approach(parameters)
            elif action_type == 'grasp_object':
                return self.execute_grasp(parameters)
            elif action_type == 'lift_object':
                return self.execute_lift(parameters)
            elif action_type == 'place_object':
                return self.execute_place(parameters)
            elif action_type == 'localize':
                return self.execute_localization(parameters)
            elif action_type == 'plan_path':
                return self.execute_path_planning(parameters)
            elif action_type == 'execute_navigation':
                return self.execute_navigation_execution(parameters)
            elif action_type == 'move_forward':
                return self.execute_move_forward(parameters)
            elif action_type == 'move_backward':
                return self.execute_move_backward(parameters)
            elif action_type == 'turn_left':
                return self.execute_turn_left(parameters)
            elif action_type == 'turn_right':
                return self.execute_turn_right(parameters)
            else:
                self.get_logger().warn(f'Unknown action type: {action_type}')
                return False

        except Exception as e:
            self.get_logger().error(f'Error executing action {action_type}: {e}')
            return False

    def execute_navigation(self, parameters: Dict) -> bool:
        """Execute navigation action"""
        # In a real system, this would call navigation stack
        # For simulation, we'll just move the robot
        target_location = parameters.get('location', 'unknown')
        self.get_logger().info(f'Navigating to {target_location}')

        # Simulate navigation
        cmd_vel = Twist()
        cmd_vel.linear.x = 0.3  # Move forward
        for _ in range(10):  # Simulate 1 second of movement
            if not self.execution_active:
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.linear.x = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

    def execute_perception(self, parameters: Dict) -> bool:
        """Execute perception action"""
        target_object = parameters.get('object', 'unknown')
        self.get_logger().info(f'Perceiving {target_object}')

        # Simulate perception
        time.sleep(0.5)  # Simulate processing time
        return True

    def execute_approach(self, parameters: Dict) -> bool:
        """Execute approach action"""
        target_object = parameters.get('object', 'unknown')
        self.get_logger().info(f'Approaching {target_object}')

        # Simulate approach
        cmd_vel = Twist()
        cmd_vel.linear.x = 0.1  # Slow approach
        for _ in range(5):  # Simulate approach
            if not self.execution_active:
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.linear.x = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

    def execute_grasp(self, parameters: Dict) -> bool:
        """Execute grasp action"""
        target_object = parameters.get('object', 'unknown')
        self.get_logger().info(f'Grasping {target_object}')

        # Simulate grasp
        time.sleep(1.0)  # Simulate grasp action
        return True

    def execute_lift(self, parameters: Dict) -> bool:
        """Execute lift action"""
        self.get_logger().info('Lifting object')

        # Simulate lift
        time.sleep(0.5)
        return True

    def execute_place(self, parameters: Dict) -> bool:
        """Execute place action"""
        target_location = parameters.get('location', 'table')
        self.get_logger().info(f'Placing object at {target_location}')

        # Simulate place
        time.sleep(0.5)
        return True

    def execute_localization(self, parameters: Dict) -> bool:
        """Execute localization action"""
        self.get_logger().info('Localizing robot')

        # Simulate localization
        time.sleep(0.2)
        return True

    def execute_path_planning(self, parameters: Dict) -> bool:
        """Execute path planning action"""
        target = parameters.get('target', 'destination')
        self.get_logger().info(f'Planning path to {target}')

        # Simulate path planning
        time.sleep(0.3)
        return True

    def execute_navigation_execution(self, parameters: Dict) -> bool:
        """Execute navigation along planned path"""
        self.get_logger().info('Executing navigation')

        # Simulate navigation execution
        cmd_vel = Twist()
        cmd_vel.linear.x = 0.2
        cmd_vel.angular.z = 0.0

        for _ in range(20):  # Simulate navigation
            if not self.execution_active:
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.linear.x = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

    def execute_move_forward(self, parameters: Dict) -> bool:
        """Execute move forward action"""
        duration = parameters.get('duration', 1.0)
        self.get_logger().info(f'Moving forward for {duration}s')

        cmd_vel = Twist()
        cmd_vel.linear.x = 0.3

        steps = int(duration / 0.1)
        for _ in range(steps):
            if not self.execution_active:
                cmd_vel.linear.x = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.linear.x = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

    def execute_move_backward(self, parameters: Dict) -> bool:
        """Execute move backward action"""
        duration = parameters.get('duration', 1.0)
        self.get_logger().info(f'Moving backward for {duration}s')

        cmd_vel = Twist()
        cmd_vel.linear.x = -0.3

        steps = int(duration / 0.1)
        for _ in range(steps):
            if not self.execution_active:
                cmd_vel.linear.x = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.linear.x = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

    def execute_turn_left(self, parameters: Dict) -> bool:
        """Execute turn left action"""
        duration = parameters.get('duration', 1.0)
        self.get_logger().info(f'Turning left for {duration}s')

        cmd_vel = Twist()
        cmd_vel.angular.z = 0.5

        steps = int(duration / 0.1)
        for _ in range(steps):
            if not self.execution_active:
                cmd_vel.angular.z = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.angular.z = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

    def execute_turn_right(self, parameters: Dict) -> bool:
        """Execute turn right action"""
        duration = parameters.get('duration', 1.0)
        self.get_logger().info(f'Turning right for {duration}s')

        cmd_vel = Twist()
        cmd_vel.angular.z = -0.5

        steps = int(duration / 0.1)
        for _ in range(steps):
            if not self.execution_active:
                cmd_vel.angular.z = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return False
            self.cmd_vel_pub.publish(cmd_vel)
            time.sleep(0.1)

        cmd_vel.angular.z = 0.0
        self.cmd_vel_pub.publish(cmd_vel)
        return True

def main(args=None):
    rclpy.init(args=args)
    node = PlanExecutionNode()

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

## Lab Exercise 4: Creating an Integrated LLM Planning System

### Step 1: Create Integrated Planning Node

Create a file called `integrated_llm_planning_node.py` that combines all components:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from geometry_msgs.msg import Twist
import openai
import json
import time
import threading
from typing import Dict, List

class IntegratedLLMPlanningNode(Node):
    def __init__(self):
        super().__init__('integrated_llm_planning_node')

        # Initialize OpenAI client
        self.client = openai.OpenAI()
        self.model = "gpt-4-turbo"

        # Robot context and capabilities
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

        # Execution state
        self.current_plan = None
        self.execution_active = False
        self.execution_thread = None

        # Create subscribers and publishers
        self.command_sub = self.create_subscription(
            String,
            '/high_level_command',
            self.command_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/llm_planning_status',
            10
        )

        self.response_pub = self.create_publisher(
            String,
            '/llm_response',
            10
        )

        self.plan_complete_pub = self.create_publisher(
            Bool,
            '/plan_complete',
            10
        )

        self.get_logger().info('Integrated LLM Planning Node initialized')

    def command_callback(self, msg):
        """Process high-level command through LLM planning"""
        command = msg.data
        self.get_logger().info(f'Received high-level command: {command}')

        try:
            # Generate plan using LLM
            plan = self.generate_comprehensive_plan(command)

            if plan and 'actions' in plan and plan['actions']:
                self.get_logger().info(f'Generated plan with {len(plan["actions"])} actions')

                # Execute the plan
                self.execute_plan(plan)

                # Generate response
                response = self.generate_response(plan, command)
                response_msg = String()
                response_msg.data = response
                self.response_pub.publish(response_msg)

                status_msg = String()
                status_msg.data = f'PLAN_STARTED: {len(plan["actions"])} actions'
                self.status_pub.publish(status_msg)

            else:
                response_msg = String()
                response_msg.data = "I couldn't create a plan for that command. Could you rephrase it?"
                self.response_pub.publish(response_msg)

                status_msg = String()
                status_msg.data = 'PLAN_FAILED'
                self.status_pub.publish(status_msg)

        except Exception as e:
            self.get_logger().error(f'LLM planning error: {e}')
            response_msg = String()
            response_msg.data = "I encountered an error processing your command."
            self.response_pub.publish(response_msg)

            status_msg = String()
            status_msg.data = f'ERROR: {str(e)}'
            self.status_pub.publish(status_msg)

    def generate_comprehensive_plan(self, command: str) -> Dict:
        """Generate comprehensive plan using LLM with full context"""
        prompt = self.create_comprehensive_prompt(command)

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": self.get_comprehensive_system_prompt()},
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

    def create_comprehensive_prompt(self, command: str) -> str:
        """Create comprehensive prompt for detailed planning"""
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

    def get_comprehensive_system_prompt(self) -> str:
        """Get system prompt for comprehensive planning"""
        return """
You are an advanced task planning AI for a humanoid robot. Create detailed, executable plans that consider:
1. Robot capabilities and limitations
2. Environmental constraints
3. Safety requirements
4. Current robot state
5. Efficient execution sequence

Each action should be specific enough for the robot to execute directly. Include preconditions and effects to ensure plan feasibility. If the command is ambiguous, create a plan that asks for clarification or makes reasonable assumptions based on context.
"""

    def execute_plan(self, plan: Dict):
        """Execute the generated plan"""
        if self.execution_thread and self.execution_thread.is_alive():
            # Wait for previous execution to complete
            self.execution_active = False
            self.execution_thread.join()

        self.current_plan = plan
        self.execution_active = True
        self.execution_thread = threading.Thread(target=self.execute_plan_thread)
        self.execution_thread.start()

    def execute_plan_thread(self):
        """Execute plan in separate thread"""
        if not self.current_plan:
            return

        actions = self.current_plan['actions']
        total_actions = len(actions)

        for i, action in enumerate(actions):
            if not self.execution_active:
                self.get_logger().info('Plan execution stopped by user')
                break

            self.get_logger().info(f'Executing action {i+1}/{total_actions}: {action["description"]}')

            # Update status
            status_msg = String()
            status_msg.data = f'EXECUTING: {action["description"]} ({i+1}/{total_actions})'
            self.status_pub.publish(status_msg)

            # Execute the action
            success = self.execute_single_action(action)

            if not success:
                self.get_logger().error(f'Action failed: {action["description"]}')
                break

            # Small delay between actions
            time.sleep(0.1)

        # Plan completed
        self.execution_active = False
        complete_msg = Bool()
        complete_msg.data = True
        self.plan_complete_pub.publish(complete_msg)

        self.get_logger().info('Plan execution completed')

    def execute_single_action(self, action: Dict) -> bool:
        """Execute a single action from the plan"""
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
        """Execute navigation-related actions"""
        cmd_vel = Twist()

        if 'forward' in action_name or 'ahead' in action_name:
            cmd_vel.linear.x = 0.3
        elif 'backward' in action_name or 'back' in action_name:
            cmd_vel.linear.x = -0.3
        elif 'left' in action_name:
            cmd_vel.angular.z = 0.5
        elif 'right' in action_name:
            cmd_vel.angular.z = -0.5
        else:
            # For go to location, we'd use navigation stack
            # For simulation, just move forward
            cmd_vel.linear.x = 0.2

        # Execute movement
        duration = parameters.get('duration', 2.0)
        steps = int(duration / 0.1)

        for _ in range(steps):
            if not self.execution_active:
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
        """Execute manipulation-related actions"""
        self.get_logger().info(f'Executing manipulation: {action_name}')

        # Simulate manipulation action
        time.sleep(1.0)  # Simulate gripper action
        return True

    def execute_perception_action(self, action_name: str, parameters: Dict) -> bool:
        """Execute perception-related actions"""
        self.get_logger().info(f'Executing perception: {action_name}')

        # Simulate perception action
        time.sleep(0.5)  # Simulate sensor processing
        return True

    def execute_communication_action(self, action_name: str, parameters: Dict) -> bool:
        """Execute communication-related actions"""
        self.get_logger().info(f'Executing communication: {action_name}')

        # In a real system, this would trigger speech synthesis
        # For simulation, just log
        return True

    def generate_response(self, plan: Dict, original_command: str) -> str:
        """Generate natural language response"""
        action_count = len(plan.get('actions', []))
        duration = plan.get('estimated_total_duration', 'unknown')
        confidence = plan.get('confidence', 0.0)

        if confidence < 0.5:
            response = f"I'll try to {plan.get('intent', 'perform the task')}, but I'm not completely sure about the details."
        else:
            response = f"I understand you want me to {plan.get('intent', 'perform the task')}. I'm creating a plan with {action_count} steps."

        if duration != 'unknown':
            response += f" It should take approximately {duration} seconds."

        return response

def main(args=None):
    rclpy.init(args=args)
    node = IntegratedLLMPlanningNode()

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

## Lab Exercise 5: Creating Launch Files

### Step 1: Create LLM Planning Launch File

Create a file called `llm_planning_system.launch.py` in the launch directory:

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

    # LLM Interface Node
    llm_interface_node = Node(
        package='robot_llm_lab',
        executable='llm_interface_node',
        name='llm_interface_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Task Planner Node
    task_planner_node = Node(
        package='robot_llm_lab',
        executable='task_planner_node',
        name='task_planner_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Plan Execution Node
    plan_execution_node = Node(
        package='robot_llm_lab',
        executable='plan_execution_node',
        name='plan_execution_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Integrated LLM Planning Node
    integrated_llm_node = Node(
        package='robot_llm_lab',
        executable='integrated_llm_planning_node',
        name='integrated_llm_planning_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    return LaunchDescription([
        use_sim_time,
        llm_interface_node,
        task_planner_node,
        plan_execution_node,
        integrated_llm_node,
    ])
```

## Lab Exercise 6: Creating Test Scripts

### Step 1: Create Test Script

Create a file called `llm_planning_tester.py` in the scripts directory:

```python
#!/usr/bin/env python3
"""
Test script for LLM-based planning system
This script allows testing of the LLM planning pipeline
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
import time
import json

class LLMPlanningTester(Node):
    def __init__(self):
        super().__init__('llm_planning_tester')

        # Create publishers
        self.command_pub = self.create_publisher(
            String,
            '/high_level_command',
            10
        )

        self.status_sub = self.create_subscription(
            String,
            '/llm_planning_status',
            self.status_callback,
            10
        )

        self.response_sub = self.create_subscription(
            String,
            '/llm_response',
            self.response_callback,
            10
        )

        self.plan_complete_sub = self.create_subscription(
            Bool,
            '/plan_complete',
            self.plan_complete_callback,
            10
        )

        # Test commands
        self.test_commands = [
            "Go to the kitchen and bring me a bottle of water",
            "Navigate to the living room and find my keys",
            "Move forward and turn left",
            "Go to the bedroom and wait there",
            "Find the red ball and bring it to me"
        ]

        self.test_index = 0
        self.waiting_for_completion = False

        # Create timer for testing
        self.test_timer = self.create_timer(10.0, self.run_tests)

        self.get_logger().info('LLM Planning Tester initialized')

    def status_callback(self, msg):
        """Handle status messages"""
        self.get_logger().info(f'Status: {msg.data}')

    def response_callback(self, msg):
        """Handle response messages"""
        self.get_logger().info(f'Response: {msg.data}')

    def plan_complete_callback(self, msg):
        """Handle plan completion messages"""
        if msg.data:
            self.get_logger().info('Plan completed')
            self.waiting_for_completion = False

    def run_tests(self):
        """Run automated tests"""
        if not self.waiting_for_completion and self.test_index < len(self.test_commands):
            command = self.test_commands[self.test_index]
            self.get_logger().info(f'Sending test command: {command}')

            # Send command
            cmd_msg = String()
            cmd_msg.data = command
            self.command_pub.publish(cmd_msg)

            self.waiting_for_completion = True
            self.test_index += 1
        elif self.test_index >= len(self.test_commands):
            self.get_logger().info('All tests completed')
            self.test_index = 0  # Reset for continuous testing

    def send_custom_command(self, command_text):
        """Send a custom command for testing"""
        cmd_msg = String()
        cmd_msg.data = command_text
        self.command_pub.publish(cmd_msg)
        self.get_logger().info(f'Custom command sent: {command_text}')

def main(args=None):
    rclpy.init(args=args)
    tester = LLMPlanningTester()

    print("LLM Planning Tester")
    print("Commands will be sent automatically every 10 seconds")
    print("Available commands:")
    for i, cmd in enumerate(tester.test_commands):
        print(f"  {i+1}. {cmd}")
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

## Running the LLM Planning System

### Step 1: Update setup.py

Update the `setup.py` file in the robot_llm_lab package:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

package_name = 'robot_llm_lab'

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
    description='LLM planning lab package for robotics',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'llm_interface_node = robot_llm_lab.llm_interface_node:main',
            'task_planner_node = robot_llm_lab.task_planner_node:main',
            'plan_execution_node = robot_llm_lab.plan_execution_node:main',
            'integrated_llm_planning_node = robot_llm_lab.integrated_llm_planning_node:main',
            'llm_planning_tester = robot_llm_lab.scripts.llm_planning_tester:main',
        ],
    },
)
```

### Step 2: Build the Package

```bash
cd ~/ros2_ws
colcon build --packages-select robot_llm_lab
source install/setup.bash
```

### Step 3: Run the LLM Planning System

```bash
# Terminal 1: Source workspace
source ~/ros2_ws/install/setup.bash

# Terminal 2: Run the LLM planning system
ros2 launch robot_llm_lab llm_planning_system.launch.py
```

### Step 4: Test LLM Commands

You can send commands to test the system:

```bash
# Send a command directly
ros2 topic pub /high_level_command std_msgs/String "data: 'Go to the kitchen and bring me a bottle'"

# Use the tester
ros2 run robot_llm_lab llm_planning_tester
```

## Verification Steps

1. Verify that all LLM planning nodes start without errors
2. Check that LLM generates appropriate task plans for commands
3. Confirm that plans are properly decomposed into executable actions
4. Verify that the execution system carries out the planned actions
5. Test that natural language responses are generated appropriately
6. Ensure error handling works for invalid commands

## Expected Outcome

After completing this lab, you should be able to:

- Integrate Large Language Models with ROS 2 for task planning
- Generate detailed task plans from natural language commands
- Decompose high-level plans into executable robot actions
- Execute complex multi-step tasks using LLM guidance
- Handle errors and ambiguous commands gracefully
- Test and debug the complete LLM planning pipeline

## Troubleshooting Tips

- Ensure your OpenAI API key is properly set in environment variables
- Check that your LLM service is accessible and responding
- Monitor token usage as LLM calls can be expensive
- Test with simple commands first, then progress to complex ones
- Verify that robot capabilities are properly communicated to the LLM
- Use the tester script to verify system functionality

## Next Steps

In the next module, you'll work on the capstone project that integrates all the concepts learned throughout the course into a complete autonomous humanoid robot system that can understand, plan, and execute complex tasks using Vision-Language-Action systems.