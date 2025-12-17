---
sidebar_position: 4
---

# Chapter 3: Practical ROS 2 Applications in Humanoid Robotics

This chapter applies the ROS 2 concepts learned in the previous chapters to practical humanoid robotics applications. We'll explore real-world scenarios and implement complete solutions for humanoid robot control and communication.

## Humanoid Robot Architecture

A humanoid robot typically consists of several subsystems that need to communicate effectively:

- **Sensor System**: Cameras, LiDAR, IMU, force/torque sensors
- **Actuator System**: Joint controllers for arms, legs, and head
- **Perception System**: Object recognition, person detection, environment mapping
- **Planning System**: Motion planning, path planning, task planning
- **Control System**: Balance control, trajectory execution, safety monitoring

### URDF Model Integration

URDF (Unified Robot Description Format) is crucial for humanoid robots. Here's how to load and work with URDF models in ROS 2:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import JointState
from builtin_interfaces.msg import Time
from std_msgs.msg import Header
import math

class HumanoidURDFController(Node):
    def __init__(self):
        super().__init__('humanoid_urdf_controller')

        # Publisher for joint commands
        self.joint_pub = self.create_publisher(JointState, 'joint_commands', 10)

        # Timer for periodic joint updates
        self.timer = self.create_timer(0.02, self.update_joints)  # 50 Hz

        # Initialize joint positions
        self.joint_positions = {
            'left_hip_joint': 0.0,
            'left_knee_joint': 0.0,
            'left_ankle_joint': 0.0,
            'right_hip_joint': 0.0,
            'right_knee_joint': 0.0,
            'right_ankle_joint': 0.0,
            'left_shoulder_joint': 0.0,
            'left_elbow_joint': 0.0,
            'right_shoulder_joint': 0.0,
            'right_elbow_joint': 0.0,
            'head_joint': 0.0
        }

        self.time_step = 0.0
        self.get_logger().info('Humanoid URDF Controller initialized')

    def update_joints(self):
        msg = JointState()
        msg.header = Header()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.header.frame_id = 'base_link'

        # Set joint names
        msg.name = list(self.joint_positions.keys())

        # Calculate sinusoidal motion for demonstration
        self.time_step += 0.1
        amplitude = 0.5
        frequency = 0.5

        # Update joint positions with oscillating motion
        for i, joint_name in enumerate(self.joint_positions.keys()):
            # Different phase for each joint to create more natural motion
            phase = i * 0.2
            self.joint_positions[joint_name] = amplitude * math.sin(
                2 * math.pi * frequency * self.time_step + phase
            )

        msg.position = list(self.joint_positions.values())
        msg.velocity = [0.0] * len(msg.position)
        msg.effort = [0.0] * len(msg.position)

        self.joint_pub.publish(msg)

def main(args=None):
    rclpy.init(args=args)
    node = HumanoidURDFController()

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

## Balance Control System

Balance control is critical for humanoid robots. Here's an implementation using ROS 2:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Imu
from geometry_msgs.msg import Vector3, Point
from std_msgs.msg import Float64
import numpy as np

class BalanceController(Node):
    def __init__(self):
        super().__init__('balance_controller')

        # Subscribe to IMU data
        self.imu_sub = self.create_subscription(
            Imu,
            'imu/data',
            self.imu_callback,
            10
        )

        # Publisher for balance correction commands
        self.correction_pub = self.create_publisher(
            Float64,
            'balance_correction',
            10
        )

        # PID controller parameters
        self.kp = 1.5  # Proportional gain
        self.ki = 0.2  # Integral gain
        self.kd = 0.3  # Derivative gain

        # PID state variables
        self.error_sum = 0.0
        self.last_error = 0.0
        self.last_time = self.get_clock().now()

        # Target orientation (upright)
        self.target_roll = 0.0
        self.target_pitch = 0.0

        self.get_logger().info('Balance Controller initialized')

    def imu_callback(self, msg):
        current_time = self.get_clock().now()
        dt = (current_time.nanoseconds - self.last_time.nanoseconds) / 1e9

        if dt > 1.0:  # Reset if too much time has passed
            dt = 0.01

        # Extract roll and pitch from quaternion
        quat = msg.orientation
        roll, pitch, yaw = self.quaternion_to_euler(
            quat.x, quat.y, quat.z, quat.w
        )

        # Calculate errors
        roll_error = self.target_roll - roll
        pitch_error = self.target_pitch - pitch

        # Use pitch error for balance control (simplified)
        error = pitch_error

        # PID control
        self.error_sum += error * dt
        error_derivative = (error - self.last_error) / dt if dt > 0 else 0.0

        # Calculate control output
        control_output = (
            self.kp * error +
            self.ki * self.error_sum +
            self.kd * error_derivative
        )

        # Publish correction command
        correction_msg = Float64()
        correction_msg.data = float(control_output)
        self.correction_pub.publish(correction_msg)

        # Update state
        self.last_error = error
        self.last_time = current_time

        self.get_logger().info(f'Balance correction: {control_output:.3f}')

    def quaternion_to_euler(self, x, y, z, w):
        # Convert quaternion to Euler angles (roll, pitch, yaw)
        # Roll (x-axis rotation)
        sinr_cosp = 2 * (w * x + y * z)
        cosr_cosp = 1 - 2 * (x * x + y * y)
        roll = math.atan2(sinr_cosp, cosr_cosp)

        # Pitch (y-axis rotation)
        sinp = 2 * (w * y - z * x)
        if abs(sinp) >= 1:
            pitch = math.copysign(math.pi / 2, sinp)  # Use 90 degrees if out of range
        else:
            pitch = math.asin(sinp)

        # Yaw (z-axis rotation)
        siny_cosp = 2 * (w * z + x * y)
        cosy_cosp = 1 - 2 * (y * y + z * z)
        yaw = math.atan2(siny_cosp, cosy_cosp)

        return roll, pitch, yaw

def main(args=None):
    rclpy.init(args=args)
    node = BalanceController()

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

## Walking Pattern Generation

Generating stable walking patterns is essential for humanoid locomotion:

```python
import rclpy
from rclpy.node import Node
from trajectory_msgs.msg import JointTrajectory, JointTrajectoryPoint
from std_msgs.msg import Bool
import math

class WalkingPatternGenerator(Node):
    def __init__(self):
        super().__init__('walking_pattern_generator')

        # Publisher for walking trajectories
        self.trajectory_pub = self.create_publisher(
            JointTrajectory,
            'walking_trajectory',
            10
        )

        # Subscriber for walk commands
        self.walk_sub = self.create_subscription(
            Bool,
            'start_walking',
            self.walk_callback,
            10
        )

        # Walking parameters
        self.step_height = 0.05  # meters
        self.step_length = 0.2   # meters
        self.walk_frequency = 0.5  # Hz
        self.joint_names = [
            'left_hip_joint', 'left_knee_joint', 'left_ankle_joint',
            'right_hip_joint', 'right_knee_joint', 'right_ankle_joint'
        ]

        self.walking = False
        self.time_step = 0.0

        # Timer for generating walking patterns
        self.timer = self.create_timer(0.02, self.generate_step)  # 50 Hz

        self.get_logger().info('Walking Pattern Generator initialized')

    def walk_callback(self, msg):
        self.walking = msg.data
        if self.walking:
            self.get_logger().info('Starting walking pattern generation')
        else:
            self.get_logger().info('Stopping walking pattern generation')

    def generate_step(self):
        if not self.walking:
            return

        # Create trajectory message
        traj_msg = JointTrajectory()
        traj_msg.joint_names = self.joint_names
        traj_msg.header.stamp = self.get_clock().now().to_msg()

        # Create trajectory point
        point = JointTrajectoryPoint()

        # Calculate walking pattern using sinusoidal functions
        phase = self.time_step * 2 * math.pi * self.walk_frequency

        # Left leg pattern
        left_hip = math.sin(phase) * 0.1
        left_knee = math.sin(phase + math.pi/2) * 0.15
        left_ankle = math.sin(phase + math.pi) * 0.05

        # Right leg pattern (opposite phase)
        right_hip = math.sin(phase + math.pi) * 0.1
        right_knee = math.sin(phase + 3*math.pi/2) * 0.15
        right_ankle = math.sin(phase) * 0.05

        point.positions = [
            left_hip, left_knee, left_ankle,
            right_hip, right_knee, right_ankle
        ]

        # Set velocities to 0 (for simplicity)
        point.velocities = [0.0] * 6

        # Set effort limits
        point.effort = [10.0] * 6

        # Set time from start (for this single point)
        point.time_from_start.sec = 0
        point.time_from_start.nanosec = 20000000  # 20ms

        traj_msg.points = [point]
        self.trajectory_pub.publish(traj_msg)

        # Update time
        self.time_step += 0.02

def main(args=None):
    rclpy.init(args=args)
    node = WalkingPatternGenerator()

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

## Safety and Emergency Systems

Safety is paramount in humanoid robotics. Here's an implementation of safety monitoring:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import JointState, Imu
from std_msgs.msg import Bool, String
from builtin_interfaces.msg import Time

class SafetyMonitor(Node):
    def __init__(self):
        super().__init__('safety_monitor')

        # Subscribe to critical data
        self.joint_sub = self.create_subscription(
            JointState,
            'joint_states',
            self.joint_callback,
            10
        )

        self.imu_sub = self.create_subscription(
            Imu,
            'imu/data',
            self.imu_callback,
            10
        )

        # Publisher for emergency stop
        self.emergency_stop_pub = self.create_publisher(
            Bool,
            'emergency_stop',
            10
        )

        # Publisher for safety status
        self.status_pub = self.create_publisher(
            String,
            'safety_status',
            10
        )

        # Safety thresholds
        self.joint_temp_threshold = 80.0  # Celsius
        self.acceleration_threshold = 15.0  # m/s^2
        self.angular_velocity_threshold = 3.0  # rad/s

        # Safety state
        self.system_safe = True
        self.last_check_time = self.get_clock().now()

        # Timer for periodic safety checks
        self.timer = self.create_timer(0.1, self.safety_check)

        self.get_logger().info('Safety Monitor initialized')

    def joint_callback(self, msg):
        # Check joint temperatures and efforts
        for i, name in enumerate(msg.name):
            if i < len(msg.effort) and abs(msg.effort[i]) > 50.0:  # High effort warning
                self.get_logger().warn(f'High effort on joint {name}: {msg.effort[i]}')

    def imu_callback(self, msg):
        # Check for dangerous accelerations
        linear_accel = math.sqrt(
            msg.linear_acceleration.x**2 +
            msg.linear_acceleration.y**2 +
            msg.linear_acceleration.z**2
        )

        angular_vel = math.sqrt(
            msg.angular_velocity.x**2 +
            msg.angular_velocity.y**2 +
            msg.angular_velocity.z**2
        )

        if linear_accel > self.acceleration_threshold:
            self.get_logger().error(f'Dangerous acceleration detected: {linear_accel:.2f}')
            self.trigger_emergency_stop()

        if angular_vel > self.angular_velocity_threshold:
            self.get_logger().error(f'Dangerous angular velocity detected: {angular_vel:.2f}')
            self.trigger_emergency_stop()

    def safety_check(self):
        current_time = self.get_clock().now()
        time_diff = (current_time.nanoseconds - self.last_check_time.nanoseconds) / 1e9

        if time_diff > 1.0:  # Check if we're receiving data
            self.get_logger().warn('No safety data received for 1 second')
            self.trigger_emergency_stop()

        self.last_check_time = current_time

        # Publish safety status
        status_msg = String()
        status_msg.data = 'SAFE' if self.system_safe else 'EMERGENCY_STOP'
        self.status_pub.publish(status_msg)

    def trigger_emergency_stop(self):
        if not self.system_safe:
            return  # Already in emergency state

        self.system_safe = False
        self.get_logger().fatal('EMERGENCY STOP TRIGGERED')

        # Publish emergency stop command
        stop_msg = Bool()
        stop_msg.data = True
        self.emergency_stop_pub.publish(stop_msg)

def main(args=None):
    rclpy.init(args=args)
    node = SafetyMonitor()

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

## Integration Example: Complete Humanoid Node

Here's how to integrate multiple components into a single humanoid robot node:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import JointState, Imu
from geometry_msgs.msg import Twist
from std_msgs.msg import String, Bool
import threading
import time

class IntegratedHumanoidNode(Node):
    def __init__(self):
        super().__init__('integrated_humanoid_node')

        # Publishers
        self.joint_pub = self.create_publisher(JointState, 'joint_commands', 10)
        self.status_pub = self.create_publisher(String, 'robot_status', 10)

        # Subscribers
        self.joint_sub = self.create_subscription(
            JointState, 'joint_states', self.joint_callback, 10
        )
        self.cmd_vel_sub = self.create_subscription(
            Twist, 'cmd_vel', self.cmd_vel_callback, 10
        )
        self.emergency_stop_sub = self.create_subscription(
            Bool, 'emergency_stop', self.emergency_stop_callback, 10
        )

        # Internal state
        self.current_joints = {}
        self.target_velocity = {'linear': 0.0, 'angular': 0.0}
        self.emergency_active = False
        self.operational_mode = 'idle'

        # Timer for main control loop
        self.control_timer = self.create_timer(0.02, self.control_loop)

        self.get_logger().info('Integrated Humanoid Node initialized')

    def joint_callback(self, msg):
        for name, pos in zip(msg.name, msg.position):
            self.current_joints[name] = pos

    def cmd_vel_callback(self, msg):
        if not self.emergency_active:
            self.target_velocity['linear'] = msg.linear.x
            self.target_velocity['angular'] = msg.angular.z

    def emergency_stop_callback(self, msg):
        self.emergency_active = msg.data
        if self.emergency_active:
            self.operational_mode = 'emergency'
            self.get_logger().warn('Emergency stop activated')

    def control_loop(self):
        if self.emergency_active:
            # Publish zero commands during emergency
            self.publish_zero_joints()
            return

        # Implement walking based on target velocity
        self.execute_locomotion()

        # Update robot status
        status_msg = String()
        status_msg.data = f"Mode: {self.operational_mode}, Linear: {self.target_velocity['linear']:.2f}, Angular: {self.target_velocity['angular']:.2f}"
        self.status_pub.publish(status_msg)

    def execute_locomotion(self):
        # This would implement the actual walking algorithm
        # For this example, we'll just publish a simple walking pattern
        joint_msg = JointState()
        joint_msg.header.stamp = self.get_clock().now().to_msg()
        joint_msg.name = ['left_hip', 'left_knee', 'right_hip', 'right_knee']

        # Generate walking pattern based on target velocity
        time_val = self.get_clock().now().nanoseconds / 1e9
        pattern = [
            0.1 * self.target_velocity['linear'] * math.sin(time_val * 2),
            0.15 * self.target_velocity['linear'] * math.cos(time_val * 2),
            0.1 * self.target_velocity['linear'] * math.sin(time_val * 2 + math.pi),
            0.15 * self.target_velocity['linear'] * math.cos(time_val * 2 + math.pi)
        ]

        joint_msg.position = pattern
        self.joint_pub.publish(joint_msg)

    def publish_zero_joints(self):
        # Publish zero joint commands during emergency stop
        joint_msg = JointState()
        joint_msg.header.stamp = self.get_clock().now().to_msg()
        joint_msg.name = list(self.current_joints.keys())
        joint_msg.position = [0.0] * len(joint_msg.name)
        self.joint_pub.publish(joint_msg)

def main(args=None):
    rclpy.init(args=args)
    node = IntegratedHumanoidNode()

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

## Launch File for Humanoid System

Here's a launch file that brings up the complete humanoid system:

```python
from launch import LaunchDescription
from launch_ros.actions import Node
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from ament_index_python.packages import get_package_share_directory

def generate_launch_description():
    return LaunchDescription([
        # Declare launch arguments
        DeclareLaunchArgument(
            'use_sim_time',
            default_value='false',
            description='Use simulation (Gazebo) clock if true'
        ),

        # Humanoid URDF controller
        Node(
            package='humanoid_control',
            executable='humanoid_urdf_controller',
            name='humanoid_urdf_controller',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),

        # Balance controller
        Node(
            package='humanoid_control',
            executable='balance_controller',
            name='balance_controller',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),

        # Walking pattern generator
        Node(
            package='humanoid_control',
            executable='walking_pattern_generator',
            name='walking_pattern_generator',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),

        # Safety monitor
        Node(
            package='humanoid_control',
            executable='safety_monitor',
            name='safety_monitor',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        ),

        # Integrated humanoid node
        Node(
            package='humanoid_control',
            executable='integrated_humanoid_node',
            name='integrated_humanoid_node',
            output='screen',
            parameters=[
                {'use_sim_time': LaunchConfiguration('use_sim_time')}
            ]
        )
    ])
```

## Summary

In this chapter, you've learned how to apply ROS 2 concepts to practical humanoid robotics applications:

- **URDF Integration**: Loading and controlling robot models
- **Balance Control**: Implementing PID-based balance controllers
- **Walking Patterns**: Generating stable locomotion patterns
- **Safety Systems**: Implementing emergency stops and monitoring
- **System Integration**: Combining multiple components into cohesive systems
- **Launch Files**: Organizing complex robot systems

These practical examples demonstrate how ROS 2 enables the development of sophisticated humanoid robots with distributed control, safety monitoring, and coordinated behavior. The modular architecture allows for easy testing, debugging, and maintenance of complex robotic systems.

With this foundation in ROS 2 for humanoid robotics, you're now ready to explore digital twin technologies in the next module.