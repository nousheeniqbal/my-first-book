---
sidebar_position: 13
---

# Chapter 3: Navigation and Decision Making

## Concept Overview

Navigation is a fundamental capability for autonomous robots, enabling them to move safely and efficiently through environments to reach desired goals. In this chapter, we'll explore Navigation2 (Nav2), the state-of-the-art navigation framework for ROS 2, and learn how to implement sophisticated decision-making systems for humanoid robots. We'll cover path planning, obstacle avoidance, and behavior trees for complex autonomous behaviors.

### Key Navigation Concepts

1. **Global Path Planning**: Computing optimal paths from start to goal
2. **Local Path Planning**: Executing paths while avoiding dynamic obstacles
3. **Costmap Management**: Maintaining representations of free and occupied space
4. **Controller Plugins**: Algorithms for following reference paths
5. **Behavior Trees**: Hierarchical task execution for complex behaviors
6. **Recovery Behaviors**: Strategies for handling navigation failures

### Navigation Architecture

Navigation2 follows a modular architecture with pluggable components:

```
┌─────────────────┐    Command   ┌─────────────────┐
│   Navigation   │ ────────────▶ │  Action Server  │
│   Interface    │               │  (nav2_msgs)    │
│   (e.g., RViz) │               └─────────────────┘
└─────────────────┘                        │
         │                                 │ Goal
         │ Navigation Goal                   │ Request
         ▼                                 ▼
┌─────────────────┐               ┌─────────────────┐
│   Behavior      │               │  Global        │
│   Tree         │◀──────────────│  Planner        │
│   (Task        │   Plan Request │  (A*, Dijkstra) │
│   Management)   │               └─────────────────┘
└─────────────────┘                        │
         │                                 │ Global
         │ Local Plan Request              │ Plan
         ▼                                 ▼
┌─────────────────┐               ┌─────────────────┐
│   Local        │◀──────────────│  Costmap        │
│   Planner      │   Local Plan   │  (Static &     │
│   (DWA, TEB)   │               │  Dynamic)       │
└─────────────────┘               └─────────────────┘
         │                                 │
         │ Velocity Commands                 │ Sensor
         ▼                                 │ Data
┌─────────────────┐               ┌─────────────────┐
│   Robot         │──────────────▶│  Sensor         │
│   Controller    │               │  Fusion         │
└─────────────────┘               └─────────────────┘
```

## Code Snippets

### Navigation2 Basic Navigation Node

```python
import rclpy
from rclpy.node import Node
from nav2_msgs.action import NavigateToPose
from geometry_msgs.msg import PoseStamped
from action_msgs.msg import GoalStatus
import time
from rclpy.action import ActionClient

class NavigationNode(Node):
    def __init__(self):
        super().__init__('navigation_node')

        # Create action client for navigation
        self.nav_to_pose_client = ActionClient(
            self, NavigateToPose, 'navigate_to_pose'
        )

        # Wait for navigation server to be available
        self.nav_to_pose_client.wait_for_server()

        self.get_logger().info('Navigation node initialized')

    def navigate_to_pose(self, x, y, theta):
        # Create navigation goal
        goal_msg = NavigateToPose.Goal()
        goal_msg.pose.header.frame_id = 'map'
        goal_msg.pose.header.stamp = self.get_clock().now().to_msg()

        # Set position
        goal_msg.pose.pose.position.x = x
        goal_msg.pose.pose.position.y = y
        goal_msg.pose.pose.position.z = 0.0

        # Set orientation (convert theta to quaternion)
        import math
        goal_msg.pose.pose.orientation.z = math.sin(theta / 2.0)
        goal_msg.pose.pose.orientation.w = math.cos(theta / 2.0)

        # Send navigation goal
        self.get_logger().info(f'Sending navigation goal to ({x}, {y}, {theta})')

        send_goal_future = self.nav_to_pose_client.send_goal_async(
            goal_msg,
            feedback_callback=self.feedback_callback
        )

        # Wait for result
        send_goal_future.add_done_callback(self.goal_response_callback)

    def goal_response_callback(self, future):
        goal_handle = future.result()
        if not goal_handle.accepted:
            self.get_logger().info('Goal rejected')
            return

        self.get_logger().info('Goal accepted')
        get_result_future = goal_handle.get_result_async()
        get_result_future.add_done_callback(self.get_result_callback)

    def get_result_callback(self, future):
        result = future.result().result
        status = future.result().status
        if status == GoalStatus.STATUS_SUCCEEDED:
            self.get_logger().info('Navigation succeeded')
        else:
            self.get_logger().info(f'Navigation failed with status: {status}')

    def feedback_callback(self, feedback_msg):
        feedback = feedback_msg.feedback
        self.get_logger().info(f'Current pose: {feedback.current_pose.pose.position.x:.2f}, {feedback.current_pose.pose.position.y:.2f}')

def main(args=None):
    rclpy.init(args=args)
    node = NavigationNode()

    # Example: Navigate to a specific pose
    node.navigate_to_pose(2.0, 2.0, 0.0)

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

### Behavior Tree for Complex Navigation

```python
import rclpy
from rclpy.node import Node
from rclpy.action import ActionClient
from nav2_msgs.action import NavigateToPose, BackUp, Rotate
from geometry_msgs.msg import PoseStamped
from std_msgs.msg import Bool
from py_trees importBehaviour, Status, Blackboard
import py_trees
import time

class NavigationBehaviorNode(Node):
    def __init__(self):
        super().__init__('navigation_behavior_node')

        # Action clients
        self.nav_client = ActionClient(self, NavigateToPose, 'navigate_to_pose')
        self.backup_client = ActionClient(self, BackUp, 'backup')
        self.rotate_client = ActionClient(self, Rotate, 'rotate')

        # Publishers and subscribers
        self.obstacle_pub = self.create_publisher(Bool, '/obstacle_detected', 10)
        self.charging_pub = self.create_publisher(Bool, '/charging_needed', 10)

        # Initialize behavior tree
        self.setup_behavior_tree()

        # Timer for running the behavior tree
        self.tree_timer = self.create_timer(0.1, self.tick_tree)

        self.get_logger().info('Navigation behavior node initialized')

    def setup_behavior_tree(self):
        """Create a behavior tree for navigation tasks"""
        # Main sequence: monitor battery, detect obstacles, navigate
        root = py_trees.composites.Sequence(name="Main Navigation Sequence")

        # Battery monitoring decorator
        battery_monitor = py_trees.decorators.FailureIsSuccess(
            child=BatteryMonitor(self, name="Battery Monitor")
        )

        # Obstacle avoidance selector
        obstacle_avoidance = py_trees.composites.Selector(name="Obstacle Avoidance")
        obstacle_avoidance.add_child(ObstacleDetector(self, name="Check for Obstacles"))
        obstacle_avoidance.add_child(NavigationAction(self, name="Navigate"))

        # Recovery behaviors
        recovery = py_trees.composites.Selector(name="Recovery Behaviors")
        recovery.add_child(BackupAction(self, name="Backup"))
        recovery.add_child(RotateAction(self, name="Rotate"))

        # Add to root
        root.add_child(battery_monitor)
        root.add_child(obstacle_avoidance)

        # Set up the tree
        self.behaviour_tree = py_trees.trees.BehaviourTree(root)
        self.behaviour_tree.setup(node=self)

    def tick_tree(self):
        """Tick the behavior tree"""
        try:
            self.behaviour_tree.tick()
        except Exception as e:
            self.get_logger().error(f'Error ticking behavior tree: {e}')

class BatteryMonitor(Behaviour):
    def __init__(self, node, name):
        super().__init__(name)
        self.node = node
        self.battery_level = 100.0  # Simulated battery level

    def update(self):
        # Simulate battery consumption
        self.battery_level -= 0.01

        # Publish charging need if battery is low
        if self.battery_level < 20.0:
            msg = Bool()
            msg.data = True
            self.node.charging_pub.publish(msg)
            return Status.FAILURE
        else:
            return Status.SUCCESS

class ObstacleDetector(Behaviour):
    def __init__(self, node, name):
        super().__init__(name)
        self.node = node
        self.obstacle_detected = False

    def update(self):
        # Simulate obstacle detection
        # In real implementation, this would check sensor data
        import random
        self.obstacle_detected = random.random() < 0.1  # 10% chance of obstacle

        if self.obstacle_detected:
            msg = Bool()
            msg.data = True
            self.node.obstacle_pub.publish(msg)
            return Status.FAILURE  # Obstacle detected, need to handle
        else:
            return Status.SUCCESS

class NavigationAction(Behaviour):
    def __init__(self, node, name):
        super().__init__(name)
        self.node = node
        self.nav_goal_sent = False
        self.nav_result = None

    def initialise(self):
        # Send navigation goal
        if self.node.nav_client.server_is_ready():
            goal_msg = NavigateToPose.Goal()
            goal_msg.pose.header.frame_id = 'map'
            goal_msg.pose.header.stamp = self.node.get_clock().now().to_msg()

            # Set a simple goal (this would be dynamic in real use)
            goal_msg.pose.pose.position.x = 5.0
            goal_msg.pose.pose.position.y = 5.0
            goal_msg.pose.pose.position.z = 0.0
            goal_msg.pose.pose.orientation.w = 1.0

            self.node.nav_client.send_goal_async(
                goal_msg,
                feedback_callback=self.feedback_callback
            )
            self.nav_goal_sent = True
            self.node.get_logger().info('Navigation goal sent')

    def update(self):
        if not self.nav_goal_sent:
            return Status.RUNNING

        # In real implementation, check actual navigation status
        # For simulation, return SUCCESS after some time
        return Status.SUCCESS

    def feedback_callback(self, feedback_msg):
        self.node.get_logger().info('Navigation feedback received')

class BackupAction(Behaviour):
    def __init__(self, node, name):
        super().__init__(name)
        self.node = node

    def update(self):
        # Simulate backup action
        self.node.get_logger().info('Executing backup action')
        return Status.SUCCESS

class RotateAction(Behaviour):
    def __init__(self, node, name):
        super().__init__(name)
        self.node = node

    def update(self):
        # Simulate rotate action
        self.node.get_logger().info('Executing rotate action')
        return Status.SUCCESS

def main(args=None):
    rclpy.init(args=args)
    node = NavigationBehaviorNode()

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

### Custom Controller for Humanoid Navigation

```python
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist, PoseStamped
from nav_msgs.msg import Odometry
from sensor_msgs.msg import LaserScan
from tf2_ros import Buffer, TransformListener
import numpy as np
import math

class HumanoidNavigationController(Node):
    def __init__(self):
        super().__init__('humanoid_navigation_controller')

        # Publishers and subscribers
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.odom_sub = self.create_subscription(
            Odometry, '/odom', self.odom_callback, 10
        )
        self.scan_sub = self.create_subscription(
            LaserScan, '/scan', self.scan_callback, 10
        )
        self.goal_sub = self.create_subscription(
            PoseStamped, '/move_base_simple/goal', self.goal_callback, 10
        )

        # TF buffer for transforms
        self.tf_buffer = Buffer()
        self.tf_listener = TransformListener(self.tf_buffer, self)

        # Robot state
        self.current_pose = None
        self.current_twist = None
        self.scan_data = None
        self.goal_pose = None
        self.robot_width = 0.6  # meters
        self.robot_length = 0.8  # meters

        # Navigation parameters
        self.linear_kp = 1.0
        self.angular_kp = 2.0
        self.max_linear_speed = 0.5
        self.max_angular_speed = 1.0
        self.min_distance_to_goal = 0.5  # meters
        self.obstacle_threshold = 0.8  # meters

        # Timer for control loop
        self.control_timer = self.create_timer(0.1, self.control_loop)

        self.get_logger().info('Humanoid navigation controller initialized')

    def odom_callback(self, msg):
        # Update current pose from odometry
        self.current_pose = msg.pose.pose
        self.current_twist = msg.twist.twist

    def scan_callback(self, msg):
        # Store laser scan data
        self.scan_data = msg

    def goal_callback(self, msg):
        # Set new navigation goal
        self.goal_pose = msg.pose
        self.get_logger().info(f'New goal set: ({msg.pose.position.x:.2f}, {msg.pose.position.y:.2f})')

    def control_loop(self):
        if self.current_pose is None or self.goal_pose is None:
            return

        # Calculate distance and angle to goal
        dx = self.goal_pose.position.x - self.current_pose.position.x
        dy = self.goal_pose.position.y - self.current_pose.position.y
        distance_to_goal = math.sqrt(dx**2 + dy**2)
        goal_angle = math.atan2(dy, dx)

        # Calculate current robot angle from quaternion
        current_angle = self.quaternion_to_yaw(self.current_pose.orientation)

        # Calculate angle difference
        angle_diff = self.normalize_angle(goal_angle - current_angle)

        # Check for obstacles
        obstacle_ahead = self.check_for_obstacles()

        cmd = Twist()

        if distance_to_goal < self.min_distance_to_goal:
            # Reached goal
            cmd.linear.x = 0.0
            cmd.angular.z = 0.0
            self.get_logger().info('Goal reached!')
        elif obstacle_ahead or abs(angle_diff) > math.pi/3:
            # Obstacle detected or need to turn significantly
            cmd.linear.x = 0.0
            cmd.angular.z = self.angular_kp * angle_diff
            cmd.angular.z = max(-self.max_angular_speed, min(self.max_angular_speed, cmd.angular.z))
        else:
            # Move toward goal
            cmd.linear.x = min(self.max_linear_speed, self.linear_kp * distance_to_goal)
            cmd.angular.z = self.angular_kp * angle_diff
            cmd.angular.z = max(-self.max_angular_speed, min(self.max_angular_speed, cmd.angular.z))

        # Publish command
        self.cmd_vel_pub.publish(cmd)

        # Log navigation status
        self.get_logger().info(
            f'Distance to goal: {distance_to_goal:.2f}, '
            f'Angle diff: {math.degrees(angle_diff):.1f}°, '
            f'Cmd: ({cmd.linear.x:.2f}, {cmd.angular.z:.2f})'
        )

    def check_for_obstacles(self):
        if self.scan_data is None:
            return False

        # Check central region of laser scan for obstacles
        central_start = len(self.scan_data.ranges) // 2 - 10
        central_end = len(self.scan_data.ranges) // 2 + 10

        if central_start < 0:
            central_start = 0
        if central_end >= len(self.scan_data.ranges):
            central_end = len(self.scan_data.ranges) - 1

        for i in range(central_start, central_end):
            if (not math.isnan(self.scan_data.ranges[i]) and
                self.scan_data.ranges[i] < self.obstacle_threshold):
                return True

        return False

    def quaternion_to_yaw(self, quaternion):
        # Convert quaternion to yaw angle
        siny_cosp = 2 * (quaternion.w * quaternion.z + quaternion.x * quaternion.y)
        cosy_cosp = 1 - 2 * (quaternion.y * quaternion.y + quaternion.z * quaternion.z)
        return math.atan2(siny_cosp, cosy_cosp)

    def normalize_angle(self, angle):
        # Normalize angle to [-pi, pi]
        while angle > math.pi:
            angle -= 2 * math.pi
        while angle < -math.pi:
            angle += 2 * math.pi
        return angle

def main(args=None):
    rclpy.init(args=args)
    controller = HumanoidNavigationController()

    try:
        rclpy.spin(controller)
    except KeyboardInterrupt:
        pass
    finally:
        controller.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Instructions

### Lab 3.3.1: Setting up Navigation2 System

#### Objective
Install and configure Navigation2, then test basic navigation with a simulated robot.

#### Prerequisites
- Completed Modules 1-3, Chapters 1-2
- ROS 2 Navigation2 packages installed
- Simulation environment running

#### Steps

1. **Install Navigation2 Packages**
   ```bash
   # Install Navigation2 packages
   sudo apt update
   sudo apt install ros-humble-navigation2 ros-humble-nav2-bringup
   sudo apt install ros-humble-nav2-rviz-plugins
   ```

2. **Create Navigation Configuration Package**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python navigation_system
   cd ~/ros2_ws/src/navigation_system
   ```

3. **Create Basic Navigation Node**
   Create `navigation_system/navigation_node.py` with the Navigation2 Basic Navigation Node code from above.

4. **Create Configuration Files**
   Create a `config` directory and add basic navigation parameters:
   ```bash
   mkdir -p ~/ros2_ws/src/navigation_system/config
   ```

5. **Create Navigation Parameters File**
   Create `config/nav2_params.yaml`:
   ```yaml
   amcl:
     ros__parameters:
       use_sim_time: True
       alpha1: 0.2
       alpha2: 0.2
       alpha3: 0.2
       alpha4: 0.2
       alpha5: 0.2
       base_frame_id: "base_link"
       beam_skip_distance: 0.5
       beam_skip_error_threshold: 0.9
       beam_skip_threshold: 0.3
       do_beamskip: false
       global_frame_id: "map"
       lambda_short: 0.1
       laser_likelihood_max_dist: 2.0
       laser_max_range: 100.0
       laser_min_range: -1.0
       laser_model_type: "likelihood_field"
       max_beams: 60
       max_particles: 2000
       min_particles: 500
       odom_frame_id: "odom"
       pf_err: 0.05
       pf_z: 0.99
       recovery_alpha_fast: 0.0
       recovery_alpha_slow: 0.0
       resample_interval: 1
       robot_model_type: "nav2_amcl::DifferentialMotionModel"
       save_pose_rate: 0.5
       sigma_hit: 0.2
       tf_broadcast: true
       transform_tolerance: 1.0
       update_min_a: 0.2
       update_min_d: 0.25
       z_hit: 0.5
       z_max: 0.05
       z_rand: 0.5
       z_short: 0.05

   bt_navigator:
     ros__parameters:
       use_sim_time: True
       global_frame: map
       robot_base_frame: base_link
       odom_topic: /odom
       default_bt_xml_filename: "navigate_w_replanning_and_recovery.xml"
       plugin_lib_names:
       - nav2_compute_path_to_pose_action_bt_node
       - nav2_follow_path_action_bt_node
       - nav2_back_up_action_bt_node
       - nav2_spin_action_bt_node
       - nav2_wait_action_bt_node
       - nav2_clear_costmap_service_bt_node
       - nav2_is_stuck_condition_bt_node
       - nav2_goal_reached_condition_bt_node
       - nav2_goal_updated_condition_bt_node
       - nav2_initial_pose_received_condition_bt_node
       - nav2_reinitialize_global_localization_service_bt_node
       - nav2_rate_controller_bt_node
       - nav2_distance_controller_bt_node
       - nav2_speed_controller_bt_node
       - nav2_truncate_path_action_bt_node
       - nav2_goal_updater_node_bt_node
       - nav2_recovery_node_bt_node
       - nav2_pipeline_sequence_bt_node
       - nav2_round_robin_node_bt_node
       - nav2_transform_available_condition_bt_node
       - nav2_time_expired_condition_bt_node
       - nav2_path_expiring_timer_condition
       - nav2_distance_traveled_condition_bt_node
       - nav2_single_trigger_bt_node
       - nav2_is_battery_low_condition_bt_node
       - nav2_navigate_through_poses_action_bt_node
       - nav2_navigate_to_pose_action_bt_node
       - nav2_remove_passed_goals_action_bt_node
       - nav2_planner_selector_bt_node
       - nav2_controller_selector_bt_node
       - nav2_goal_checker_selector_bt_node
   ```

6. **Build and Test Navigation**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select navigation_system
   source install/setup.bash

   # Terminal 1: Start Gazebo simulation
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Start Navigation2
   ros2 launch nav2_bringup navigation_launch.py

   # Terminal 3: Start RViz
   ros2 run rviz2 rviz2
   ```

7. **Configure RViz for Navigation**
   - Add the Navigation2 panel
   - Set initial pose with 2D Pose Estimate tool
   - Send navigation goals with Navigation2 Goal tool

#### Expected Results
- Navigation2 system running and accepting goals
- Robot successfully navigating to specified locations
- Costmaps updating based on sensor data
- Obstacle avoidance working properly

### Lab 3.3.2: Implementing Behavior Trees for Decision Making

#### Objective
Create and test a behavior tree system for complex robot decision-making.

#### Steps

1. **Install Behavior Tree Dependencies**
   ```bash
   # Install py_trees for behavior trees
   pip install py-trees
   ```

2. **Create Behavior Tree Node**
   Create `navigation_system/behavior_tree_node.py` with the Behavior Tree for Complex Navigation code from above.

3. **Create Custom Controller**
   Create `navigation_system/humanoid_controller.py` with the Custom Controller for Humanoid Navigation code from above.

4. **Update setup.py**
   Add the new scripts to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'navigation_node = navigation_system.navigation_node:main',
           'behavior_tree = navigation_system.behavior_tree_node:main',
           'humanoid_controller = navigation_system.humanoid_controller:main',
       ],
   },
   ```

5. **Build and Test Behavior Tree System**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select navigation_system
   source install/setup.bash

   # Terminal 1: Start Gazebo simulation
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Run behavior tree node
   ros2 run navigation_system behavior_tree

   # Terminal 3: Run humanoid controller
   ros2 run navigation_system humanoid_controller
   ```

6. **Monitor Behavior Tree Execution**
   ```bash
   # Monitor behavior tree status
   ros2 topic echo /obstacle_detected
   ros2 topic echo /charging_needed

   # Monitor navigation commands
   ros2 topic echo /cmd_vel
   ```

7. **Test Decision Making**
   - Introduce obstacles in the simulation
   - Observe how the behavior tree handles different situations
   - Test recovery behaviors when navigation fails
   - Verify battery management and charging behavior

#### Expected Results
- Behavior tree system making decisions based on sensor input
- Robot executing appropriate behaviors (navigate, backup, rotate)
- Proper handling of obstacles and navigation failures
- Battery monitoring and charging behavior

## Key Takeaways

- Navigation2 provides a comprehensive navigation framework for ROS 2
- Behavior trees enable complex, hierarchical decision-making
- Proper navigation requires integration of perception, planning, and control
- Humanoid robots may require specialized controllers due to their form factor
- Recovery behaviors are essential for robust autonomous operation
- Real-time performance requires careful consideration of computational complexity

In the next module, we'll explore Vision-Language-Action systems that integrate perception, language understanding, and action execution.