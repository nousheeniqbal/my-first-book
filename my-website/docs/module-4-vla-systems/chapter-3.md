---
sidebar_position: 4
---

# Chapter 3: Action Execution - Physical Implementation

## Introduction to Action Execution in Robotics

Action execution is the physical manifestation of the robot's understanding, whether derived from vision processing, language comprehension, or combined Vision-Language-Action (VLA) systems. This chapter explores how robots translate high-level goals and commands into precise physical movements and behaviors.

### The Action Execution Pipeline

The action execution pipeline typically follows this sequence:

1. **Goal Interpretation**: Understanding what needs to be accomplished
2. **Task Planning**: Breaking down goals into executable steps
3. **Motion Planning**: Generating collision-free paths for robot components
4. **Control Execution**: Sending commands to robot actuators
5. **Feedback Integration**: Using sensors to adjust and refine actions
6. **Success Verification**: Confirming task completion

### Types of Actions in Robotics

Robots can execute various types of actions:

- **Navigation Actions**: Moving the robot base through space
- **Manipulation Actions**: Controlling robot arms and grippers
- **Perception Actions**: Controlling sensors and cameras
- **Communication Actions**: Speaking, gesturing, or displaying information
- **Interaction Actions**: Physical contact with objects or humans

## Task Planning and Decomposition

### Hierarchical Task Planning

Complex actions need to be broken down into manageable subtasks:

```python
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Pose, Point
from std_msgs.msg import String
from typing import List, Dict, Any
import json

class TaskPlanner:
    def __init__(self):
        """Initialize hierarchical task planning system"""
        self.task_hierarchy = {
            'fetch_object': [
                'navigate_to_object_location',
                'approach_object',
                'grasp_object',
                'lift_object',
                'navigate_to_destination',
                'place_object'
            ],
            'navigate_to_location': [
                'localize_robot',
                'plan_path',
                'execute_navigation'
            ],
            'follow_person': [
                'detect_person',
                'maintain_distance',
                'avoid_obstacles'
            ]
        }

    def decompose_task(self, task: str, parameters: Dict = None) -> List[Dict]:
        """Decompose high-level task into subtasks"""
        if task not in self.task_hierarchy:
            return [{'action': task, 'parameters': parameters or {}}]

        subtasks = []
        for subtask in self.task_hierarchy[task]:
            subtask_params = self.get_subtask_parameters(subtask, parameters or {})
            subtasks.append({
                'action': subtask,
                'parameters': subtask_params,
                'completed': False
            })

        return subtasks

    def get_subtask_parameters(self, subtask: str, parent_params: Dict) -> Dict:
        """Get parameters specific to a subtask"""
        params = parent_params.copy()

        if subtask == 'navigate_to_object_location':
            params['target'] = parent_params.get('object_location')
        elif subtask == 'grasp_object':
            params['object'] = parent_params.get('target_object')
            params['approach_angle'] = 0.0  # Default approach angle
        elif subtask == 'navigate_to_destination':
            params['target'] = parent_params.get('delivery_location')

        return params

class ActionExecutionNode(Node):
    def __init__(self):
        super().__init__('action_execution_node')

        # Initialize task planning
        self.task_planner = TaskPlanner()
        self.current_task = None
        self.task_queue = []
        self.subtask_index = 0

        # ROS 2 interfaces
        self.task_sub = self.create_subscription(
            String, '/high_level_task', self.task_callback, 10)
        self.status_pub = self.create_publisher(
            String, '/task_status', 10)

        self.get_logger().info('Action Execution Node initialized')

    def task_callback(self, msg):
        """Receive high-level task commands"""
        try:
            task_data = json.loads(msg.data)
            task_type = task_data.get('type')
            parameters = task_data.get('parameters', {})

            self.get_logger().info(f'Received task: {task_type} with params: {parameters}')

            # Decompose task into subtasks
            subtasks = self.task_planner.decompose_task(task_type, parameters)
            self.task_queue = subtasks
            self.current_task = task_type
            self.subtask_index = 0

            self.get_logger().info(f'Decomposed into {len(subtasks)} subtasks')

            # Start executing the first subtask
            if self.task_queue:
                self.execute_current_subtask()

        except json.JSONDecodeError:
            self.get_logger().error(f'Invalid JSON in task message: {msg.data}')
        except Exception as e:
            self.get_logger().error(f'Error processing task: {e}')

    def execute_current_subtask(self):
        """Execute the current subtask in the queue"""
        if self.subtask_index >= len(self.task_queue):
            self.task_completed()
            return

        current_subtask = self.task_queue[self.subtask_index]
        self.get_logger().info(f'Executing subtask: {current_subtask["action"]}')

        # Execute based on subtask type
        success = self.execute_subtask(current_subtask)

        if success:
            # Mark subtask as completed
            self.task_queue[self.subtask_index]['completed'] = True
            self.subtask_index += 1

            # Execute next subtask
            if self.subtask_index < len(self.task_queue):
                self.execute_current_subtask()
            else:
                self.task_completed()
        else:
            self.get_logger().error(f'Subtask failed: {current_subtask["action"]}')
            self.task_failed()

    def execute_subtask(self, subtask: Dict) -> bool:
        """Execute a specific subtask"""
        action = subtask['action']
        params = subtask['parameters']

        if action == 'navigate_to_object_location':
            return self.navigate_to_location(params.get('target'))
        elif action == 'approach_object':
            return self.approach_object(params)
        elif action == 'grasp_object':
            return self.grasp_object(params)
        elif action == 'lift_object':
            return self.lift_object(params)
        elif action == 'navigate_to_destination':
            return self.navigate_to_location(params.get('target'))
        elif action == 'place_object':
            return self.place_object(params)
        elif action == 'localize_robot':
            return self.localize_robot()
        elif action == 'plan_path':
            return self.plan_path(params)
        elif action == 'execute_navigation':
            return self.execute_navigation(params)
        else:
            self.get_logger().error(f'Unknown action: {action}')
            return False

    def navigate_to_location(self, target) -> bool:
        """Navigate robot to specified location"""
        # In a real implementation, this would call navigation stack
        self.get_logger().info(f'Navigating to location: {target}')
        # Simulate navigation success
        return True

    def approach_object(self, params) -> bool:
        """Approach target object"""
        self.get_logger().info(f'Approaching object: {params.get("object")}')
        # Simulate approach success
        return True

    def grasp_object(self, params) -> bool:
        """Grasp target object"""
        self.get_logger().info(f'Grasping object: {params.get("object")}')
        # Simulate grasp success
        return True

    def lift_object(self, params) -> bool:
        """Lift grasped object"""
        self.get_logger().info('Lifting object')
        # Simulate lift success
        return True

    def place_object(self, params) -> bool:
        """Place object at destination"""
        self.get_logger().info('Placing object')
        # Simulate placement success
        return True

    def localize_robot(self) -> bool:
        """Localize robot in environment"""
        self.get_logger().info('Localizing robot')
        # Simulate localization success
        return True

    def plan_path(self, params) -> bool:
        """Plan path to destination"""
        self.get_logger().info('Planning path')
        # Simulate path planning success
        return True

    def execute_navigation(self, params) -> bool:
        """Execute navigation along planned path"""
        self.get_logger().info('Executing navigation')
        # Simulate navigation execution success
        return True

    def task_completed(self):
        """Handle task completion"""
        self.get_logger().info(f'Task {self.current_task} completed successfully')
        status_msg = String()
        status_msg.data = f'TASK_COMPLETED: {self.current_task}'
        self.status_pub.publish(status_msg)

        # Reset for next task
        self.current_task = None
        self.task_queue = []

    def task_failed(self):
        """Handle task failure"""
        self.get_logger().error(f'Task {self.current_task} failed')
        status_msg = String()
        status_msg.data = f'TASK_FAILED: {self.current_task}'
        self.status_pub.publish(status_msg)

        # Reset for next task
        self.current_task = None
        self.task_queue = []
```

### Behavior Trees for Action Sequencing

Behavior trees provide a structured approach to complex action sequences:

```python
from enum import Enum
from typing import List, Optional

class NodeStatus(Enum):
    SUCCESS = 1
    FAILURE = 2
    RUNNING = 3

class BehaviorNode:
    def __init__(self, name: str):
        self.name = name
        self.status = NodeStatus.RUNNING

    def tick(self) -> NodeStatus:
        """Execute one cycle of the behavior"""
        pass

class ActionNode(BehaviorNode):
    def __init__(self, name: str, action_func):
        super().__init__(name)
        self.action_func = action_func
        self.running = False

    def tick(self) -> NodeStatus:
        if not self.running:
            # Start action
            result = self.action_func()
            if result == 'RUNNING':
                self.running = True
                return NodeStatus.RUNNING
            else:
                return NodeStatus.SUCCESS if result == 'SUCCESS' else NodeStatus.FAILURE
        else:
            # Continue running action
            result = self.action_func(continue_execution=True)
            if result == 'SUCCESS':
                self.running = False
                return NodeStatus.SUCCESS
            elif result == 'FAILURE':
                self.running = False
                return NodeStatus.FAILURE
            else:
                return NodeStatus.RUNNING

class ConditionNode(BehaviorNode):
    def __init__(self, name: str, condition_func):
        super().__init__(name)
        self.condition_func = condition_func

    def tick(self) -> NodeStatus:
        if self.condition_func():
            return NodeStatus.SUCCESS
        else:
            return NodeStatus.FAILURE

class SequenceNode(BehaviorNode):
    def __init__(self, name: str, children: List[BehaviorNode]):
        super().__init__(name)
        self.children = children
        self.current_child_index = 0

    def tick(self) -> NodeStatus:
        while self.current_child_index < len(self.children):
            child_status = self.children[self.current_child_index].tick()

            if child_status == NodeStatus.RUNNING:
                return NodeStatus.RUNNING
            elif child_status == NodeStatus.FAILURE:
                # Reset for next attempt
                self.current_child_index = 0
                return NodeStatus.FAILURE
            else:  # SUCCESS
                self.current_child_index += 1

        # All children succeeded
        self.current_child_index = 0
        return NodeStatus.SUCCESS

class SelectorNode(BehaviorNode):
    def __init__(self, name: str, children: List[BehaviorNode]):
        super().__init__(name)
        self.children = children
        self.current_child_index = 0

    def tick(self) -> NodeStatus:
        while self.current_child_index < len(self.children):
            child_status = self.children[self.current_child_index].tick()

            if child_status == NodeStatus.RUNNING:
                return NodeStatus.RUNNING
            elif child_status == NodeStatus.SUCCESS:
                # Reset for next attempt
                self.current_child_index = 0
                return NodeStatus.SUCCESS
            else:  # FAILURE
                self.current_child_index += 1

        # All children failed
        self.current_child_index = 0
        return NodeStatus.FAILURE

# Example behavior tree for fetching an object
class FetchObjectBehaviorTree:
    def __init__(self, robot_interface):
        self.robot_interface = robot_interface

        # Build behavior tree
        self.root = SequenceNode("Fetch Object Task", [
            ActionNode("Navigate to Object Location", self.navigate_to_object),
            ConditionNode("Object Detected?", self.is_object_detected),
            ActionNode("Approach Object", self.approach_object),
            ActionNode("Grasp Object", self.grasp_object),
            ConditionNode("Object Grasped?", self.is_object_grasped),
            ActionNode("Navigate to Destination", self.navigate_to_destination),
            ActionNode("Place Object", self.place_object)
        ])

    def navigate_to_object(self, continue_execution=False):
        """Navigate to object location"""
        if not continue_execution:
            self.robot_interface.start_navigation_to_object()
            return 'RUNNING'
        else:
            if self.robot_interface.is_navigation_complete():
                return 'SUCCESS'
            else:
                return 'RUNNING'

    def is_object_detected(self):
        """Check if object is detected"""
        return self.robot_interface.get_object_detection_status()

    def approach_object(self, continue_execution=False):
        """Approach the detected object"""
        if not continue_execution:
            self.robot_interface.start_approach_object()
            return 'RUNNING'
        else:
            if self.robot_interface.is_approach_complete():
                return 'SUCCESS'
            else:
                return 'RUNNING'

    def grasp_object(self, continue_execution=False):
        """Grasp the object"""
        if not continue_execution:
            self.robot_interface.start_grasp_object()
            return 'RUNNING'
        else:
            if self.robot_interface.is_grasp_successful():
                return 'SUCCESS'
            else:
                return 'FAILURE'

    def is_object_grasped(self):
        """Check if object is successfully grasped"""
        return self.robot_interface.get_grasp_status()

    def navigate_to_destination(self, continue_execution=False):
        """Navigate to destination location"""
        if not continue_execution:
            self.robot_interface.start_navigation_to_destination()
            return 'RUNNING'
        else:
            if self.robot_interface.is_navigation_complete():
                return 'SUCCESS'
            else:
                return 'RUNNING'

    def place_object(self, continue_execution=False):
        """Place object at destination"""
        if not continue_execution:
            self.robot_interface.start_place_object()
            return 'RUNNING'
        else:
            if self.robot_interface.is_placement_complete():
                return 'SUCCESS'
            else:
                return 'RUNNING'

    def execute(self):
        """Execute the behavior tree"""
        return self.root.tick()
```

## Motion Planning and Execution

### Navigation and Path Planning

```python
import numpy as np
from scipy.spatial import KDTree
import matplotlib.pyplot as plt

class NavigationPlanner:
    def __init__(self, map_resolution=0.05, robot_radius=0.3):
        self.map_resolution = map_resolution
        self.robot_radius = robot_radius
        self.occupancy_grid = None
        self.path = []

    def set_map(self, occupancy_grid):
        """Set the occupancy grid map"""
        self.occupancy_grid = occupancy_grid

    def plan_path(self, start, goal, method='a_star'):
        """Plan path from start to goal"""
        if method == 'a_star':
            self.path = self.a_star_plan(start, goal)
        elif method == 'rrt':
            self.path = self.rrt_plan(start, goal)
        elif method == 'dijkstra':
            self.path = self.dijkstra_plan(start, goal)

        return self.path

    def a_star_plan(self, start, goal):
        """A* path planning implementation"""
        # Convert to grid coordinates
        start_grid = self.world_to_grid(start)
        goal_grid = self.world_to_grid(goal)

        # Implement A* algorithm here
        # This is a simplified version - in practice, you'd use a full A* implementation
        path = [start, goal]  # Placeholder
        return path

    def rrt_plan(self, start, goal):
        """RRT path planning implementation"""
        # RRT algorithm implementation
        path = [start, goal]  # Placeholder
        return path

    def world_to_grid(self, point):
        """Convert world coordinates to grid coordinates"""
        if self.occupancy_grid is None:
            return point

        grid_x = int(point[0] / self.map_resolution)
        grid_y = int(point[1] / self.map_resolution)
        return (grid_x, grid_y)

    def grid_to_world(self, grid_point):
        """Convert grid coordinates to world coordinates"""
        world_x = grid_point[0] * self.map_resolution
        world_y = grid_point[1] * self.map_resolution
        return (world_x, world_y)

class NavigationExecutor:
    def __init__(self, robot_interface):
        self.robot_interface = robot_interface
        self.planner = NavigationPlanner()
        self.current_path = []
        self.path_index = 0
        self.navigation_active = False

    def navigate_to(self, goal_position):
        """Navigate robot to goal position"""
        current_pos = self.robot_interface.get_robot_position()

        # Plan path
        path = self.planner.plan_path(current_pos, goal_position)
        self.current_path = path
        self.path_index = 0
        self.navigation_active = True

        # Execute navigation
        return self.follow_path()

    def follow_path(self):
        """Follow the planned path"""
        if not self.current_path or self.path_index >= len(self.current_path):
            self.navigation_active = False
            return 'SUCCESS'

        # Get next waypoint
        target = self.current_path[self.path_index]

        # Move towards target
        success = self.robot_interface.move_to_position(target)

        if success:
            # Check if reached current waypoint
            current_pos = self.robot_interface.get_robot_position()
            distance = np.linalg.norm(np.array(current_pos) - np.array(target))

            if distance < 0.2:  # Waypoint reached
                self.path_index += 1
                if self.path_index >= len(self.current_path):
                    self.navigation_active = False
                    return 'SUCCESS'
                else:
                    return 'RUNNING'
        else:
            return 'FAILURE'

        return 'RUNNING'
```

### Manipulation Planning

```python
import numpy as np
from geometry_msgs.msg import Pose, Point, Quaternion

class ManipulationPlanner:
    def __init__(self, robot_interface):
        self.robot_interface = robot_interface
        self.arm_joints = 6  # Number of arm joints
        self.gripper = True  # Has gripper

    def plan_grasp(self, object_pose, approach_distance=0.1):
        """Plan grasp trajectory for object"""
        # Calculate approach pose
        approach_pose = self.calculate_approach_pose(object_pose, approach_distance)

        # Calculate grasp pose
        grasp_pose = self.calculate_grasp_pose(object_pose)

        # Plan trajectory from current to approach to grasp
        trajectory = self.plan_trajectory_to_poses([
            approach_pose,
            grasp_pose
        ])

        return trajectory

    def calculate_approach_pose(self, object_pose, distance):
        """Calculate approach pose before grasping"""
        # Calculate approach direction (typically from above or side)
        approach_pose = Pose()
        approach_pose.position.x = object_pose.position.x
        approach_pose.position.y = object_pose.position.y
        approach_pose.position.z = object_pose.position.z + distance  # Above object
        approach_pose.orientation = object_pose.orientation  # Same orientation

        return approach_pose

    def calculate_grasp_pose(self, object_pose):
        """Calculate final grasp pose"""
        grasp_pose = Pose()
        grasp_pose.position = object_pose.position
        grasp_pose.orientation = object_pose.orientation

        # Adjust orientation based on object type
        # For now, keep same as object pose
        return grasp_pose

    def plan_trajectory_to_poses(self, poses):
        """Plan trajectory through multiple poses"""
        trajectory = []

        for pose in poses:
            joint_angles = self.inverse_kinematics(pose)
            if joint_angles is not None:
                trajectory.append(joint_angles)

        return trajectory

    def inverse_kinematics(self, target_pose):
        """Calculate joint angles for target pose (simplified)"""
        # In a real system, this would call the robot's IK solver
        # This is a placeholder implementation
        try:
            # Use the robot interface's IK solver
            joint_angles = self.robot_interface.calculate_ik(target_pose)
            return joint_angles
        except Exception as e:
            print(f"IK calculation failed: {e}")
            return None

class ManipulationExecutor:
    def __init__(self, robot_interface):
        self.robot_interface = robot_interface
        self.planner = ManipulationPlanner(robot_interface)
        self.manipulation_active = False

    def grasp_object(self, object_pose):
        """Execute grasp action"""
        self.manipulation_active = True

        try:
            # Plan grasp trajectory
            trajectory = self.planner.plan_grasp(object_pose)

            if not trajectory:
                print("Failed to plan grasp trajectory")
                return False

            # Execute trajectory
            for waypoint in trajectory:
                success = self.robot_interface.move_to_joint_positions(waypoint)
                if not success:
                    print("Failed to reach waypoint")
                    return False

            # Close gripper
            self.robot_interface.close_gripper()

            # Lift object slightly
            current_pose = self.robot_interface.get_end_effector_pose()
            lift_pose = Pose()
            lift_pose.position = current_pose.position
            lift_pose.position.z += 0.05  # Lift 5cm
            lift_pose.orientation = current_pose.orientation

            lift_joints = self.planner.inverse_kinematics(lift_pose)
            if lift_joints:
                self.robot_interface.move_to_joint_positions(lift_joints)

            self.manipulation_active = False
            return True

        except Exception as e:
            print(f"Grasp execution failed: {e}")
            self.manipulation_active = False
            return False

    def place_object(self, placement_pose):
        """Place object at specified location"""
        self.manipulation_active = True

        try:
            # Plan placement trajectory
            approach_pose = self.planner.calculate_approach_pose(placement_pose, 0.1)

            # Calculate trajectory
            trajectory = self.planner.plan_trajectory_to_poses([
                approach_pose,
                placement_pose
            ])

            if not trajectory:
                print("Failed to plan placement trajectory")
                return False

            # Execute trajectory
            for waypoint in trajectory[:-1]:  # Don't execute final placement yet
                success = self.robot_interface.move_to_joint_positions(waypoint)
                if not success:
                    print("Failed to reach placement waypoint")
                    return False

            # Open gripper to release object
            self.robot_interface.open_gripper()

            # Move away from object
            retract_pose = Pose()
            retract_pose.position = placement_pose.position
            retract_pose.position.z += 0.1  # Move up 10cm
            retract_pose.orientation = placement_pose.orientation

            retract_joints = self.planner.inverse_kinematics(retract_pose)
            if retract_joints:
                self.robot_interface.move_to_joint_positions(retract_joints)

            self.manipulation_active = False
            return True

        except Exception as e:
            print(f"Place execution failed: {e}")
            self.manipulation_active = False
            return False
```

## Feedback and Control Integration

### Sensor-Based Control

```python
import threading
import time
from sensor_msgs.msg import JointState, LaserScan, Image
from geometry_msgs.msg import Twist
from std_msgs.msg import Float64

class FeedbackController:
    def __init__(self, robot_interface):
        self.robot_interface = robot_interface
        self.current_joints = JointState()
        self.laser_data = LaserScan()
        self.camera_data = None

        # Control parameters
        self.linear_vel = 0.0
        self.angular_vel = 0.0

        # Threading for continuous feedback
        self.feedback_thread = None
        self.running = False

    def start_feedback_loop(self):
        """Start continuous feedback loop"""
        self.running = True
        self.feedback_thread = threading.Thread(target=self.feedback_loop)
        self.feedback_thread.start()

    def stop_feedback_loop(self):
        """Stop feedback loop"""
        self.running = False
        if self.feedback_thread:
            self.feedback_thread.join()

    def feedback_loop(self):
        """Continuous feedback control loop"""
        rate = 50  # 50 Hz
        dt = 1.0 / rate

        while self.running:
            start_time = time.time()

            # Update sensor data
            self.update_sensor_data()

            # Apply feedback control
            self.apply_feedback_control()

            # Publish commands
            self.publish_commands()

            # Sleep to maintain rate
            elapsed = time.time() - start_time
            sleep_time = max(0, dt - elapsed)
            time.sleep(sleep_time)

    def update_sensor_data(self):
        """Update sensor data from robot interface"""
        self.current_joints = self.robot_interface.get_joint_states()
        self.laser_data = self.robot_interface.get_laser_scan()
        self.camera_data = self.robot_interface.get_camera_image()

    def apply_feedback_control(self):
        """Apply feedback control based on sensor data"""
        # Obstacle avoidance using laser data
        if self.laser_data.ranges:
            min_range = min(self.laser_data.ranges)
            front_range = self.laser_data.ranges[len(self.laser_data.ranges)//2]  # Front reading

            # Simple obstacle avoidance
            if front_range < 0.5:  # 50cm threshold
                self.linear_vel = 0.0
                self.angular_vel = 0.5  # Turn right to avoid
            else:
                # Continue with planned motion
                pass

        # Joint position feedback for manipulation
        if self.current_joints.position:
            # Apply joint position control if needed
            pass

    def publish_commands(self):
        """Publish control commands"""
        cmd_vel = Twist()
        cmd_vel.linear.x = self.linear_vel
        cmd_vel.angular.z = self.angular_vel

        self.robot_interface.publish_velocity_command(cmd_vel)

class AdaptiveController:
    def __init__(self, base_controller):
        self.base_controller = base_controller
        self.error_history = []
        self.max_history = 100
        self.adaptation_rate = 0.01

    def adapt_to_environment(self, current_state, desired_state):
        """Adapt control parameters based on performance"""
        error = np.linalg.norm(np.array(current_state) - np.array(desired_state))
        self.error_history.append(error)

        # Keep history size manageable
        if len(self.error_history) > self.max_history:
            self.error_history.pop(0)

        # Calculate performance metrics
        if len(self.error_history) > 10:
            recent_error = np.mean(self.error_history[-10:])
            historical_error = np.mean(self.error_history[:-10])

            # Adapt if performance is degrading
            if recent_error > historical_error * 1.2:
                # Increase caution (reduce speeds, increase sensing frequency)
                self.base_controller.adapt_for_caution()
            elif recent_error < historical_error * 0.8:
                # Can be more aggressive
                self.base_controller.adapt_for_efficiency()

    def adapt_for_caution(self):
        """Adapt control for safer, more careful operation"""
        # Reduce maximum velocities
        # Increase sensor update rates
        # Use more conservative planning parameters
        pass

    def adapt_for_efficiency(self):
        """Adapt control for faster, more efficient operation"""
        # Increase maximum velocities (within safety limits)
        # Use more aggressive planning
        # Reduce unnecessary sensor checks
        pass
```

## Vision-Language-Action Integration

### Coordinated VLA Execution

```python
class VLACoordinator:
    def __init__(self, vision_system, language_system, action_system):
        self.vision_system = vision_system
        self.language_system = language_system
        self.action_system = action_system

        # Shared context
        self.shared_context = {
            'objects_in_view': [],
            'detected_speakers': [],
            'navigation_goals': [],
            'manipulation_targets': []
        }

    def execute_vla_command(self, command: str):
        """Execute a Vision-Language-Action command"""
        # Step 1: Process language
        language_result = self.language_system.process_command(command)

        # Step 2: Integrate with vision context
        vision_context = self.vision_system.get_current_scene_context()
        integrated_context = self.integrate_contexts(language_result, vision_context)

        # Step 3: Plan and execute actions
        action_plan = self.action_system.plan_actions(integrated_context)
        execution_result = self.action_system.execute_plan(action_plan)

        # Step 4: Provide feedback
        response = self.generate_response(language_result, execution_result)
        return response

    def integrate_contexts(self, language_result, vision_result):
        """Integrate language and vision contexts"""
        integrated = language_result.copy()

        # Add vision information to language understanding
        integrated['detected_objects'] = vision_result.get('objects', [])
        integrated['spatial_relations'] = vision_result.get('spatial_relations', {})
        integrated['environment_map'] = vision_result.get('map', None)

        # Resolve ambiguous references using vision
        if 'object_reference' in integrated:
            resolved_object = self.resolve_object_reference(
                integrated['object_reference'],
                vision_result['objects']
            )
            integrated['resolved_object'] = resolved_object

        return integrated

    def resolve_object_reference(self, reference, detected_objects):
        """Resolve ambiguous object references using vision"""
        if not detected_objects:
            return None

        # Simple resolution based on name
        for obj in detected_objects:
            if reference.lower() in obj['name'].lower():
                return obj

        # If no exact match, return closest object
        return detected_objects[0] if detected_objects else None

    def generate_response(self, language_result, execution_result):
        """Generate natural language response to user"""
        if execution_result['success']:
            return f"I have completed the task: {language_result['intent']}"
        else:
            error_msg = execution_result.get('error', 'Unknown error')
            return f"I encountered an issue: {error_msg}. Could you please rephrase your request?"

class VLAExecutionNode(Node):
    def __init__(self):
        super().__init__('vla_execution_node')

        # Initialize systems
        self.vision_system = VisionSystemInterface()
        self.language_system = LanguageSystemInterface()
        self.action_system = ActionSystemInterface()

        # Initialize coordinator
        self.coordinator = VLACoordinator(
            self.vision_system,
            self.language_system,
            self.action_system
        )

        # ROS 2 interfaces
        self.vla_command_sub = self.create_subscription(
            String, '/vla_command', self.vla_command_callback, 10)
        self.response_pub = self.create_publisher(
            String, '/vla_response', 10)

        self.get_logger().info('VLA Execution Node initialized')

    def vla_command_callback(self, msg):
        """Handle VLA command"""
        try:
            command_data = json.loads(msg.data)
            command = command_data.get('command', '')
            context = command_data.get('context', {})

            self.get_logger().info(f'Received VLA command: {command}')

            # Execute VLA command
            response = self.coordinator.execute_vla_command(command)

            # Publish response
            response_msg = String()
            response_msg.data = response
            self.response_pub.publish(response_msg)

            self.get_logger().info(f'VLA response: {response}')

        except json.JSONDecodeError:
            self.get_logger().error(f'Invalid JSON in VLA command: {msg.data}')
        except Exception as e:
            self.get_logger().error(f'Error in VLA execution: {e}')

class VisionSystemInterface:
    def get_current_scene_context(self):
        """Get current scene understanding from vision system"""
        # In a real implementation, this would call the vision system
        return {
            'objects': [
                {'name': 'red_cup', 'position': [1.0, 2.0, 0.0], 'confidence': 0.9},
                {'name': 'blue_book', 'position': [0.5, 1.5, 0.0], 'confidence': 0.85}
            ],
            'spatial_relations': {
                'red_cup': {'left_of': 'blue_book', 'distance': 0.7}
            },
            'map': None  # Occupancy grid or semantic map
        }

class LanguageSystemInterface:
    def process_command(self, command: str):
        """Process natural language command"""
        # In a real implementation, this would use NLP system
        return {
            'intent': 'fetch_object',
            'target_object': 'red_cup',
            'destination': 'kitchen_counter',
            'confidence': 0.85
        }

class ActionSystemInterface:
    def plan_actions(self, context):
        """Plan actions based on context"""
        intent = context.get('intent', 'idle')

        if intent == 'fetch_object':
            target_object = context.get('resolved_object') or context.get('target_object')
            if target_object:
                return self.plan_fetch_object_actions(target_object, context)

        return []

    def plan_fetch_object_actions(self, target_object, context):
        """Plan actions for fetching an object"""
        actions = [
            {
                'type': 'navigate',
                'target': target_object['position'] if isinstance(target_object, dict) else None,
                'description': f'Navigate to {target_object}'
            },
            {
                'type': 'perceive',
                'target': target_object,
                'description': f'Locate and verify {target_object}'
            },
            {
                'type': 'manipulate',
                'action': 'grasp',
                'target': target_object,
                'description': f'Grasp {target_object}'
            },
            {
                'type': 'navigate',
                'target': context.get('destination'),
                'description': f'Navigate to {context.get("destination", "destination")}'
            },
            {
                'type': 'manipulate',
                'action': 'place',
                'target': target_object,
                'description': f'Place {target_object}'
            }
        ]
        return actions

    def execute_plan(self, action_plan):
        """Execute planned actions"""
        for action in action_plan:
            success = self.execute_single_action(action)
            if not success:
                return {
                    'success': False,
                    'error': f'Action failed: {action}',
                    'completed_actions': action_plan[:action_plan.index(action)]
                }

        return {'success': True, 'completed_actions': action_plan}

    def execute_single_action(self, action):
        """Execute a single action"""
        # In a real implementation, this would call the appropriate system
        self.get_logger().info(f'Executing action: {action["description"]}')
        # Simulate success
        return True

    def get_logger(self):
        """For logging in simulation"""
        import logging
        return logging.getLogger(__name__)
```

## Safety and Error Handling

### Safe Action Execution

```python
import traceback
from enum import Enum

class SafetyLevel(Enum):
    NORMAL = 1
    CAUTION = 2
    EMERGENCY_STOP = 3

class SafeActionExecutor:
    def __init__(self, robot_interface):
        self.robot_interface = robot_interface
        self.safety_level = SafetyLevel.NORMAL
        self.emergency_stop_active = False
        self.action_history = []

    def execute_action_with_safety(self, action):
        """Execute action with safety checks"""
        # Check safety constraints
        if self.safety_level == SafetyLevel.EMERGENCY_STOP:
            self.get_logger().error('Emergency stop active - cannot execute action')
            return False

        # Pre-execution safety checks
        if not self.pre_execution_safety_check(action):
            self.get_logger().error(f'Safety check failed for action: {action}')
            return False

        # Execute action with error handling
        try:
            self.get_logger().info(f'Executing action: {action["type"]}')

            # Log action for history
            start_time = time.time()
            action['start_time'] = start_time
            self.action_history.append(action)

            success = self.execute_single_action(action)

            # Post-execution safety check
            if success:
                success = self.post_execution_safety_check(action)

            action['end_time'] = time.time()
            action['success'] = success
            action['duration'] = action['end_time'] - start_time

            return success

        except Exception as e:
            self.get_logger().error(f'Action execution error: {e}')
            self.emergency_stop()
            return False

    def pre_execution_safety_check(self, action):
        """Perform safety checks before executing action"""
        # Check joint limits
        if action['type'] == 'manipulate':
            joint_limits_ok = self.check_joint_limits(action)
            if not joint_limits_ok:
                return False

        # Check for obstacles
        if action['type'] == 'navigate':
            path_clear = self.check_navigation_safety(action)
            if not path_clear:
                return False

        # Check robot state
        robot_state_ok = self.check_robot_state()
        if not robot_state_ok:
            return False

        return True

    def post_execution_safety_check(self, action):
        """Perform safety checks after executing action"""
        # Check that robot is in expected state
        expected_state = action.get('expected_state')
        if expected_state:
            current_state = self.robot_interface.get_robot_state()
            state_match = self.compare_states(current_state, expected_state)
            if not state_match:
                self.get_logger().warning('Robot state does not match expected state')
                return False

        # Check for collisions
        collision_free = not self.robot_interface.is_in_collision()
        if not collision_free:
            self.get_logger().error('Collision detected after action execution')
            self.emergency_stop()
            return False

        return True

    def check_joint_limits(self, action):
        """Check if action respects joint limits"""
        if 'target_joints' in action:
            current_joints = self.robot_interface.get_joint_positions()
            target_joints = action['target_joints']

            joint_limits = self.robot_interface.get_joint_limits()

            for i, (current, target, limits) in enumerate(zip(current_joints, target_joints, joint_limits)):
                if target < limits['min'] or target > limits['max']:
                    self.get_logger().error(f'Joint {i} target {target} exceeds limits [{limits["min"]}, {limits["max"]}]')
                    return False

        return True

    def check_navigation_safety(self, action):
        """Check if navigation path is safe"""
        if 'path' in action:
            path = action['path']
            for point in path:
                if self.is_point_in_collision(point):
                    self.get_logger().error(f'Navigation path includes collision point: {point}')
                    return False

        return True

    def check_robot_state(self):
        """Check overall robot safety state"""
        # Check battery level
        battery_level = self.robot_interface.get_battery_level()
        if battery_level < 0.1:  # 10% threshold
            self.get_logger().warning('Low battery - reducing safety level')
            self.safety_level = SafetyLevel.CAUTION

        # Check temperature
        temperatures = self.robot_interface.get_joint_temperatures()
        for temp in temperatures:
            if temp > 70:  # Overheating threshold
                self.get_logger().error(f'Joint overheating: {temp}°C')
                return False

        return True

    def emergency_stop(self):
        """Activate emergency stop"""
        self.emergency_stop_active = True
        self.safety_level = SafetyLevel.EMERGENCY_STOP
        self.robot_interface.emergency_stop()
        self.get_logger().critical('EMERGENCY STOP ACTIVATED')

    def reset_safety(self):
        """Reset safety state after emergency"""
        self.emergency_stop_active = False
        self.safety_level = SafetyLevel.NORMAL
        self.get_logger().info('Safety system reset')

    def execute_single_action(self, action):
        """Execute a single action (placeholder)"""
        # This would call the actual robot interface
        time.sleep(0.1)  # Simulate execution time
        return True

    def get_logger(self):
        """For logging in simulation"""
        import logging
        return logging.getLogger(__name__)

class ErrorRecoverySystem:
    def __init__(self, action_executor):
        self.action_executor = action_executor
        self.error_history = []
        self.max_recovery_attempts = 3

    def handle_action_error(self, action, error):
        """Handle error during action execution"""
        error_record = {
            'action': action,
            'error': str(error),
            'timestamp': time.time(),
            'recovery_attempts': 0
        }

        self.error_history.append(error_record)

        # Try to recover
        recovery_success = self.attempt_recovery(action, error)

        if not recovery_success:
            # If recovery fails, escalate
            self.escalate_error(action, error)

        return recovery_success

    def attempt_recovery(self, action, error):
        """Attempt to recover from action error"""
        error_record = next((e for e in self.error_history if e['action'] == action), None)
        if not error_record:
            return False

        if error_record['recovery_attempts'] >= self.max_recovery_attempts:
            return False

        error_record['recovery_attempts'] += 1

        # Different recovery strategies based on error type
        if 'collision' in str(error).lower():
            return self.recover_from_collision(action)
        elif 'timeout' in str(error).lower():
            return self.recover_from_timeout(action)
        elif 'joint_limit' in str(error).lower():
            return self.recover_from_joint_limit(action)
        else:
            # General recovery - retry with modified parameters
            return self.general_recovery(action)

    def recover_from_collision(self, action):
        """Recover from collision error"""
        self.get_logger().info('Attempting collision recovery')
        # Move robot back slightly
        self.action_executor.robot_interface.move_backward(0.1)
        # Plan new path around obstacle
        return True

    def recover_from_timeout(self, action):
        """Recover from timeout error"""
        self.get_logger().info('Attempting timeout recovery')
        # Increase timeout or use alternative approach
        return True

    def recover_from_joint_limit(self, action):
        """Recover from joint limit error"""
        self.get_logger().info('Attempting joint limit recovery')
        # Use alternative joint configuration
        return True

    def general_recovery(self, action):
        """General error recovery strategy"""
        self.get_logger().info('Attempting general recovery')
        # Retry with more conservative parameters
        return True

    def escalate_error(self, action, error):
        """Escalate error when recovery fails"""
        self.get_logger().error(f'Error escalation for action {action}: {error}')
        # Notify human operator
        # Log for later analysis
        # Possibly switch to safe state

    def get_logger(self):
        """For logging in simulation"""
        import logging
        return logging.getLogger(__name__)
```

## Performance Evaluation and Optimization

### Action Execution Metrics

```python
import time
import statistics
from dataclasses import dataclass
from typing import Dict, List

@dataclass
class ExecutionMetrics:
    success_rate: float
    average_time: float
    variance_time: float
    safety_incidents: int
    efficiency_score: float

class ExecutionPerformanceMonitor:
    def __init__(self):
        self.execution_records = []
        self.metrics_window = 100  # Track last 100 executions

    def record_execution(self, action, success, execution_time, safety_violations=0):
        """Record action execution metrics"""
        record = {
            'action': action,
            'success': success,
            'time': execution_time,
            'safety_violations': safety_violations,
            'timestamp': time.time()
        }

        self.execution_records.append(record)

        # Keep only recent records
        if len(self.execution_records) > self.metrics_window:
            self.execution_records.pop(0)

    def calculate_metrics(self) -> ExecutionMetrics:
        """Calculate performance metrics"""
        if not self.execution_records:
            return ExecutionMetrics(0.0, 0.0, 0.0, 0, 0.0)

        successes = [r['success'] for r in self.execution_records]
        times = [r['time'] for r in self.execution_records]
        safety_violations = [r['safety_violations'] for r in self.execution_records]

        success_rate = sum(successes) / len(successes)
        average_time = statistics.mean(times)
        variance_time = statistics.variance(times) if len(times) > 1 else 0.0
        safety_incidents = sum(safety_violations)

        # Efficiency score: higher success rate and lower time = higher efficiency
        efficiency_score = success_rate * (1.0 / (1.0 + average_time)) if average_time > 0 else 0.0

        return ExecutionMetrics(
            success_rate=success_rate,
            average_time=average_time,
            variance_time=variance_time,
            safety_incidents=safety_incidents,
            efficiency_score=efficiency_score
        )

    def get_action_performance(self, action_type: str) -> Dict:
        """Get performance metrics for specific action type"""
        relevant_records = [r for r in self.execution_records if r['action']['type'] == action_type]

        if not relevant_records:
            return {}

        successes = [r['success'] for r in relevant_records]
        times = [r['time'] for r in relevant_records]

        return {
            'action_type': action_type,
            'count': len(relevant_records),
            'success_rate': sum(successes) / len(successes) if successes else 0.0,
            'average_time': statistics.mean(times) if times else 0.0,
            'min_time': min(times) if times else 0.0,
            'max_time': max(times) if times else 0.0
        }

class AdaptiveActionOptimizer:
    def __init__(self, performance_monitor):
        self.performance_monitor = performance_monitor
        self.optimization_parameters = {
            'navigation': {'speed': 0.5, 'turn_threshold': 0.2},
            'manipulation': {'grip_force': 0.3, 'approach_distance': 0.1},
            'perception': {'scan_frequency': 10, 'confidence_threshold': 0.7}
        }

    def optimize_parameters(self):
        """Optimize action parameters based on performance"""
        metrics = self.performance_monitor.calculate_metrics()

        # Adjust navigation parameters based on performance
        if metrics.success_rate < 0.8:
            # Reduce speed for better safety
            self.optimization_parameters['navigation']['speed'] *= 0.8
        elif metrics.efficiency_score > 0.7:
            # Can be more aggressive
            self.optimization_parameters['navigation']['speed'] *= 1.1

        # Adjust manipulation parameters
        if metrics.success_rate < 0.85:
            # Increase grip force and approach distance for safety
            self.optimization_parameters['manipulation']['grip_force'] *= 1.1
            self.optimization_parameters['manipulation']['approach_distance'] += 0.05

        # Adjust perception parameters
        if safety_incidents > 0:
            # Increase scan frequency for better awareness
            self.optimization_parameters['perception']['scan_frequency'] += 5
            # Increase confidence threshold
            self.optimization_parameters['perception']['confidence_threshold'] = min(
                0.9, self.optimization_parameters['perception']['confidence_threshold'] + 0.05
            )

    def get_optimized_parameters(self, action_type: str) -> Dict:
        """Get optimized parameters for specific action type"""
        if action_type in self.optimization_parameters:
            return self.optimization_parameters[action_type].copy()
        else:
            return {}
```

## Summary

This chapter covered the critical aspects of action execution in robotics:

- **Task planning and decomposition**: Breaking down high-level goals into executable subtasks
- **Behavior trees**: Structured approach to complex action sequences
- **Motion planning**: Navigation and manipulation planning algorithms
- **Feedback control**: Sensor-based control and adaptation
- **VLA integration**: Coordinated vision-language-action execution
- **Safety systems**: Safe execution with error handling and recovery
- **Performance optimization**: Metrics and adaptive optimization

Action execution is the final link in the Vision-Language-Action chain, transforming high-level goals into physical reality. The integration of perception, language understanding, and physical control creates capable robots that can perform complex tasks in real-world environments.

The successful implementation of action execution systems requires careful attention to safety, robustness, and adaptability. As robots become more integrated into human environments, the ability to execute actions safely and reliably becomes increasingly critical.

The next module will focus on the capstone project, integrating all the concepts learned throughout the course into a complete autonomous humanoid robot system.