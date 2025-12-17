---
sidebar_position: 5
---

# Lab Exercise 1: AI Frameworks Setup and Integration

## Objective

In this lab exercise, you will learn to set up and integrate various open-source AI frameworks with ROS 2 for robotics applications. You will install TensorFlow, PyTorch, OpenCV, and create a basic AI node that performs object detection and publishes commands.

## Prerequisites

- ROS 2 Humble Hawksbill installed
- Completed Modules 1 and 2
- Python 3.8 or higher
- Access to a system with GPU support (recommended but not required)

## Duration

Estimated time: 90-120 minutes

## Lab Setup

### Step 1: Create AI Package

First, create a package for AI experiments:

```bash
cd ~/ros2_ws/src
ros2 pkg create --build-type ament_python robot_ai_lab --dependencies rclpy std_msgs geometry_msgs sensor_msgs cv_bridge message_filters
```

### Step 2: Install AI Dependencies

Install the required AI frameworks:

```bash
# Install TensorFlow
pip3 install tensorflow

# Install PyTorch
pip3 install torch torchvision torchaudio

# Install OpenCV
pip3 install opencv-python opencv-contrib-python

# Install additional AI libraries
pip3 install numpy scipy matplotlib pillow scikit-learn
```

### Step 3: Create Directory Structure

```bash
cd ~/ros2_ws/src/robot_ai_lab
mkdir -p models config scripts
```

## Lab Exercise 1: Setting up TensorFlow with ROS 2

### Step 1: Create TensorFlow AI Node

Create a file called `tensorflow_ai_node.py` in the robot_ai_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from geometry_msgs.msg import Twist
from std_msgs.msg import String
from cv_bridge import CvBridge
import tensorflow as tf
import numpy as np
import cv2

class TensorFlowAINode(Node):
    def __init__(self):
        super().__init__('tensorflow_ai_node')

        # Initialize TensorFlow
        self.get_logger().info('Loading TensorFlow model...')
        try:
            # Load a pre-trained model (YOLOv5 as example)
            self.model = tf.hub.load('https://tfhub.dev/google/openimages_v4/ssd/mobilenet_v2/1')
            self.get_logger().info('TensorFlow model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load TensorFlow model: {e}')
            self.model = None

        # Initialize OpenCV bridge
        self.bridge = CvBridge()

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.detection_pub = self.create_publisher(
            String,
            '/detections',
            10
        )

        self.get_logger().info('TensorFlow AI Node initialized')

    def image_callback(self, msg):
        if self.model is None:
            return

        try:
            # Convert ROS Image message to OpenCV image
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Preprocess image for TensorFlow
            input_tensor = tf.convert_to_tensor(cv_image)
            input_tensor = input_tensor[tf.newaxis, ...]

            # Run inference
            detections = self.model(input_tensor)

            # Process detections
            boxes = detections['detection_boxes'][0].numpy()
            classes = detections['detection_classes'][0].numpy().astype(int)
            scores = detections['detection_scores'][0].numpy()

            # Filter detections by confidence
            threshold = 0.5
            valid_detections = scores > threshold
            filtered_boxes = boxes[valid_detections]
            filtered_classes = classes[valid_detections]
            filtered_scores = scores[valid_detections]

            # Create detection message
            detection_msg = String()
            detection_msg.data = f"Objects detected: {len(filtered_boxes)}"
            self.detection_pub.publish(detection_msg)

            self.get_logger().info(f'Detected {len(filtered_boxes)} objects')

            # Generate movement command based on detections
            cmd_vel = Twist()
            if len(filtered_boxes) > 0:
                # If objects detected, approach the first one
                cmd_vel.linear.x = 0.2
                cmd_vel.angular.z = 0.0
            else:
                # If no objects, explore
                cmd_vel.linear.x = 0.1
                cmd_vel.angular.z = 0.1

            self.cmd_vel_pub.publish(cmd_vel)

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

def main(args=None):
    rclpy.init(args=args)
    node = TensorFlowAINode()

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

## Lab Exercise 2: Setting up PyTorch with ROS 2

### Step 1: Create PyTorch AI Node

Create a file called `pytorch_ai_node.py` in the robot_ai_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from geometry_msgs.msg import Twist
from std_msgs.msg import String
from cv_bridge import CvBridge
import torch
import torchvision.transforms as transforms
from PIL import Image as PILImage
import numpy as np
import cv2

class PyTorchAINode(Node):
    def __init__(self):
        super().__init__('pytorch_ai_node')

        # Initialize PyTorch
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.get_logger().info(f'Using device: {self.device}')

        # Load pre-trained model (YOLOv5 as example)
        self.get_logger().info('Loading PyTorch model...')
        try:
            self.model = torch.hub.load('ultralytics/yolov5', 'yolov5s', pretrained=True)
            self.model.to(self.device)
            self.model.eval()
            self.get_logger().info('PyTorch model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load PyTorch model: {e}')
            self.model = None

        # Initialize OpenCV bridge
        self.bridge = CvBridge()

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.status_pub = self.create_publisher(
            String,
            '/ai_status',
            10
        )

        # Image preprocessing
        self.transform = transforms.Compose([
            transforms.ToTensor(),
        ])

        self.get_logger().info('PyTorch AI Node initialized')

    def image_callback(self, msg):
        if self.model is None:
            return

        try:
            # Convert ROS Image message to OpenCV image
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Convert to PIL for PyTorch processing
            pil_image = PILImage.fromarray(cv_image)

            # Run inference
            results = self.model(pil_image)

            # Process results
            detections = results.pandas().xyxy[0]  # Convert to pandas DataFrame

            # Create status message
            status_msg = String()
            status_msg.data = f"Objects: {len(detections)}, Classes: {detections['name'].tolist() if len(detections) > 0 else []}"
            self.status_pub.publish(status_msg)

            self.get_logger().info(f'Detected {len(detections)} objects: {detections["name"].tolist() if len(detections) > 0 else []}')

            # Generate movement command based on detections
            cmd_vel = Twist()
            if len(detections) > 0:
                # If person detected, approach
                if 'person' in detections['name'].values:
                    cmd_vel.linear.x = 0.3
                    cmd_vel.angular.z = 0.0
                    self.get_logger().info('Person detected - approaching')
                else:
                    # If other objects detected, avoid
                    cmd_vel.linear.x = 0.0
                    cmd_vel.angular.z = 0.5
                    self.get_logger().info('Other object detected - avoiding')
            else:
                # If no objects, explore randomly
                cmd_vel.linear.x = 0.2
                cmd_vel.angular.z = np.random.uniform(-0.3, 0.3)
                self.get_logger().info('Exploring - no objects detected')

            self.cmd_vel_pub.publish(cmd_vel)

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

def main(args=None):
    rclpy.init(args=args)
    node = PyTorchAINode()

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

## Lab Exercise 3: OpenCV-based Computer Vision Node

### Step 1: Create OpenCV Vision Node

Create a file called `opencv_vision_node.py` in the robot_ai_lab package directory:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, LaserScan
from geometry_msgs.msg import Twist
from std_msgs.msg import String
from cv_bridge import CvBridge
import cv2
import numpy as np

class OpenCVVisionNode(Node):
    def __init__(self):
        super().__init__('opencv_vision_node')

        # Initialize OpenCV components
        self.bridge = CvBridge()

        # Feature detection
        self.detector = cv2.SIFT_create()  # Can also use ORB: cv2.ORB_create()
        self.matcher = cv2.BFMatcher()

        # For tracking
        self.prev_keypoints = None
        self.prev_descriptors = None

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.lidar_sub = self.create_subscription(
            LaserScan,
            '/scan',
            self.lidar_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.feature_pub = self.create_publisher(
            String,
            '/features',
            10
        )

        # Robot state
        self.obstacle_detected = False
        self.feature_tracking_active = False

        self.get_logger().info('OpenCV Vision Node initialized')

    def lidar_callback(self, msg):
        # Check for obstacles in front of robot
        if len(msg.ranges) > 0:
            front_idx = len(msg.ranges) // 2
            front_distance = msg.ranges[front_idx]
            self.obstacle_detected = front_distance < 0.5  # 0.5m threshold

    def image_callback(self, msg):
        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Convert to grayscale
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)

            # Detect features
            keypoints, descriptors = self.detector.detectAndCompute(gray, None)

            # Feature tracking between frames
            if self.prev_keypoints is not None and descriptors is not None:
                # Match features with previous frame
                matches = self.matcher.knnMatch(
                    self.prev_descriptors, descriptors, k=2
                )

                # Apply Lowe's ratio test
                good_matches = []
                for match_pair in matches:
                    if len(match_pair) == 2:
                        m, n = match_pair
                        if m.distance < 0.7 * n.distance:
                            good_matches.append(m)

                # Calculate motion based on feature tracking
                if len(good_matches) >= 10:  # Minimum matches for reliable tracking
                    src_pts = np.float32([self.prev_keypoints[m.queryIdx].pt
                                        for m in good_matches]).reshape(-1, 1, 2)
                    dst_pts = np.float32([keypoints[m.trainIdx].pt
                                        for m in good_matches]).reshape(-1, 1, 2)

                    # Calculate homography
                    homography, mask = cv2.findHomography(
                        src_pts, dst_pts, cv2.RANSAC, 5.0
                    )

                    if homography is not None:
                        # Extract translation from homography
                        translation = homography[0:2, 2]
                        self.feature_tracking_active = True

                        # Publish feature tracking info
                        feature_msg = String()
                        feature_msg.data = f"Features tracked: {len(good_matches)}, Translation: ({translation[0]:.2f}, {translation[1]:.2f})"
                        self.feature_pub.publish(feature_msg)

                        self.get_logger().info(f'Feature tracking: {len(good_matches)} matches, translation: ({translation[0]:.2f}, {translation[1]:.2f})')
                    else:
                        self.feature_tracking_active = False
                else:
                    self.feature_tracking_active = False
            else:
                self.feature_tracking_active = False

            # Update previous frame data
            self.prev_keypoints = keypoints
            self.prev_descriptors = descriptors

            # Generate movement command based on vision and sensor data
            cmd_vel = Twist()

            if self.obstacle_detected:
                # Avoid obstacle
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.5
                self.get_logger().info('Obstacle detected - avoiding')
            elif self.feature_tracking_active:
                # Use feature tracking for navigation
                cmd_vel.linear.x = 0.2
                cmd_vel.angular.z = 0.0
                self.get_logger().info('Feature tracking active - navigating')
            else:
                # Explore randomly if no features detected
                cmd_vel.linear.x = 0.1
                cmd_vel.angular.z = 0.2
                self.get_logger().info('Exploring - no features detected')

            self.cmd_vel_pub.publish(cmd_vel)

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

def main(args=None):
    rclpy.init(args=args)
    node = OpenCVVisionNode()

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

## Lab Exercise 4: Creating a Multi-Framework AI Node

### Step 1: Create Integrated AI Node

Create a file called `integrated_ai_node.py` that combines multiple frameworks:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, LaserScan
from geometry_msgs.msg import Twist
from std_msgs.msg import String
from cv_bridge import CvBridge
import torch
import tensorflow as tf
import cv2
import numpy as np

class IntegratedAINode(Node):
    def __init__(self):
        super().__init__('integrated_ai_node')

        # Initialize AI frameworks
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.bridge = CvBridge()

        # Initialize PyTorch model
        self.get_logger().info('Loading PyTorch model...')
        try:
            self.pytorch_model = torch.hub.load('ultralytics/yolov5', 'yolov5s', pretrained=True)
            self.pytorch_model.to(self.device)
            self.pytorch_model.eval()
            self.get_logger().info('PyTorch model loaded successfully')
        except Exception as e:
            self.get_logger().error(f'Failed to load PyTorch model: {e}')
            self.pytorch_model = None

        # Initialize TensorFlow model (for semantic segmentation)
        self.get_logger().info('Loading TensorFlow model...')
        try:
            # Load DeepLab for semantic segmentation
            self.tf_model = tf.saved_model.load('path/to/deeplab_model')  # Replace with actual path
            self.get_logger().info('TensorFlow model loaded successfully')
        except Exception as e:
            self.get_logger().warn(f'Failed to load TensorFlow model: {e}, using OpenCV methods instead')
            self.tf_model = None

        # Initialize OpenCV components
        self.feature_detector = cv2.SIFT_create()
        self.matcher = cv2.BFMatcher()

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        self.lidar_sub = self.create_subscription(
            LaserScan,
            '/scan',
            self.lidar_callback,
            10
        )

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            '/cmd_vel',
            10
        )

        self.ai_status_pub = self.create_publisher(
            String,
            '/ai_status',
            10
        )

        # Robot state
        self.lidar_data = None
        self.pytorch_results = None
        self.feature_matches = 0

        self.get_logger().info('Integrated AI Node initialized')

    def lidar_callback(self, msg):
        self.lidar_data = msg

    def image_callback(self, msg):
        try:
            # Convert ROS Image to OpenCV format
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Run PyTorch object detection
            if self.pytorch_model is not None:
                pil_image = Image.fromarray(cv_image)
                pytorch_results = self.pytorch_model(pil_image)
                self.pytorch_results = pytorch_results.pandas().xyxy[0]

            # Run OpenCV feature detection
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)
            keypoints, descriptors = self.feature_detector.detectAndCompute(gray, None)

            # Process results and make decisions
            cmd_vel = self.make_decision()

            # Publish command and status
            self.cmd_vel_pub.publish(cmd_vel)
            self.publish_status()

        except Exception as e:
            self.get_logger().error(f'Error in integrated AI processing: {e}')

    def make_decision(self):
        cmd_vel = Twist()

        # Check for obstacles first (safety priority)
        if self.lidar_data is not None:
            front_idx = len(self.lidar_data.ranges) // 2
            if self.lidar_data.ranges[front_idx] < 0.5:
                cmd_vel.linear.x = 0.0
                cmd_vel.angular.z = 0.5  # Turn to avoid
                self.get_logger().info('Obstacle detected - avoiding')
                return cmd_vel

        # Check PyTorch detections
        if self.pytorch_results is not None and len(self.pytorch_results) > 0:
            # Check if person is detected
            if 'person' in self.pytorch_results['name'].values:
                cmd_vel.linear.x = 0.3  # Approach person
                cmd_vel.angular.z = 0.0
                self.get_logger().info('Person detected - approaching')
                return cmd_vel

        # Default exploration behavior
        cmd_vel.linear.x = 0.2
        cmd_vel.angular.z = 0.1

        return cmd_vel

    def publish_status(self):
        status_msg = String()
        status_msg.data = f"PyTorch detections: {len(self.pytorch_results) if self.pytorch_results is not None else 0}, Features: {self.feature_matches}"
        self.ai_status_pub.publish(status_msg)

def main(args=None):
    rclpy.init(args=args)
    node = IntegratedAINode()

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

## Lab Exercise 5: Creating a Simple AI Training Script

### Step 1: Create Training Script

Create a file called `simple_ai_trainer.py` in the scripts directory:

```python
#!/usr/bin/env python3
"""
Simple AI training script for robotics applications
This script demonstrates how to train a simple neural network for
robot decision making based on sensor data
"""
import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import pickle

class RobotDecisionNetwork(nn.Module):
    def __init__(self, input_size, output_size):
        super(RobotDecisionNetwork, self).__init__()
        self.fc1 = nn.Linear(input_size, 64)
        self.fc2 = nn.Linear(64, 32)
        self.fc3 = nn.Linear(32, output_size)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.2)

    def forward(self, x):
        x = self.relu(self.fc1(x))
        x = self.dropout(x)
        x = self.relu(self.fc2(x))
        x = self.dropout(x)
        x = self.fc3(x)
        return x

def generate_training_data(num_samples=10000):
    """
    Generate synthetic training data for robot decision making
    Input: [front_distance, left_distance, right_distance, target_angle, battery_level]
    Output: [linear_velocity, angular_velocity]
    """
    np.random.seed(42)

    # Input features: sensor readings and state
    front_distance = np.random.uniform(0.1, 3.0, num_samples)
    left_distance = np.random.uniform(0.1, 3.0, num_samples)
    right_distance = np.random.uniform(0.1, 3.0, num_samples)
    target_angle = np.random.uniform(-np.pi, np.pi, num_samples)  # -π to π
    battery_level = np.random.uniform(0.0, 1.0, num_samples)  # 0 to 100%

    X = np.column_stack([front_distance, left_distance, right_distance, target_angle, battery_level])

    # Output: desired velocities (simplified logic)
    linear_vel = np.zeros(num_samples)
    angular_vel = np.zeros(num_samples)

    for i in range(num_samples):
        # Safety: stop if obstacle too close
        if X[i, 0] < 0.3:  # front distance < 0.3m
            linear_vel[i] = 0.0
            angular_vel[i] = 0.5  # turn right to avoid
        # Approach target if clear path
        elif X[i, 0] > 0.8 and abs(X[i, 3]) < 0.5:  # target in front
            linear_vel[i] = 0.3
            angular_vel[i] = X[i, 3] * 0.5  # turn toward target
        # Explore if no clear target
        else:
            linear_vel[i] = 0.1
            angular_vel[i] = np.random.uniform(-0.3, 0.3)

    y = np.column_stack([linear_vel, angular_vel])

    return X.astype(np.float32), y.astype(np.float32)

def train_robot_ai():
    print("Generating training data...")
    X, y = generate_training_data(10000)

    # Split data
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    # Normalize data
    scaler_X = StandardScaler()
    scaler_y = StandardScaler()

    X_train_scaled = scaler_X.fit_transform(X_train)
    X_test_scaled = scaler_X.transform(X_test)
    y_train_scaled = scaler_y.fit_transform(y_train)
    y_test_scaled = scaler_y.transform(y_test)

    # Convert to PyTorch tensors
    X_train_tensor = torch.FloatTensor(X_train_scaled)
    y_train_tensor = torch.FloatTensor(y_train_scaled)
    X_test_tensor = torch.FloatTensor(X_test_scaled)
    y_test_tensor = torch.FloatTensor(y_test_scaled)

    # Create model
    input_size = X_train.shape[1]
    output_size = y_train.shape[1]
    model = RobotDecisionNetwork(input_size, output_size)

    # Training parameters
    criterion = nn.MSELoss()
    optimizer = optim.Adam(model.parameters(), lr=0.001)
    epochs = 100

    print("Starting training...")
    for epoch in range(epochs):
        # Forward pass
        outputs = model(X_train_tensor)
        loss = criterion(outputs, y_train_tensor)

        # Backward pass and optimization
        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

        if (epoch + 1) % 20 == 0:
            print(f'Epoch [{epoch+1}/{epochs}], Loss: {loss.item():.4f}')

    # Evaluate on test set
    with torch.no_grad():
        test_outputs = model(X_test_tensor)
        test_loss = criterion(test_outputs, y_test_tensor)
        print(f'Test Loss: {test_loss.item():.4f}')

    # Save model and scalers
    torch.save(model.state_dict(), 'robot_decision_model.pth')
    with open('scalers.pkl', 'wb') as f:
        pickle.dump({'scaler_X': scaler_X, 'scaler_y': scaler_y}, f)

    print("Model and scalers saved successfully!")

def load_and_test_model():
    # Load model and scalers
    model = RobotDecisionNetwork(5, 2)  # 5 inputs, 2 outputs
    model.load_state_dict(torch.load('robot_decision_model.pth'))
    model.eval()

    with open('scalers.pkl', 'rb') as f:
        scalers = pickle.load(f)

    # Test with sample input
    sample_input = np.array([[1.0, 1.5, 1.2, 0.2, 0.8]])  # [front, left, right, angle, battery]
    sample_input_scaled = scalers['scaler_X'].transform(sample_input)
    sample_tensor = torch.FloatTensor(sample_input_scaled)

    with torch.no_grad():
        output_scaled = model(sample_tensor).numpy()
        output = scalers['scaler_y'].inverse_transform(output_scaled)

    print(f"Input: {sample_input[0]}")
    print(f"Output: linear={output[0][0]:.3f}, angular={output[0][1]:.3f}")

if __name__ == '__main__':
    train_robot_ai()
    load_and_test_model()
```

## Lab Exercise 6: Creating Launch Files

### Step 1: Create Launch File

Create a file called `ai_frameworks.launch.py` in the launch directory:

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

    # TensorFlow AI Node
    tensorflow_ai_node = Node(
        package='robot_ai_lab',
        executable='tensorflow_ai_node',
        name='tensorflow_ai_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # PyTorch AI Node
    pytorch_ai_node = Node(
        package='robot_ai_lab',
        executable='pytorch_ai_node',
        name='pytorch_ai_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # OpenCV Vision Node
    opencv_vision_node = Node(
        package='robot_ai_lab',
        executable='opencv_vision_node',
        name='opencv_vision_node',
        output='screen',
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    return LaunchDescription([
        use_sim_time,
        tensorflow_ai_node,
        pytorch_ai_node,
        opencv_vision_node,
    ])
```

## Running the Examples

### Step 1: Update setup.py

Update the `setup.py` file in the robot_ai_lab package:

```python
import os
from glob import glob
from setuptools import setup
from setuptools import find_packages

package_name = 'robot_ai_lab'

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
    description='AI lab package for robotics',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'tensorflow_ai_node = robot_ai_lab.tensorflow_ai_node:main',
            'pytorch_ai_node = robot_ai_lab.pytorch_ai_node:main',
            'opencv_vision_node = robot_ai_lab.opencv_vision_node:main',
            'integrated_ai_node = robot_ai_lab.integrated_ai_node:main',
        ],
    },
)
```

### Step 2: Build the Package

```bash
cd ~/ros2_ws
colcon build --packages-select robot_ai_lab
source install/setup.bash
```

### Step 3: Run the AI Nodes

If you have a camera and simulation running:

```bash
# Terminal 1: Source workspace
source ~/ros2_ws/install/setup.bash

# Terminal 2: Run the AI nodes
ros2 launch robot_ai_lab ai_frameworks.launch.py
```

### Step 4: Train the Simple AI Model

```bash
cd ~/ros2_ws/src/robot_ai_lab/scripts
python3 simple_ai_trainer.py
```

## Verification Steps

1. Verify that TensorFlow, PyTorch, and OpenCV are properly installed
2. Check that each AI node starts without errors
3. Confirm that object detection is working with sample images
4. Verify that the trained model produces reasonable outputs
5. Test that the nodes can process sensor data and publish commands

## Expected Outcome

After completing this lab, you should be able to:

- Set up TensorFlow, PyTorch, and OpenCV in a ROS 2 environment
- Create AI nodes that process sensor data and make decisions
- Integrate multiple AI frameworks in a single application
- Train simple neural networks for robot decision making
- Launch and coordinate multiple AI nodes

## Troubleshooting Tips

- Make sure all Python packages are installed in the same Python environment as ROS 2
- Check that GPU drivers are properly installed if using GPU acceleration
- Verify that sensor topics are available before running AI nodes
- Monitor CPU/GPU usage as AI processing can be resource-intensive
- Use appropriate model optimization techniques for embedded deployment

## Next Steps

In the next lab, you'll implement more advanced AI techniques including SLAM, path planning, and reinforcement learning for robotics applications.