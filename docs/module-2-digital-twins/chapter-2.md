---
sidebar_position: 8
---

# Chapter 2: Sensor Integration in Simulation

## Concept Overview

Sensors are critical components of robotic systems, providing the data necessary for perception, navigation, and control. In simulation, we can model various sensors with realistic noise, resolution, and limitations to prepare our robotic algorithms for real-world deployment. This chapter focuses on integrating three fundamental sensor types into Gazebo: LiDAR (Light Detection and Ranging), cameras, and IMUs (Inertial Measurement Units).

### Key Sensor Concepts

1. **LiDAR**: Provides 2D or 3D range measurements for mapping and obstacle detection
2. **Cameras**: Provide visual information for object recognition, navigation, and scene understanding
3. **IMUs**: Measure acceleration and angular velocity for orientation and motion tracking
4. **Sensor Noise**: Simulated imperfections that make simulation more realistic
5. **Sensor Fusion**: Combining data from multiple sensors for improved accuracy

### Sensor Integration Architecture

In Gazebo, sensors are implemented as plugins that:
- Interface with the physics engine to generate realistic measurements
- Publish sensor data to ROS 2 topics following standard message types
- Can be configured with realistic parameters (resolution, noise, range)

### Architecture Diagram

```
┌─────────────────┐    Publish    ┌─────────────────┐
│   Gazebo       │ ────────────▶ │ ROS 2 Topics    │
│   Simulation   │               │                 │
│                │               │ ┌─────────────┐ │
│ ┌─────────────┐ │               │ │ /scan       │ │
│ │ LiDAR Plugin│ │               │ │ (LaserScan) │ │
│ └─────────────┘ │               │ └─────────────┘ │
│ ┌─────────────┐ │    Publish    │ ┌─────────────┐ │
│ │ Camera      │ │ ────────────▶ │ │ /camera/    │ │
│ │ Plugin      │ │               │ │ image_raw   │ │
│ └─────────────┘ │               │ │ (Image)     │ │
│ ┌─────────────┐ │               │ └─────────────┘ │
│ │ IMU Plugin  │ │               │ ┌─────────────┐ │
│ └─────────────┘ │               │ │ /imu/data   │ │
│                 │               │ │ (Imu)       │ │
└─────────────────┘               │ └─────────────┘ │
         │                        └─────────────────┘
         │ Generate Data
         ▼
┌─────────────────┐
│   Physics      │
│   Engine       │
│   (ODE/Bullet) │
└─────────────────┘
```

## Code Snippets

### Gazebo World with Sensors

```xml
<?xml version="1.0" ?>
<sdf version="1.7">
  <world name="sensor_world">
    <!-- Include a ground plane -->
    <include>
      <uri>model://ground_plane</uri>
    </include>

    <!-- Include a sun for lighting -->
    <include>
      <uri>model://sun</uri>
    </include>

    <!-- Define a room with obstacles -->
    <model name="environment">
      <static>true</static>

      <!-- Ground -->
      <link name="ground">
        <collision name="ground_collision">
          <geometry>
            <box>
              <size>10 10 0.1</size>
            </box>
          </geometry>
        </collision>
        <visual name="ground_visual">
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

      <!-- Obstacles -->
      <model name="obstacle1">
        <pose>2 0 0.5 0 0 0</pose>
        <link name="link">
          <collision name="collision">
            <geometry>
              <box>
                <size>0.5 0.5 1</size>
              </box>
            </geometry>
          </collision>
          <visual name="visual">
            <geometry>
              <box>
                <size>0.5 0.5 1</size>
              </box>
            </geometry>
            <material>
              <ambient>0.5 0.5 0.5 1</ambient>
              <diffuse>0.5 0.5 0.5 1</diffuse>
            </material>
          </visual>
          <inertial>
            <mass>1</mass>
            <inertia ixx="1" ixy="0" ixz="0" iyy="1" iyz="0" izz="1"/>
          </inertial>
        </link>
      </model>
    </model>

    <!-- Humanoid robot with sensors -->
    <model name="sensor_robot">
      <pose>0 0 0.5 0 0 0</pose>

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

      <!-- LiDAR sensor -->
      <link name="lidar_link">
        <pose>0.15 0 0.1 0 0 0</pose>
        <inertial>
          <mass>0.1</mass>
          <inertia ixx="0.001" ixy="0" ixz="0" iyy="0.001" iyz="0" izz="0.001"/>
        </inertial>
        <visual name="lidar_visual">
          <geometry>
            <cylinder>
              <radius>0.05</radius>
              <length>0.05</length>
            </cylinder>
          </geometry>
          <material>
            <ambient>0.5 0.5 0.5 1</ambient>
            <diffuse>0.5 0.5 0.5 1</diffuse>
          </material>
        </visual>
        <collision name="lidar_collision">
          <geometry>
            <cylinder>
              <radius>0.05</radius>
              <length>0.05</length>
            </cylinder>
          </geometry>
        </collision>

        <!-- LiDAR sensor plugin -->
        <sensor name="lidar" type="ray">
          <pose>0 0 0 0 0 0</pose>
          <ray>
            <scan>
              <horizontal>
                <samples>360</samples>
                <resolution>1.0</resolution>
                <min_angle>-3.14159</min_angle>
                <max_angle>3.14159</max_angle>
              </horizontal>
            </scan>
            <range>
              <min>0.1</min>
              <max>10.0</max>
              <resolution>0.01</resolution>
            </range>
          </ray>
          <plugin name="lidar_controller" filename="libgazebo_ros_ray_sensor.so">
            <ros>
              <namespace>/lidar_robot</namespace>
              <remapping>~/out:=scan</remapping>
            </ros>
            <output_type>sensor_msgs/LaserScan</output_type>
          </plugin>
        </sensor>
      </link>

      <joint name="base_to_lidar" type="fixed">
        <parent>base_link</parent>
        <child>lidar_link</child>
        <pose>0.15 0 0.1 0 0 0</pose>
      </joint>

      <!-- Camera sensor -->
      <link name="camera_link">
        <pose>0.15 0 0.2 0 0 0</pose>
        <inertial>
          <mass>0.01</mass>
          <inertia ixx="0.0001" ixy="0" ixz="0" iyy="0.0001" iyz="0" izz="0.0001"/>
        </inertial>
        <visual name="camera_visual">
          <geometry>
            <box>
              <size>0.05 0.05 0.05</size>
            </box>
          </geometry>
          <material>
            <ambient>0.0 0.0 0.0 1</ambient>
            <diffuse>0.0 0.0 0.0 1</diffuse>
          </material>
        </visual>
        <collision name="camera_collision">
          <geometry>
            <box>
              <size>0.05 0.05 0.05</size>
            </box>
          </geometry>
        </collision>

        <!-- Camera sensor plugin -->
        <sensor name="camera" type="camera">
          <pose>0 0 0 0 0 0</pose>
          <camera>
            <horizontal_fov>1.047</horizontal_fov>
            <image>
              <width>640</width>
              <height>480</height>
            </image>
            <clip>
              <near>0.1</near>
              <far>10</far>
            </clip>
          </camera>
          <plugin name="camera_controller" filename="libgazebo_ros_camera.so">
            <ros>
              <namespace>/camera_robot</namespace>
              <remapping>image_raw:=image_raw</remapping>
              <remapping>camera_info:=camera_info</remapping>
            </ros>
          </plugin>
        </sensor>
      </link>

      <joint name="base_to_camera" type="fixed">
        <parent>base_link</parent>
        <child>camera_link</child>
        <pose>0.15 0 0.2 0 0 0</pose>
      </joint>

      <!-- IMU sensor -->
      <link name="imu_link">
        <pose>0 0 0.1 0 0 0</pose>
        <inertial>
          <mass>0.01</mass>
          <inertia ixx="0.0001" ixy="0" ixz="0" iyy="0.0001" iyz="0" izz="0.0001"/>
        </inertial>

        <!-- IMU sensor plugin -->
        <sensor name="imu" type="imu">
          <pose>0 0 0 0 0 0</pose>
          <plugin name="imu_controller" filename="libgazebo_ros_imu.so">
            <ros>
              <namespace>/imu_robot</namespace>
              <remapping>~/out:=data</remapping>
            </ros>
            <initial_orientation_as_reference>false</initial_orientation_as_reference>
          </plugin>
        </sensor>
      </link>

      <joint name="base_to_imu" type="fixed">
        <parent>base_link</parent>
        <child>imu_link</child>
        <pose>0 0 0.1 0 0 0</pose>
      </joint>
    </model>
  </world>
</sdf>
```

### Sensor Data Processing Node

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan, Image, Imu
from cv_bridge import CvBridge
import cv2
import numpy as np
import math

class SensorProcessor(Node):
    def __init__(self):
        super().__init__('sensor_processor')

        # Create subscribers for all sensors
        self.lidar_sub = self.create_subscription(
            LaserScan,
            '/lidar_robot/scan',
            self.lidar_callback,
            10
        )

        self.camera_sub = self.create_subscription(
            Image,
            '/camera_robot/image_raw',
            self.camera_callback,
            10
        )

        self.imu_sub = self.create_subscription(
            Imu,
            '/imu_robot/data',
            self.imu_callback,
            10
        )

        # Create publishers for processed data
        self.obstacle_pub = self.create_publisher(
            LaserScan,
            '/processed_obstacles',
            10
        )

        # Initialize CV bridge
        self.bridge = CvBridge()

        # Sensor data storage
        self.lidar_data = None
        self.camera_data = None
        self.imu_data = None

        # Timer for processing loop
        self.process_timer = self.create_timer(0.1, self.process_sensors)

    def lidar_callback(self, msg):
        self.lidar_data = msg
        self.get_logger().info(f'Lidar: {len(msg.ranges)} readings, range: {msg.range_min}-{msg.range_max}m')

    def camera_callback(self, msg):
        self.camera_data = msg
        try:
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
            # Simple processing: detect edges
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)
            edges = cv2.Canny(gray, 50, 150)

            # For demonstration, just log image dimensions
            self.get_logger().info(f'Camera: {msg.width}x{msg.height} image received')
        except Exception as e:
            self.get_logger().error(f'Error processing camera image: {e}')

    def imu_callback(self, msg):
        self.imu_data = msg
        # Extract orientation (simplified - just using z component of orientation)
        orientation_z = msg.orientation.z
        self.get_logger().info(f'IMU: Orientation Z = {orientation_z:.3f}')

    def process_sensors(self):
        if self.lidar_data is not None:
            # Process LiDAR data to detect obstacles
            obstacles = self.detect_obstacles(self.lidar_data)

            # Publish processed obstacle information
            if obstacles:
                # Create a new LaserScan with only obstacle ranges
                obstacle_scan = LaserScan()
                obstacle_scan.header = self.lidar_data.header
                obstacle_scan.angle_min = self.lidar_data.angle_min
                obstacle_scan.angle_max = self.lidar_data.angle_max
                obstacle_scan.angle_increment = self.lidar_data.angle_increment
                obstacle_scan.time_increment = self.lidar_data.time_increment
                obstacle_scan.scan_time = self.lidar_data.scan_time
                obstacle_scan.range_min = self.lidar_data.range_min
                obstacle_scan.range_max = self.lidar_data.range_max

                # Only keep ranges that are obstacles (less than 2 meters)
                obstacle_scan.ranges = [
                    r if r < 2.0 else float('inf')
                    for r in self.lidar_data.ranges
                ]

                self.obstacle_pub.publish(obstacle_scan)

    def detect_obstacles(self, scan_data):
        """Detect obstacles from LiDAR data"""
        obstacles = []
        for i, range_val in enumerate(scan_data.ranges):
            if not math.isinf(range_val) and not math.isnan(range_val):
                if range_val < 2.0:  # Obstacle within 2 meters
                    angle = scan_data.angle_min + i * scan_data.angle_increment
                    obstacles.append({
                        'range': range_val,
                        'angle': angle,
                        'x': range_val * math.cos(angle),
                        'y': range_val * math.sin(angle)
                    })
        return obstacles

def main(args=None):
    rclpy.init(args=args)
    processor = SensorProcessor()

    try:
        rclpy.spin(processor)
    except KeyboardInterrupt:
        pass
    finally:
        processor.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

### Sensor Fusion Example

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan, Imu
from geometry_msgs.msg import Twist
from tf2_ros import TransformBroadcaster
import tf_transformations
from geometry_msgs.msg import TransformStamped
import math

class SensorFusionNode(Node):
    def __init__(self):
        super().__init__('sensor_fusion_node')

        # Subscribers for sensor data
        self.lidar_sub = self.create_subscription(
            LaserScan,
            '/lidar_robot/scan',
            self.lidar_callback,
            10
        )

        self.imu_sub = self.create_subscription(
            Imu,
            '/imu_robot/data',
            self.imu_callback,
            10
        )

        # Publisher for fused navigation commands
        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # TF broadcaster for robot pose
        self.tf_broadcaster = TransformBroadcaster(self)

        # Robot state
        self.position_x = 0.0
        self.position_y = 0.0
        self.orientation_z = 0.0
        self.linear_velocity = 0.0
        self.angular_velocity = 0.0

        # Timer for control loop
        self.control_timer = self.create_timer(0.1, self.control_loop)

    def lidar_callback(self, msg):
        # Process LiDAR data to detect obstacles
        self.has_front_obstacle = False
        front_range_idx = len(msg.ranges) // 2  # Front reading
        if 0 <= front_range_idx < len(msg.ranges):
            front_distance = msg.ranges[front_range_idx]
            self.has_front_obstacle = front_distance < 1.0  # 1 meter threshold

    def imu_callback(self, msg):
        # Extract orientation from IMU
        # Convert quaternion to euler (simplified for z-axis)
        self.orientation_z = math.atan2(
            2.0 * (msg.orientation.w * msg.orientation.z + msg.orientation.x * msg.orientation.y),
            1.0 - 2.0 * (msg.orientation.y * msg.orientation.y + msg.orientation.z * orientation.z)
        )

    def control_loop(self):
        cmd = Twist()

        if self.has_front_obstacle:
            # Obstacle detected, turn right
            cmd.linear.x = 0.0
            cmd.angular.z = -0.5
        else:
            # No obstacle, move forward
            cmd.linear.x = 0.3
            cmd.angular.z = 0.0

        # Publish command
        self.cmd_pub.publish(cmd)

        # Update position based on velocities (simplified)
        dt = 0.1  # timer period
        self.position_x += cmd.linear.x * dt * math.cos(self.orientation_z)
        self.position_y += cmd.linear.x * dt * math.sin(self.orientation_z)
        self.orientation_z += cmd.angular.z * dt

        # Broadcast TF transform
        t = TransformStamped()
        t.header.stamp = self.get_clock().now().to_msg()
        t.header.frame_id = 'odom'
        t.child_frame_id = 'base_link'
        t.transform.translation.x = self.position_x
        t.transform.translation.y = self.position_y
        t.transform.translation.z = 0.0

        # Convert angle to quaternion
        q = tf_transformations.quaternion_from_euler(0, 0, self.orientation_z)
        t.transform.rotation.x = q[0]
        t.transform.rotation.y = q[1]
        t.transform.rotation.z = q[2]
        t.transform.rotation.w = q[3]

        self.tf_broadcaster.sendTransform(t)

def main(args=None):
    rclpy.init(args=args)
    fusion_node = SensorFusionNode()

    try:
        rclpy.spin(fusion_node)
    except KeyboardInterrupt:
        pass
    finally:
        fusion_node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Instructions

### Lab 2.2.1: Adding LiDAR to Your Robot

#### Objective
Integrate a LiDAR sensor into your Gazebo robot model and process the data.

#### Prerequisites
- Completed Module 1 and Chapter 1 of Module 2
- Gazebo and ROS 2 properly installed
- Basic robot model from Chapter 1

#### Steps

1. **Update Your Robot Model**
   Modify your robot's SDF file to include a LiDAR sensor as shown in the code snippet above. Add the LiDAR sensor link, joint, and plugin configuration.

2. **Create a Package for Sensor Processing**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python sensor_processing
   cd ~/ros2_ws/src/sensor_processing
   ```

3. **Install Required Dependencies**
   ```bash
   # Add dependencies to package.xml
   # Edit package.xml to add cv_bridge as dependency
   ```

4. **Create Sensor Processing Node**
   Create `sensor_processing/sensor_processor.py` with the Sensor Data Processing Node code from above.

5. **Update setup.py**
   Add the script to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'sensor_processor = sensor_processing.sensor_processor:main',
       ],
   },
   ```

6. **Build and Test**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select sensor_processing
   source install/setup.bash

   # Launch Gazebo with your sensor-equipped robot
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # In another terminal, run the sensor processor
   ros2 run sensor_processing sensor_processor
   ```

7. **Visualize Sensor Data**
   ```bash
   # In another terminal, echo the scan data
   ros2 topic echo /lidar_robot/scan
   ```

#### Expected Results
- LiDAR sensor visible on your robot in Gazebo
- Sensor data published to `/lidar_robot/scan` topic
- Sensor processor node receiving and processing the data
- Obstacle detection working in the simulated environment

### Lab 2.2.2: Adding Camera and IMU Sensors

#### Objective
Add camera and IMU sensors to your robot and implement basic sensor fusion.

#### Steps

1. **Update Robot Model**
   Add camera and IMU sensors to your robot's SDF file following the example in the code snippets above.

2. **Create Sensor Fusion Node**
   Create `sensor_processing/sensor_fusion.py` with the Sensor Fusion Example code from above.

3. **Update setup.py**
   Add the fusion script to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'sensor_processor = sensor_processing.sensor_processor:main',
           'sensor_fusion = sensor_processing.sensor_fusion:main',
       ],
   },
   ```

4. **Build and Test Sensor Fusion**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select sensor_processing
   source install/setup.bash

   # Launch Gazebo with sensors
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # In another terminal, run the sensor fusion node
   ros2 run sensor_processing sensor_fusion
   ```

5. **Visualize TF Tree**
   ```bash
   # In another terminal, visualize the TF tree
   ros2 run tf2_tools view_frames
   ```

6. **Test Navigation**
   - Place obstacles in the Gazebo world
   - Observe how the robot uses sensor data to navigate
   - Check that the robot avoids obstacles using LiDAR data
   - Verify that IMU data contributes to orientation estimation

#### Expected Results
- Camera and IMU sensors added to robot model
- All three sensors (LiDAR, camera, IMU) publishing data
- Sensor fusion node combining data for navigation
- Robot successfully navigating around obstacles
- TF tree showing robot's estimated position

## Key Takeaways

- Sensors are essential for robotic perception and navigation
- Gazebo provides realistic sensor simulation through plugins
- LiDAR, cameras, and IMUs each provide different types of information
- Sensor fusion combines multiple sensor inputs for improved performance
- Proper sensor configuration is critical for realistic simulation
- Processing sensor data in real-time is essential for responsive robot behavior

In the next chapter, we'll explore Unity as an alternative simulation environment and learn how to create interactive demos for humanoid robots.