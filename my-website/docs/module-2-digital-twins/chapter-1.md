---
sidebar_position: 2
---

# Chapter 1: Gazebo Simulation - Traditional Robotics Simulator

## Introduction to Gazebo

Gazebo is a 3D simulation environment that has been the standard in robotics research and development for over a decade. It provides high-fidelity physics simulation, realistic sensor simulation, and a rich plugin system that makes it ideal for testing complex robotic systems before deploying them in the real world.

### Key Features of Gazebo

Gazebo offers several features that make it particularly well-suited for robotics simulation:

- **High-fidelity physics**: Based on the Open Dynamics Engine (ODE), Bullet Physics, and DART, providing realistic physical interactions
- **Sensor simulation**: Cameras, LiDAR, IMU, force/torque sensors, GPS, and more
- **Plugin architecture**: Extensible through C++ plugins for custom sensors, controllers, and world models
- **ROS integration**: Native support for ROS and ROS 2 through gazebo_ros packages
- **Large model database**: Access to thousands of pre-built robot and environment models

## Installing and Setting Up Gazebo

### Prerequisites

Before installing Gazebo, ensure you have:

- Ubuntu 22.04 LTS (recommended for ROS 2 Humble)
- ROS 2 Humble Hawksbill installed
- Minimum 8GB RAM and 4GB VRAM
- Compatible graphics card with OpenGL 2.1+ support

### Installation

For ROS 2 Humble, install Gazebo Harmonic:

```bash
sudo apt update
sudo apt install ros-humble-gazebo-ros-pkgs ros-humble-gazebo-plugins ros-humble-gazebo-dev
```

### Environment Setup

Add Gazebo paths to your environment:

```bash
source /usr/share/gazebo/setup.sh
export GAZEBO_MODEL_PATH=$GAZEBO_MODEL_PATH:~/.gazebo/models
export GAZEBO_RESOURCE_PATH=$GAZEBO_RESOURCE_PATH:~/.gazebo
```

## Creating a Gazebo World

A Gazebo world file defines the environment in which your robot will operate. World files are written in SDF (Simulation Description Format).

### Basic World Structure

Here's a minimal Gazebo world file:

```xml
<?xml version="1.0" ?>
<sdf version="1.7">
  <world name="humanoid_world">
    <!-- Include ground plane -->
    <include>
      <uri>model://ground_plane</uri>
    </include>

    <!-- Include sun for lighting -->
    <include>
      <uri>model://sun</uri>
    </include>

    <!-- Your robot will be included here -->
    <!-- More world elements go here -->

  </world>
</sdf>
```

### Adding Models to Your World

You can include existing models or define custom ones:

```xml
<?xml version="1.0" ?>
<sdf version="1.7">
  <world name="humanoid_world">
    <!-- Ground plane -->
    <include>
      <uri>model://ground_plane</uri>
    </include>

    <!-- Sun -->
    <include>
      <uri>model://sun</uri>
    </include>

    <!-- Add a simple box obstacle -->
    <model name="box_obstacle">
      <pose>2 0 0.5 0 0 0</pose>
      <link name="box_link">
        <visual name="visual">
          <geometry>
            <box>
              <size>1 1 1</size>
            </box>
          </geometry>
          <material>
            <ambient>1 0 0 1</ambient>
            <diffuse>1 0 0 1</diffuse>
          </material>
        </visual>
        <collision name="collision">
          <geometry>
            <box>
              <size>1 1 1</size>
            </box>
          </geometry>
        </collision>
        <inertial>
          <mass>1.0</mass>
          <inertia>
            <ixx>0.166667</ixx>
            <ixy>0</ixy>
            <ixz>0</ixz>
            <iyy>0.166667</iyy>
            <iyz>0</iyz>
            <izz>0.166667</izz>
          </inertia>
        </inertial>
      </link>
    </model>

    <!-- Your humanoid robot will be spawned here -->
  </world>
</sdf>
```

## Integrating with ROS 2

Gazebo integrates seamlessly with ROS 2 through the `gazebo_ros` packages, which provide bridges between Gazebo's simulation interface and ROS 2 topics and services.

### Required Launch Files

Create a launch file to start Gazebo with your robot:

```python
from launch import LaunchDescription
from launch.actions import IncludeLaunchDescription
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare
import os


def generate_launch_description():
    # Path to world file
    world_file = PathJoinSubstitution([
        FindPackageShare('your_robot_gazebo'),
        'worlds',
        'humanoid_world.sdf'
    ])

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
            'world': world_file,
            'verbose': 'true'
        }.items()
    )

    # Spawn robot in Gazebo
    spawn_entity = Node(
        package='gazebo_ros',
        executable='spawn_entity.py',
        arguments=[
            '-topic', '/robot_description',
            '-entity', 'humanoid_robot',
            '-x', '0.0',
            '-y', '0.0',
            '-z', '1.0'
        ],
        output='screen'
    )

    return LaunchDescription([
        gazebo,
        spawn_entity
    ])
```

## Gazebo Plugins for Humanoid Robots

Gazebo's plugin system allows you to customize robot behavior and sensor simulation. Here are key plugins for humanoid robots:

### Joint State Publisher Plugin

This plugin publishes joint states to ROS 2:

```xml
<gazebo>
  <plugin name="joint_state_publisher" filename="libgazebo_ros_joint_state_publisher.so">
    <ros>
      <namespace>/humanoid_robot</namespace>
      <remapping>~/out:=joint_states</remapping>
    </ros>
    <update_rate>30</update_rate>
    <joint_name>left_hip_joint</joint_name>
    <joint_name>left_knee_joint</joint_name>
    <joint_name>left_ankle_joint</joint_name>
    <!-- Add more joint names as needed -->
  </plugin>
</gazebo>
```

### Joint Position Controller Plugin

For controlling joint positions:

```xml
<gazebo>
  <plugin name="left_hip_controller" filename="libgazebo_ros_joint_position.so">
    <ros>
      <namespace>/humanoid_robot</namespace>
      <remapping>~/command:=left_hip_position/command</remapping>
      <remapping>~/state:=left_hip_position/state</remapping>
    </ros>
    <joint_name>left_hip_joint</joint_name>
    <update_rate>100</update_rate>
    <always_on>true</always_on>
  </plugin>
</gazebo>
```

### IMU Sensor Plugin

For simulating inertial measurement units:

```xml
<gazebo reference="imu_link">
  <sensor name="imu_sensor" type="imu">
    <always_on>true</always_on>
    <update_rate>100</update_rate>
    <visualize>true</visualize>
    <imu>
      <angular_velocity>
        <x>
          <noise type="gaussian">
            <mean>0.0</mean>
            <stddev>2e-4</stddev>
          </noise>
        </x>
        <y>
          <noise type="gaussian">
            <mean>0.0</mean>
            <stddev>2e-4</stddev>
          </noise>
        </y>
        <z>
          <noise type="gaussian">
            <mean>0.0</mean>
            <stddev>2e-4</stddev>
          </noise>
        </z>
      </angular_velocity>
      <linear_acceleration>
        <x>
          <noise type="gaussian">
            <mean>0.0</mean>
            <stddev>1.7e-2</stddev>
          </noise>
        </x>
        <y>
          <noise type="gaussian">
            <mean>0.0</mean>
            <stddev>1.7e-2</stddev>
          </noise>
        </y>
        <z>
          <noise type="gaussian">
            <mean>0.0</mean>
            <stddev>1.7e-2</stddev>
          </noise>
        </z>
      </linear_acceleration>
    </imu>
    <plugin name="imu_plugin" filename="libgazebo_ros_imu.so">
      <ros>
        <namespace>/humanoid_robot</namespace>
        <remapping>~/out:=imu/data</remapping>
      </ros>
      <initial_orientation_as_reference>false</initial_orientation_as_reference>
    </plugin>
  </sensor>
</gazebo>
```

## Physics Configuration for Humanoid Robots

Proper physics configuration is crucial for stable humanoid simulation:

### Contact Parameters

```xml
<gazebo reference="left_foot">
  <mu1>0.8</mu1>
  <mu2>0.8</mu2>
  <kp>1000000.0</kp>
  <kd>100.0</kd>
  <max_vel>1.0</max_vel>
  <min_depth>0.001</min_depth>
</gazebo>
```

### Inertial Parameters

For stable simulation, ensure realistic inertial properties:

```xml
<inertial>
  <mass>2.5</mass>
  <inertia>
    <ixx>0.01</ixx>
    <ixy>0.0</ixy>
    <ixz>0.0</ixz>
    <iyy>0.01</iyy>
    <iyz>0.0</iyz>
    <izz>0.01</izz>
  </inertia>
</inertial>
```

## Troubleshooting Common Issues

### Robot Falling Through Ground

- Check collision geometries in URDF/SDF
- Verify that the robot is positioned above the ground
- Adjust contact parameters (kp, kd)

### Joint Instability

- Reduce controller gains
- Increase physics update rate
- Check joint limits and types

### Performance Issues

- Reduce physics update rate if too high
- Simplify collision geometries
- Use less complex meshes for collision

## Advanced Features

### Camera Simulation

```xml
<gazebo reference="camera_link">
  <sensor name="camera" type="camera">
    <always_on>true</always_on>
    <update_rate>30</update_rate>
    <camera name="head">
      <horizontal_fov>1.047</horizontal_fov>
      <image>
        <width>640</width>
        <height>480</height>
        <format>R8G8B8</format>
      </image>
      <clip>
        <near>0.1</near>
        <far>100</far>
      </clip>
    </camera>
    <plugin name="camera_controller" filename="libgazebo_ros_camera.so">
      <ros>
        <namespace>/humanoid_robot</namespace>
        <remapping>~/image_raw:=camera/image_raw</remapping>
        <remapping>~/camera_info:=camera/camera_info</remapping>
      </ros>
    </plugin>
  </sensor>
</gazebo>
```

### LiDAR Simulation

```xml
<gazebo reference="lidar_link">
  <sensor name="lidar" type="ray">
    <ray>
      <scan>
        <horizontal>
          <samples>720</samples>
          <resolution>1</resolution>
          <min_angle>-1.570796</min_angle>
          <max_angle>1.570796</max_angle>
        </horizontal>
      </scan>
      <range>
        <min>0.1</min>
        <max>30</max>
        <resolution>0.01</resolution>
      </range>
    </ray>
    <plugin name="lidar_controller" filename="libgazebo_ros_ray_sensor.so">
      <ros>
        <namespace>/humanoid_robot</namespace>
        <remapping>~/out:=lidar/scan</remapping>
      </ros>
      <output_type>sensor_msgs/LaserScan</output_type>
    </plugin>
  </sensor>
</gazebo>
```

## Summary

In this chapter, you've learned about Gazebo as a traditional robotics simulator and how to:

- Set up Gazebo with ROS 2 integration
- Create world files with custom environments
- Use plugins for joint control and sensor simulation
- Configure physics parameters for humanoid robots
- Troubleshoot common simulation issues

Gazebo provides a mature, well-tested platform for robotics simulation with extensive documentation and community support. However, it has limitations in terms of visual quality and modern rendering capabilities, which we'll explore in the next chapter with Unity simulation.