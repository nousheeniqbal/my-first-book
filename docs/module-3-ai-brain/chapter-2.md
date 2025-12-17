---
sidebar_position: 12
---

# Chapter 2: VSLAM and Perception Systems

## Concept Overview

Visual Simultaneous Localization and Mapping (VSLAM) is a critical capability for autonomous robots, allowing them to understand their position in an environment while simultaneously building a map of that environment. VSLAM combines visual information from cameras with motion data to create a consistent representation of the world, enabling navigation and other autonomous behaviors.

### Key VSLAM Concepts

1. **Visual Odometry**: Estimating robot motion from visual information
2. **Feature Tracking**: Identifying and following distinctive visual features
3. **Loop Closure**: Recognizing previously visited locations to correct drift
4. **Map Building**: Creating representations of the environment
5. **Bundle Adjustment**: Optimizing camera poses and 3D point positions
6. **Scale Recovery**: Determining absolute scale from monocular cameras

### VSLAM Architecture in Robotics

VSLAM systems typically follow this processing pipeline:

```
┌─────────────────┐    Image    ┌─────────────────┐
│   Monocular    │ ────────────▶ │ Feature         │
│   / Stereo     │               │ Detection &     │
│   Camera       │               │ Extraction      │
└─────────────────┘               └─────────────────┘
         │                                │
         │ Image Stream                   │ Features
         ▼                                ▼
┌─────────────────┐    Match    ┌─────────────────┐
│   Feature       │ ────────────▶ │ Feature         │
│   Matching      │               │ Tracking        │
└─────────────────┘               └─────────────────┘
         │                                │
         │ Matches                        │ Tracked Features
         ▼                                ▼
┌─────────────────┐    Pose     ┌─────────────────┐
│   Visual       │ ────────────▶ │ Pose            │
│   Odometry     │    Est.       │ Optimization    │
└─────────────────┘               └─────────────────┘
         │                                │
         │ Initial Poses                    │ Optimized Poses
         ▼                                ▼
┌─────────────────┐    Map     ┌─────────────────┐
│   Map          │ ────────────▶ │ Global          │
│   Initialization│    Refine   │ Optimization    │
└─────────────────┘               └─────────────────┘
         │                                │
         │ Initial Map                      │ Final Map
         ▼                                ▼
┌─────────────────┐               ┌─────────────────┐
│   3D Map       │               │ Localization    │
│   (Points,     │               │ & Navigation    │
│   Keyframes)   │               │ Interface       │
└─────────────────┘               └─────────────────┘
```

## Code Snippets

### Isaac ROS VSLAM Integration Node

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, CameraInfo
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Odometry
from visualization_msgs.msg import MarkerArray
from cv_bridge import CvBridge
import numpy as np
import tf2_ros
from geometry_msgs.msg import TransformStamped

class IsaacVSLAMNode(Node):
    def __init__(self):
        super().__init__('isaac_vslam_node')

        # Create subscribers for camera and camera info
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.info_sub = self.create_subscription(
            CameraInfo,
            '/camera/camera_info',
            self.info_callback,
            10
        )

        # Create publishers for pose and map
        self.pose_pub = self.create_publisher(
            PoseStamped,
            '/visual_pose',
            10
        )

        self.odom_pub = self.create_publisher(
            Odometry,
            '/visual_odom',
            10
        )

        self.map_pub = self.create_publisher(
            MarkerArray,
            '/vslam_map',
            10
        )

        # Initialize CV bridge
        self.bridge = CvBridge()

        # Initialize state variables
        self.camera_info = None
        self.previous_features = None
        self.current_pose = np.eye(4)  # 4x4 identity matrix
        self.map_points = []  # 3D points in the map

        # TF broadcaster for camera pose
        self.tf_broadcaster = tf2_ros.TransformBroadcaster(self)

        self.get_logger().info('Isaac VSLAM node initialized')

    def info_callback(self, msg):
        # Store camera information
        self.camera_info = msg

    def image_callback(self, msg):
        if self.camera_info is None:
            return

        try:
            # Convert ROS image message to OpenCV image
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")

            # Perform VSLAM processing
            pose_update = self.process_vslam(cv_image, msg.header.stamp)

            if pose_update is not None:
                # Publish pose estimate
                self.publish_pose_estimate(pose_update, msg.header.stamp)

                # Publish odometry
                self.publish_odometry(pose_update, msg.header.stamp)

                # Broadcast TF transform
                self.broadcast_transform(pose_update, msg.header.stamp)

        except Exception as e:
            self.get_logger().error(f'Error in VSLAM processing: {e}')

    def process_vslam(self, image, stamp):
        # This is a simplified VSLAM implementation
        # In practice, you would use Isaac ROS VSLAM components
        # or other VSLAM libraries like ORB-SLAM, LSD-SLAM, etc.

        # Convert to grayscale
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

        # Detect features using ORB (simplified approach)
        orb = cv2.ORB_create(nfeatures=500)
        keypoints, descriptors = orb.detectAndCompute(gray, None)

        if keypoints is None or len(keypoints) < 10:
            # Not enough features to estimate motion
            return None

        # Convert keypoints to numpy array
        current_features = np.array([kp.pt for kp in keypoints])

        # Estimate motion if we have previous features
        if self.previous_features is not None and len(self.previous_features) > 0:
            # Simple motion estimation using feature matching
            # In practice, you would use more sophisticated methods
            motion_estimate = self.estimate_motion(
                self.previous_features, current_features
            )

            if motion_estimate is not None:
                # Update current pose
                self.current_pose = self.current_pose @ motion_estimate

        # Store current features for next iteration
        self.previous_features = current_features

        # Return current pose as 6-DOF pose
        return self.current_pose

    def estimate_motion(self, prev_features, curr_features):
        # This is a simplified motion estimation
        # In practice, you would use PnP, Essential Matrix, etc.

        # For demonstration, return a small translation
        dt = 0.1  # Assume 10Hz camera
        v_x = 0.1  # m/s forward velocity
        v_y = 0.05  # m/s sideways velocity
        v_z = 0.0   # m/s vertical velocity

        # Create a simple transformation matrix
        # This is just for demonstration - real VSLAM is much more complex
        motion = np.eye(4)
        motion[0, 3] = v_x * dt  # x translation
        motion[1, 3] = v_y * dt  # y translation
        motion[2, 3] = v_z * dt  # z translation

        # Add small rotation for demonstration
        omega_z = 0.1  # rad/s rotation around z
        motion[0, 0] = np.cos(omega_z * dt)
        motion[0, 1] = -np.sin(omega_z * dt)
        motion[1, 0] = np.sin(omega_z * dt)
        motion[1, 1] = np.cos(omega_z * dt)

        return motion

    def publish_pose_estimate(self, pose_matrix, stamp):
        pose_msg = PoseStamped()
        pose_msg.header.stamp = stamp
        pose_msg.header.frame_id = 'map'

        # Extract position
        pose_msg.pose.position.x = pose_matrix[0, 3]
        pose_msg.pose.position.y = pose_matrix[1, 3]
        pose_msg.pose.position.z = pose_matrix[2, 3]

        # Convert rotation matrix to quaternion
        # Simple conversion for z-axis rotation (demonstration only)
        qw = np.sqrt(1 + pose_matrix[0,0] + pose_matrix[1,1] + pose_matrix[2,2]) / 2
        qx = (pose_matrix[2,1] - pose_matrix[1,2]) / (4 * qw)
        qy = (pose_matrix[0,2] - pose_matrix[2,0]) / (4 * qw)
        qz = (pose_matrix[1,0] - pose_matrix[0,1]) / (4 * qw)

        pose_msg.pose.orientation.x = qx
        pose_msg.pose.orientation.y = qy
        pose_msg.pose.orientation.z = qz
        pose_msg.pose.orientation.w = qw

        self.pose_pub.publish(pose_msg)

    def publish_odometry(self, pose_matrix, stamp):
        odom_msg = Odometry()
        odom_msg.header.stamp = stamp
        odom_msg.header.frame_id = 'map'
        odom_msg.child_frame_id = 'camera_link'

        # Position
        odom_msg.pose.pose.position.x = pose_matrix[0, 3]
        odom_msg.pose.pose.position.y = pose_matrix[1, 3]
        odom_msg.pose.pose.position.z = pose_matrix[2, 3]

        # Orientation (simplified)
        qw = np.sqrt(1 + pose_matrix[0,0] + pose_matrix[1,1] + pose_matrix[2,2]) / 2
        qx = (pose_matrix[2,1] - pose_matrix[1,2]) / (4 * qw)
        qy = (pose_matrix[0,2] - pose_matrix[2,0]) / (4 * qw)
        qz = (pose_matrix[1,0] - pose_matrix[0,1]) / (4 * qw)

        odom_msg.pose.pose.orientation.x = qx
        odom_msg.pose.pose.orientation.y = qy
        odom_msg.pose.pose.orientation.z = qz
        odom_msg.pose.pose.orientation.w = qw

        # Set zero velocities (would come from differentiation in real system)
        odom_msg.twist.twist.linear.x = 0.0
        odom_msg.twist.twist.linear.y = 0.0
        odom_msg.twist.twist.linear.z = 0.0
        odom_msg.twist.twist.angular.x = 0.0
        odom_msg.twist.twist.angular.y = 0.0
        odom_msg.twist.twist.angular.z = 0.0

        self.odom_pub.publish(odom_msg)

    def broadcast_transform(self, pose_matrix, stamp):
        t = TransformStamped()

        t.header.stamp = stamp
        t.header.frame_id = 'map'
        t.child_frame_id = 'camera_link'

        t.transform.translation.x = pose_matrix[0, 3]
        t.transform.translation.y = pose_matrix[1, 3]
        t.transform.translation.z = pose_matrix[2, 3]

        # Convert rotation matrix to quaternion
        qw = np.sqrt(1 + pose_matrix[0,0] + pose_matrix[1,1] + pose_matrix[2,2]) / 2
        qx = (pose_matrix[2,1] - pose_matrix[1,2]) / (4 * qw)
        qy = (pose_matrix[0,2] - pose_matrix[2,0]) / (4 * qw)
        qz = (pose_matrix[1,0] - pose_matrix[0,1]) / (4 * qw)

        t.transform.rotation.x = qx
        t.transform.rotation.y = qy
        t.transform.rotation.z = qz
        t.transform.rotation.w = qw

        self.tf_broadcaster.sendTransform(t)

def main(args=None):
    rclpy.init(args=args)
    node = IsaacVSLAMNode()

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

### Isaac ROS Stereo VSLAM Node

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from stereo_msgs.msg import DisparityImage
from sensor_msgs.msg import CameraInfo
from geometry_msgs.msg import PointStamped
from visualization_msgs.msg import Marker, MarkerArray
import numpy as np
import cv2
from cv_bridge import CvBridge

class IsaacStereoVSLAMNode(Node):
    def __init__(self):
        super().__init__('isaac_stereo_vslam_node')

        # Create subscribers for stereo pair
        self.left_sub = self.create_subscription(
            Image,
            '/stereo/left/image_rect_color',
            self.left_image_callback,
            10
        )

        self.right_sub = self.create_subscription(
            Image,
            '/stereo/right/image_rect_color',
            self.right_image_callback,
            10
        )

        self.left_info_sub = self.create_subscription(
            CameraInfo,
            '/stereo/left/camera_info',
            self.left_info_callback,
            10
        )

        self.right_info_sub = self.create_subscription(
            CameraInfo,
            '/stereo/right/camera_info',
            self.right_info_callback,
            10
        )

        # Create publishers
        self.disparity_pub = self.create_publisher(
            DisparityImage,
            '/disparity_map',
            10
        )

        self.pointcloud_pub = self.create_publisher(
            MarkerArray,
            '/stereo_pointcloud',
            10
        )

        # Initialize CV bridge
        self.bridge = CvBridge()

        # Initialize state
        self.left_image = None
        self.right_image = None
        self.left_info = None
        self.right_info = None
        self.stereo_processor = cv2.StereoBM_create(numDisparities=16, blockSize=15)

        self.get_logger().info('Isaac Stereo VSLAM node initialized')

    def left_info_callback(self, msg):
        self.left_info = msg

    def right_info_callback(self, msg):
        self.right_info = msg

    def left_image_callback(self, msg):
        try:
            self.left_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
            self.process_stereo_if_ready()
        except Exception as e:
            self.get_logger().error(f'Error processing left image: {e}')

    def right_image_callback(self, msg):
        try:
            self.right_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")
            self.process_stereo_if_ready()
        except Exception as e:
            self.get_logger().error(f'Error processing right image: {e}')

    def process_stereo_if_ready(self):
        if (self.left_image is not None and
            self.right_image is not None and
            self.left_info is not None and
            self.right_info is not None):

            try:
                # Convert to grayscale for stereo processing
                left_gray = cv2.cvtColor(self.left_image, cv2.COLOR_BGR2GRAY)
                right_gray = cv2.cvtColor(self.right_image, cv2.COLOR_BGR2GRAY)

                # Compute disparity map
                disparity = self.stereo_processor.compute(left_gray, right_gray)

                # Convert disparity to point cloud
                pointcloud = self.disparity_to_pointcloud(disparity)

                # Publish results
                # Note: Simplified publishing for demonstration
                self.get_logger().info(f'Processed stereo pair, disparity range: {disparity.min()} to {disparity.max()}')

                # Clear processed images to avoid reprocessing
                self.left_image = None
                self.right_image = None

            except Exception as e:
                self.get_logger().error(f'Error in stereo processing: {e}')

    def disparity_to_pointcloud(self, disparity):
        # This is a simplified point cloud generation
        # In practice, you would use Q matrix from stereo calibration

        # For demonstration, return a basic point cloud
        points = []

        # Get valid disparity values
        valid = disparity > 0
        if np.any(valid):
            # Simple projection - in practice you'd use Q matrix
            h, w = disparity.shape
            x, y = np.meshgrid(np.arange(w), np.arange(h))

            # Simplified depth calculation (not physically accurate)
            depth = 1.0 / (disparity[valid] / 16.0 + 1e-6)  # Avoid division by zero

            points = np.column_stack([
                x[valid],
                y[valid],
                depth.flatten()[disparity[valid] > 0]
            ])

        return points

def main(args=None):
    rclpy.init(args=args)
    node = IsaacStereoVSLAMNode()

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

### VSLAM Integration with Navigation2

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, CameraInfo
from geometry_msgs.msg import PoseStamped, Point
from nav_msgs.msg import OccupancyGrid
from visualization_msgs.msg import MarkerArray
from tf2_ros import Buffer, TransformListener
from rclpy.qos import QoSProfile
from rclpy.qos import ReliabilityPolicy
import numpy as np
import cv2
from cv_bridge import CvBridge

class VSLAMNavigationNode(Node):
    def __init__(self):
        super().__init__('vslam_navigation_node')

        # Create QoS profile for sensor data
        sensor_qos = QoSProfile(
            depth=10,
            reliability=ReliabilityPolicy.BEST_EFFORT
        )

        # Create subscribers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            sensor_qos
        )

        # Create publishers for navigation system
        self.map_pub = self.create_publisher(
            OccupancyGrid,
            '/vslam_map',
            10
        )

        self.vis_pub = self.create_publisher(
            MarkerArray,
            '/vslam_visualization',
            10
        )

        # Initialize components
        self.bridge = CvBridge()
        self.tf_buffer = Buffer()
        self.tf_listener = TransformListener(self.tf_buffer, self)

        # VSLAM state
        self.camera_pose = np.eye(4)
        self.map_resolution = 0.05  # 5cm per cell
        self.map_width = 100  # cells
        self.map_height = 100  # cells
        self.map_origin_x = 0.0
        self.map_origin_y = 0.0
        self.occupancy_map = np.zeros((self.map_height, self.map_width), dtype=np.int8)

        # Feature tracking
        self.previous_features = None
        self.feature_history = []

        self.get_logger().info('VSLAM Navigation node initialized')

    def image_callback(self, msg):
        try:
            # Convert image to OpenCV
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")

            # Process VSLAM
            self.process_vslam(cv_image)

            # Update map based on VSLAM results
            self.update_occupancy_map()

            # Publish map
            self.publish_map()

        except Exception as e:
            self.get_logger().error(f'Error in VSLAM navigation: {e}')

    def process_vslam(self, image):
        # Convert to grayscale
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

        # Detect features
        orb = cv2.ORB_create(nfeatures=200)
        keypoints, descriptors = orb.detectAndCompute(gray, None)

        if keypoints is not None and len(keypoints) > 10:
            current_features = np.array([kp.pt for kp in keypoints])

            if self.previous_features is not None:
                # Estimate motion from feature correspondences
                motion = self.estimate_motion(self.previous_features, current_features)
                if motion is not None:
                    # Update camera pose
                    self.camera_pose = self.camera_pose @ motion

                    # Add to feature history for loop closure
                    self.feature_history.append({
                        'features': current_features,
                        'pose': self.camera_pose.copy(),
                        'timestamp': self.get_clock().now()
                    })

            self.previous_features = current_features

    def estimate_motion(self, prev_features, curr_features):
        # This is a simplified motion estimation
        # In practice, you would use more sophisticated methods
        if len(prev_features) < 10 or len(curr_features) < 10:
            return None

        # For demonstration, assume small forward motion
        motion = np.eye(4)
        motion[0, 3] = 0.02  # 2cm forward movement
        return motion

    def update_occupancy_map(self):
        # Update occupancy grid based on current pose and features
        # This is a simplified approach
        camera_x = self.camera_pose[0, 3]
        camera_y = self.camera_pose[1, 3]

        # Convert camera position to map coordinates
        map_x = int((camera_x - self.map_origin_x) / self.map_resolution)
        map_y = int((camera_y - self.map_origin_y) / self.map_resolution)

        # Mark area around camera as free space
        if 0 <= map_x < self.map_width and 0 <= map_y < self.map_height:
            # Create a small cleared area around the camera
            for dx in range(-2, 3):
                for dy in range(-2, 3):
                    x = map_x + dx
                    y = map_y + dy
                    if 0 <= x < self.map_width and 0 <= y < self.map_height:
                        self.occupancy_map[y, x] = 0  # Free space

    def publish_map(self):
        # Create and publish occupancy grid
        map_msg = OccupancyGrid()
        map_msg.header.stamp = self.get_clock().now().to_msg()
        map_msg.header.frame_id = 'map'

        # Set map metadata
        map_msg.info.resolution = self.map_resolution
        map_msg.info.width = self.map_width
        map_msg.info.height = self.map_height
        map_msg.info.origin.position.x = self.map_origin_x
        map_msg.info.origin.position.y = self.map_origin_y
        map_msg.info.origin.position.z = 0.0
        map_msg.info.origin.orientation.w = 1.0

        # Flatten the map array and convert to list
        map_data = self.occupancy_map.flatten().astype(np.int8)
        map_msg.data = map_data.tolist()

        self.map_pub.publish(map_msg)

def main(args=None):
    rclpy.init(args=args)
    node = VSLAMNavigationNode()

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

### Lab 3.2.1: Implementing Basic VSLAM Node

#### Objective
Create and test a basic VSLAM node that processes camera images to estimate camera motion.

#### Prerequisites
- Completed Module 1-3, Chapter 1
- ROS 2 with vision packages installed
- Camera simulation running

#### Steps

1. **Create VSLAM Package**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python vslam_system
   cd ~/ros2_ws/src/vslam_system
   ```

2. **Update Package Dependencies**
   Edit `package.xml` to add required dependencies:
   ```xml
   <depend>rclpy</depend>
   <depend>sensor_msgs</depend>
   <depend>std_msgs</depend>
   <depend>nav_msgs</depend>
   <depend>geometry_msgs</depend>
   <depend>visualization_msgs</depend>
   <depend>cv_bridge</depend>
   <depend>tf2_ros</depend>
   ```

3. **Create VSLAM Node**
   Create `vslam_system/isaac_vslam_node.py` with the Isaac ROS VSLAM Integration Node code from above.

4. **Update setup.py**
   Add the script to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'isaac_vslam = vslam_system.isaac_vslam_node:main',
           'stereo_vslam = vslam_system.stereo_vslam_node:main',
           'vslam_nav = vslam_system.vslam_navigation_node:main',
       ],
   },
   ```

5. **Build the Package**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select vslam_system
   source install/setup.bash
   ```

6. **Test with Simulation**
   ```bash
   # Terminal 1: Start Gazebo simulation with camera
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Run the VSLAM node
   ros2 run vslam_system isaac_vslam

   # Terminal 3: Monitor the output
   ros2 topic echo /visual_pose
   ros2 topic echo /visual_odom
   ```

#### Expected Results
- VSLAM node processes camera images and estimates motion
- Pose and odometry topics are published with estimated camera position
- TF transforms are broadcast showing camera pose in the map frame

### Lab 3.2.2: Integrating VSLAM with Navigation System

#### Objective
Integrate the VSLAM system with the Navigation2 system to enable map-based navigation.

#### Steps

1. **Run VSLAM with Navigation**
   ```bash
   # Terminal 1: Start Gazebo simulation
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Run VSLAM node
   ros2 run vslam_system vslam_nav

   # Terminal 3: Run Navigation2
   ros2 launch nav2_bringup navigation_launch.py

   # Terminal 4: Run RViz for visualization
   ros2 run rviz2 rviz2
   ```

2. **Configure RViz**
   - Add a "Map" display and set topic to `/vslam_map`
   - Add a "Pose" display for `/visual_pose`
   - Add TF display to see coordinate frames

3. **Test Navigation**
   - Use the "2D Pose Estimate" tool in RViz to set initial pose
   - Use the "Navigation2 Goal" tool to set navigation goals
   - Observe how the VSLAM-based map is used for navigation

4. **Monitor Performance**
   ```bash
   # Monitor map updates
   ros2 topic echo /vslam_map --field data

   # Monitor pose estimates
   ros2 topic echo /visual_pose
   ```

5. **Evaluate Results**
   - Check that the VSLAM system is building a consistent map
   - Verify that the navigation system can use the VSLAM map
   - Assess the accuracy of pose estimation over time

#### Expected Results
- VSLAM system builds an occupancy map of the environment
- Navigation2 system uses the VSLAM map for path planning
- Robot successfully navigates using VSLAM-based localization
- Map quality improves as the robot explores the environment

## Key Takeaways

- VSLAM enables robots to localize themselves without external infrastructure
- Visual features are tracked across image sequences to estimate motion
- Map building and pose estimation are coupled problems in VSLAM
- Isaac ROS provides optimized VSLAM components for robotics
- VSLAM maps can be integrated with navigation systems for autonomous operation
- Real-time performance requires careful optimization of feature detection and matching

In the next chapter, we'll explore how to use Navigation2 for humanoid robot navigation and implement decision-making systems.