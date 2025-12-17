---
sidebar_position: 6
---

# Lab Exercise 2: Unity Simulation Basics

## Objective

In this lab exercise, you will learn to create and run basic Unity simulations with ROS 2 integration. You will set up a Unity project with robotics packages, create a simple robot model, and implement basic robot control through ROS 2 topics.

## Prerequisites

- Unity Hub and Unity 2021.3 LTS or newer installed
- Unity Robotics packages installed (URDF Importer, ROS-TCP-Connector)
- ROS 2 Humble Hawksbill installed
- Basic understanding of Unity development environment

## Duration

Estimated time: 120-150 minutes

## Lab Setup

### Step 1: Create Unity Project

1. Open Unity Hub
2. Click "New Project"
3. Select "3D (Built-in Render Pipeline)" template
4. Name your project "RoboticsSimulation"
5. Choose a location and click "Create"

### Step 2: Install Robotics Packages

1. In Unity, go to Window → Package Manager
2. In the Package Manager window, click the "+" button in the top left
3. Select "Add package from git URL..."
4. Add these packages:
   - `com.unity.robotics.urdf-importer` - For importing robot models
   - `com.unity.robotics.ros-tcp-connector` - For ROS communication

### Step 3: Create Project Structure

In your Unity project, create the following folder structure:
- Assets/Scenes
- Assets/Scripts
- Assets/Robots
- Assets/Environments
- Assets/Materials

## Lab Exercise 1: Setting Up ROS Communication

### Step 1: Create ROS Connection Script

Create a new C# script called `ROSConnection.cs` in the Assets/Scripts folder:

```csharp
using UnityEngine;
using Unity.Robotics.ROSTCPConnector;

public class ROSConnection : MonoBehaviour
{
    [Header("ROS Settings")]
    public string rosIPAddress = "127.0.0.1";
    public int rosPort = 10000;

    private Unity.Robotics.ROSTCPConnector.ROSGeometry.ROSGeometry m_ROSGeometry =
        Unity.Robotics.ROSTCPConnector.ROSGeometry.ROSGeometry.Unity;
    private float m_LerpAmount = 0.5f;

    void Start()
    {
        // Connect to ROS
        var ros = Unity.Robotics.ROSTCPConnector.ROSConnection.GetOrCreateInstance();
        ros.InitializeROSConnection(rosIPAddress, rosPort);

        Debug.Log($"Connected to ROS at {rosIPAddress}:{rosPort}");
    }

    void OnValidate()
    {
        if (m_LerpAmount < 0) m_LerpAmount = 0;
        if (m_LerpAmount > 1) m_LerpAmount = 1;
    }
}
```

### Step 2: Add ROS Connection to Scene

1. Create an empty GameObject in your scene (Right-click in Hierarchy → Create Empty)
2. Name it "ROSConnection"
3. Attach the ROSConnection script to it
4. Set the IP address to "127.0.0.1" and port to "10000"

## Lab Exercise 2: Creating a Simple Robot Model

### Step 1: Create Robot Parts in Unity

Create a simple robot model using Unity primitives:

1. Create a new empty GameObject named "Robot"
2. Add a Cylinder as child named "Body" (Scale: X=0.5, Y=0.5, Z=0.5, Position: (0, 0.25, 0))
3. Add a Sphere as child named "Head" (Scale: X=0.3, Y=0.3, Z=0.3, Position: (0, 0.6, 0))
4. Add two Cylinders as child named "LeftWheel" and "RightWheel" (Scale: X=0.1, Y=0.2, Z=0.1)
   - Position LeftWheel at (-0.3, 0, 0)
   - Position RightWheel at (0.3, 0, 0)
5. Add a small Sphere as child named "CasterWheel" at the front (Position: (0, -0.1, 0.2))

### Step 2: Configure Physics

Add Rigidbody components to the main body and wheel objects:
1. Select "Body" object
2. Add Component → Physics → Rigidbody
3. Set mass to 5, drag to 0.1, angular drag to 0.05
4. Repeat for wheel objects with lower mass (0.5) and higher drag

### Step 3: Add Wheel Colliders

For proper wheel physics:
1. Select "LeftWheel" object
2. Add Component → Physics → Wheel Collider
3. Configure:
   - Center: (0, 0, 0)
   - Radius: 0.1
   - Suspension: Spring: 10000, Damper: 1000, Target Position: 0
4. Repeat for "RightWheel" with the same settings

## Lab Exercise 3: Importing Robot from URDF

### Step 1: Create a Simple URDF File

Create a file called `simple_robot.urdf` with the following content:

```xml
<?xml version="1.0"?>
<robot name="simple_robot">
  <!-- Base link -->
  <link name="base_link">
    <visual>
      <geometry>
        <cylinder radius="0.25" length="0.5"/>
      </geometry>
      <material name="blue">
        <color rgba="0 0 1 0.8"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <cylinder radius="0.25" length="0.5"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="5.0"/>
      <inertia ixx="0.2" ixy="0.0" ixz="0.0" iyy="0.2" iyz="0.0" izz="0.2"/>
    </inertial>
  </link>

  <!-- Head -->
  <link name="head">
    <visual>
      <geometry>
        <sphere radius="0.15"/>
      </geometry>
      <material name="white">
        <color rgba="1 1 1 0.8"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <sphere radius="0.15"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="0.5"/>
      <inertia ixx="0.01" ixy="0.0" ixz="0.0" iyy="0.01" iyz="0.0" izz="0.01"/>
    </inertial>
  </link>

  <joint name="head_joint" type="fixed">
    <parent link="base_link"/>
    <child link="head"/>
    <origin xyz="0 0.4 0" rpy="0 0 0"/>
  </joint>

  <!-- Wheels -->
  <link name="left_wheel">
    <visual>
      <geometry>
        <cylinder radius="0.1" length="0.1"/>
      </geometry>
      <material name="black">
        <color rgba="0 0 0 0.8"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <cylinder radius="0.1" length="0.1"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="0.5"/>
      <inertia ixx="0.001" ixy="0.0" ixz="0.0" iyy="0.001" iyz="0.0" izz="0.002"/>
    </inertial>
  </link>

  <link name="right_wheel">
    <visual>
      <geometry>
        <cylinder radius="0.1" length="0.1"/>
      </geometry>
      <material name="black">
        <color rgba="0 0 0 0.8"/>
      </material>
    </visual>
    <collision>
      <geometry>
        <cylinder radius="0.1" length="0.1"/>
      </geometry>
    </collision>
    <inertial>
      <mass value="0.5"/>
      <inertia ixx="0.001" ixy="0.0" ixz="0.0" iyy="0.001" iyz="0.0" izz="0.002"/>
    </inertial>
  </link>

  <joint name="left_wheel_joint" type="continuous">
    <parent link="base_link"/>
    <child link="left_wheel"/>
    <origin xyz="-0.3 0 -0.25" rpy="0 0 0"/>
    <axis xyz="0 1 0"/>
  </joint>

  <joint name="right_wheel_joint" type="continuous">
    <parent link="base_link"/>
    <child link="right_wheel"/>
    <origin xyz="0.3 0 -0.25" rpy="0 0 0"/>
    <axis xyz="0 1 0"/>
  </joint>
</robot>
```

### Step 2: Import URDF to Unity

1. Save the URDF file in your Unity project folder (outside Assets)
2. In Unity, go to Assets → Import Robot from URDF
3. Browse and select your URDF file
4. Configure import settings:
   - Import collision meshes: Checked
   - Create colliders: Checked
   - Import visual meshes: Checked
   - Create renderers: Checked
   - Merge links: Unchecked
5. Click Import

## Lab Exercise 4: Creating a Differential Drive Controller

### Step 1: Create the Controller Script

Create a new C# script called `DifferentialDriveController.cs`:

```csharp
using UnityEngine;
using Unity.Robotics.ROSTCPConnector;
using Unity.Robotics.ROSTCPConnector.MessageTypes.geometry_msgs;

public class DifferentialDriveController : MonoBehaviour
{
    [Header("Wheel Configuration")]
    public Transform leftWheel;
    public Transform rightWheel;
    public float wheelRadius = 0.1f;
    public float wheelSeparation = 0.6f; // Distance between wheels

    [Header("Movement Settings")]
    public float maxLinearVelocity = 1.0f;
    public float maxAngularVelocity = 1.0f;

    [Header("ROS Settings")]
    public string cmdVelTopic = "/cmd_vel";

    private ROSConnection ros;
    private float linearVelocity = 0f;
    private float angularVelocity = 0f;

    void Start()
    {
        ros = ROSConnection.GetOrCreateInstance();
        ros.Subscribe<TwistMsg>(cmdVelTopic, CmdVelCallback);
    }

    void CmdVelCallback(TwistMsg twist)
    {
        // Extract linear and angular velocities from ROS message
        linearVelocity = (float)twist.linear.x;
        angularVelocity = (float)twist.angular.z;

        // Clamp velocities to maximum values
        linearVelocity = Mathf.Clamp(linearVelocity, -maxLinearVelocity, maxLinearVelocity);
        angularVelocity = Mathf.Clamp(angularVelocity, -maxAngularVelocity, maxAngularVelocity);
    }

    void Update()
    {
        // Calculate wheel velocities based on differential drive kinematics
        float leftWheelVel = (linearVelocity - angularVelocity * wheelSeparation / 2.0f) / wheelRadius;
        float rightWheelVel = (linearVelocity + angularVelocity * wheelSeparation / 2.0f) / wheelRadius;

        // Apply rotation to wheels
        if (leftWheel != null)
            leftWheel.Rotate(Vector3.right, leftWheelVel * Mathf.Rad2Deg * Time.deltaTime);

        if (rightWheel != null)
            rightWheel.Rotate(Vector3.right, rightWheelVel * Mathf.Rad2Deg * Time.deltaTime);

        // Apply movement to the robot body (for visualization)
        transform.Translate(Vector3.forward * linearVelocity * Time.deltaTime);
        transform.Rotate(Vector3.up, angularVelocity * Mathf.Rad2Deg * Time.deltaTime);
    }
}
```

### Step 2: Attach Controller to Robot

1. Select your robot GameObject
2. Attach the DifferentialDriveController script
3. Assign the left and right wheel transforms in the inspector
4. Set wheel radius to 0.1 and wheel separation to 0.6

## Lab Exercise 5: Creating a Camera Sensor

### Step 1: Create Camera Sensor Script

Create a new C# script called `CameraSensor.cs`:

```csharp
using UnityEngine;
using Unity.Robotics.ROSTCPConnector;
using Unity.Robotics.ROSTCPConnector.MessageTypes.sensor_msgs;
using System.Collections;
using Unity.Robotics.ROSTCPConnector.ROSGeometry;

public class CameraSensor : MonoBehaviour
{
    [Header("Camera Settings")]
    public Camera sensorCamera;
    public string imageTopic = "/camera/image_raw";
    public int imageWidth = 640;
    public int imageHeight = 480;
    public float publishRate = 30f; // Hz

    private ROSConnection ros;
    private Texture2D texture2D;
    private RenderTexture renderTexture;
    private float publishInterval;
    private float lastPublishTime;

    void Start()
    {
        ros = ROSConnection.GetOrCreateInstance();

        if (sensorCamera == null)
            sensorCamera = GetComponent<Camera>();

        // Create render texture for camera
        renderTexture = new RenderTexture(imageWidth, imageHeight, 24);
        sensorCamera.targetTexture = renderTexture;

        // Create texture for reading pixels
        texture2D = new Texture2D(imageWidth, imageHeight, TextureFormat.RGB24, false);

        publishInterval = 1f / publishRate;
        lastPublishTime = Time.time;
    }

    void Update()
    {
        if (Time.time - lastPublishTime >= publishInterval)
        {
            PublishCameraImage();
            lastPublishTime = Time.time;
        }
    }

    void PublishCameraImage()
    {
        // Set the active render texture
        RenderTexture.active = renderTexture;

        // Read pixels from the render texture
        texture2D.ReadPixels(new Rect(0, 0, imageWidth, imageHeight), 0, 0);
        texture2D.Apply();

        // Convert texture to byte array
        byte[] imageBytes = texture2D.EncodeToPNG();

        // Create ROS image message
        var imageMsg = new ImageMsg
        {
            header = new std_msgs.HeaderMsg
            {
                stamp = new builtin_interfaces.TimeMsg
                {
                    sec = (int)Time.time,
                    nanosec = (uint)((Time.time % 1) * 1e9)
                },
                frame_id = "camera_frame"
            },
            height = (uint)imageHeight,
            width = (uint)imageWidth,
            encoding = "rgb8",
            is_bigendian = 0,
            step = (uint)(imageWidth * 3), // 3 bytes per pixel (RGB)
            data = imageBytes
        };

        // Publish the image
        ros.Publish(imageTopic, imageMsg);
    }

    void OnDisable()
    {
        if (renderTexture != null)
            renderTexture.Release();
    }
}
```

### Step 2: Set Up Camera in Scene

1. Create a new camera in your scene (Right-click → Camera)
2. Position it on your robot (e.g., slightly in front and above)
3. Attach the CameraSensor script to the camera
4. Configure the image width/height and topic name

## Lab Exercise 6: Creating a LiDAR Sensor

### Step 1: Create LiDAR Sensor Script

Create a new C# script called `LidarSensor.cs`:

```csharp
using UnityEngine;
using Unity.Robotics.ROSTCPConnector;
using Unity.Robotics.ROSTCPConnector.MessageTypes.sensor_msgs;
using System.Collections.Generic;

public class LidarSensor : MonoBehaviour
{
    [Header("LiDAR Configuration")]
    [Range(10, 1440)]
    public int rayCount = 360;
    [Range(1, 100)]
    public float maxRange = 10f;
    [Range(1, 30)]
    public float publishRate = 10f; // Hz
    public string scanTopic = "/scan";

    [Header("Angle Settings")]
    [Range(-180f, 180f)]
    public float minAngle = -90f;
    [Range(-180f, 180f)]
    public float maxAngle = 90f;

    private ROSConnection ros;
    private float publishInterval;
    private float lastPublishTime;

    void Start()
    {
        ros = ROSConnection.GetOrCreateInstance();
        publishInterval = 1f / publishRate;
        lastPublishTime = Time.time;

        Debug.Log($"LiDAR configured: {rayCount} rays, {minAngle} to {maxAngle} degrees, max range {maxRange}m");
    }

    void Update()
    {
        if (Time.time - lastPublishTime >= publishInterval)
        {
            SimulateLidarScan();
            lastPublishTime = Time.time;
        }
    }

    void SimulateLidarScan()
    {
        // Calculate angle increment
        float angleIncrement = (maxAngle - minAngle) / rayCount;
        float startAngle = minAngle * Mathf.Deg2Rad;

        // Array to store ranges
        double[] ranges = new double[rayCount];

        // Perform raycasts for each angle
        for (int i = 0; i < rayCount; i++)
        {
            float angle = startAngle + (i * angleIncrement * Mathf.Deg2Rad);

            // Calculate ray direction in world space
            Vector3 direction = new Vector3(
                Mathf.Cos(angle),
                0,
                Mathf.Sin(angle)
            );

            // Transform direction to local space then to world space
            direction = transform.TransformDirection(direction);

            // Perform raycast
            RaycastHit hit;
            if (Physics.Raycast(transform.position, direction, out hit, maxRange))
            {
                ranges[i] = hit.distance;
            }
            else
            {
                ranges[i] = maxRange;
            }
        }

        // Create and publish LaserScan message
        var scanMsg = new LaserScanMsg
        {
            header = new std_msgs.HeaderMsg
            {
                stamp = new builtin_interfaces.TimeMsg
                {
                    sec = (int)Time.time,
                    nanosec = (uint)((Time.time % 1) * 1e9)
                },
                frame_id = "lidar_frame"
            },
            angle_min = minAngle * Mathf.Deg2Rad,
            angle_max = maxAngle * Mathf.Deg2Rad,
            angle_increment = angleIncrement * Mathf.Deg2Rad,
            time_increment = 0,
            scan_time = 1.0f / publishRate,
            range_min = 0.1,
            range_max = maxRange,
            ranges = ranges
        };

        ros.Publish(scanTopic, scanMsg);
    }
}
```

### Step 2: Add LiDAR to Robot

1. Create an empty GameObject as a child of your robot
2. Name it "LiDAR" and position it appropriately
3. Attach the LidarSensor script to it
4. Configure the parameters (ray count, range, etc.)

## Lab Exercise 7: Creating a Scene with Environment

### Step 1: Create a Simple Environment

1. Create a plane for the ground (Scale: 10x10)
2. Add some simple obstacles (cubes, spheres, cylinders)
3. Position them to create a simple maze or obstacle course
4. Add lighting (Directional Light)

### Step 2: Create Environment Materials

Create simple materials for different objects:
1. Create new Material (Right-click in Assets → Create → Material)
2. Name it "GroundMaterial", set color to light gray
3. Create "ObstacleMaterial", set color to red
4. Apply materials to your environment objects

## Running the Unity Simulation

### Step 1: Start ROS Bridge

Before running Unity, you need a ROS bridge to connect to:

```bash
# Terminal 1: Start ROS core
source /opt/ros/humble/setup.bash
ros2 daemon start

# Terminal 2: Start the ROS TCP bridge (if using the one from Unity)
# You can create a simple ROS node to echo messages for testing
```

### Step 2: Test the Simulation

1. In Unity, click the Play button
2. The robot should now be connected to ROS
3. You can send commands via ROS topics to control the robot
4. The camera and LiDAR should publish sensor data

### Step 3: Send Commands from ROS

In a terminal, you can send commands to test:

```bash
# Send a velocity command to move the robot
source /opt/ros/humble/setup.bash
ros2 topic pub /cmd_vel geometry_msgs/Twist '{linear: {x: 0.5}, angular: {z: 0.2}}'
```

## Lab Exercise 8: Creating a Control Node in ROS

### Step 1: Create a Control Script

Create a Python script to control the Unity robot:

```python
#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist
from sensor_msgs.msg import LaserScan, Image
import numpy as np

class UnityRobotController(Node):
    def __init__(self):
        super().__init__('unity_robot_controller')

        # Publisher for velocity commands
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Subscriber for LiDAR data
        self.scan_sub = self.create_subscription(
            LaserScan, '/scan', self.scan_callback, 10
        )

        # Subscriber for camera data
        self.image_sub = self.create_subscription(
            Image, '/camera/image_raw', self.image_callback, 10
        )

        # Timer for control loop
        self.timer = self.create_timer(0.1, self.control_loop)

        # Robot state
        self.scan_data = None
        self.obstacle_detected = False

        self.get_logger().info('Unity Robot Controller initialized')

    def scan_callback(self, msg):
        self.scan_data = msg
        # Check for obstacles in front of the robot (simplified)
        if len(msg.ranges) > 0:
            front_idx = len(msg.ranges) // 2
            front_range = msg.ranges[front_idx]
            self.obstacle_detected = front_range < 1.0  # 1 meter threshold

    def image_callback(self, msg):
        # Process image data (for future implementation)
        self.get_logger().info(f'Received image: {msg.width}x{msg.height}')

    def control_loop(self):
        cmd_vel = Twist()

        if self.obstacle_detected:
            # Stop and turn if obstacle detected
            cmd_vel.linear.x = 0.0
            cmd_vel.angular.z = 0.5  # Turn right
            self.get_logger().info('Obstacle detected! Turning...')
        else:
            # Move forward if no obstacle
            cmd_vel.linear.x = 0.5  # Forward speed
            cmd_vel.angular.z = 0.0  # No turning

        self.cmd_vel_pub.publish(cmd_vel)

        if self.scan_data:
            front_idx = len(self.scan_data.ranges) // 2
            front_dist = self.scan_data.ranges[front_idx] if self.scan_data.ranges else float('inf')
            self.get_logger().info(f'Distance: {front_dist:.2f}m, Cmd: [{cmd_vel.linear.x:.2f}, {cmd_vel.angular.z:.2f}]')

def main(args=None):
    rclpy.init(args=args)
    controller = UnityRobotController()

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

## Verification Steps

1. Verify that the Unity robot connects to ROS successfully
2. Check that sensor data (camera, LiDAR) is being published
3. Confirm that velocity commands move the robot in Unity
4. Test obstacle avoidance behavior
5. Verify that TF frames are properly published

## Expected Outcome

After completing this lab, you should be able to:

- Set up a Unity project with robotics packages
- Import robot models from URDF
- Create differential drive controllers
- Implement camera and LiDAR sensors
- Establish ROS communication in Unity
- Control Unity robots from ROS nodes

## Troubleshooting Tips

- Make sure the ROS TCP Connector IP and port match your ROS bridge
- Check that Unity and ROS are on the same network
- Verify that all required packages are installed
- Check Unity console for errors during simulation
- Ensure proper frame names and topic names match between Unity and ROS

## Next Steps

In the next lab, you'll learn to create more complex environments and implement advanced sensor fusion techniques in Unity.