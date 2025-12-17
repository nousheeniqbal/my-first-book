---
sidebar_position: 11
---

# Chapter 1: AI Frameworks for Robotics

## Concept Overview

The field of robotics has been revolutionized by advances in artificial intelligence, particularly in perception, planning, and control. Modern robots need sophisticated AI capabilities to operate autonomously in complex, dynamic environments. This chapter introduces the key open-source AI frameworks used in robotics and how they integrate with ROS 2.

### Key AI Frameworks for Robotics

1. **TensorFlow/PyTorch**: Deep learning frameworks for neural network-based perception and control
2. **OpenCV**: Computer vision library for image processing and feature detection
3. **PCL (Point Cloud Library)**: 3D point cloud processing for perception
4. **Navigation2**: ROS 2 package for robot navigation and path planning
5. **MoveIt**: Motion planning framework for manipulator robots
6. **ROS-AI**: Collection of AI tools specifically designed for ROS

### AI-Robotics Integration Architecture

The integration of AI frameworks with robotic systems typically follows this architecture:

```
┌─────────────────┐    Publish    ┌─────────────────┐
│   Sensors      │ ────────────▶ │ ROS 2 Topics    │
│   (Cameras,    │               │                 │
│   LiDAR, etc.) │               │ ┌─────────────┐ │
└─────────────────┘               │ │ /camera/    │ │
         │                        │ │ image_raw   │ │
         │ Raw Data               │ └─────────────┘ │
         ▼                        │ ┌─────────────┐ │
┌─────────────────┐    Process    │ │ /scan       │ │
│  AI Perception  │ ────────────▶ │ │ (LaserScan) │ │
│   Systems       │               │ └─────────────┘ │
│                 │               └─────────────────┘
│ ┌─────────────┐ │                        │
│ │ Object      │ │                        │
│ │ Detection   │ │                        ▼
│ └─────────────┘ │               ┌─────────────────┐
│ ┌─────────────┐ │               │  AI Planning    │
│ │ SLAM        │ │               │   Systems       │
│ └─────────────┘ │               │                 │
│ ┌─────────────┐ │               │ ┌─────────────┐ │
│ │ Scene       │ │               │ │ Path        │ │
│ │ Understanding││               │ │ Planning    │ │
│ └─────────────┘ │               │ └─────────────┘ │
└─────────────────┘               │ ┌─────────────┐ │
         │                        │ │ Behavior    │ │
         │ Processed              │ │ Selection   │ │
         │ Information            │ └─────────────┘ │
         ▼                        └─────────────────┘
┌─────────────────┐                        │
│  AI Control     │                        ▼
│   Systems       │               ┌─────────────────┐
│                 │               │   Robot         │
│ ┌─────────────┐ │               │   Commands      │
│ │ Motion      │ │               │                 │
│ │ Control     │ │               │ ┌─────────────┐ │
│ └─────────────┘ │               │ │ /cmd_vel    │ │
│ ┌─────────────┐ │               │ │ (Twist)     │ │
│ │ Trajectory  │ │               │ └─────────────┘ │
│ │ Generation  │ │               └─────────────────┘
│ └─────────────┘ │
└─────────────────┘
```

## Code Snippets

### TensorFlow Object Detection Node

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from std_msgs.msg import String
from cv_bridge import CvBridge
import cv2
import tensorflow as tf
import numpy as np
from object_detection.utils import visualization_utils as vis_util
from object_detection.utils import label_map_util

class ObjectDetectionNode(Node):
    def __init__(self):
        super().__init__('object_detection_node')

        # Create subscriber for camera images
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        # Create publisher for detection results
        self.detection_pub = self.create_publisher(
            String,
            '/object_detections',
            10
        )

        # Initialize CV bridge
        self.bridge = CvBridge()

        # Load pre-trained model (example with MobileNet SSD)
        self.get_logger().info('Loading TensorFlow model...')
        # Note: In practice, you would load a specific model here
        # self.detection_model = self.load_model()

        self.get_logger().info('Object detection node initialized')

    def image_callback(self, msg):
        try:
            # Convert ROS image message to OpenCV image
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")

            # Perform object detection
            detections = self.detect_objects(cv_image)

            # Publish detection results
            detection_msg = String()
            detection_msg.data = str(detections)
            self.detection_pub.publish(detection_msg)

            # Optionally, publish annotated image
            annotated_image = self.annotate_image(cv_image, detections)
            # Publish annotated image using image_transport if needed

            self.get_logger().info(f'Detected {len(detections)} objects')

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def detect_objects(self, image):
        # This is a simplified example
        # In practice, you would run inference on your loaded model
        # For now, we'll simulate detection results
        height, width, _ = image.shape

        # Simulated detections: [class_name, confidence, (xmin, ymin, xmax, ymax)]
        detections = [
            ["person", 0.85, (width*0.3, height*0.2, width*0.7, height*0.8)],
            ["chair", 0.72, (width*0.1, height*0.5, width*0.3, height*0.9)]
        ]

        return detections

    def annotate_image(self, image, detections):
        annotated = image.copy()

        for detection in detections:
            class_name, confidence, bbox = detection
            xmin, ymin, xmax, ymax = [int(x) for x in bbox]

            # Draw bounding box
            cv2.rectangle(annotated, (xmin, ymin), (xmax, ymax), (0, 255, 0), 2)

            # Add label
            label = f"{class_name}: {confidence:.2f}"
            cv2.putText(annotated, label, (xmin, ymin-10),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)

        return annotated

def main(args=None):
    rclpy.init(args=args)
    node = ObjectDetectionNode()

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

### PyTorch Perception Node

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from geometry_msgs.msg import Point
from std_msgs.msg import Float32MultiArray
from cv_bridge import CvBridge
import cv2
import torch
import torch.nn as nn
import torchvision.transforms as transforms
from torchvision.models import resnet18
import numpy as np

class PyTorchPerceptionNode(Node):
    def __init__(self):
        super().__init__('pytorch_perception_node')

        # Create subscriber for camera images
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        # Create publisher for perception results
        self.perception_pub = self.create_publisher(
            Float32MultiArray,
            '/perception_features',
            10
        )

        # Initialize CV bridge
        self.bridge = CvBridge()

        # Initialize PyTorch model
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.get_logger().info(f'Using device: {self.device}')

        # Load a pre-trained ResNet model for feature extraction
        self.model = resnet18(pretrained=True)
        # Remove the final classification layer to get features
        self.model = torch.nn.Sequential(*list(self.model.children())[:-1])
        self.model.eval()
        self.model.to(self.device)

        # Image preprocessing
        self.transform = transforms.Compose([
            transforms.ToPILImage(),
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406],
                               std=[0.229, 0.224, 0.225])
        ])

        self.get_logger().info('PyTorch perception node initialized')

    def image_callback(self, msg):
        try:
            # Convert ROS image message to OpenCV image
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")

            # Convert to RGB (OpenCV uses BGR)
            cv_image_rgb = cv2.cvtColor(cv_image, cv2.COLOR_BGR2RGB)

            # Preprocess image
            input_tensor = self.preprocess_image(cv_image_rgb)

            # Run inference
            with torch.no_grad():
                features = self.model(input_tensor)
                features = features.view(features.size(0), -1)  # Flatten
                features_np = features.cpu().numpy()[0]  # Convert to numpy and squeeze

            # Publish features
            features_msg = Float32MultiArray()
            features_msg.data = features_np.tolist()
            self.perception_pub.publish(features_msg)

            self.get_logger().info(f'Published {len(features_np)} features')

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def preprocess_image(self, image):
        # Convert numpy array to tensor using the transform
        image_tensor = self.transform(image).unsqueeze(0)  # Add batch dimension
        return image_tensor.to(self.device)

def main(args=None):
    rclpy.init(args=args)
    node = PyTorchPerceptionNode()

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

### OpenCV Feature Detection Node

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from geometry_msgs.msg import Point
from std_msgs.msg import String
from cv_bridge import CvBridge
import cv2
import numpy as np

class OpenCVFeatureDetectionNode(Node):
    def __init__(self):
        super().__init__('opencv_feature_detection_node')

        # Create subscriber for camera images
        self.image_sub = self.create_subscription(
            Image,
            '/camera/image_raw',
            self.image_callback,
            10
        )

        # Create publisher for feature results
        self.feature_pub = self.create_publisher(
            String,
            '/feature_detections',
            10
        )

        # Initialize CV bridge
        self.bridge = CvBridge()

        # Initialize ORB detector
        self.orb = cv2.ORB_create(nfeatures=500)

        # Initialize SIFT detector as alternative
        # Note: SIFT requires opencv-contrib-python
        try:
            self.sift = cv2.SIFT_create()
        except:
            self.sift = None
            self.get_logger().info('SIFT not available, using ORB only')

        self.get_logger().info('OpenCV feature detection node initialized')

    def image_callback(self, msg):
        try:
            # Convert ROS image message to OpenCV image
            cv_image = self.bridge.imgmsg_to_cv2(msg, "bgr8")

            # Convert to grayscale for feature detection
            gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)

            # Detect ORB features
            orb_keypoints, orb_descriptors = self.orb.detectAndCompute(gray, None)

            # Prepare results
            results = {
                'orb_features': len(orb_keypoints) if orb_keypoints is not None else 0,
                'image_shape': cv_image.shape
            }

            # If SIFT is available, also detect SIFT features
            if self.sift is not None:
                sift_keypoints, sift_descriptors = self.sift.detectAndCompute(gray, None)
                results['sift_features'] = len(sift_keypoints) if sift_keypoints is not None else 0

            # Publish results
            results_msg = String()
            results_msg.data = str(results)
            self.feature_pub.publish(results_msg)

            self.get_logger().info(f'ORF Features: {results["orb_features"]}')

            # Optionally, publish annotated image with features
            if orb_keypoints is not None:
                annotated_image = cv2.drawKeypoints(
                    cv_image, orb_keypoints, None,
                    color=(0, 255, 0), flags=cv2.DRAW_MATCHES_FLAGS_DRAW_RICH_KEYPOINTS
                )

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

def main(args=None):
    rclpy.init(args=args)
    node = OpenCVFeatureDetectionNode()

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

### Lab 3.1.1: Setting up AI Frameworks with ROS 2

#### Objective
Install and configure TensorFlow, PyTorch, and OpenCV for use with ROS 2.

#### Prerequisites
- ROS 2 Humble Hawksbill installed
- Python 3.8+ with pip
- Completed Modules 1 and 2

#### Steps

1. **Install AI Frameworks**
   ```bash
   # Create a virtual environment for AI packages
   python3 -m venv ~/ai_venv
   source ~/ai_venv/bin/activate

   # Install core AI frameworks
   pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu
   pip install tensorflow opencv-python
   pip install numpy scipy matplotlib

   # Install additional computer vision tools
   pip install opencv-contrib-python  # Extra OpenCV features
   pip install imutils  # Image processing utilities
   pip install scikit-image  # Additional image processing
   ```

2. **Create AI Processing Package**
   ```bash
   cd ~/ros2_ws/src
   ros2 pkg create --build-type ament_python ai_perception
   cd ~/ros2_ws/src/ai_perception
   ```

3. **Update Package Dependencies**
   Edit `package.xml` to add required dependencies:
   ```xml
   <depend>rclpy</depend>
   <depend>sensor_msgs</depend>
   <depend>std_msgs</depend>
   <depend>cv_bridge</depend>
   <depend>geometry_msgs</depend>
   ```

4. **Install cv_bridge**
   ```bash
   sudo apt update
   sudo apt install python3-opencv ros-humble-vision-opencv
   ```

5. **Create Object Detection Node**
   Create `ai_perception/object_detection_node.py` with the TensorFlow Object Detection Node code from above.

6. **Update setup.py**
   Add the script to your package's setup.py file:
   ```python
   entry_points={
       'console_scripts': [
           'object_detection = ai_perception.object_detection_node:main',
           'pytorch_perception = ai_perception.pytorch_perception_node:main',
           'feature_detection = ai_perception.feature_detection_node:main',
       ],
   },
   ```

7. **Build and Test**
   ```bash
   cd ~/ros2_ws
   colcon build --packages-select ai_perception
   source install/setup.bash

   # Run the object detection node
   ros2 run ai_perception object_detection
   ```

#### Expected Results
- AI frameworks installed and accessible
- Object detection node running without errors
- Node subscribed to camera topics and publishing detection results

### Lab 3.1.2: Testing AI Perception Nodes

#### Objective
Test the AI perception nodes with simulated camera data.

#### Steps

1. **Run Simulation with Camera**
   ```bash
   # Terminal 1: Start Gazebo simulation with a robot that has a camera
   ros2 launch gazebo_simulation gazebo_simulation.launch.py
   ```

2. **Run AI Perception Nodes**
   ```bash
   # Terminal 2: Start object detection node
   ros2 run ai_perception object_detection

   # Terminal 3: Start PyTorch perception node
   ros2 run ai_perception pytorch_perception

   # Terminal 4: Start feature detection node
   ros2 run ai_perception feature_detection
   ```

3. **Monitor Topics**
   ```bash
   # In additional terminals, monitor the output topics
   ros2 topic echo /object_detections
   ros2 topic echo /perception_features
   ros2 topic echo /feature_detections
   ```

4. **Visualize Camera Data**
   ```bash
   # Install image view if not already installed
   sudo apt install ros-humble-image-view

   # View camera feed
   ros2 run image_view image_view --ros-args --remap image:=/camera_robot/image_raw
   ```

5. **Test with Different Scenes**
   - Change the Gazebo world to include different objects
   - Move the robot to different positions
   - Observe how the AI nodes respond to different visual inputs

#### Expected Results
- All AI perception nodes running simultaneously
- Real-time processing of camera data
- Published results showing detected objects/features
- Nodes handling various visual inputs appropriately

## Key Takeaways

- Multiple AI frameworks can be integrated with ROS 2 for different perception tasks
- TensorFlow and PyTorch enable deep learning-based perception
- OpenCV provides classical computer vision algorithms
- Proper preprocessing is essential for AI model input
- Real-time performance requires careful optimization
- AI perception nodes should publish standardized messages for interoperability

In the next chapter, we'll explore Visual SLAM (VSLAM) systems and how to implement them using ROS 2 and Isaac ROS.