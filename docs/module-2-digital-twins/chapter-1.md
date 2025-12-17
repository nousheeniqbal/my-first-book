---
sidebar_position: 7
---

# Chapter 1: Gazebo Simulation Fundamentals

## Concept Overview

Gazebo is a powerful, open-source robotics simulator that provides high-fidelity physics simulation, realistic rendering, and a wide range of sensors. It's widely used in both research and industry for testing robotic algorithms before deployment on real hardware. Gazebo integrates seamlessly with ROS 2, making it an ideal platform for developing and testing humanoid robots.

### Key Gazebo Concepts

1. **Worlds**: Environments containing static and dynamic objects with defined physics properties
2. **Models**: 3D representations of robots, objects, or environments
3. **Plugins**: Custom code that extends Gazebo's functionality (sensors, controllers, etc.)
4. **SDF (Simulation Description Format)**: XML-based format for describing simulation environments
5. **Physics Engine**: Provides realistic collision detection and response (ODE, Bullet, Simbody)

### Gazebo Architecture

Gazebo operates on a client-server model:
- **Gazebo Server**: Handles physics simulation, sensor updates, and plugin execution
- **Gazebo Client**: Provides visualization and user interaction
- **ROS 2 Interface**: Bridges Gazebo and ROS 2 systems through plugins

### Architecture Diagram

```
┌─────────────────┐    Publish    ┌─────────────────┐
│   ROS 2 Nodes   │ ────────────▶ │ ROS 2 Interface │
│                 │               │   (Plugins)     │
└─────────────────┘               └─────────────────┘
                                           │
                                           │ Subscribe
                                           ▼
                              ┌─────────────────────────┐
                              │      Gazebo Server      │
                              │                         │
                              │ ┌─────────────────────┐ │
                              │ │ Physics Engine      │ │
                              │ │ (ODE/Bullet/Simbody)│ │
                              │ └─────────────────────┘ │
                              │ ┌─────────────────────┐ │
                              │ │ Sensor Processing   │ │
                              │ └─────────────────────┘ │
                              │ ┌─────────────────────┐ │
                              │ │ Model Simulation    │ │
                              │ └─────────────────────┘ │
                              └─────────────────────────┘
                                           ▲
                                           │
                                           ▼
                              ┌─────────────────────────┐
                              │     Gazebo Client       │
                              │    (Visualization)      │
                              └─────────────────────────┘
```

## Code Snippets

### Basic Gazebo World File

```xml
<?xml version="1.0" ?>
<sdf version="1.7">
  <world name="humanoid_world">
    <!-- Include a ground plane -->
    <include>
      <uri>model://ground_plane</uri>
    </include>

    <!-- Include a sun for lighting -->
    <include>
      <uri>model://sun</uri>
    </include>

    <!-- Define a simple room -->
    <model name="room">
      <pose>0 0 2.5 0 0 0</pose>
      <static>true</static>
      <link name="floor">
        <collision name="floor_collision">
          <geometry>
            <box>
              <size>10 10 0.1</size>
            </box>
          </geometry>
        </collision>
        <visual name="floor_visual">
          <geometry>
            <box>
              <size>10 10 0.1</size>
            </box>
          </geometry>
          <material>
            <ambient>0.7 0.7 0.7 1</ambient>
            <diffuse>0.7 0.7 0.7 1</diffuse>
          </material>
        </visual>
      </link>

      <!-- Walls -->
      <link name="wall1">
        <pose>5 0 2.5 0 0 0</pose>
        <collision name="wall1_collision">
          <geometry>
            <box>
              <size>0.1 10 5</size>
            </box>
          </geometry>
        </collision>
        <visual name="wall1_visual">
          <geometry>
            <box>
              <size>0.1 10 5</size>
            </box>
          </geometry>
          <material>
            <ambient>0.8 0.8 0.8 1</ambient>
            <diffuse>0.8 0.8 0.8 1</diffuse>
          </material>
        </visual>
      </link>

      <link name="wall2">
        <pose>-5 0 2.5 0 0 0</pose>
        <collision name="wall2_collision">
          <geometry>
            <box>
              <size>0.1 10 5</size>
            </box>
          </geometry>
        </collision>
        <visual name="wall2_visual">
          <geometry>
            <box>
              <size>0.1 10 5</size>
            </box>
          </geometry>
          <material>
            <ambient>0.8 0.8 0.8 1</ambient>
            <diffuse>0.8 0.8 0.8 1</diffuse>
          </material>
        </visual>
      </link>
    </model>

    <!-- Place a simple humanoid robot (will be loaded separately) -->
    <include>
      <uri>model://simple_humanoid</uri>
      <pose>0 0 1 0 0 0</pose>
    </include>
  </world>
</sdf>
```

### Gazebo ROS 2 Launch File

```python
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, IncludeLaunchDescription
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare

def generate_launch_description():
    # Declare launch arguments
    world_arg = DeclareLaunchArgument(
        'world',
        default_value='humanoid_world.sdf',
        description='Choose one of the world files from `/gazebo_worlds`'
    )

    # Launch Gazebo
    gazebo = IncludeLaunchDescription(
        PythonLaunchDescriptionSource([
            PathJoinSubstitution([
                FindPackageShare('gazebo_ros'),
                'launch',
                'gazebo.launch.py'
            ])
        ]),
        launch_arguments={
            'world': LaunchConfiguration('world'),
            'verbose': 'true',
        }.items()
    )

    # Robot State Publisher for URDF
    robot_state_publisher = Node(
        package='robot_state_publisher',
        executable='robot_state_publisher',
        name='robot_state_publisher',
        output='screen',
        parameters=[{
            'use_sim_time': True,
            'robot_description': '''
                <robot name="simple_humanoid">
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
                </robot>
            '''
        }]
    )

    # Spawn robot in Gazebo
    spawn_entity = Node(
        package='gazebo_ros',
        executable='spawn_entity.py',
        arguments=[
            '-topic', 'robot_description',
            '-entity', 'simple_humanoid',
            '-x', '0', '-y', '0', '-z', '1.0'
        ],
        output='screen'
    )

    return LaunchDescription([
        world_arg,
        gazebo,
        robot_state_publisher,
        spawn_entity
    ])
```

### Simple Controller for Gazebo Robot

```python
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist
from sensor_msgs.msg import LaserScan
import math

class GazeboRobotController(Node):
    def __init__(self):
        super().__init__('gazebo_robot_controller')

        # Publisher for robot velocity commands
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Subscriber for laser scan data
        self.scan_sub = self.create_subscription(
            LaserScan,
            '/scan',
            self.scan_callback,
            10
        )

        # Timer for control loop
        self.timer = self.create_timer(0.1, self.control_loop)

        # Robot state
        self.obstacle_detected = False
        self.scan_data = None

    def scan_callback(self, msg):
        self.scan_data = msg
        # Check for obstacles in front of the robot
        if len(msg.ranges) > 0:
            front_range = msg.ranges[len(msg.ranges)//2]  # Front reading
            self.obstacle_detected = front_range < 1.0  # Obstacle within 1m

    def control_loop(self):
        cmd = Twist()

        if self.obstacle_detected:
            # Turn in place when obstacle detected
            cmd.angular.z = 0.5
            cmd.linear.x = 0.0
        else:
            # Move forward when no obstacle
            cmd.linear.x = 0.5
            cmd.angular.z = 0.0

        self.cmd_vel_pub.publish(cmd)

def main(args=None):
    rclpy.init(args=args)
    controller = GazeboRobotController()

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

### Lab 2.1: Setting up Gazebo Simulation Environment

#### Objective
Install and configure Gazebo, create a basic world, and spawn a robot model.

#### Prerequisites
- ROS 2 Humble Hawksbill installed
- Gazebo Garden or Fortress installed
- Completed Module 1 (ROS 2 fundamentals)

#### Steps

1. **Install Gazebo and ROS 2 Integration**
   ```bash
   # Install Gazebo Garden (or Fortress)
   sudo apt update
   sudo apt install gazebo libgazebo-dev

   # Install ROS 2 Gazebo packages
   sudo apt install ros-humble-gazebo-ros ros-humble-gazebo-plugins ros-humble-gazebo-dev
   ```

2. **Create Simulation Package**
   ```bash
   # Create a new package for simulation
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python gazebo_simulation
   cd ~/ros2_ws/src/gazebo_simulation
   ```

3. **Create World Directory Structure**
   ```bash
   mkdir -p worlds models launch
   ```

4. **Create the World File**
   Create `worlds/humanoid_world.sdf` with the basic world file from the code snippet above.

5. **Create Launch File**
   Create `launch/gazebo_simulation.launch.py` with the launch file code from the snippet above.

6. **Build and Launch**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select gazebo_simulation
   source install/setup.bash
   ros2 launch gazebo_simulation gazebo_simulation.launch.py
   ```

7. **Verify Installation**
   - Gazebo GUI should open with your custom world
   - Robot model should be spawned in the environment
   - Use Gazebo's GUI controls to verify physics are working

#### Expected Results
- Gazebo world with ground plane, walls, and lighting
- Robot model spawned at the specified location
- Physics simulation running with gravity affecting the robot

### Lab 2.2: Creating a Humanoid Robot Model for Gazebo

#### Objective
Create a more complex humanoid robot model with proper inertial properties and visual elements.

#### Steps

1. **Create Humanoid Model Directory**
   ```bash
   mkdir -p ~/ros2_ws/src/gazebo_simulation/models/humanoid_robot
   cd ~/ros2_ws/src/gazebo_simulation/models/humanoid_robot
   ```

2. **Create Model Configuration**
   Create `model.config`:
   ```xml
   <?xml version="1.0"?>
   <model>
     <name>humanoid_robot</name>
     <version>1.0</version>
     <sdf version="1.7">model.sdf</sdf>
     <author>
       <name>Your Name</name>
       <email>your.email@example.com</email>
     </author>
     <description>A simple humanoid robot for Gazebo simulation</description>
   </model>
   ```

3. **Create SDF Model File**
   Create `model.sdf`:
   ```xml
   <?xml version="1.0" ?>
   <sdf version="1.7">
     <model name="humanoid_robot">
       <!-- Base link -->
       <link name="base_link">
         <inertial>
           <mass>10.0</mass>
           <inertia>
             <ixx>0.4</ixx>
             <ixy>0.0</ixy>
             <ixz>0.0</ixz>
             <iyy>0.4</iyy>
             <iyz>0.0</iyz>
             <izz>0.4</izz>
           </inertia>
         </inertial>
         <visual name="base_visual">
           <geometry>
             <box>
               <size>0.3 0.3 0.3</size>
             </box>
           </geometry>
           <material>
             <ambient>0.0 0.0 0.8 1.0</ambient>
             <diffuse>0.0 0.0 0.8 1.0</diffuse>
           </material>
         </visual>
         <collision name="base_collision">
           <geometry>
             <box>
               <size>0.3 0.3 0.3</size>
             </box>
           </geometry>
         </collision>
       </link>

       <!-- Torso -->
       <link name="torso">
         <inertial>
           <mass>8.0</mass>
           <inertia>
             <ixx>0.3</ixx>
             <ixy>0.0</ixy>
             <ixz>0.0</ixz>
             <iyy>0.3</iyy>
             <iyz>0.0</iyz>
             <izz>0.3</izz>
           </inertia>
         </inertial>
         <visual name="torso_visual">
           <geometry>
             <box>
               <size>0.25 0.25 0.5</size>
             </box>
           </geometry>
           <material>
             <ambient>0.8 0.0 0.0 1.0</ambient>
             <diffuse>0.8 0.0 0.0 1.0</diffuse>
           </material>
         </visual>
         <collision name="torso_collision">
           <geometry>
             <box>
               <size>0.25 0.25 0.5</size>
             </box>
           </geometry>
         </collision>
       </link>

       <joint name="base_to_torso" type="fixed">
         <parent>base_link</parent>
         <child>torso</child>
         <pose>0 0 0.3 0 0 0</pose>
       </joint>

       <!-- Head -->
       <link name="head">
         <inertial>
           <mass>2.0</mass>
           <inertia>
             <ixx>0.1</ixx>
             <ixy>0.0</ixy>
             <ixz>0.0</ixz>
             <iyy>0.1</iyy>
             <iyz>0.0</iyz>
             <izz>0.1</izz>
           </inertia>
         </inertial>
         <visual name="head_visual">
           <geometry>
             <sphere>
               <radius>0.15</radius>
             </sphere>
           </geometry>
           <material>
             <ambient>1.0 1.0 1.0 1.0</ambient>
             <diffuse>1.0 1.0 1.0 1.0</diffuse>
           </material>
         </visual>
         <collision name="head_collision">
           <geometry>
             <sphere>
               <radius>0.15</radius>
             </sphere>
           </geometry>
         </collision>
       </link>

       <joint name="torso_to_head" type="revolute">
         <parent>torso</parent>
         <child>head</child>
         <pose>0 0 0.35 0 0 0</pose>
         <axis>
           <xyz>0 1 0</xyz>
           <limit>
             <lower>-1.57</lower>
             <upper>1.57</upper>
             <effort>100</effort>
             <velocity>1</velocity>
           </limit>
         </axis>
       </joint>
     </model>
   </sdf>
   ```

4. **Update World File**
   Modify your `worlds/humanoid_world.sdf` to include the new humanoid model:
   ```xml
   <!-- Replace the simple humanoid include with: -->
   <include>
     <uri>model://humanoid_robot</uri>
     <pose>0 0 1 0 0 0</pose>
   </include>
   ```

5. **Set GAZEBO_MODEL_PATH**
   ```bash
   # Add to your .bashrc or source in terminal
   export GAZEBO_MODEL_PATH=$GAZEBO_MODEL_PATH:~/ros2_ws/src/gazebo_simulation/models
   ```

6. **Test the Model**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select gazebo_simulation
   source install/setup.bash
   ros2 launch gazebo_simulation gazebo_simulation.launch.py
   ```

#### Expected Results
- More detailed humanoid robot model in Gazebo
- Proper joint connections and physics properties
- Head joint that can move (if animated)

## Key Takeaways

- Gazebo provides high-fidelity physics simulation for robotic systems
- SDF (Simulation Description Format) is used to describe simulation environments
- ROS 2 integration enables seamless communication between simulation and control nodes
- Proper inertial properties are essential for realistic physics simulation
- Models should be organized in a standard directory structure for Gazebo

In the next chapter, we'll explore how to integrate various sensors into our Gazebo simulation, including LiDAR, cameras, and IMUs.