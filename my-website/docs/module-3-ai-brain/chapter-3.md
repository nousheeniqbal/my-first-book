---
sidebar_position: 4
---

# Chapter 3: AI Decision-Making for Robot Control

## Introduction to AI Decision-Making

AI decision-making in robotics involves the process of selecting appropriate actions based on sensor inputs, environmental state, and task objectives. This cognitive layer transforms raw perception data into meaningful actions that advance the robot's goals. Effective decision-making systems must balance multiple objectives, handle uncertainty, and adapt to changing conditions.

### Decision-Making Hierarchy

Robot decision-making typically follows a hierarchical structure:

1. **Reactive Layer**: Immediate responses to sensor inputs (e.g., obstacle avoidance)
2. **Behavioral Layer**: Coordinated behaviors (e.g., navigation, manipulation)
3. **Task Layer**: High-level task planning and execution
4. **Executive Layer**: Long-term mission planning and goal management

## Decision-Making Approaches

### Rule-Based Systems

Rule-based systems use explicit if-then rules to make decisions:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan, Image
from geometry_msgs.msg import Twist
from std_msgs.msg import String
import cv2
from cv_bridge import CvBridge

class RuleBasedDecisionMaker(Node):
    def __init__(self):
        super().__init__('rule_based_decision_maker')

        # Initialize components
        self.bridge = CvBridge()
        self.battery_level = 100.0
        self.current_state = "EXPLORING"
        self.obstacle_detected = False
        self.target_detected = False

        # ROS 2 interfaces
        self.lidar_sub = self.create_subscription(
            LaserScan, '/scan', self.lidar_callback, 10)
        self.camera_sub = self.create_subscription(
            Image, '/camera/image_raw', self.camera_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.status_pub = self.create_publisher(String, '/robot_state', 10)

        # Control timer
        self.timer = self.create_timer(0.1, self.decision_loop)

        self.get_logger().info('Rule-Based Decision Maker initialized')

    def lidar_callback(self, msg):
        # Check for obstacles in front of robot
        front_range = msg.ranges[len(msg.ranges)//2]  # Front reading
        self.obstacle_detected = front_range < 0.5  # 0.5m threshold

    def camera_callback(self, msg):
        # Simple color-based target detection
        cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

        # Convert to HSV for color detection
        hsv = cv2.cvtColor(cv_image, cv2.COLOR_BGR2HSV)

        # Define range for red color (example)
        lower_red = (0, 50, 50)
        upper_red = (10, 255, 255)
        mask1 = cv2.inRange(hsv, lower_red, upper_red)

        lower_red = (170, 50, 50)
        upper_red = (180, 255, 255)
        mask2 = cv2.inRange(hsv, lower_red, upper_red)

        mask = mask1 + mask2

        # Check if target is detected
        target_pixels = cv2.countNonZero(mask)
        self.target_detected = target_pixels > 100  # Threshold

    def decision_loop(self):
        # Apply decision rules
        cmd_vel = Twist()

        # Battery management rule
        if self.battery_level < 20.0:
            self.current_state = "RETURNING_HOME"
        elif self.obstacle_detected and self.current_state != "AVOIDING_OBSTACLE":
            self.current_state = "AVOIDING_OBSTACLE"
        elif self.target_detected and self.current_state != "APPROACHING_TARGET":
            self.current_state = "APPROACHING_TARGET"
        elif self.current_state == "AVOIDING_OBSTACLE" and not self.obstacle_detected:
            self.current_state = "EXPLORING"
        elif self.current_state == "APPROACHING_TARGET" and not self.target_detected:
            self.current_state = "EXPLORING"

        # Execute actions based on state
        if self.current_state == "EXPLORING":
            cmd_vel.linear.x = 0.3
            cmd_vel.angular.z = 0.0
        elif self.current_state == "AVOIDING_OBSTACLE":
            cmd_vel.linear.x = 0.0
            cmd_vel.angular.z = 0.5  # Turn right
        elif self.current_state == "APPROACHING_TARGET":
            cmd_vel.linear.x = 0.2
            cmd_vel.angular.z = 0.0
        elif self.current_state == "RETURNING_HOME":
            cmd_vel.linear.x = -0.2  # Go back
            cmd_vel.angular.z = 0.0

        # Publish command and status
        self.cmd_vel_pub.publish(cmd_vel)

        status_msg = String()
        status_msg.data = f"State: {self.current_state}, Battery: {self.battery_level:.1f}%"
        self.status_pub.publish(status_msg)

        # Simulate battery drain
        self.battery_level -= 0.01
```

### Finite State Machines

FSMs provide a structured approach to managing robot states:

```python
from enum import Enum

class RobotState(Enum):
    IDLE = 1
    EXPLORING = 2
    APPROACHING_TARGET = 3
    MANIPULATING = 4
    AVOIDING_OBSTACLE = 5
    RETURNING_HOME = 6
    CHARGING = 7

class FSMDecisionMaker(Node):
    def __init__(self):
        super().__init__('fsm_decision_maker')

        # Initialize state
        self.current_state = RobotState.IDLE
        self.previous_state = RobotState.IDLE
        self.state_start_time = self.get_clock().now()

        # State-specific variables
        self.exploration_direction = 0.0
        self.target_approach_angle = 0.0
        self.manipulation_completed = False

        # ROS 2 interfaces
        self.lidar_sub = self.create_subscription(
            LaserScan, '/scan', self.lidar_callback, 10)
        self.camera_sub = self.create_subscription(
            Image, '/camera/image_raw', self.camera_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Control timer
        self.timer = self.create_timer(0.1, self.fsm_loop)

        self.get_logger().info('FSM Decision Maker initialized')

    def lidar_callback(self, msg):
        self.lidar_data = msg

    def camera_callback(self, msg):
        self.camera_data = msg

    def fsm_loop(self):
        # Transition logic
        next_state = self.evaluate_transitions()

        if next_state != self.current_state:
            self.handle_state_exit(self.current_state)
            self.previous_state = self.current_state
            self.current_state = next_state
            self.state_start_time = self.get_clock().now()
            self.handle_state_entry(self.current_state)

        # Execute current state
        cmd_vel = self.execute_current_state()
        self.cmd_vel_pub.publish(cmd_vel)

    def evaluate_transitions(self):
        # Get current sensor data
        battery_low = self.get_battery_level() < 20.0
        obstacle_detected = self.is_obstacle_ahead()
        target_detected = self.is_target_visible()
        manipulation_done = self.manipulation_completed

        # State transition logic
        if battery_low and self.current_state != RobotState.CHARGING:
            return RobotState.RETURNING_HOME

        if self.current_state == RobotState.IDLE:
            if target_detected:
                return RobotState.APPROACHING_TARGET
            else:
                return RobotState.EXPLORING

        elif self.current_state == RobotState.EXPLORING:
            if obstacle_detected:
                return RobotState.AVOIDING_OBSTACLE
            elif target_detected:
                return RobotState.APPROACHING_TARGET
            elif battery_low:
                return RobotState.RETURNING_HOME

        elif self.current_state == RobotState.APPROACHING_TARGET:
            if obstacle_detected:
                return RobotState.AVOIDING_OBSTACLE
            elif not target_detected:
                return RobotState.EXPLORING
            elif self.is_at_target():
                return RobotState.MANIPULATING

        elif self.current_state == RobotState.MANIPULATING:
            if manipulation_done:
                return RobotState.EXPLORING
            elif obstacle_detected:
                return RobotState.AVOIDING_OBSTACLE

        elif self.current_state == RobotState.AVOIDING_OBSTACLE:
            if not obstacle_detected and not self.is_rotating():
                return RobotState.EXPLORING

        elif self.current_state == RobotState.RETURNING_HOME:
            if self.is_at_charging_station():
                return RobotState.CHARGING
            elif not battery_low and not self.is_near_charging_station():
                return RobotState.EXPLORING

        elif self.current_state == RobotState.CHARGING:
            if self.get_battery_level() > 80.0:
                return RobotState.EXPLORING

        return self.current_state

    def handle_state_entry(self, state):
        self.get_logger().info(f'Entering state: {state.name}')

        if state == RobotState.EXPLORING:
            self.exploration_direction = self.get_random_direction()
        elif state == RobotState.APPROACHING_TARGET:
            self.target_approach_angle = self.get_target_angle()
        elif state == RobotState.MANIPULATING:
            self.manipulation_completed = False

    def handle_state_exit(self, state):
        self.get_logger().info(f'Exiting state: {state.name}')

    def execute_current_state(self):
        cmd_vel = Twist()

        if self.current_state == RobotState.IDLE:
            cmd_vel.linear.x = 0.0
            cmd_vel.angular.z = 0.0
        elif self.current_state == RobotState.EXPLORING:
            cmd_vel.linear.x = 0.3
            cmd_vel.angular.z = self.exploration_direction
        elif self.current_state == RobotState.APPROACHING_TARGET:
            cmd_vel.linear.x = 0.2
            cmd_vel.angular.z = self.target_approach_angle
        elif self.current_state == RobotState.AVOIDING_OBSTACLE:
            cmd_vel.linear.x = 0.0
            cmd_vel.angular.z = 0.5  # Turn right to avoid
        elif self.current_state == RobotState.RETURNING_HOME:
            cmd_vel.linear.x = -0.2  # Head back
            cmd_vel.angular.z = 0.0

        return cmd_vel

    # Helper methods
    def get_battery_level(self):
        # Simulated battery level
        return 50.0

    def is_obstacle_ahead(self):
        if self.lidar_data:
            front_idx = len(self.lidar_data.ranges) // 2
            return self.lidar_data.ranges[front_idx] < 0.5
        return False

    def is_target_visible(self):
        # Simplified target detection
        return self.camera_data is not None

    def is_at_target(self):
        # Simplified target reached check
        return False

    def is_at_charging_station(self):
        # Simplified charging station check
        return False

    def is_near_charging_station(self):
        # Simplified check
        return False

    def get_random_direction(self):
        import random
        return random.uniform(-0.3, 0.3)

    def get_target_angle(self):
        # Simplified angle calculation
        return 0.0

    def is_rotating(self):
        # Check if currently rotating
        return False
```

## Behavior Trees

Behavior trees provide a more flexible and maintainable approach to complex decision-making:

```python
class BehaviorNode:
    def __init__(self, name):
        self.name = name
        self.status = None

    def tick(self):
        pass

class CompositeNode(BehaviorNode):
    def __init__(self, name, children):
        super().__init__(name)
        self.children = children

class SequenceNode(CompositeNode):
    def __init__(self, name, children):
        super().__init__(name, children)

    def tick(self):
        for child in self.children:
            child_status = child.tick()
            if child_status == 'FAILURE':
                self.status = 'FAILURE'
                return 'FAILURE'
        self.status = 'SUCCESS'
        return 'SUCCESS'

class SelectorNode(CompositeNode):
    def __init__(self, name, children):
        super().__init__(name, children)

    def tick(self):
        for child in self.children:
            child_status = child.tick()
            if child_status == 'SUCCESS':
                self.status = 'SUCCESS'
                return 'SUCCESS'
        self.status = 'FAILURE'
        return 'FAILURE'

class DecoratorNode(BehaviorNode):
    def __init__(self, name, child):
        super().__init__(name)
        self.child = child

class InverterNode(DecoratorNode):
    def tick(self):
        child_status = self.child.tick()
        if child_status == 'SUCCESS':
            self.status = 'FAILURE'
            return 'FAILURE'
        elif child_status == 'FAILURE':
            self.status = 'SUCCESS'
            return 'SUCCESS'
        else:
            self.status = child_status
            return child_status

class ConditionNode(BehaviorNode):
    def __init__(self, name, condition_func):
        super().__init__(name)
        self.condition_func = condition_func

    def tick(self):
        if self.condition_func():
            self.status = 'SUCCESS'
            return 'SUCCESS'
        else:
            self.status = 'FAILURE'
            return 'FAILURE'

class ActionNode(BehaviorNode):
    def __init__(self, name, action_func):
        super().__init__(name)
        self.action_func = action_func
        self.running = False

    def tick(self):
        if not self.running:
            result = self.action_func()
            if result == 'RUNNING':
                self.running = True
                self.status = 'RUNNING'
                return 'RUNNING'
            else:
                self.status = result
                return result
        else:
            # Continue running action
            result = self.action_func(continue_execution=True)
            if result == 'SUCCESS' or result == 'FAILURE':
                self.running = False
                self.status = result
                return result
            else:
                self.status = 'RUNNING'
                return 'RUNNING'

# Robot-specific behavior tree implementation
class RobotBehaviorTree(Node):
    def __init__(self):
        super().__init__('robot_behavior_tree')

        # Robot state
        self.battery_level = 100.0
        self.obstacle_detected = False
        self.target_detected = False
        self.at_target = False
        self.manipulation_complete = False

        # ROS 2 interfaces
        self.lidar_sub = self.create_subscription(
            LaserScan, '/scan', self.lidar_callback, 10)
        self.camera_sub = self.create_subscription(
            Image, '/camera/image_raw', self.camera_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Create behavior tree
        self.root = self.create_behavior_tree()

        # Control timer
        self.timer = self.create_timer(0.05, self.execute_behavior_tree)

        self.get_logger().info('Robot Behavior Tree initialized')

    def lidar_callback(self, msg):
        # Check for obstacles
        if len(msg.ranges) > 0:
            front_range = msg.ranges[len(msg.ranges)//2]
            self.obstacle_detected = front_range < 0.5

    def camera_callback(self, msg):
        # Simplified target detection
        self.target_detected = True  # Simplified for example

    def create_behavior_tree(self):
        # Main selector: charge if needed, otherwise execute mission
        return SelectorNode("Main", [
            # Battery charging sequence
            SequenceNode("Charge Battery", [
                ConditionNode("Battery Low?", lambda: self.battery_level < 20.0),
                ActionNode("Go to Charger", self.go_to_charger),
                ActionNode("Charge Battery", self.charge_battery)
            ]),
            # Main mission sequence
            SequenceNode("Main Mission", [
                SelectorNode("Find Target", [
                    ConditionNode("Target Visible?", lambda: self.target_detected),
                    ActionNode("Explore Area", self.explore_area)
                ]),
                SequenceNode("Approach Target", [
                    ActionNode("Navigate to Target", self.navigate_to_target),
                    ConditionNode("At Target?", lambda: self.at_target)
                ]),
                ActionNode("Perform Task", self.perform_task)
            ])
        ])

    def execute_behavior_tree(self):
        result = self.root.tick()
        self.get_logger().debug(f'Behavior tree result: {result}')

    # Action implementations
    def go_to_charger(self, continue_execution=False):
        if continue_execution:
            # Check if at charger
            if self.is_at_charger():
                return 'SUCCESS'
            else:
                # Continue moving toward charger
                cmd_vel = Twist()
                cmd_vel.linear.x = 0.2
                cmd_vel.angular.z = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return 'RUNNING'
        else:
            # Start going to charger
            return 'RUNNING'

    def charge_battery(self, continue_execution=False):
        if continue_execution:
            # Simulate charging
            self.battery_level += 1.0
            if self.battery_level >= 100.0:
                self.battery_level = 100.0
                return 'SUCCESS'
            else:
                return 'RUNNING'
        else:
            return 'RUNNING'

    def explore_area(self, continue_execution=False):
        if continue_execution:
            if self.obstacle_detected:
                # Avoid obstacle
                cmd_vel = Twist()
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.5
                self.cmd_vel_pub.publish(cmd_vel)
                return 'RUNNING'
            elif self.target_detected:
                return 'SUCCESS'
            else:
                # Continue exploring
                cmd_vel = Twist()
                cmd_vel.linear.x = 0.3
                cmd_vel.angular.z = 0.1
                self.cmd_vel_pub.publish(cmd_vel)
                return 'RUNNING'
        else:
            return 'RUNNING'

    def navigate_to_target(self, continue_execution=False):
        if continue_execution:
            if self.obstacle_detected:
                # Avoid obstacle
                cmd_vel = Twist()
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.5
                self.cmd_vel_pub.publish(cmd_vel)
                return 'RUNNING'
            elif self.at_target:
                return 'SUCCESS'
            else:
                # Move toward target
                cmd_vel = Twist()
                cmd_vel.linear.x = 0.2
                cmd_vel.angular.z = 0.0
                self.cmd_vel_pub.publish(cmd_vel)
                return 'RUNNING'
        else:
            return 'RUNNING'

    def perform_task(self, continue_execution=False):
        if continue_execution:
            # Simulate task performance
            if self.manipulation_complete:
                return 'SUCCESS'
            else:
                # Continue performing task
                return 'RUNNING'
        else:
            # Start performing task
            self.manipulation_complete = True
            return 'RUNNING'

    # Helper methods
    def is_at_charger(self):
        # Simplified check
        return False

    def is_at_target(self):
        # Simplified check
        return True  # For example
```

## Utility-Based Decision Making

Utility functions assign values to different actions based on expected outcomes:

```python
import numpy as np
from scipy.special import softmax

class UtilityBasedDecisionMaker(Node):
    def __init__(self):
        super().__init__('utility_based_decision_maker')

        # Define action space
        self.actions = [
            {'name': 'move_forward', 'linear': 0.3, 'angular': 0.0},
            {'name': 'turn_left', 'linear': 0.0, 'angular': 0.5},
            {'name': 'turn_right', 'linear': 0.0, 'angular': -0.5},
            {'name': 'move_backward', 'linear': -0.3, 'angular': 0.0},
            {'name': 'stop', 'linear': 0.0, 'angular': 0.0}
        ]

        # Robot state
        self.lidar_data = None
        self.camera_data = None
        self.battery_level = 100.0
        self.position = np.array([0.0, 0.0])
        self.goal_position = np.array([5.0, 5.0])

        # ROS 2 interfaces
        self.lidar_sub = self.create_subscription(
            LaserScan, '/scan', self.lidar_callback, 10)
        self.camera_sub = self.create_subscription(
            Image, '/camera/image_raw', self.camera_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Control timer
        self.timer = self.create_timer(0.1, self.utility_decision_loop)

        self.get_logger().info('Utility-Based Decision Maker initialized')

    def lidar_callback(self, msg):
        self.lidar_data = msg

    def camera_callback(self, msg):
        self.camera_data = msg

    def utility_decision_loop(self):
        if self.lidar_data is not None:
            # Calculate utility for each action
            utilities = []
            for action in self.actions:
                utility = self.calculate_action_utility(action)
                utilities.append(utility)

            # Apply softmax for probabilistic selection
            action_probs = softmax(np.array(utilities) / 1.0)  # Temperature parameter

            # Select action based on probabilities
            selected_action_idx = np.random.choice(len(self.actions), p=action_probs)
            selected_action = self.actions[selected_action_idx]

            # Publish command
            cmd_vel = Twist()
            cmd_vel.linear.x = selected_action['linear']
            cmd_vel.angular.z = selected_action['angular']
            self.cmd_vel_pub.publish(cmd_vel)

            self.get_logger().info(
                f'Selected: {selected_action["name"]}, '
                f'Utility: {utilities[selected_action_idx]:.2f}'
            )

    def calculate_action_utility(self, action):
        """
        Calculate utility of an action based on multiple factors
        """
        utility = 0.0

        # Safety factor (avoid collisions)
        safety_utility = self.calculate_safety_utility(action)
        utility += 0.4 * safety_utility

        # Goal-directed factor (move toward goal)
        goal_utility = self.calculate_goal_utility(action)
        utility += 0.3 * goal_utility

        # Efficiency factor (minimize energy)
        efficiency_utility = self.calculate_efficiency_utility(action)
        utility += 0.2 * efficiency_utility

        # Exploration factor (discover new areas)
        exploration_utility = self.calculate_exploration_utility(action)
        utility += 0.1 * exploration_utility

        return utility

    def calculate_safety_utility(self, action):
        """
        Calculate safety utility based on collision risk
        """
        if self.lidar_data is None:
            return 0.0

        # Simulate where robot would be after action
        simulated_ranges = self.simulate_lidar_after_action(action)

        # Calculate minimum distance to obstacles
        min_distance = min(simulated_ranges) if simulated_ranges else float('inf')

        # Safety utility decreases as distance to obstacle decreases
        if min_distance < 0.3:
            return -1.0  # Very unsafe
        elif min_distance < 0.5:
            return -0.5  # Unsafe
        elif min_distance > 1.0:
            return 0.3   # Safe
        else:
            return 0.1   # Moderately safe

    def simulate_lidar_after_action(self, action):
        """
        Simulate lidar readings after executing an action
        """
        if self.lidar_data is None:
            return []

        # Simplified simulation - in reality, this would involve
        # predicting robot motion and updating environment model
        return list(self.lidar_data.ranges)

    def calculate_goal_utility(self, action):
        """
        Calculate utility based on progress toward goal
        """
        # Current distance to goal
        current_dist = np.linalg.norm(self.goal_position - self.position)

        # Simulated new position after action
        dt = 0.1  # Time step
        new_x = self.position[0] + action['linear'] * np.cos(0) * dt  # Simplified
        new_y = self.position[1] + action['linear'] * np.sin(0) * dt  # Simplified
        new_pos = np.array([new_x, new_y])

        new_dist = np.linalg.norm(self.goal_position - new_pos)

        # Higher utility for actions that reduce distance to goal
        dist_improvement = current_dist - new_dist
        return np.clip(dist_improvement / 10.0, -1.0, 1.0)

    def calculate_efficiency_utility(self, action):
        """
        Calculate utility based on energy efficiency
        """
        # Prefer actions that don't waste energy
        energy_cost = abs(action['linear']) + abs(action['angular'])
        return -energy_cost * 0.1  # Negative because higher energy cost is worse

    def calculate_exploration_utility(self, action):
        """
        Calculate utility based on exploration potential
        """
        # In a real system, this would consider unknown areas
        # For now, provide small incentive for movement
        if abs(action['linear']) > 0.1 or abs(action['angular']) > 0.1:
            return 0.1
        else:
            return -0.1  # Slightly penalize stopping
```

## Reinforcement Learning for Decision Making

Reinforcement learning can learn optimal decision policies through interaction:

```python
import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np

class DQNDecisionNetwork(nn.Module):
    def __init__(self, state_size, action_size):
        super(DQNDecisionNetwork, self).__init__()
        self.fc1 = nn.Linear(state_size, 128)
        self.fc2 = nn.Linear(128, 128)
        self.fc3 = nn.Linear(128, action_size)

    def forward(self, x):
        x = torch.relu(self.fc1(x))
        x = torch.relu(self.fc2(x))
        return self.fc3(x)

class RLDecisionMaker(Node):
    def __init__(self):
        super().__init__('rl_decision_maker')

        # Neural network
        self.state_size = 20  # Example: lidar readings + robot state
        self.action_size = 5  # Number of discrete actions
        self.q_network = DQNNetwork(self.state_size, self.action_size)
        self.target_network = DQNNetwork(self.state_size, self.action_size)
        self.optimizer = optim.Adam(self.q_network.parameters(), lr=0.001)

        # RL parameters
        self.epsilon = 1.0
        self.epsilon_decay = 0.995
        self.epsilon_min = 0.01
        self.gamma = 0.95  # Discount factor
        self.memory = []   # Experience replay buffer
        self.batch_size = 32

        # Robot state
        self.current_state = None
        self.last_action = None
        self.last_reward = None

        # Action space
        self.actions = [
            {'linear': 0.3, 'angular': 0.0},   # Move forward
            {'linear': 0.0, 'angular': 0.5},   # Turn left
            {'linear': 0.0, 'angular': -0.5},  # Turn right
            {'linear': -0.3, 'angular': 0.0},  # Move backward
            {'linear': 0.0, 'angular': 0.0}    # Stop
        ]

        # ROS 2 interfaces
        self.lidar_sub = self.create_subscription(
            LaserScan, '/scan', self.lidar_callback, 10)
        self.imu_sub = self.create_subscription(
            Imu, '/imu/data', self.imu_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Training timer
        self.timer = self.create_timer(0.1, self.rl_decision_loop)

        self.get_logger().info('RL Decision Maker initialized')

    def lidar_callback(self, msg):
        # Process lidar data as part of state
        self.lidar_data = msg

    def imu_callback(self, msg):
        # Process IMU data as part of state
        self.imu_data = msg

    def rl_decision_loop(self):
        if self.lidar_data is not None and self.imu_data is not None:
            # Construct state vector
            state = self.construct_state()
            self.current_state = torch.FloatTensor(state).unsqueeze(0)

            # Select action using epsilon-greedy
            action_idx = self.select_action(self.current_state)

            # Execute action
            cmd_vel = Twist()
            cmd_vel.linear.x = self.actions[action_idx]['linear']
            cmd_vel.angular.z = self.actions[action_idx]['angular']
            self.cmd_vel_pub.publish(cmd_vel)

            # Calculate reward
            reward = self.calculate_reward()

            # Store experience for training
            if self.last_state is not None and self.last_action is not None:
                self.memory.append((self.last_state, self.last_action, reward, self.current_state))

            # Update last state and action
            self.last_state = self.current_state
            self.last_action = action_idx
            self.last_reward = reward

            # Train network
            if len(self.memory) > self.batch_size:
                self.train_network()

    def construct_state(self):
        """
        Construct state vector from sensor data
        """
        # Use lidar ranges as part of state
        lidar_ranges = list(self.lidar_data.ranges)

        # Add IMU data
        imu_state = [
            self.imu_data.linear_acceleration.x,
            self.imu_data.linear_acceleration.y,
            self.imu_data.linear_acceleration.z,
            self.imu_data.angular_velocity.x,
            self.imu_data.angular_velocity.y,
            self.imu_data.angular_velocity.z
        ]

        # Combine into state vector (pad/truncate as needed)
        state = lidar_ranges[:14] + imu_state  # Total of 20 elements

        # Ensure state is the right size
        if len(state) < self.state_size:
            state.extend([0.0] * (self.state_size - len(state)))
        elif len(state) > self.state_size:
            state = state[:self.state_size]

        return np.array(state, dtype=np.float32)

    def select_action(self, state):
        """
        Select action using epsilon-greedy policy
        """
        if np.random.random() <= self.epsilon:
            return np.random.choice(self.action_size)

        with torch.no_grad():
            q_values = self.q_network(state)
            return q_values.argmax().item()

    def calculate_reward(self):
        """
        Calculate reward based on current state
        """
        reward = 0.0

        # Safety reward (avoid obstacles)
        if self.lidar_data:
            min_range = min(self.lidar_data.ranges)
            if min_range < 0.3:
                reward -= 1.0  # Penalty for being too close to obstacles
            elif min_range > 1.0:
                reward += 0.1  # Small reward for safe distance

        # Movement reward (encourage exploration)
        reward += 0.01

        # Goal progress reward (if goal information is available)
        # This would be implemented based on specific task

        return reward

    def train_network(self):
        """
        Train the neural network using experience replay
        """
        # Sample batch from memory
        batch = np.random.choice(len(self.memory), self.batch_size, replace=False)
        states = torch.cat([self.memory[i][0] for i in batch])
        actions = torch.LongTensor([self.memory[i][1] for i in batch])
        rewards = torch.FloatTensor([self.memory[i][2] for i in batch])
        next_states = torch.cat([self.memory[i][3] for i in batch])

        # Current Q values
        current_q_values = self.q_network(states).gather(1, actions.unsqueeze(1))

        # Next Q values from target network
        next_q_values = self.target_network(next_states).max(1)[0].detach()
        target_q_values = rewards + (self.gamma * next_q_values)

        # Loss
        loss = nn.MSELoss()(current_q_values.squeeze(), target_q_values)

        # Optimize
        self.optimizer.zero_grad()
        loss.backward()
        self.optimizer.step()

        # Decay epsilon
        if self.epsilon > self.epsilon_min:
            self.epsilon *= self.epsilon_decay

        # Update target network periodically
        if self.get_clock().now().nanoseconds % 1000000000 < 10000000:  # Every ~1000 steps
            self.target_network.load_state_dict(self.q_network.state_dict())
```

## Multi-Objective Decision Making

Robots often need to balance multiple competing objectives:

```python
class MultiObjectiveDecisionMaker(Node):
    def __init__(self):
        super().__init__('multi_objective_decision_maker')

        # Define objectives and their weights
        self.objectives = {
            'safety': {'weight': 0.4, 'threshold': 0.8},
            'efficiency': {'weight': 0.3, 'threshold': 0.6},
            'task_completion': {'weight': 0.2, 'threshold': 0.7},
            'exploration': {'weight': 0.1, 'threshold': 0.5}
        }

        # Robot state
        self.robot_state = {
            'position': np.array([0.0, 0.0]),
            'battery': 100.0,
            'goal_reached': False,
            'obstacles': [],
            'visited_areas': set()
        }

        # Action space
        self.action_space = [
            {'name': 'explore', 'linear': 0.3, 'angular': 0.1},
            {'name': 'avoid', 'linear': 0.0, 'angular': 0.5},
            {'name': 'approach_goal', 'linear': 0.4, 'angular': 0.0},
            {'name': 'return_base', 'linear': -0.2, 'angular': 0.0}
        ]

        # ROS 2 interfaces
        self.lidar_sub = self.create_subscription(
            LaserScan, '/scan', self.lidar_callback, 10)
        self.goal_sub = self.create_subscription(
            Point, '/goal', self.goal_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Control timer
        self.timer = self.create_timer(0.1, self.multi_objective_decision)

        self.get_logger().info('Multi-Objective Decision Maker initialized')

    def lidar_callback(self, msg):
        # Update obstacle information
        self.robot_state['obstacles'] = self.extract_obstacles(msg)

    def goal_callback(self, msg):
        # Update goal information
        self.robot_state['goal'] = np.array([msg.x, msg.y])

    def multi_objective_decision(self):
        # Evaluate all actions across all objectives
        action_scores = {}

        for action in self.action_space:
            objective_scores = {}

            # Evaluate each objective for this action
            for obj_name, obj_config in self.objectives.items():
                score = self.evaluate_objective(obj_name, action)
                objective_scores[obj_name] = score

            # Calculate weighted total score
            total_score = sum(
                obj_config['weight'] * objective_scores[obj_name]
                for obj_name, obj_config in self.objectives.items()
            )

            action_scores[action['name']] = {
                'score': total_score,
                'objectives': objective_scores
            }

        # Select best action
        best_action_name = max(action_scores.keys(),
                              key=lambda x: action_scores[x]['score'])
        best_action = next(a for a in self.action_space if a['name'] == best_action_name)

        # Execute action
        cmd_vel = Twist()
        cmd_vel.linear.x = best_action['linear']
        cmd_vel.angular.z = best_action['angular']
        self.cmd_vel_pub.publish(cmd_vel)

        # Log decision
        self.get_logger().info(
            f'Action: {best_action_name}, '
            f'Total Score: {action_scores[best_action_name]["score"]:.3f}, '
            f'Objectives: {action_scores[best_action_name]["objectives"]}'
        )

    def evaluate_objective(self, objective, action):
        """
        Evaluate how well an action serves a specific objective
        """
        if objective == 'safety':
            return self.evaluate_safety(action)
        elif objective == 'efficiency':
            return self.evaluate_efficiency(action)
        elif objective == 'task_completion':
            return self.evaluate_task_completion(action)
        elif objective == 'exploration':
            return self.evaluate_exploration(action)
        else:
            return 0.0

    def evaluate_safety(self, action):
        """
        Evaluate safety of an action (0.0 to 1.0, higher is safer)
        """
        # Simulate action and check for collisions
        future_ranges = self.simulate_lidar_after_action(action)
        min_range = min(future_ranges) if future_ranges else float('inf')

        # Map distance to safety score (higher distance = higher safety)
        if min_range > 1.0:
            return 1.0
        elif min_range > 0.5:
            return 0.5 + 0.5 * (min_range - 0.5) / 0.5
        elif min_range > 0.2:
            return 0.5 * (min_range - 0.2) / 0.3
        else:
            return 0.0

    def evaluate_efficiency(self, action):
        """
        Evaluate energy efficiency of an action
        """
        # Calculate energy cost (simplified)
        energy_cost = abs(action['linear']) + abs(action['angular'])

        # Higher efficiency for lower energy cost
        return max(0.0, 1.0 - energy_cost)

    def evaluate_task_completion(self, action):
        """
        Evaluate how much an action contributes to task completion
        """
        if 'goal' not in self.robot_state:
            return 0.0

        # Calculate progress toward goal
        current_dist = np.linalg.norm(
            self.robot_state['goal'] - self.robot_state['position']
        )

        # Simulate new position
        dt = 0.1
        new_x = self.robot_state['position'][0] + action['linear'] * dt
        new_y = self.robot_state['position'][1] + action['angular'] * dt * 0.1  # Simplified
        new_pos = np.array([new_x, new_y])

        new_dist = np.linalg.norm(self.robot_state['goal'] - new_pos)

        # Higher score for actions that reduce distance to goal
        progress = current_dist - new_dist
        return max(0.0, min(1.0, progress + 0.5))  # Add small bias toward goal approach

    def evaluate_exploration(self, action):
        """
        Evaluate exploration potential of an action
        """
        # In a real system, this would consider map coverage
        # For now, provide small incentive for movement
        movement = abs(action['linear']) + abs(action['angular'])
        return min(1.0, movement * 2.0)

    def extract_obstacles(self, lidar_msg):
        """
        Extract obstacle information from lidar data
        """
        obstacles = []
        for i, range_val in enumerate(lidar_msg.ranges):
            if 0.1 < range_val < 2.0:  # Valid range
                angle = lidar_msg.angle_min + i * lidar_msg.angle_increment
                x = range_val * np.cos(angle)
                y = range_val * np.sin(angle)
                obstacles.append((x, y, range_val))
        return obstacles

    def simulate_lidar_after_action(self, action):
        """
        Simulate lidar readings after executing an action
        """
        # Simplified simulation
        if self.lidar_data:
            return list(self.lidar_data.ranges)
        return []
```

## Decision-Making Architecture Integration

### Hierarchical Decision Making

Combine different decision-making approaches in a hierarchy:

```python
class HierarchicalDecisionMaker(Node):
    def __init__(self):
        super().__init__('hierarchical_decision_maker')

        # Initialize different decision-making layers
        self.reactive_layer = ReactiveLayer()
        self.behavior_layer = BehaviorLayer()
        self.task_layer = TaskLayer()
        self.executive_layer = ExecutiveLayer()

        # ROS 2 interfaces
        # ... (various subscribers and publishers)

        self.get_logger().info('Hierarchical Decision Maker initialized')

    def decision_callback(self):
        # Get high-level goals from executive layer
        goals = self.executive_layer.get_goals()

        # Plan tasks to achieve goals
        tasks = self.task_layer.plan_tasks(goals)

        # Select behaviors to execute tasks
        behaviors = self.behavior_layer.select_behaviors(tasks)

        # Execute reactive actions for behaviors
        actions = self.reactive_layer.execute_actions(behaviors)

        # Publish commands
        self.publish_commands(actions)
```

## Performance Evaluation and Optimization

### Decision Quality Metrics

Monitor and evaluate decision-making performance:

```python
class DecisionEvaluator:
    def __init__(self):
        self.metrics = {
            'decision_frequency': 0,
            'average_utility': 0.0,
            'safety_violations': 0,
            'task_completion_rate': 0.0,
            'computation_time': 0.0
        }
        self.decision_history = []

    def evaluate_decision(self, decision, outcome):
        """
        Evaluate the quality of a decision based on its outcome
        """
        utility = self.calculate_utility(decision, outcome)

        # Update metrics
        self.metrics['decision_frequency'] += 1
        self.metrics['average_utility'] = (
            (self.metrics['average_utility'] * (self.metrics['decision_frequency'] - 1) + utility) /
            self.metrics['decision_frequency']
        )

        # Log for learning
        self.decision_history.append({
            'decision': decision,
            'outcome': outcome,
            'utility': utility
        })

    def calculate_utility(self, decision, outcome):
        """
        Calculate utility of decision based on outcome
        """
        # Implementation depends on specific application
        pass
```

## Summary

This chapter covered advanced AI decision-making approaches for robotics:

- **Rule-based systems**: Simple, interpretable decision logic
- **Finite State Machines**: Structured state management
- **Behavior Trees**: Hierarchical and maintainable decision logic
- **Utility-based decision making**: Quantitative evaluation of actions
- **Reinforcement Learning**: Learning optimal policies through experience
- **Multi-objective decision making**: Balancing competing goals
- **Hierarchical architectures**: Combining different approaches

Effective decision-making systems often combine multiple approaches, using simpler methods for reactive behaviors and more complex methods for strategic planning. The choice of approach depends on the complexity of the task, real-time requirements, and available computational resources.

The next module will explore Vision-Language-Action systems that integrate perception, language understanding, and physical action in humanoid robots.