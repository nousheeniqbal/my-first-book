---
sidebar_position: 16
---

# Chapter 2: LLM-Based Task Planning

## Concept Overview

Large Language Models (LLMs) have revolutionized the field of artificial intelligence by demonstrating remarkable capabilities in reasoning, planning, and natural language understanding. In robotics, LLMs can serve as high-level task planners that interpret natural language commands and generate detailed action sequences for robots to execute. This chapter explores how to integrate LLMs with robotic systems for intelligent task planning and execution.

### Key LLM Concepts for Robotics

1. **Task Decomposition**: Breaking complex commands into executable subtasks
2. **Spatial Reasoning**: Understanding spatial relationships and navigation
3. **Context Awareness**: Maintaining state and context during long interactions
4. **Action Grounding**: Connecting abstract language concepts to concrete robot actions
5. **Safety Constraints**: Ensuring planned actions are safe and appropriate
6. **Multimodal Integration**: Combining language understanding with visual perception

### LLM-Robotics Integration Architecture

The integration of LLMs with robotic systems typically involves:

```
┌─────────────────┐    Natural    ┌─────────────────┐
│   Human        │ ────────────▶ │ LLM Task       │
│   Command      │   Language    │ Planner         │
│   (e.g.,      │               │                 │
│   "Bring me   │               │ ┌─────────────┐ │
│   the red      │               │ │ Task        │ │
│   cup from     │               │ │ Decomposer  │ │
│   the kitchen")│               │ └─────────────┘ │
└─────────────────┘               │ ┌─────────────┐ │
         │                        │ │ Spatial     │ │
         │ Parsed                 │ │ Reasoner    │ │
         │ Command                │ └─────────────┘ │
         ▼                        │ ┌─────────────┐ │
┌─────────────────┐    Plan       │ │ Action      │ │
│   LLM Planner   │ ────────────▶ │ │ Grounding   │ │
│                 │               │ └─────────────┘ │
│ ┌─────────────┐ │               └─────────────────┘
│ │ Reasoning   │ │                        │
│ │ Engine      │ │                        │ Grounded
│ └─────────────┘ │                        │ Actions
│ ┌─────────────┐ │                        ▼
│ │ Knowledge   │ │               ┌─────────────────┐
│ │ Base        │ │               │  ROS 2 Action   │
│ └─────────────┘ │               │  Interface      │
└─────────────────┘               │                 │
         │                        │ ┌─────────────┐ │
         │ Action Plan            │ │ Navigation  │ │
         ▼                        │ │ (Nav2)      │ │
┌─────────────────┐               │ └─────────────┘ │
│   Plan Executor │               │ ┌─────────────┐ │
│                 │               │ │ Manipulation│ │
│ ┌─────────────┐ │               │ │ (MoveIt)    │ │
│ │ Action      │ │               │ └─────────────┘ │
│ │ Sequencer   │ │               │ ┌─────────────┐ │
│ └─────────────┘ │               │ │ Perception  │ │
│ ┌─────────────┐ │               │ │ (OpenCV)    │ │
│ │ Safety      │ │               │ └─────────────┘ │
│ │ Monitor     │ │               └─────────────────┘
│ └─────────────┘ │
└─────────────────┘
```

## Code Snippets

### LLM Task Planner Node

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import PoseStamped
from action_msgs.msg import GoalStatus
from rclpy.action import ActionClient
from nav2_msgs.action import NavigateToPose
from manipulation_msgs.action import PickUpObject  # Hypothetical message
import openai
import json
import re
from typing import Dict, List, Any

class LLMTaskPlannerNode(Node):
    def __init__(self):
        super().__init__('llm_task_planner_node')

        # Create subscriber for high-level commands
        self.command_sub = self.create_subscription(
            String,
            '/high_level_commands',
            self.command_callback,
            10
        )

        # Create publisher for action sequences
        self.action_pub = self.create_publisher(
            String,
            '/action_sequence',
            10
        )

        # Initialize OpenAI client
        # Note: In practice, you would use environment variables for API keys
        # openai.api_key = os.environ.get("OPENAI_API_KEY")
        # For this example, we'll simulate the LLM responses

        # Action clients
        self.nav_client = ActionClient(self, NavigateToPose, 'navigate_to_pose')
        # self.manip_client = ActionClient(self, PickUpObject, 'pick_up_object')

        # Task planning state
        self.current_task = None
        self.task_history = []
        self.robot_capabilities = [
            "navigation",
            "object manipulation",
            "grasping",
            "camera access",
            "speech output"
        ]

        self.get_logger().info('LLM Task Planner node initialized')

    def command_callback(self, msg):
        """Process high-level command through LLM"""
        command = msg.data
        self.get_logger().info(f'Received high-level command: {command}')

        # Plan task using LLM (simulated)
        action_sequence = self.plan_task_with_llm(command)

        # Publish action sequence
        action_msg = String()
        action_msg.data = json.dumps(action_sequence)
        self.action_pub.publish(action_msg)

        self.get_logger().info(f'Planned action sequence: {action_sequence}')

    def plan_task_with_llm(self, command: str) -> List[Dict[str, Any]]:
        """Plan task using LLM (simulated implementation)"""
        # In a real implementation, this would call an LLM API
        # For this example, we'll simulate the LLM planning process

        # Example: "Bring me the red cup from the kitchen"
        if "bring" in command.lower() and "from" in command.lower():
            # Extract object and location
            import re
            match = re.search(r'bring.*?(\w+)\s+(\w+)\s+from\s+(.+)', command.lower())
            if match:
                # This is a simplified extraction
                object_desc = f"{match.group(1)} {match.group(2)}"  # e.g., "red cup"
                location = match.group(3)  # e.g., "the kitchen"

                # Create action sequence
                actions = [
                    {
                        "action": "navigate",
                        "target_location": location,
                        "description": f"Navigate to {location}"
                    },
                    {
                        "action": "find_object",
                        "object_type": object_desc,
                        "description": f"Find the {object_desc}"
                    },
                    {
                        "action": "pick_up",
                        "object_type": object_desc,
                        "description": f"Pick up the {object_desc}"
                    },
                    {
                        "action": "navigate",
                        "target_location": "original_position",
                        "description": "Return to original position"
                    },
                    {
                        "action": "deliver",
                        "description": "Deliver object to user"
                    }
                ]
                return actions

        # Example: "Go to the kitchen and take a picture"
        elif "go to" in command.lower() and "picture" in command.lower():
            match = re.search(r'go to (.+?) and', command.lower())
            if match:
                location = match.group(1)

                actions = [
                    {
                        "action": "navigate",
                        "target_location": location,
                        "description": f"Navigate to {location}"
                    },
                    {
                        "action": "take_picture",
                        "description": "Take a picture of the scene"
                    },
                    {
                        "action": "describe_scene",
                        "description": "Describe what was captured"
                    }
                ]
                return actions

        # Default: simple navigation
        else:
            actions = [
                {
                    "action": "navigate",
                    "target_location": command,
                    "description": f"Navigate to {command}"
                }
            ]
            return actions

    def execute_action_sequence(self, actions: List[Dict[str, Any]]):
        """Execute the planned action sequence"""
        for i, action in enumerate(actions):
            self.get_logger().info(f'Executing action {i+1}/{len(actions)}: {action["description"]}')

            # Execute based on action type
            if action["action"] == "navigate":
                self.navigate_to_location(action["target_location"])
            elif action["action"] == "find_object":
                self.find_object(action["object_type"])
            elif action["action"] == "pick_up":
                self.pick_up_object(action["object_type"])
            elif action["action"] == "take_picture":
                self.take_picture()
            elif action["action"] == "deliver":
                self.deliver_object()

            # Add delay between actions (in real system, wait for completion)
            import time
            time.sleep(2)

    def navigate_to_location(self, location: str):
        """Navigate to a specific location"""
        self.get_logger().info(f'Navigating to {location}')
        # In a real system, this would send navigation goals
        # based on a map of known locations

    def find_object(self, object_type: str):
        """Find a specific object using perception"""
        self.get_logger().info(f'Looking for {object_type}')
        # In a real system, this would use computer vision

    def pick_up_object(self, object_type: str):
        """Pick up an object (simulated)"""
        self.get_logger().info(f'Picking up {object_type}')
        # In a real system, this would use manipulation planning

    def take_picture(self):
        """Take a picture with the robot's camera"""
        self.get_logger().info('Taking picture')
        # In a real system, this would trigger camera capture

    def deliver_object(self):
        """Deliver object to user"""
        self.get_logger().info('Delivering object')
        # In a real system, this would involve approaching user and releasing object

def main(args=None):
    rclpy.init(args=args)
    node = LLMTaskPlannerNode()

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

### Context-Aware LLM Planner

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String, Bool
from geometry_msgs.msg import PoseWithCovarianceStamped
from sensor_msgs.msg import Image
from cv_bridge import CvBridge
import json
import time
from dataclasses import dataclass
from typing import Dict, List, Optional

@dataclass
class RobotState:
    """Data class to track robot state"""
    location: str = "unknown"
    carrying_object: Optional[str] = None
    battery_level: float = 100.0
    last_seen_objects: List[str] = None
    time: float = 0.0

class ContextAwareLLMPlannerNode(Node):
    def __init__(self):
        super().__init__('context_aware_llm_planner')

        # Create subscribers
        self.command_sub = self.create_subscription(
            String,
            '/high_level_commands',
            self.command_callback,
            10
        )

        self.location_sub = self.create_subscription(
            PoseWithCovarianceStamped,
            '/amcl_pose',
            self.location_callback,
            10
        )

        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.battery_sub = self.create_subscription(
            String,
            '/battery_status',
            self.battery_callback,
            10
        )

        # Create publishers
        self.action_pub = self.create_publisher(
            String,
            '/contextual_action_sequence',
            10
        )

        self.response_pub = self.create_publisher(
            String,
            '/planner_response',
            10
        )

        # Initialize components
        self.bridge = CvBridge()
        self.robot_state = RobotState()
        self.conversation_history = []
        self.location_map = {
            "kitchen": (2.0, 2.0, 0.0),
            "living_room": (0.0, 0.0, 0.0),
            "bedroom": (-2.0, 2.0, 0.0),
            "office": (2.0, -2.0, 0.0),
            "charging_station": (0.0, -2.0, 0.0)
        }

        # Object knowledge base
        self.object_knowledge = {
            "cup": {"graspable": True, "movable": True, "typical_locations": ["kitchen", "office"]},
            "book": {"graspable": True, "movable": True, "typical_locations": ["office", "living_room"]},
            "phone": {"graspable": True, "movable": True, "typical_locations": ["office", "bedroom"]},
            "water": {"graspable": False, "movable": False, "typical_locations": ["kitchen"]}
        }

        self.get_logger().info('Context-aware LLM Planner initialized')

    def command_callback(self, msg):
        """Process command with context awareness"""
        command = msg.data
        self.get_logger().info(f'Received command with context: {command}')

        # Add to conversation history
        self.conversation_history.append({
            "role": "user",
            "content": command,
            "timestamp": time.time()
        })

        # Plan task considering current context
        action_sequence = self.plan_task_with_context(command)

        # Publish action sequence
        action_msg = String()
        action_msg.data = json.dumps({
            "actions": action_sequence,
            "context": self.robot_state.__dict__
        })
        self.action_pub.publish(action_msg)

        # Generate response
        response = self.generate_response(command, action_sequence)
        response_msg = String()
        response_msg.data = response
        self.response_pub.publish(response_msg)

    def location_callback(self, msg):
        """Update robot location"""
        # This is a simplified location update
        # In practice, you'd match against known locations
        self.robot_state.location = "unknown"  # Would be determined from pose

    def image_callback(self, msg):
        """Process camera image for object detection"""
        try:
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
            # In a real system, this would run object detection
            # For simulation, we'll just update the timestamp
            self.robot_state.time = time.time()
        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def battery_callback(self, msg):
        """Update battery level"""
        try:
            battery_data = json.loads(msg.data)
            self.robot_state.battery_level = battery_data.get("level", 100.0)
        except Exception as e:
            self.get_logger().error(f'Error parsing battery data: {e}')

    def plan_task_with_context(self, command: str) -> List[Dict]:
        """Plan task considering current robot state and context"""
        actions = []

        # Check if robot needs to charge
        if self.robot_state.battery_level < 20.0:
            actions.append({
                "action": "navigate",
                "target_location": "charging_station",
                "reason": "Battery low",
                "priority": "high"
            })
            return actions

        # Process command based on context
        command_lower = command.lower()

        # Handle object retrieval tasks
        if any(word in command_lower for word in ["bring", "get", "fetch", "pick up"]):
            # Extract object type
            for obj_type in self.object_knowledge.keys():
                if obj_type in command_lower:
                    # Check if robot is already carrying something
                    if self.robot_state.carrying_object:
                        actions.append({
                            "action": "place_object",
                            "target_location": "safe_place",
                            "reason": "Free hands to pick up new object",
                            "priority": "medium"
                        })

                    # Find where object is likely to be
                    typical_locations = self.object_knowledge[obj_type]["typical_locations"]
                    target_location = typical_locations[0]  # Go to first typical location

                    actions.extend([
                        {
                            "action": "navigate",
                            "target_location": target_location,
                            "reason": f"Look for {obj_type} in {target_location}",
                            "priority": "medium"
                        },
                        {
                            "action": "find_object",
                            "object_type": obj_type,
                            "reason": f"Locate the {obj_type}",
                            "priority": "medium"
                        },
                        {
                            "action": "pick_up",
                            "object_type": obj_type,
                            "reason": f"Grasp the {obj_type}",
                            "priority": "medium"
                        },
                        {
                            "action": "navigate",
                            "target_location": "user_location",
                            "reason": "Return to user",
                            "priority": "medium"
                        },
                        {
                            "action": "deliver",
                            "object_type": obj_type,
                            "reason": "Hand over the object",
                            "priority": "high"
                        }
                    ])
                    break

        # Handle navigation tasks
        elif any(word in command_lower for word in ["go to", "navigate to", "move to"]):
            for location in self.location_map.keys():
                if location.replace("_", " ") in command_lower:
                    actions.append({
                        "action": "navigate",
                        "target_location": location,
                        "reason": f"User requested navigation to {location}",
                        "priority": "medium"
                    })
                    break

        # Handle information tasks
        elif any(word in command_lower for word in ["what", "describe", "tell me"]):
            actions.append({
                "action": "analyze_scene",
                "reason": "User requested scene analysis",
                "priority": "low"
            })
            actions.append({
                "action": "describe_scene",
                "reason": "Provide scene description",
                "priority": "low"
            })

        return actions

    def generate_response(self, command: str, action_sequence: List[Dict]) -> str:
        """Generate natural language response to user"""
        if not action_sequence:
            return "I'm not sure how to help with that. Can you rephrase your request?"

        # Generate a response based on the first action
        first_action = action_sequence[0]
        action_type = first_action["action"]

        if action_type == "navigate":
            location = first_action["target_location"]
            return f"Okay, I'll navigate to the {location}. This should take a few minutes."
        elif action_type == "find_object":
            obj_type = first_action["object_type"]
            return f"I'll look for the {obj_type} for you."
        elif action_type == "pick_up":
            obj_type = first_action["object_type"]
            return f"I'll pick up the {obj_type}."
        else:
            return f"Okay, I'll {action_type.replace('_', ' ')} as requested."

def main(args=None):
    rclpy.init(args=args)
    node = ContextAwareLLMPlannerNode()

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

### Safety-Constrained LLM Planner

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Twist
from sensor_msgs.msg import LaserScan
from action_msgs.msg import GoalStatus
import json
from typing import Dict, List, Tuple
from dataclasses import dataclass

@dataclass
class SafetyConstraint:
    """Safety constraint definition"""
    name: str
    description: str
    check_function: str  # Name of the function to call
    priority: int  # Higher number = higher priority

class SafetyConstrainedLLMPlannerNode(Node):
    def __init__(self):
        super().__init__('safety_constrained_llm_planner')

        # Create subscribers
        self.command_sub = self.create_subscription(
            String,
            '/high_level_commands',
            self.command_callback,
            10
        )

        self.scan_sub = self.create_subscription(
            LaserScan,
            '/scan',
            self.scan_callback,
            10
        )

        # Create publishers
        self.action_pub = self.create_publisher(
            String,
            '/safe_action_sequence',
            10
        )

        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.safety_pub = self.create_publisher(String, '/safety_status', 10)

        # Initialize state
        self.laser_data = None
        self.safety_violations = []
        self.robot_pose = (0.0, 0.0, 0.0)  # x, y, theta

        # Define safety constraints
        self.safety_constraints = [
            SafetyConstraint(
                name="obstacle_avoidance",
                description="Avoid collisions with obstacles",
                check_function="check_obstacle_safety",
                priority=10
            ),
            SafetyConstraint(
                name="human_safety",
                description="Maintain safe distance from humans",
                check_function="check_human_safety",
                priority=9
            ),
            SafetyConstraint(
                name="navigation_bounds",
                description="Stay within designated navigation area",
                check_function="check_navigation_bounds",
                priority=8
            ),
            SafetyConstraint(
                name="speed_limits",
                description="Respect speed limits in different areas",
                check_function="check_speed_limits",
                priority=7
            )
        ]

        self.get_logger().info('Safety-constrained LLM Planner initialized')

    def command_callback(self, msg):
        """Process command with safety constraints"""
        command = msg.data
        self.get_logger().info(f'Received command: {command}')

        # Plan task
        action_sequence = self.plan_task(command)

        # Apply safety constraints
        safe_action_sequence = self.apply_safety_constraints(action_sequence)

        # Publish safe action sequence
        action_msg = String()
        action_msg.data = json.dumps({
            "actions": safe_action_sequence,
            "safety_constraints_applied": [c.name for c in self.safety_constraints],
            "violations": self.safety_violations
        })
        self.action_pub.publish(action_msg)

        # Clear previous violations
        self.safety_violations = []

    def scan_callback(self, msg):
        """Update laser scan data"""
        self.laser_data = msg

    def plan_task(self, command: str) -> List[Dict]:
        """Basic task planning (simplified)"""
        # This would normally use an LLM
        # For this example, we'll create simple action sequences
        if "navigate" in command.lower() or "go to" in command.lower():
            return [
                {
                    "action": "navigate",
                    "target": (2.0, 2.0),  # Example coordinates
                    "description": "Navigate to target location"
                }
            ]
        elif "explore" in command.lower():
            return [
                {
                    "action": "explore_area",
                    "description": "Explore the surrounding area"
                }
            ]
        else:
            return [
                {
                    "action": "idle",
                    "description": "Wait for next command"
                }
            ]

    def apply_safety_constraints(self, action_sequence: List[Dict]) -> List[Dict]:
        """Apply safety constraints to action sequence"""
        constrained_sequence = []

        for action in action_sequence:
            # Check each safety constraint
            is_safe = True
            for constraint in sorted(self.safety_constraints, key=lambda x: x.priority, reverse=True):
                check_method = getattr(self, constraint.check_function)
                if not check_method(action):
                    is_safe = False
                    self.safety_violations.append({
                        "constraint": constraint.name,
                        "action": action["action"],
                        "description": constraint.description
                    })
                    self.get_logger().warn(f'Safety violation: {constraint.name} for action {action["action"]}')

            # If action is safe, add to sequence
            if is_safe:
                constrained_sequence.append(action)
            else:
                # Add a safe alternative
                safe_action = self.get_safe_alternative(action)
                if safe_action:
                    constrained_sequence.append(safe_action)

        return constrained_sequence

    def check_obstacle_safety(self, action: Dict) -> bool:
        """Check if action would cause collision with obstacles"""
        if not self.laser_data:
            return True  # Can't check, assume safe

        # Check if navigation action has obstacles in path
        if action["action"] == "navigate":
            # Simplified check: look for obstacles in front
            front_range = len(self.laser_data.ranges) // 2
            if front_range < len(self.laser_data.ranges):
                min_distance = min(self.laser_data.ranges[front_range-5:front_range+5])
                if min_distance < 0.5:  # Less than 50cm
                    return False

        return True

    def check_human_safety(self, action: Dict) -> bool:
        """Check if action respects human safety"""
        # For this example, assume safe if not navigating too close to humans
        # In a real system, this would use person detection
        return True

    def check_navigation_bounds(self, action: Dict) -> bool:
        """Check if action stays within navigation bounds"""
        # Define safe navigation area (example: -5m to 5m in x and y)
        if action["action"] == "navigate":
            if isinstance(action.get("target"), tuple) and len(action["target"]) >= 2:
                x, y = action["target"][0], action["target"][1]
                if abs(x) > 5.0 or abs(y) > 5.0:
                    return False

        return True

    def check_speed_limits(self, action: Dict) -> bool:
        """Check if action respects speed limits"""
        # For movement actions, check if within limits
        return True

    def get_safe_alternative(self, action: Dict) -> Dict:
        """Get a safe alternative action"""
        if action["action"] == "navigate":
            # Try to find a safer path or delay action
            return {
                "action": "wait_and_assess",
                "description": "Waiting to assess safety before proceeding",
                "original_intention": action["description"]
            }
        elif action["action"] == "explore_area":
            # Modify exploration to be more cautious
            return {
                "action": "safe_explore",
                "description": "Exploring area with extra caution",
                "original_intention": action["description"]
            }
        else:
            # For other actions, return an idle action
            return {
                "action": "idle",
                "description": "Waiting for safe conditions",
                "original_intention": action["description"]
            }

    def publish_safety_status(self):
        """Publish current safety status"""
        status_msg = String()
        status_msg.data = json.dumps({
            "violations": self.safety_violations,
            "constraints": [c.name for c in self.safety_constraints],
            "timestamp": self.get_clock().now().to_msg()
        })
        self.safety_pub.publish(status_msg)

def main(args=None):
    rclpy.init(args=args)
    node = SafetyConstrainedLLMPlannerNode()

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

### Lab 4.2.1: Setting up LLM Task Planning System

#### Objective
Create and test a basic LLM-based task planning system for robot command interpretation.

#### Prerequisites
- Completed Module 4, Chapter 1
- OpenAI API key (or alternative LLM service)
- ROS 2 with required dependencies

#### Steps

1. **Create LLM Planning Package**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python llm_planning
   cd ~/ros2_ws/src/llm_planning
   ```

2. **Update Package Dependencies**
   Edit `package.xml` to add required dependencies:
   ```xml
   <depend>rclpy</depend>
   <depend>std_msgs</depend>
   <depend>geometry_msgs</depend>
   <depend>sensor_msgs</depend>
   <depend>nav2_msgs</depend>
   <depend>cv_bridge</depend>
   ```

3. **Install LLM Dependencies**
   ```bash
   pip install openai transformers torch
   ```

4. **Create Basic LLM Planner**
   Create `llm_planning/llm_task_planner.py` with the LLM Task Planner Node code from above.

5. **Create Context-Aware Planner**
   Create `llm_planning/context_aware_planner.py` with the Context-Aware LLM Planner code from above.

6. **Create Safety-Constrained Planner**
   Create `llm_planning/safety_constrained_planner.py` with the Safety-Constrained LLM Planner code from above.

7. **Update setup.py**
   Add the scripts to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'llm_planner = llm_planning.llm_task_planner:main',
           'context_planner = llm_planning.context_aware_planner:main',
           'safety_planner = llm_planning.safety_constrained_planner:main',
       ],
   },
   ```

8. **Build the Package**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select llm_planning
   source install/setup.bash
   ```

9. **Test Basic LLM Planning**
   ```bash
   # Terminal 1: Run the basic LLM planner
   ros2 run llm_planning llm_planner

   # Terminal 2: Send a test command
   ros2 topic pub /high_level_commands std_msgs/String "data: 'Bring me the red cup from the kitchen'"

   # Terminal 3: Monitor the action sequence
   ros2 topic echo /action_sequence
   ```

#### Expected Results
- LLM planner node running and processing high-level commands
- Action sequences generated based on natural language input
- Proper task decomposition into executable robot actions

### Lab 4.2.2: Testing Context-Aware and Safety-Constrained Planning

#### Objective
Test advanced LLM planning features including context awareness and safety constraints.

#### Steps

1. **Run Context-Aware Planner**
   ```bash
   # Terminal 1: Start Gazebo simulation with objects
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Run context-aware planner
   ros2 run llm_planning context_planner

   # Terminal 3: Run safety-constrained planner
   ros2 run llm_planning safety_planner
   ```

2. **Test Context Awareness**
   ```bash
   # Send commands that require context understanding
   ros2 topic pub /high_level_commands std_msgs/String "data: 'Get me a book'"

   # Monitor the contextual action sequence
   ros2 topic echo /contextual_action_sequence
   ```

3. **Test Safety Constraints**
   ```bash
   # Publish mock laser scan data with obstacles
   ros2 topic pub /scan sensor_msgs/LaserScan "header:
     stamp:
       sec: 0
       nanosec: 0
     frame_id: 'laser_frame'
   angle_min: -1.57
   angle_max: 1.57
   angle_increment: 0.01
   time_increment: 0.0
   scan_time: 0.0
   range_min: 0.0
   range_max: 10.0
   ranges: [0.3, 0.3, 0.3, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]  # Obstacle at 0.3m"
   ```

4. **Monitor Safety Status**
   ```bash
   # Monitor safety status
   ros2 topic echo /safety_status
   ```

5. **Evaluate Planning Performance**
   - Test various commands that require context understanding
   - Verify safety constraints are properly applied
   - Check that alternative actions are generated when safety is compromised
   - Assess the quality of task decomposition

6. **Test Complex Scenarios**
   ```bash
   # Test a complex command
   ros2 topic pub /high_level_commands std_msgs/String "data: 'Go to the kitchen, find the water bottle, and bring it to me'"

   # Monitor the detailed action sequence
   ros2 topic echo /safe_action_sequence
   ```

#### Expected Results
- Context-aware planner considering robot state and environment
- Safety-constrained planner preventing unsafe actions
- Proper handling of complex multi-step tasks
- Appropriate alternative actions when constraints are violated

## Key Takeaways

- LLMs enable high-level task planning from natural language commands
- Context awareness improves task planning quality and efficiency
- Safety constraints are essential for reliable robot operation
- Task decomposition breaks complex commands into executable actions
- Proper state tracking enables coherent long-term interactions
- Multimodal integration connects language understanding with perception

In the next chapter, we'll explore how to execute planned actions through ROS 2 interfaces and create the complete VLA system.