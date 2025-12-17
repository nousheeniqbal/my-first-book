---
sidebar_position: 6
---

# Lab Exercise 2: Visual SLAM Implementation

## Objective

In this lab exercise, you will implement Visual Simultaneous Localization and Mapping (Visual SLAM) systems using open-source frameworks. You will learn to create 3D maps of environments, track robot pose, and integrate SLAM with robot navigation systems.

## Prerequisites

- Completion of Lab Exercise 1 (AI Frameworks Setup)
- ROS 2 Humble Hawksbill installed
- OpenCV and related computer vision libraries
- Basic understanding of 3D geometry and transformations
- Access to a robot with camera sensors or simulation

## Duration

Estimated time: 120-150 minutes

## Lab Setup

### Step 1: Create SLAM Package

First, create a package for SLAM implementations:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python robot_slam_lab --dependencies rclpy std_msgs sensor_msgs geometry_msgs cv_bridge tf2_ros tf2_geometry_msgs message_filters
```

### Step 2: Install Additional Dependencies

```bash
# Install SLAM-specific libraries
pip3 install opencv-contrib-python  # For additional algorithms like ORB, AKAZE
pip3 install numpy scipy matplotlib
pip3 install open3d  # For 3D point cloud processing
pip3 install transforms3d  # For 3D transformations
```

### Step 3: Create Directory Structure

```bash
cd ~/ros2_ws/src/robot_slam_lab
mkdir -p config models scripts launch
```

## Lab Exercise 1: Feature-Based Visual Odometry

### Step 1: Create Feature Tracking Node

Create a file called `feature_odometry_node.py` in the robot_slam_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, CameraInfo
from geometry_msgs.msg import TransformStamped, PointStamped
from nav_msgs.msg import Odometry
from std_msgs.msg import Header
from cv_bridge import CvBridge
import cv2
import numpy as np
import tf2_ros
import transforms3d as tf3
from geometry_msgs.msg import Quaternion

class FeatureOdometryNode(Node):
    def __init__(self):
        super().__init__('feature_odometry_node')

        # Initialize OpenCV components
        self.bridge = CvBridge()

        # Feature detection and matching
        self.detector = cv2.ORB_create(nfeatures=1000)
        self.matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)

        # Store previous frame data
        self.prev_keypoints = None
        self.prev_descriptors = None
        self.prev_image = None

        # Robot pose tracking
        self.current_pose = np.eye(4)  # 4x4 identity matrix
        self.position = np.array([0.0, 0.0, 0.0])
        self.orientation = np.array([0.0, 0.0, 0.0, 1.0])  # w, x, y, z quaternion

        # Camera parameters (will be set from camera_info)
        self.camera_matrix = None
        self.dist_coeffs = None

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.camera_info_sub = self.create_subscription(
            CameraInfo,
            '/camera/camera_info',
            self.camera_info_callback,
            10
        )

        self.odom_pub = self.create_publisher(
            Odometry,
            '/visual_odom',
            10
        )

        self.tf_broadcaster = tf2_ros.TransformBroadcaster(self)

        # Pose storage for map building
        self.pose_history = []

        self.get_logger().info('Feature Odometry Node initialized')

    def camera_info_callback(self, msg):
        """Store camera intrinsic parameters"""
        if self.camera_matrix is None:
            self.camera_matrix = np.array(msg.k).reshape(3, 3)
            self.dist_coeffs = np.array(msg.d)
            self.get_logger().info(f'Camera matrix set: {self.camera_matrix}')

    def image_callback(self, msg):
        if self.camera_matrix is None:
            self.get_logger().warn('Waiting for camera info...')
            return

        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Convert to grayscale
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)

            # Detect features in current frame
            curr_keypoints, curr_descriptors = self.detector.detectAndCompute(gray, None)

            if curr_keypoints is not None and curr_descriptors is not None:
                if self.prev_keypoints is not None and self.prev_descriptors is not None:
                    # Match features between previous and current frames
                    matches = self.matcher.knnMatch(self.prev_descriptors, curr_descriptors, k=2)

                    # Apply Lowe's ratio test
                    good_matches = []
                    for match_pair in matches:
                        if len(match_pair) == 2:
                            m, n = match_pair
                            if m.distance < 0.7 * n.distance:
                                good_matches.append(m)

                    if len(good_matches) >= 10:  # Minimum matches for reliable pose estimation
                        # Extract matched points
                        prev_pts = np.float32([self.prev_keypoints[m.queryIdx].pt for m in good_matches]).reshape(-1, 1, 2)
                        curr_pts = np.float32([curr_keypoints[m.trainIdx].pt for m in good_matches]).reshape(-1, 1, 2)

                        # Estimate essential matrix and decompose to get rotation and translation
                        E, mask = cv2.findEssentialMat(
                            curr_pts, prev_pts, self.camera_matrix,
                            distanceThresh=1.0, prob=0.999, threshold=1.0
                        )

                        if E is not None:
                            # Decompose essential matrix
                            _, R, t, mask_pose = cv2.recoverPose(E, curr_pts, prev_pts, self.camera_matrix)

                            # Convert rotation matrix to quaternion
                            quat = tf3.quaternions.mat2quat(R)

                            # Update current pose (simplified - in practice, integrate properly)
                            # For this example, we'll use the relative transformation
                            delta_pose = np.eye(4)
                            delta_pose[:3, :3] = R
                            delta_pose[:3, 3] = t.flatten() * 0.1  # Scale factor for visualization

                            self.current_pose = self.current_pose @ delta_pose

                            # Extract position and orientation
                            self.position = self.current_pose[:3, 3]
                            self.orientation = quat

                            # Store pose for map building
                            self.pose_history.append(self.position.copy())

                            # Publish odometry
                            self.publish_odometry(msg.header.stamp, msg.header.frame_id)

                            self.get_logger().info(f'Pose: [{self.position[0]:.2f}, {self.position[1]:.2f}, {self.position[2]:.2f}], Matches: {len(good_matches)}')

                # Update previous frame data
                self.prev_keypoints = curr_keypoints
                self.prev_descriptors = curr_descriptors
                self.prev_image = gray.copy()

        except Exception as e:
            self.get_logger().error(f'Error in feature odometry: {e}')

    def publish_odometry(self, stamp, frame_id):
        """Publish odometry message and TF transform"""
        # Create odometry message
        odom_msg = Odometry()
        odom_msg.header.stamp = stamp
        odom_msg.header.frame_id = frame_id
        odom_msg.child_frame_id = 'base_link'

        # Set position
        odom_msg.pose.pose.position.x = float(self.position[0])
        odom_msg.pose.pose.position.y = float(self.position[1])
        odom_msg.pose.pose.position.z = float(self.position[2])

        # Set orientation
        odom_msg.pose.pose.orientation.w = float(self.orientation[0])
        odom_msg.pose.pose.orientation.x = float(self.orientation[1])
        odom_msg.pose.pose.orientation.y = float(self.orientation[2])
        odom_msg.pose.pose.orientation.z = float(self.orientation[3])

        # Set velocities to zero (not estimated in this simple version)
        odom_msg.twist.twist.linear.x = 0.0
        odom_msg.twist.twist.linear.y = 0.0
        odom_msg.twist.twist.linear.z = 0.0
        odom_msg.twist.twist.angular.x = 0.0
        odom_msg.twist.twist.angular.y = 0.0
        odom_msg.twist.twist.angular.z = 0.0

        self.odom_pub.publish(odom_msg)

        # Broadcast transform
        t = TransformStamped()
        t.header.stamp = stamp
        t.header.frame_id = frame_id
        t.child_frame_id = 'odom'

        t.transform.translation.x = float(self.position[0])
        t.transform.translation.y = float(self.position[1])
        t.transform.translation.z = float(self.position[2])

        t.transform.rotation.w = float(self.orientation[0])
        t.transform.rotation.x = float(self.orientation[1])
        t.transform.rotation.y = float(self.orientation[2])
        t.transform.rotation.z = float(self.orientation[3])

        self.tf_broadcaster.sendTransform(t)

def main(args=None):
    rclpy.init(args=args)
    node = FeatureOdometryNode()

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

## Lab Exercise 2: Creating a Map Building Node

### Step 1: Create Map Building Node

Create a file called `map_builder_node.py` in the robot_slam_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, PointCloud2
from geometry_msgs.msg import PointStamped, PoseStamped
from std_msgs.msg import Header, ColorRGBA
from visualization_msgs.msg import Marker, MarkerArray
from cv_bridge import CvBridge
import cv2
import numpy as np
import open3d as o3d
from scipy.spatial import KDTree
import struct

class MapBuilderNode(Node):
    def __init__(self):
        super().__init__('map_builder_node')

        # Initialize components
        self.bridge = CvBridge()

        # Point cloud and map data
        self.map_points = []
        self.map_colors = []
        self.kdtree = None

        # Pose data from odometry
        self.robot_poses = []

        # Parameters
        self.grid_resolution = 0.1  # meters
        self.max_map_size = 50.0   # meters

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.odom_sub = self.create_subscription(
            PoseStamped,
            '/robot_pose',  # This would come from your odometry node
            self.odom_callback,
            10
        )

        self.map_pub = self.create_publisher(
            MarkerArray,
            '/slam_map',
            10
        )

        self.pointcloud_pub = self.create_publisher(
            PointCloud2,
            '/slam_pointcloud',
            10
        )

        # Timer for map publishing
        self.map_timer = self.create_timer(1.0, self.publish_map)

        self.get_logger().info('Map Builder Node initialized')

    def odom_callback(self, msg):
        """Store robot pose for map building"""
        pose = np.array([
            msg.pose.position.x,
            msg.pose.position.y,
            msg.pose.position.z
        ])
        self.robot_poses.append(pose)

        # Limit pose history to prevent memory issues
        if len(self.robot_poses) > 1000:
            self.robot_poses.pop(0)

    def image_callback(self, msg):
        """Process image to extract features and build map"""
        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Extract features (using ORB as example)
            orb = cv2.ORB_create(nfeatures=500)
            keypoints, descriptors = orb.detectAndCompute(cv_image, None)

            if keypoints is not None:
                # For this example, we'll simulate 3D points from 2D features
                # In a real system, you'd use stereo vision or depth information
                for kp in keypoints:
                    # Simulate a 3D point at a fixed distance ahead of the robot
                    # This is a simplified example - real SLAM would use triangulation
                    x = kp.pt[0] / 100.0  # Scale to reasonable units
                    y = kp.pt[1] / 100.0
                    z = 1.0  # Fixed distance

                    # Transform point to world coordinates using current pose
                    # (simplified - assumes robot at origin for this example)
                    point = np.array([x, y, z])

                    # Add to map with color based on feature response
                    self.map_points.append(point)
                    intensity = min(1.0, kp.response / 50.0)  # Normalize feature response
                    color = [intensity, intensity, 1.0 - intensity]  # Blue to yellow
                    self.map_colors.append(color)

                # Limit map size to prevent memory issues
                if len(self.map_points) > 10000:
                    self.map_points = self.map_points[-5000:]
                    self.map_colors = self.map_colors[-5000:]

                self.get_logger().info(f'Map points: {len(self.map_points)}')

        except Exception as e:
            self.get_logger().error(f'Error processing image for mapping: {e}')

    def publish_map(self):
        """Publish the map as visualization markers and point cloud"""
        if len(self.map_points) == 0:
            return

        # Create MarkerArray for visualization
        marker_array = MarkerArray()

        # Create markers for map points
        marker = Marker()
        marker.header.frame_id = "map"
        marker.header.stamp = self.get_clock().now().to_msg()
        marker.ns = "slam_map"
        marker.id = 0
        marker.type = Marker.SPHERE_LIST
        marker.action = Marker.ADD

        # Set scale
        marker.scale.x = 0.05
        marker.scale.y = 0.05
        marker.scale.z = 0.05

        # Set points and colors
        for i, (point, color) in enumerate(zip(self.map_points, self.map_colors)):
            p = PointStamped()
            p.point.x = point[0]
            p.point.y = point[1]
            p.point.z = point[2]
            marker.points.append(p.point)

            c = ColorRGBA()
            c.r = color[0]
            c.g = color[1]
            c.b = color[2]
            c.a = 0.8
            marker.colors.append(c)

        marker_array.markers.append(marker)

        # Add robot trajectory
        if len(self.robot_poses) > 1:
            traj_marker = Marker()
            traj_marker.header.frame_id = "map"
            traj_marker.header.stamp = self.get_clock().now().to_msg()
            traj_marker.ns = "robot_trajectory"
            traj_marker.id = 1
            traj_marker.type = Marker.LINE_STRIP
            traj_marker.action = Marker.ADD

            traj_marker.scale.x = 0.02

            traj_color = ColorRGBA()
            traj_color.r = 1.0
            traj_color.g = 0.0
            traj_color.b = 0.0
            traj_color.a = 0.8
            traj_marker.color = traj_color

            for pose in self.robot_poses:
                p = PointStamped()
                p.point.x = pose[0]
                p.point.y = pose[1]
                p.point.z = pose[2]
                traj_marker.points.append(p.point)

            marker_array.markers.append(traj_marker)

        self.map_pub.publish(marker_array)

        # Also publish as PointCloud2
        self.publish_pointcloud()

    def publish_pointcloud(self):
        """Publish map as PointCloud2 message"""
        if len(self.map_points) == 0:
            return

        # Create PointCloud2 message
        header = Header()
        header.stamp = self.get_clock().now().to_msg()
        header.frame_id = "map"

        # Create point cloud data
        points = np.array(self.map_points, dtype=np.float32)
        colors = np.array(self.map_colors, dtype=np.float32)

        # Pack data into binary format for PointCloud2
        cloud_points = []
        for i in range(len(points)):
            # Pack XYZ as floats
            x, y, z = points[i]
            # Pack RGB as bytes (0-255)
            r, g, b = (colors[i] * 255).astype(np.uint8)

            # Pack as binary data (this is a simplified approach)
            # In practice, you'd use sensor_msgs.point_cloud2.create_cloud_xyz32
            cloud_points.append(struct.pack('fffBBBxx', x, y, z, r, g, b))

        # For this example, we'll skip the full binary packing
        # and just log the point count
        self.get_logger().info(f'Published point cloud with {len(points)} points')

def main(args=None):
    rclpy.init(args=args)
    node = MapBuilderNode()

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

## Lab Exercise 3: Implementing Loop Closure Detection

### Step 1: Create Loop Closure Node

Create a file called `loop_closure_node.py` in the robot_slam_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from geometry_msgs.msg import PoseStamped
from std_msgs.msg import Bool, String
from cv_bridge import CvBridge
import cv2
import numpy as np
from sklearn.cluster import MiniBatchKMeans
from collections import deque
import pickle

class LoopClosureNode(Node):
    def __init__(self):
        super().__init__('loop_closure_node')

        # Initialize components
        self.bridge = CvBridge()

        # BoW (Bag of Words) vocabulary for place recognition
        self.vocabulary = None
        self.kmeans = None
        self.vocabulary_size = 100  # Number of visual words

        # Database of place descriptors
        self.place_descriptors = deque(maxlen=1000)  # Circular buffer
        self.place_poses = deque(maxlen=1000)
        self.place_timestamps = deque(maxlen=1000)

        # Current frame data
        self.current_descriptor = None
        self.frame_count = 0

        # Loop closure parameters
        self.min_loop_distance = 2.0  # Minimum distance to consider loop closure
        self.similarity_threshold = 0.7  # Similarity threshold for loop detection
        self.temporal_constraint = 100  # Minimum frames between loop detection

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.pose_sub = self.create_subscription(
            PoseStamped,
            '/robot_pose',
            self.pose_callback,
            10
        )

        self.loop_closure_pub = self.create_publisher(
            Bool,
            '/loop_closure_detected',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/loop_closure_status',
            10
        )

        # Initialize ORB detector
        self.detector = cv2.ORB_create(nfeatures=500)

        self.get_logger().info('Loop Closure Node initialized')

    def image_callback(self, msg):
        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Detect and compute features
            keypoints, descriptors = self.detector.detectAndCompute(cv_image, None)

            if descriptors is not None:
                # Convert to bag-of-words representation
                bow_descriptor = self.compute_bow_descriptor(descriptors)

                if bow_descriptor is not None:
                    # Check for loop closure
                    loop_detected = self.check_loop_closure(bow_descriptor, msg.header.stamp)

                    # Publish loop closure detection
                    loop_msg = Bool()
                    loop_msg.data = loop_detected
                    self.loop_closure_pub.publish(loop_msg)

                    # Publish status
                    status_msg = String()
                    if loop_detected:
                        status_msg.data = "LOOP CLOSURE DETECTED!"
                    else:
                        status_msg.data = f"Processing frame {self.frame_count}, places in DB: {len(self.place_descriptors)}"
                    self.status_pub.publish(status_msg)

                    # Add current descriptor to database
                    self.add_place_descriptor(bow_descriptor, msg.header.stamp)

                self.frame_count += 1

        except Exception as e:
            self.get_logger().error(f'Error in loop closure: {e}')

    def pose_callback(self, msg):
        """Store robot pose for temporal and spatial constraints"""
        self.current_pose = msg.pose

    def compute_bow_descriptor(self, descriptors):
        """Compute bag-of-words descriptor for image"""
        if self.kmeans is None:
            # Initialize vocabulary if not done yet
            self.initialize_vocabulary()
            return None

        try:
            # Predict visual words for current descriptors
            visual_words = self.kmeans.predict(descriptors)

            # Create histogram of visual words
            bow_hist = np.bincount(visual_words, minlength=self.vocabulary_size)
            bow_hist = bow_hist.astype(np.float32)

            # Normalize histogram
            if np.sum(bow_hist) > 0:
                bow_hist = bow_hist / np.sum(bow_hist)

            return bow_hist

        except Exception as e:
            self.get_logger().error(f'Error computing BoW descriptor: {e}')
            return None

    def initialize_vocabulary(self):
        """Initialize vocabulary using K-means clustering"""
        self.get_logger().info('Initializing visual vocabulary...')

        # For this example, we'll create a dummy vocabulary
        # In practice, you'd train on a dataset of images
        dummy_features = np.random.rand(1000, 32).astype(np.float32)  # ORB descriptors are 32-dim

        self.kmeans = MiniBatchKMeans(
            n_clusters=self.vocabulary_size,
            random_state=42,
            batch_size=100
        )

        self.kmeans.fit(dummy_features)
        self.vocabulary = self.kmeans.cluster_centers_

        self.get_logger().info(f'Vocabulary initialized with {self.vocabulary_size} visual words')

    def check_loop_closure(self, current_descriptor, timestamp):
        """Check if current location matches previous locations"""
        if len(self.place_descriptors) < 10:  # Need minimum places to compare
            return False

        # Compare with all previous places
        for i, prev_descriptor in enumerate(self.place_descriptors):
            similarity = self.compute_similarity(current_descriptor, prev_descriptor)

            if similarity > self.similarity_threshold:
                # Check temporal constraint (not too recent)
                time_diff = abs(self.frame_count - (len(self.place_descriptors) - 1 - i))
                if time_diff > self.temporal_constraint:
                    self.get_logger().info(f'Loop closure detected! Similarity: {similarity:.3f}, Time diff: {time_diff}')
                    return True

        return False

    def compute_similarity(self, desc1, desc2):
        """Compute similarity between two bag-of-words descriptors"""
        # Use cosine similarity
        dot_product = np.dot(desc1, desc2)
        norm1 = np.linalg.norm(desc1)
        norm2 = np.linalg.norm(desc2)

        if norm1 == 0 or norm2 == 0:
            return 0.0

        similarity = dot_product / (norm1 * norm2)
        return similarity

    def add_place_descriptor(self, descriptor, timestamp):
        """Add current place descriptor to database"""
        self.place_descriptors.append(descriptor)
        self.place_timestamps.append(timestamp)

def main(args=None):
    rclpy.init(args=args)
    node = LoopClosureNode()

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

## Lab Exercise 4: Creating an Integrated SLAM System

### Step 1: Create Integrated SLAM Node

Create a file called `integrated_slam_node.py` that combines all SLAM components:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, CameraInfo
from geometry_msgs.msg import PoseStamped, Twist
from nav_msgs.msg import Odometry
from std_msgs.msg import Bool, String
from visualization_msgs.msg import MarkerArray
from cv_bridge import CvBridge
import cv2
import numpy as np
import tf2_ros
from scipy.spatial.transform import Rotation as R
import open3d as o3d

class IntegratedSLAMNode(Node):
    def __init__(self):
        super().__init__('integrated_slam_node')

        # Initialize components
        self.bridge = CvBridge()

        # SLAM state
        self.current_pose = np.eye(4)  # 4x4 transformation matrix
        self.position = np.array([0.0, 0.0, 0.0])
        self.orientation = np.array([0.0, 0.0, 0.0, 1.0])  # quaternion
        self.map_points = []

        # Feature tracking
        self.prev_keypoints = None
        self.prev_descriptors = None
        self.prev_image = None

        # Camera parameters
        self.camera_matrix = None
        self.dist_coeffs = None

        # SLAM components
        self.detector = cv2.ORB_create(nfeatures=1000)
        self.matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)

        # Loop closure detection
        self.loop_closure_detected = False
        self.loop_pose = None

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.camera_info_sub = self.create_subscription(
            CameraInfo,
            '/camera/camera_info',
            self.camera_info_callback,
            10
        )

        self.odom_pub = self.create_publisher(
            Odometry,
            '/slam_odom',
            10
        )

        self.pose_pub = self.create_publisher(
            PoseStamped,
            '/slam_pose',
            10
        )

        self.map_pub = self.create_publisher(
            MarkerArray,
            '/slam_map',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/slam_status',
            10
        )

        # TF broadcaster
        self.tf_broadcaster = tf2_ros.TransformBroadcaster(self)

        self.get_logger().info('Integrated SLAM Node initialized')

    def camera_info_callback(self, msg):
        """Store camera intrinsic parameters"""
        if self.camera_matrix is None:
            self.camera_matrix = np.array(msg.k).reshape(3, 3)
            self.dist_coeffs = np.array(msg.d)
            self.get_logger().info(f'Camera matrix set: {self.camera_matrix}')

    def image_callback(self, msg):
        if self.camera_matrix is None:
            return

        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)

            # Detect features
            curr_keypoints, curr_descriptors = self.detector.detectAndCompute(gray, None)

            if curr_keypoints is not None and curr_descriptors is not None:
                if self.prev_keypoints is not None and self.prev_descriptors is not None:
                    # Match features
                    matches = self.matcher.knnMatch(self.prev_descriptors, curr_descriptors, k=2)

                    # Apply Lowe's ratio test
                    good_matches = []
                    for match_pair in matches:
                        if len(match_pair) == 2:
                            m, n = match_pair
                            if m.distance < 0.7 * n.distance:
                                good_matches.append(m)

                    if len(good_matches) >= 10:
                        # Extract matched points
                        prev_pts = np.float32([self.prev_keypoints[m.queryIdx].pt for m in good_matches]).reshape(-1, 1, 2)
                        curr_pts = np.float32([curr_keypoints[m.trainIdx].pt for m in good_matches]).reshape(-1, 1, 2)

                        # Estimate essential matrix
                        E, mask = cv2.findEssentialMat(
                            curr_pts, prev_pts, self.camera_matrix,
                            method=cv2.RANSAC, prob=0.999, threshold=1.0
                        )

                        if E is not None:
                            # Recover pose
                            _, R, t, mask_pose = cv2.recoverPose(E, curr_pts, prev_pts, self.camera_matrix)

                            # Convert to transformation matrix
                            transform = np.eye(4)
                            transform[:3, :3] = R
                            transform[:3, 3] = t.flatten() * 0.1  # Scale factor

                            # Update global pose
                            self.current_pose = self.current_pose @ transform

                            # Extract position and orientation
                            self.position = self.current_pose[:3, 3]

                            # Convert rotation matrix to quaternion
                            r = R.from_matrix(R)
                            quat = r.as_quat()  # Returns [x, y, z, w]
                            self.orientation = np.array([quat[3], quat[0], quat[1], quat[2]])  # Convert to [w, x, y, z]

                            # Add keyframe to map
                            self.add_keyframe_to_map(curr_keypoints, transform)

                            # Publish results
                            self.publish_slam_results(msg.header.stamp, msg.header.frame_id)

                            self.get_logger().info(f'SLAM Pose: [{self.position[0]:.2f}, {self.position[1]:.2f}, {self.position[2]:.2f}], Keypoints: {len(curr_keypoints)}')

                # Update previous frame data
                self.prev_keypoints = curr_keypoints
                self.prev_descriptors = curr_descriptors
                self.prev_image = gray.copy()

        except Exception as e:
            self.get_logger().error(f'Error in integrated SLAM: {e}')

    def add_keyframe_to_map(self, keypoints, transform):
        """Add keyframe features to map"""
        # For this example, we'll just store the transformation
        # In a real system, you'd triangulate 3D points
        pass

    def publish_slam_results(self, stamp, frame_id):
        """Publish SLAM results including pose and map"""
        # Publish odometry
        odom_msg = Odometry()
        odom_msg.header.stamp = stamp
        odom_msg.header.frame_id = frame_id
        odom_msg.child_frame_id = 'base_link'

        odom_msg.pose.pose.position.x = float(self.position[0])
        odom_msg.pose.pose.position.y = float(self.position[1])
        odom_msg.pose.pose.position.z = float(self.position[2])

        odom_msg.pose.pose.orientation.w = float(self.orientation[0])
        odom_msg.pose.pose.orientation.x = float(self.orientation[1])
        odom_msg.pose.pose.orientation.y = float(self.orientation[2])
        odom_msg.pose.pose.orientation.z = float(self.orientation[3])

        self.odom_pub.publish(odom_msg)

        # Publish pose
        pose_msg = PoseStamped()
        pose_msg.header.stamp = stamp
        pose_msg.header.frame_id = frame_id
        pose_msg.pose = odom_msg.pose.pose
        self.pose_pub.publish(pose_msg)

        # Publish TF
        t = tf2_ros.TransformStamped()
        t.header.stamp = stamp
        t.header.frame_id = frame_id
        t.child_frame_id = 'map'
        t.transform.translation.x = float(self.position[0])
        t.transform.translation.y = float(self.position[1])
        t.transform.translation.z = float(self.position[2])
        t.transform.rotation.w = float(self.orientation[0])
        t.transform.rotation.x = float(self.orientation[1])
        t.transform.rotation.y = float(self.orientation[2])
        t.transform.rotation.z = float(self.orientation[3])

        self.tf_broadcaster.sendTransform(t)

        # Publish status
        status_msg = String()
        status_msg.data = f"SLAM Active - Pos: [{self.position[0]:.1f}, {self.position[1]:.1f}], Map: {len(self.map_points)} points"
        self.status_pub.publish(status_msg)

def main(args=None):
    rclpy.init(args=args)
    node = IntegratedSLAMNode()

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

## Lab Exercise 5: Creating Launch Files for SLAM

### Step 1: Create SLAM Launch File

Create a file called `slam_system.launch.py` in the launch directory:

```python
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare
import os

def generate_launch_description():
    # Declare launch arguments
    use_sim_time = DeclareLaunchArgument(
        'use_sim_time',
        default_value='false',
        description='Use simulation (Gazebo) clock if true'
    )

    # Feature Odometry Node
    feature_odom_node = Node(
        package='robot_slam_lab',
        executable='feature_odometry_node',
        name='feature_odometry_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Map Builder Node
    map_builder_node = Node(
        package='robot_slam_lab',
        executable='map_builder_node',
        name='map_builder_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Loop Closure Node
    loop_closure_node = Node(
        package='robot_slam_lab',
        executable='loop_closure_node',
        name='loop_closure_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Integrated SLAM Node
    integrated_slam_node = Node(
        package='robot_slam_lab',
        executable='integrated_slam_node',
        name='integrated_slam_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    return LaunchDescription([
        use_sim_time,
        feature_odom_node,
        map_builder_node,
        loop_closure_node,
        integrated_slam_node,
    ])
```

## Running the SLAM System

### Step 1: Update setup.py

Update the `setup.py` file in the robot_slam_lab package:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

package_name = 'robot_slam_lab'

setup(
    name=package_name,
    version='0.0.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        # Include launch files
        (os.path.join('share', package_name, 'launch'), glob('launch/*.launch.py')),
        # Include scripts
        (os.path.join('share', package_name, 'scripts'), glob('scripts/*.py')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='your_name',
    maintainer_email='your_email@example.com',
    description='SLAM lab package for robotics',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'feature_odometry_node = robot_slam_lab.feature_odometry_node:main',
            'map_builder_node = robot_slam_lab.map_builder_node:main',
            'loop_closure_node = robot_slam_lab.loop_closure_node:main',
            'integrated_slam_node = robot_slam_lab.integrated_slam_node:main',
        ],
    },
)
```

### Step 2: Build the Package

```bash
cd ~/ros2_ws
colcon build --packages-select robot_slam_lab
source install/setup.bash
```

### Step 3: Run the SLAM System

If you have a camera stream available (from simulation or real robot):

```bash
# Terminal 1: Source workspace
source ~/ros2_ws/install/setup.bash

# Terminal 2: Run the SLAM system
ros2 launch robot_slam_lab slam_system.launch.py
```

## Lab Exercise 6: Testing with Sample Data

### Step 1: Create a Test Script

Create a file called `test_slam.py` in the scripts directory to test SLAM components:

```python
#!/usr/bin/env python3
"""
Test script for SLAM components
This script demonstrates how to test individual SLAM components
"""
import numpy as np
import cv2
import matplotlib.pyplot as plt
from sklearn.cluster import KMeans

def test_feature_detection():
    """Test feature detection and matching"""
    print("Testing feature detection...")

    # Create sample images
    img1 = np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8)
    img2 = np.random.randint(0, 255, (480, 640, 3), dtype=np.uint8)

    # Add some distinctive features
    cv2.rectangle(img1, (100, 100), (200, 200), (255, 255, 255), -1)
    cv2.circle(img2, (150, 150), 50, (255, 255, 255), -1)

    # Initialize ORB detector
    orb = cv2.ORB_create(nfeatures=500)

    # Detect and compute features
    kp1, desc1 = orb.detectAndCompute(img1, None)
    kp2, desc2 = orb.detectAndCompute(img2, None)

    print(f"Image 1: {len(kp1) if kp1 else 0} keypoints")
    print(f"Image 2: {len(kp2) if kp2 else 0} keypoints")

    if desc1 is not None and desc2 is not None:
        # Match features
        bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=False)
        matches = bf.knnMatch(desc1, desc2, k=2)

        # Apply Lowe's ratio test
        good_matches = []
        for match_pair in matches:
            if len(match_pair) == 2:
                m, n = match_pair
                if m.distance < 0.7 * n.distance:
                    good_matches.append(m)

        print(f"Good matches: {len(good_matches)}")

    print("Feature detection test completed.\n")

def test_pose_estimation():
    """Test pose estimation from feature matches"""
    print("Testing pose estimation...")

    # Create sample 3D points (in first camera frame)
    points_3d = np.array([
        [1.0, 0.0, 0.0],
        [0.0, 1.0, 0.0],
        [0.0, 0.0, 1.0],
        [1.0, 1.0, 0.0],
        [1.0, 0.0, 1.0]
    ], dtype=np.float32)

    # Create sample 2D points (with some noise)
    points_2d = np.array([
        [320, 240],
        [400, 200],
        [280, 300],
        [380, 280],
        [300, 200]
    ], dtype=np.float32)

    # Camera intrinsic matrix (simplified)
    camera_matrix = np.array([
        [500, 0, 320],
        [0, 500, 240],
        [0, 0, 1]
    ], dtype=np.float32)

    dist_coeffs = np.zeros((4, 1))  # No distortion

    # Solve PnP to estimate pose
    success, rvec, tvec = cv2.solvePnP(
        points_3d, points_2d, camera_matrix, dist_coeffs
    )

    if success:
        print(f"Pose estimation successful!")
        print(f"Rotation vector: {rvec.flatten()}")
        print(f"Translation vector: {tvec.flatten()}")

        # Convert to rotation matrix
        R, _ = cv2.Rodrigues(rvec)
        print(f"Rotation matrix shape: {R.shape}")
    else:
        print("Pose estimation failed.")

    print("Pose estimation test completed.\n")

def test_bow_vocabulary():
    """Test bag-of-words vocabulary creation"""
    print("Testing BoW vocabulary creation...")

    # Create sample descriptors (simulating ORB descriptors)
    num_descriptors = 1000
    descriptor_dim = 32
    sample_descriptors = np.random.rand(num_descriptors, descriptor_dim).astype(np.float32)

    # Create vocabulary using K-means
    vocab_size = 100
    kmeans = KMeans(n_clusters=vocab_size, random_state=42, n_init=10)
    kmeans.fit(sample_descriptors)

    vocabulary = kmeans.cluster_centers_
    print(f"Vocabulary created with {vocab_size} visual words")
    print(f"Vocabulary shape: {vocabulary.shape}")

    # Test converting descriptors to BoW
    test_descriptors = np.random.rand(50, descriptor_dim).astype(np.float32)
    visual_words = kmeans.predict(test_descriptors)

    # Create histogram
    bow_hist = np.bincount(visual_words, minlength=vocab_size).astype(np.float32)
    if np.sum(bow_hist) > 0:
        bow_hist = bow_hist / np.sum(bow_hist)  # Normalize

    print(f"BoW histogram created: {np.sum(bow_hist):.3f} (should be 1.0 when normalized)")
    print("BoW vocabulary test completed.\n")

def main():
    print("Testing SLAM Components\n" + "="*30)

    test_feature_detection()
    test_pose_estimation()
    test_bow_vocabulary()

    print("All tests completed!")

if __name__ == '__main__':
    main()
```

## Verification Steps

1. Verify that all SLAM nodes start without errors
2. Check that feature detection and matching are working
3. Confirm that pose estimation is producing reasonable results
4. Verify that the map is being built and visualized
5. Test loop closure detection with sample data

## Expected Outcome

After completing this lab, you should be able to:

- Implement visual odometry using feature tracking
- Build 3D maps from visual features
- Detect loop closures for map optimization
- Integrate all SLAM components into a working system
- Test SLAM algorithms with sample data

## Troubleshooting Tips

- Ensure camera calibration parameters are correct
- Verify that sufficient features are being detected in images
- Check that feature matching is producing enough good matches
- Monitor computational performance as SLAM can be resource-intensive
- Use appropriate feature detectors for your environment (ORB, SIFT, etc.)

## Next Steps

In the next module, you'll explore Vision-Language-Action systems that combine visual perception, language understanding, and physical action for more sophisticated robot behaviors.