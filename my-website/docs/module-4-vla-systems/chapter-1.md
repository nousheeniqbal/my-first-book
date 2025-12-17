---
sidebar_position: 2
---

# Chapter 1: Vision Systems - Understanding the Environment

## Introduction to Vision Systems in Robotics

Vision systems form the foundation of robot perception, enabling humanoid robots to understand and interact with their environment. Modern computer vision techniques, powered by deep learning, allow robots to recognize objects, understand spatial relationships, navigate complex scenes, and respond to visual cues in real-time.

### The Role of Vision in Robotics

Vision systems in robotics serve multiple critical functions:

- **Object Recognition**: Identifying and classifying objects in the environment
- **Scene Understanding**: Interpreting complex visual scenes and spatial relationships
- **Navigation**: Assisting with path planning and obstacle avoidance
- **Human Interaction**: Recognizing gestures, expressions, and social cues
- **Manipulation**: Providing visual feedback for precise object manipulation

### Vision System Architecture

A typical robot vision system consists of:

1. **Image Acquisition**: Cameras and sensors capturing visual data
2. **Preprocessing**: Image enhancement, calibration, and rectification
3. **Feature Extraction**: Identifying relevant visual features
4. **Recognition**: Object detection, classification, and segmentation
5. **Understanding**: Interpreting visual information in context
6. **Action**: Using visual information to guide robot behavior

## Camera Systems and Calibration

### Types of Cameras for Robotics

Different camera types serve specific purposes in robotics:

#### RGB Cameras
- **Purpose**: Color image capture for object recognition and scene understanding
- **Advantages**: Rich color information, good for texture recognition
- **Limitations**: No depth information, affected by lighting conditions

#### Depth Cameras
- **Purpose**: 3D scene reconstruction and depth estimation
- **Types**: Stereo cameras, structured light (Kinect), LiDAR
- **Advantages**: Direct depth information, good for 3D understanding
- **Limitations**: Range limitations, sensitivity to environmental conditions

#### Event Cameras
- **Purpose**: Ultra-fast motion detection and high dynamic range imaging
- **Advantages**: Microsecond temporal resolution, low latency
- **Limitations**: New technology, requires specialized processing

### Camera Calibration

Camera calibration is essential for accurate vision-based measurements:

```python
import cv2
import numpy as np
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image, CameraInfo
from cv_bridge import CvBridge

class CameraCalibrator(Node):
    def __init__(self):
        super().__init__('camera_calibrator')

        # Initialize calibration parameters
        self.pattern_size = (9, 6)  # Chessboard pattern size
        self.square_size = 0.025   # Square size in meters (2.5cm)
        self.object_points = []    # 3D points in real world space
        self.image_points = []     # 2D points in image plane

        # Calibration data
        self.camera_matrix = None
        self.dist_coeffs = None

        # ROS 2 interfaces
        self.bridge = CvBridge()
        self.image_sub = self.create_subscription(
            Image, '/camera/image_raw', self.image_callback, 10)
        self.info_pub = self.create_publisher(
            CameraInfo, '/camera/camera_info', 10)

        self.get_logger().info('Camera Calibrator initialized')

    def find_chessboard(self, image):
        """Find chessboard pattern in image"""
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        ret, corners = cv2.findChessboardCorners(
            gray, self.pattern_size,
            cv2.CALIB_CB_ADAPTIVE_THRESH + cv2.CALIB_CB_FAST_CHECK + cv2.CALIB_CB_NORMALIZE_IMAGE
        )

        if ret:
            # Refine corner positions
            criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.001)
            corners_refined = cv2.cornerSubPix(
                gray, corners, (11, 11), (-1, -1), criteria
            )

            # Prepare object points (3D points of chessboard corners)
            objp = np.zeros((self.pattern_size[0] * self.pattern_size[1], 3), np.float32)
            objp[:, :2] = np.mgrid[0:self.pattern_size[0], 0:self.pattern_size[1]].T.reshape(-1, 2)
            objp *= self.square_size

            return ret, corners_refined, objp
        else:
            return ret, None, None

    def calibrate_camera(self):
        """Perform camera calibration using collected images"""
        if len(self.object_points) < 10:
            self.get_logger().warn('Need at least 10 images for calibration')
            return False

        # Perform calibration
        ret, camera_matrix, dist_coeffs, rvecs, tvecs = cv2.calibrateCamera(
            self.object_points, self.image_points,
            (640, 480), None, None  # Adjust size to your camera resolution
        )

        if ret:
            self.camera_matrix = camera_matrix
            self.dist_coeffs = dist_coeffs
            self.get_logger().info(f'Calibration successful: Reprojection error = {ret:.4f}')
            return True
        else:
            self.get_logger().error('Calibration failed')
            return False

    def image_callback(self, msg):
        """Process incoming images for calibration"""
        try:
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Find chessboard pattern
            ret, corners, objp = self.find_chessboard(cv_image)

            if ret:
                # Add points for calibration
                self.object_points.append(objp)
                self.image_points.append(corners.reshape(-1, 2))

                # Draw and display chessboard
                cv2.drawChessboardCorners(cv_image, self.pattern_size, corners, ret)
                cv2.imshow('Calibration', cv_image)
                cv2.waitKey(1000)  # Display for 1 second

                self.get_logger().info(f'Found chessboard - Total images: {len(self.object_points)}')

                # Perform calibration when enough images are collected
                if len(self.object_points) >= 20:
                    if self.calibrate_camera():
                        self.publish_camera_info()
                        # Reset for next calibration cycle
                        self.object_points = []
                        self.image_points = []

        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def publish_camera_info(self):
        """Publish camera calibration info to ROS topic"""
        if self.camera_matrix is not None and self.dist_coeffs is not None:
            info_msg = CameraInfo()
            info_msg.header.stamp = self.get_clock().now().to_msg()
            info_msg.header.frame_id = 'camera_link'

            # Set camera matrix
            info_msg.k = self.camera_matrix.flatten().tolist()
            # Set distortion coefficients
            info_msg.d = self.dist_coeffs.flatten().tolist()
            # Set image dimensions
            info_msg.height = 480
            info_msg.width = 640

            self.info_pub.publish(info_msg)
            self.get_logger().info('Published camera calibration info')
```

## Object Detection and Recognition

### Deep Learning-Based Object Detection

Modern object detection uses deep neural networks to identify and locate objects:

```python
import torch
import torchvision.transforms as transforms
from PIL import Image
import cv2
import numpy as np

class ObjectDetector:
    def __init__(self, model_name='yolov5s'):
        """Initialize object detector with pre-trained model"""
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

        # Load YOLOv5 model
        self.model = torch.hub.load('ultralytics/yolov5', model_name, pretrained=True)
        self.model.to(self.device)
        self.model.eval()

        # COCO dataset class names
        self.class_names = [
            'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train',
            'truck', 'boat', 'traffic light', 'fire hydrant', 'stop sign',
            'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep',
            'cow', 'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella',
            'handbag', 'tie', 'suitcase', 'frisbee', 'skis', 'snowboard',
            'sports ball', 'kite', 'baseball bat', 'baseball glove', 'skateboard',
            'surfboard', 'tennis racket', 'bottle', 'wine glass', 'cup', 'fork',
            'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange',
            'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair',
            'couch', 'potted plant', 'bed', 'dining table', 'toilet', 'tv',
            'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave',
            'oven', 'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase',
            'scissors', 'teddy bear', 'hair drier', 'toothbrush'
        ]

    def detect_objects(self, image):
        """Detect objects in image using the loaded model"""
        # Convert image to PIL format if it's OpenCV format
        if isinstance(image, np.ndarray):
            image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            image = Image.fromarray(image)

        # Run inference
        results = self.model(image)

        # Process results
        detections = results.pandas().xyxy[0]  # Convert to pandas DataFrame

        objects = []
        for _, detection in detections.iterrows():
            obj = {
                'name': detection['name'],
                'confidence': detection['confidence'],
                'bbox': [detection['xmin'], detection['ymin'],
                        detection['xmax'], detection['ymax']],
                'class_id': detection['class']
            }
            objects.append(obj)

        return objects

    def draw_detections(self, image, detections, threshold=0.5):
        """Draw bounding boxes and labels on image"""
        img_copy = image.copy()

        for detection in detections:
            if detection['confidence'] > threshold:
                bbox = detection['bbox']
                label = f"{detection['name']} {detection['confidence']:.2f}"

                # Draw bounding box
                cv2.rectangle(img_copy,
                            (int(bbox[0]), int(bbox[1])),
                            (int(bbox[2]), int(bbox[3])),
                            (0, 255, 0), 2)

                # Draw label
                cv2.putText(img_copy, label,
                           (int(bbox[0]), int(bbox[1])-10),
                           cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)

        return img_copy
```

### Semantic Segmentation

Semantic segmentation provides pixel-level understanding of scenes:

```python
import torch
import torchvision.transforms as transforms
import numpy as np
import cv2
from PIL import Image

class SemanticSegmenter:
    def __init__(self):
        """Initialize semantic segmentation model"""
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

        # Load DeepLabV3 model pre-trained on COCO dataset
        self.model = torch.hub.load('pytorch/vision:v0.10.0',
                                   'deeplabv3_resnet50',
                                   pretrained=True)
        self.model.to(self.device)
        self.model.eval()

        # Define preprocessing transform
        self.transform = transforms.Compose([
            transforms.Resize((520, 520)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406],
                               std=[0.229, 0.224, 0.225])
        ])

        # COCO dataset class names for segmentation
        self.class_names = [
            '__background__', 'aeroplane', 'bicycle', 'bird', 'boat', 'bottle',
            'bus', 'car', 'cat', 'chair', 'cow', 'diningtable', 'dog', 'horse',
            'motorbike', 'person', 'potted plant', 'sheep', 'sofa', 'train', 'tv'
        ]

        # Color palette for visualization
        self.colors = np.random.randint(0, 255, (21, 3), dtype=np.uint8)
        self.colors[0] = [0, 0, 0]  # Background black

    def segment_image(self, image):
        """Perform semantic segmentation on image"""
        # Convert to PIL if OpenCV format
        if isinstance(image, np.ndarray):
            image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            image = Image.fromarray(image)

        # Preprocess image
        input_tensor = self.transform(image).unsqueeze(0).to(self.device)

        # Run inference
        with torch.no_grad():
            output = self.model(input_tensor)['out'][0]
            predicted_mask = output.argmax(0).cpu().numpy()

        return predicted_mask

    def visualize_segmentation(self, image, mask):
        """Visualize segmentation results"""
        # Convert mask to color image
        color_mask = self.colors[mask]

        # Blend original image with segmentation mask
        alpha = 0.6
        blended = cv2.addWeighted(image, alpha, color_mask, 1-alpha, 0)

        return blended, color_mask

    def get_objects_in_mask(self, mask, class_id):
        """Get locations of specific class in segmentation mask"""
        locations = np.where(mask == class_id)
        if len(locations[0]) > 0:
            y_coords, x_coords = locations
            center_x = int(np.mean(x_coords))
            center_y = int(np.mean(y_coords))
            return center_x, center_y
        return None, None
```

## 3D Vision and Spatial Understanding

### Stereo Vision

Stereo vision provides depth information from two cameras:

```python
import cv2
import numpy as np

class StereoVision:
    def __init__(self, calibration_file=None):
        """Initialize stereo vision system"""
        # Stereo matching parameters
        self.stereo = cv2.StereoSGBM_create(
            minDisparity=0,
            numDisparities=16*10,  # Must be divisible by 16
            blockSize=5,
            P1=8 * 3 * 5**2,
            P2=32 * 3 * 5**2,
            disp12MaxDiff=1,
            uniquenessRatio=15,
            speckleWindowSize=0,
            speckleRange=2,
            preFilterCap=63,
            mode=cv2.STEREO_SGBM_MODE_SGBM_3WAY
        )

        # Default Q matrix for depth calculation (to be calibrated)
        self.Q = np.array([
            [1, 0, 0, -320],
            [0, 1, 0, -240],
            [0, 0, 0, 720],  # Focal length * baseline
            [0, 0, 1, 0]
        ], dtype=np.float32)

    def compute_disparity(self, left_img, right_img):
        """Compute disparity map from stereo pair"""
        # Convert to grayscale if needed
        if len(left_img.shape) == 3:
            left_gray = cv2.cvtColor(left_img, cv2.COLOR_BGR2GRAY)
            right_gray = cv2.cvtColor(right_img, cv2.COLOR_BGR2GRAY)
        else:
            left_gray = left_img
            right_gray = right_img

        # Compute disparity
        disparity = self.stereo.compute(left_gray, right_gray).astype(np.float32) / 16.0

        # Normalize disparity for visualization
        disparity_norm = cv2.normalize(disparity, None, alpha=0, beta=255,
                                     norm_type=cv2.NORM_MINMAX, dtype=cv2.CV_8U)

        return disparity, disparity_norm

    def depth_from_disparity(self, disparity):
        """Convert disparity to depth using Q matrix"""
        # Reproject disparity to 3D
        points_3d = cv2.reprojectImageTo3D(disparity, self.Q)
        return points_3d

    def get_depth_at_point(self, disparity, x, y):
        """Get depth at specific pixel coordinates"""
        if 0 <= x < disparity.shape[1] and 0 <= y < disparity.shape[0]:
            depth = disparity[y, x]
            return depth if depth > 0 else None
        return None
```

### Point Cloud Processing

Point clouds provide rich 3D information for spatial understanding:

```python
import open3d as o3d
import numpy as np

class PointCloudProcessor:
    def __init__(self):
        """Initialize point cloud processing tools"""
        pass

    def segment_planes(self, point_cloud, distance_threshold=0.01,
                      ransac_n=3, num_iterations=1000):
        """Segment planar surfaces from point cloud (e.g., ground plane)"""
        plane_model, inliers = point_cloud.segment_plane(
            distance_threshold=distance_threshold,
            ransac_n=ransac_n,
            num_iterations=num_iterations
        )

        # Extract ground and obstacle points
        ground_cloud = point_cloud.select_by_index(inliers)
        obstacle_cloud = point_cloud.select_by_index(inliers, invert=True)

        return plane_model, ground_cloud, obstacle_cloud

    def cluster_objects(self, point_cloud, eps=0.02, min_points=10):
        """Cluster points into separate objects"""
        with o3d.utility.VerbosityContextManager(o3d.utility.VerbosityLevel.Error):
            labels = np.array(point_cloud.cluster_dbscan(
                eps=eps, min_points=min_points, print_progress=False
            ))

        # Get unique cluster labels
        unique_labels = set(labels)
        clusters = []

        for label in unique_labels:
            if label == -1:  # Noise points
                continue

            # Get points belonging to this cluster
            cluster_points = point_cloud.select_by_index(
                np.where(labels == label)[0]
            )
            clusters.append(cluster_points)

        return clusters

    def compute_object_features(self, point_cloud):
        """Compute geometric features of a point cloud object"""
        features = {}

        # Bounding box
        bbox = point_cloud.get_axis_aligned_bounding_box()
        features['bbox_size'] = bbox.get_extent()
        features['bbox_center'] = bbox.get_center()

        # Dimensions
        points = np.asarray(point_cloud.points)
        features['volume'] = bbox.volume()
        features['surface_area'] = 4 * np.sqrt(np.sum(np.square(features['bbox_size'][:2])))

        # Centroid
        features['centroid'] = np.mean(points, axis=0)

        # Bounding sphere
        features['diameter'] = np.max(np.linalg.norm(points - features['centroid'], axis=1))

        return features
```

## Vision-Based Robot Control

### Visual Servoing

Visual servoing uses visual feedback to control robot motion:

```python
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Image
from geometry_msgs.msg import Twist
from cv_bridge import CvBridge
import cv2
import numpy as np

class VisualServoingNode(Node):
    def __init__(self):
        super().__init__('visual_servoing_node')

        # Initialize components
        self.bridge = CvBridge()
        self.object_detector = ObjectDetector()  # From previous example
        self.target_object = 'person'  # Object to track
        self.target_position = None    # Target position in image
        self.kp_linear = 0.005         # Proportional gain for linear velocity
        self.kp_angular = 0.01        # Proportional gain for angular velocity

        # Create subscribers and publishers
        self.image_sub = self.create_subscription(
            Image, '/camera/image_raw', self.image_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        self.get_logger().info('Visual Servoing Node initialized')

    def image_callback(self, msg):
        """Process image and generate control commands"""
        try:
            # Convert ROS image to OpenCV
            cv_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')

            # Detect objects
            detections = self.object_detector.detect_objects(cv_image)

            # Find target object
            target_detection = None
            for detection in detections:
                if detection['name'] == self.target_object and detection['confidence'] > 0.7:
                    target_detection = detection
                    break

            if target_detection:
                # Calculate target position (center of bounding box)
                bbox = target_detection['bbox']
                target_x = (bbox[0] + bbox[2]) / 2
                target_y = (bbox[1] + bbox[3]) / 2
                self.target_position = (target_x, target_y)

                # Calculate errors
                img_center_x = cv_image.shape[1] / 2
                img_center_y = cv_image.shape[0] / 2

                error_x = target_x - img_center_x
                error_y = target_y - img_center_y

                # Generate control commands
                cmd_vel = Twist()

                # Linear velocity based on vertical error (distance control)
                cmd_vel.linear.x = -error_y * self.kp_linear

                # Angular velocity based on horizontal error (rotation control)
                cmd_vel.angular.z = -error_x * self.kp_angular

                # Limit velocities
                cmd_vel.linear.x = np.clip(cmd_vel.linear.x, -0.3, 0.3)
                cmd_vel.angular.z = np.clip(cmd_vel.angular.z, -0.5, 0.5)

                self.cmd_vel_pub.publish(cmd_vel)

                self.get_logger().info(
                    f'Tracking {self.target_object}, '
                    f'Error: ({error_x:.1f}, {error_y:.1f}), '
                    f'Cmd: ({cmd_vel.linear.x:.2f}, {cmd_vel.angular.z:.2f})'
                )
            else:
                # Stop if no target found
                cmd_vel = Twist()
                self.cmd_vel_pub.publish(cmd_vel)
                self.target_position = None

        except Exception as e:
            self.get_logger().error(f'Error in visual servoing: {e}')
```

## Multimodal Vision Systems

### Vision-Language Integration

Combining vision and language for better scene understanding:

```python
import torch
from transformers import CLIPProcessor, CLIPModel
import cv2
import numpy as np

class VisionLanguageIntegrator:
    def __init__(self):
        """Initialize vision-language model (CLIP)"""
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

        # Load pre-trained CLIP model
        self.model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32")
        self.processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
        self.model.to(self.device)
        self.model.eval()

    def recognize_scene(self, image, candidate_labels):
        """Recognize scene content using text descriptions"""
        # Convert OpenCV image to PIL if needed
        if isinstance(image, np.ndarray):
            image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            from PIL import Image
            image = Image.fromarray(image)

        # Process inputs
        inputs = self.processor(
            text=candidate_labels,
            images=image,
            return_tensors="pt",
            padding=True
        ).to(self.device)

        # Get predictions
        with torch.no_grad():
            outputs = self.model(**inputs)
            logits_per_image = outputs.logits_per_image
            probs = logits_per_image.softmax(dim=1).cpu().numpy()[0]

        # Get best match
        best_idx = np.argmax(probs)
        best_label = candidate_labels[best_idx]
        confidence = probs[best_idx]

        return best_label, confidence, dict(zip(candidate_labels, probs))

    def detect_objects_by_description(self, image, object_descriptions):
        """Detect objects based on text descriptions"""
        # This would typically involve grounding text to image regions
        # For this example, we'll use the CLIP model to score regions
        results = {}

        for desc in object_descriptions:
            # Score the entire image against the description
            label, confidence, _ = self.recognize_scene(image, [desc, "other objects"])
            results[desc] = confidence

        return results

# Example usage
def example_vision_language_integration():
    """Example of integrating vision and language"""
    integrator = VisionLanguageIntegrator()

    # Example: Identify room type
    image = None  # Load your image here
    room_types = ["kitchen", "living room", "bedroom", "office", "bathroom"]
    room_type, confidence, all_scores = integrator.recognize_scene(image, room_types)

    print(f"Room type: {room_type} (confidence: {confidence:.2f})")

    # Example: Find specific objects
    objects_to_find = ["chair", "table", "person", "plant"]
    object_scores = integrator.detect_objects_by_description(image, objects_to_find)

    for obj, score in object_scores.items():
        print(f"{obj}: {score:.2f}")
```

## Performance Optimization

### Real-time Vision Processing

Optimizing vision systems for real-time performance:

```python
import threading
import queue
import time

class RealTimeVisionProcessor:
    def __init__(self, process_function, max_queue_size=2):
        """Initialize real-time vision processor with threading"""
        self.process_function = process_function
        self.input_queue = queue.Queue(maxsize=max_queue_size)
        self.output_queue = queue.Queue(maxsize=max_queue_size)
        self.running = False
        self.process_thread = None

    def start(self):
        """Start the processing thread"""
        self.running = True
        self.process_thread = threading.Thread(target=self._process_loop)
        self.process_thread.start()

    def stop(self):
        """Stop the processing thread"""
        self.running = False
        if self.process_thread:
            self.process_thread.join()

    def _process_loop(self):
        """Processing loop running in separate thread"""
        while self.running:
            try:
                # Get input from queue
                input_data = self.input_queue.get(timeout=0.1)

                # Process data
                result = self.process_function(input_data)

                # Put result in output queue
                try:
                    self.output_queue.put_nowait(result)
                except queue.Full:
                    # Skip if output queue is full
                    pass

                self.input_queue.task_done()

            except queue.Empty:
                continue
            except Exception as e:
                print(f"Processing error: {e}")

    def submit(self, data):
        """Submit data for processing"""
        try:
            self.input_queue.put_nowait(data)
            return True
        except queue.Full:
            return False  # Queue full, data dropped

    def get_result(self, timeout=None):
        """Get processed result"""
        try:
            return self.output_queue.get(timeout=timeout)
        except queue.Empty:
            return None
```

## Summary

This chapter covered the fundamental concepts of vision systems in robotics:

- Camera systems and calibration procedures
- Object detection and recognition using deep learning
- Semantic segmentation for scene understanding
- 3D vision techniques including stereo vision and point cloud processing
- Visual servoing for robot control
- Vision-language integration for multimodal understanding
- Performance optimization for real-time applications

Vision systems provide the sensory input necessary for robots to understand and interact with their environment. The integration of vision with language and action capabilities enables more sophisticated and human-like robot behaviors, which will be explored in the subsequent chapters of this module.