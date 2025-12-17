---
sidebar_position: 5
---

# Chapter 3: URDF and Robot Modeling

## Concept Overview

Unified Robot Description Format (URDF) is an XML-based format used to describe robots in ROS. It defines the physical and visual properties of a robot, including its links (rigid parts), joints (connections between links), and their relationships in a kinematic tree. URDF is essential for robot simulation, visualization, and control.

### Key URDF Concepts

1. **Links**: Rigid bodies that make up the robot structure
2. **Joints**: Connections between links that define how they can move relative to each other
3. **Materials**: Visual properties like color and texture
4. **Inertial properties**: Mass, center of mass, and inertia tensor for physics simulation
5. **Visual properties**: How the robot appears in simulation
6. **Collision properties**: How the robot interacts with the environment in collision detection

### Joint Types in URDF

- **Revolute**: Rotational joint with limited range
- **Continuous**: Rotational joint without limits
- **Prismatic**: Linear sliding joint with limits
- **Fixed**: No movement between links
- **Floating**: 6-DOF joint (rarely used)
- **Planar**: Movement on a plane

### Architecture Diagram

```
                    ┌─────────────────┐
                    │   Robot Base    │
                    │    (link)       │
                    └─────────────────┘
                            │
                            │ Fixed Joint
                            ▼
                    ┌─────────────────┐
                    │   Torso Link    │
                    │    (link)       │
                    └─────────────────┘
                           ▲   │
                          ╱    │ Revolute Joint
                         ╱     ▼
              ┌─────────────────┐
              │   Left Arm      │
              │    (link)       │
              └─────────────────┘
                    │
                    │ Revolute Joint
                    ▼
              ┌─────────────────┐
              │ Left Forearm    │
              │    (link)       │
              └─────────────────┘
                    │
                    │ Revolute Joint
                    ▼
              ┌─────────────────┐
              │   Left Hand     │
              │    (link)       │
              └─────────────────┘

              Similar structure for Right Arm, Legs, Head, etc.
```

## Code Snippets

### Basic URDF Robot Model

```xml
<?xml version="1.0"?>
<robot name="simple_humanoid">
  <!-- Base link -->
  <link name="base_link">
    <visual>
      <geometry>
        <box size="0.5 0.5 0.2"/>
      </geometry>
      <material name="blue">
        <color rgba="0 0 0.8 1"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <box size="0.5 0.5 0.2"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="1"/>
      <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
    </inertial>
  </link>

  <!-- Torso -->
  <link name="torso">
    <visual>
      <geometry>
        <box size="0.3 0.3 0.6"/>
      </geometry>
      <material name="red">
        <color rgba="0.8 0 0 1"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <box size="0.3 0.3 0.6"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="2"/>
      <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
    </inertial>
  </link>

  <joint name="base_to_torso" type="fixed">
    <parent link="base_link"/>
    <child link="torso"/>
    <origin xyz="0 0 0.2"/>
  </joint>

  <!-- Head -->
  <link name="head">
    <visual>
      <geometry>
        <sphere radius="0.15"/>
      </geometry>
      <material name="white">
        <color rgba="1 1 1 1"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <sphere radius="0.15"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="0.5"/>
      <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
    </inertial>
  </link>

  <joint name="torso_to_head" type="revolute">
    <parent link="torso"/>
    <child link="head"/>
    <origin xyz="0 0 0.45"/>
    <axis xyz="0 1 0"/>
    <limit lower="-1.57" upper="1.57" effort="100" velocity="1"/>
  </joint>

  <!-- Left Arm -->
  <link name="left_upper_arm">
    <visual>
      <geometry>
        <cylinder length="0.4" radius="0.05"/>
      </geometry>
      <material name="green">
        <color rgba="0 0.8 0 1"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <cylinder length="0.4" radius="0.05"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="0.5"/>
      <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
    </inertial>
  </link>

  <joint name="torso_to_left_upper_arm" type="revolute">
    <parent link="torso"/>
    <child link="left_upper_arm"/>
    <origin xyz="-0.2 0 0.2" rpy="0 0 -1.57"/>
    <axis xyz="1 0 0"/>
    <limit lower="-1.57" upper="1.57" effort="100" velocity="1"/>
  </joint>

  <link name="left_lower_arm">
    <visual>
      <geometry>
        <cylinder length="0.4" radius="0.04"/>
      </geometry>
      <material name="green"/>
    </visual>
    <collision>
      <geometry>
        <cylinder length="0.4" radius="0.04"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="0.3"/>
      <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
    </inertial>
  </link>

  <joint name="left_upper_to_lower_arm" type="revolute">
    <parent link="left_upper_arm"/>
    <child link="left_lower_arm"/>
    <origin xyz="0 0 -0.4"/>
    <axis xyz="1 0 0"/>
    <limit lower="-1.57" upper="1.57" effort="100" velocity="1"/>
  </joint>
</robot>
```

### Python URDF Loading Example

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import JointState
import math

class URDFRobotController(Node):
    def __init__(self):
        super().__init__('urdf_robot_controller')

        # Publisher for joint states
        self.joint_pub = self.create_publisher(JointState, 'joint_states', 10)

        # Timer for publishing joint states
        timer_period = 0.1  # seconds
        self.timer = self.create_timer(timer_period, self.publish_joint_states)

        # Joint position tracking
        self.joint_positions = {
            'torso_to_head': 0.0,
            'torso_to_left_upper_arm': 0.0,
            'left_upper_to_lower_arm': 0.0
        }

        self.time = 0.0

    def publish_joint_states(self):
        msg = JointState()
        msg.name = list(self.joint_positions.keys())

        # Create oscillating joint movements
        self.time += 0.1
        self.joint_positions['torso_to_head'] = 0.5 * math.sin(self.time)
        self.joint_positions['torso_to_left_upper_arm'] = 0.3 * math.sin(self.time * 0.7)
        self.joint_positions['left_upper_to_lower_arm'] = 0.4 * math.sin(self.time * 1.3)

        msg.position = list(self.joint_positions.values())
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.header.frame_id = 'base_link'

        self.joint_pub.publish(msg)

def main(args=None):
    rclpy.init(args=args)
    controller = URDFRobotController()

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

### Xacro Template for Complex Humanoid

```xml
<?xml version="1.0"?>
<robot xmlns:xacro="http://www.ros.org/wiki/xacro" name="humanoid_robot">
  <!-- Define constants -->
  <xacro:property name="M_PI" value="3.1415926535897931" />
  <xacro:property name="base_width" value="0.5" />
  <xacro:property name="base_length" value="0.5" />
  <xacro:property name="base_height" value="0.2" />

  <!-- Base macro -->
  <xacro:macro name="cylinder_inertia" params="m r h">
    <inertia  ixx="${m*(3*r*r+h*h)/12}" ixy = "0" ixz = "0"
              iyy="${m*(3*r*r+h*h)/12}" iyz = "0"
              izz="${m*r*r/2}" />
  </xacro:macro>

  <!-- Base link -->
  <link name="base_link">
    <visual>
      <geometry>
        <box size="${base_width} ${base_length} ${base_height}"/>
      </geometry>
      <material name="blue">
        <color rgba="0 0 0.8 1"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <box size="${base_width} ${base_length} ${base_height}"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="1"/>
      <xacro:cylinder_inertia m="1" r="${base_width/2}" h="${base_height}"/>
    </inertial>
  </link>

  <!-- Include other parts using macros -->
  <xacro:macro name="arm_part" params="name parent xyz rpy material">
    <link name="${name}">
      <visual>
        <geometry>
          <cylinder length="0.4" radius="0.05"/>
        </geometry>
        <material name="${material}">
          <color rgba="0.5 0.5 0.5 1"/>
        </material>
      </visual>
      <collision>
        <geometry>
          <cylinder length="0.4" radius="0.05"/>
        </geometry>
      </collision>
      <inertial>
        <mass value="0.5"/>
        <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
      </inertial>
    </link>

    <joint name="${parent}_to_${name}" type="revolute">
      <parent link="${parent}"/>
      <child link="${name}"/>
      <origin xyz="${xyz}" rpy="${rpy}"/>
      <axis xyz="1 0 0"/>
      <limit lower="-1.57" upper="1.57" effort="100" velocity="1"/>
    </joint>
  </xacro:macro>

  <!-- Use the macro to create arms -->
  <xacro:arm_part name="left_upper_arm" parent="torso"
                  xyz="-0.2 0 0.2" rpy="0 0 -1.57" material="green"/>
  <xacro:arm_part name="right_upper_arm" parent="torso"
                  xyz="0.2 0 0.2" rpy="0 0 1.57" material="green"/>

</robot>
```

## Lab Instructions

### Lab 3.1: Building a Simple Humanoid URDF

#### Objective
Create a basic humanoid robot model using URDF and visualize it in RViz.

#### Prerequisites
- ROS 2 Humble Hawksbill installed
- RViz2 for visualization
- URDF tools (typically installed with ROS 2)

#### Steps

1. **Create URDF File**
   Create a file named `simple_humanoid.urdf` with the basic URDF robot model from the code snippet above.

2. **Validate URDF**
   ```bash
   # Check URDF syntax
   check_urdf simple_humanoid.urdf
   ```

3. **Visualize in RViz**
   ```bash
   # Terminal 1: Launch robot state publisher
   ros2 run robot_state_publisher robot_state_publisher --ros-args -p robot_description:=$(cat simple_humanoid.urdf)

   # Terminal 2: Launch RViz
   ros2 run rviz2 rviz2

   # In RViz, add RobotModel display and set Fixed Frame to 'base_link'
   ```

4. **Create a Package for URDF Files**
   ```bash
   # Create a package for robot descriptions
   mkdir -p ~/ros2_ws/src/humanoid_description/urdf
   cp simple_humanoid.urdf ~/ros2_ws/src/humanoid_description/urdf/

   # Create a launch file to visualize the robot
   mkdir -p ~/ros2_ws/src/humanoid_description/launch
   ```

5. **Create Launch File** (`~/ros2_ws/src/humanoid_description/launch/view_robot.launch.py`)
   ```python
   from launch import LaunchDescription
   from launch.actions import DeclareLaunchArgument
   from launch.substitutions import LaunchConfiguration
   from launch_ros.actions import Node
   from ament_index_python.packages import get_package_share_directory
   import os

   def generate_launch_description():
       urdf_dir = get_package_share_directory('humanoid_description')
       urdf_path = os.path.join(urdf_dir, 'urdf', 'simple_humanoid.urdf')

       with open(urdf_path, 'r') as infp:
           robot_desc = infp.read()

       return LaunchDescription([
           Node(
               package='robot_state_publisher',
               executable='robot_state_publisher',
               name='robot_state_publisher',
               output='screen',
               parameters=[{
                   'robot_description': robot_desc,
                   'use_sim_time': False
               }]
           ),
           Node(
               package='rviz2',
               executable='rviz2',
               name='rviz2',
               output='screen'
           )
       ])
   ```

6. **Build and Run**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select humanoid_description
   source install/setup.bash
   ros2 launch humanoid_description view_robot.launch.py
   ```

#### Expected Results
- Robot model should appear in RViz with distinct colored links
- Joint relationships should be visible in the TF tree
- Robot should be properly articulated with correct joint limits

### Lab 3.2: Adding Joint Control to URDF Robot

#### Objective
Enhance the URDF robot with joint control capabilities using ROS 2.

#### Steps

1. **Create Joint Controller Node**
   Create `joint_controller.py` with the Python URDF Loading Example from the code snippets above.

2. **Run the Joint Controller**
   ```bash
   # Terminal 1: Start the robot state publisher
   ros2 run robot_state_publisher robot_state_publisher --ros-args -p robot_description:=$(cat simple_humanoid.urdf)

   # Terminal 2: Start the joint controller
   python3 joint_controller.py

   # Terminal 3: Visualize in RViz
   ros2 run rviz2 rviz2
   ```

3. **Add Joint State Visualization in RViz**
   - Add a "RobotModel" display
   - Add a "TF" display to see the transforms
   - Set the Fixed Frame to 'base_link'

4. **Create a More Complex Humanoid URDF**
   Create `complex_humanoid.urdf` with additional joints for legs, more detailed head, and hands.

#### Expected Results
- Robot joints should move in a coordinated, oscillating pattern
- Joint positions should update in real-time in RViz
- TF tree should show all joint relationships updating dynamically

## Key Takeaways

- URDF is the standard format for describing robots in ROS
- Proper inertial properties are crucial for accurate physics simulation
- Joint types determine the range of motion between links
- Xacro macros help create complex, reusable robot descriptions
- Visualization tools like RViz are essential for validating URDF models
- Joint control requires publishing to the `/joint_states` topic

With this foundation in URDF, you're now ready to create more complex humanoid robots and integrate them with simulation environments like Gazebo. In the next module, we'll explore digital twins using Gazebo and Unity.