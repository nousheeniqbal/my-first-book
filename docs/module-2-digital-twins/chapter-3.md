---
sidebar_position: 9
---

# Chapter 3: Unity for Robotics Visualization

## Concept Overview

Unity is a powerful 3D development platform that has gained significant traction in robotics for creating interactive visualizations, human-robot interfaces, and advanced simulation environments. Unlike Gazebo which focuses on physics-based simulation, Unity excels at creating visually rich, interactive environments that can be used for robot teleoperation, visualization, and human-robot interaction studies.

### Key Unity Robotics Concepts

1. **ROS# Integration**: Unity package that enables communication with ROS 2
2. **Robot Visualization**: Creating realistic 3D models of robots and environments
3. **Human-Robot Interaction**: Developing intuitive interfaces for robot control
4. **Simulation Environments**: Building complex, interactive worlds
5. **Teleoperation Interfaces**: Creating controls for remote robot operation

### Unity-Ros2 Integration Architecture

Unity communicates with ROS 2 through TCP/IP networking, typically using the ROS# (RosSharp) package or custom TCP implementations:

```
┌─────────────────┐    TCP/IP    ┌─────────────────┐
│    Unity      │ ────────────▶ │   ROS 2 Nodes   │
│   Interface   │               │                 │
│               │               │ ┌─────────────┐ │
│ ┌───────────┐ │               │ │ Navigation  │ │
│ │ Robot     │ │               │ │ (move_base) │ │
│ │ Control   │ │               │ └─────────────┘ │
│ │ Interface │ │               │ ┌─────────────┐ │
│ └───────────┘ │               │ │ Perception  │ │
│               │               │ │ (object    │ │
│ ┌───────────┐ │               │ │ detection)  │ │
│ │ Scene     │ │               │ └─────────────┘ │
│ │ Manager   │ │               │ ┌─────────────┐ │
│ └───────────┘ │               │ │ Control     │ │
└─────────────────┘               │ │ (joint     │ │
         │                        │ │ position) │ │
         │ ROS# Messages          │ └─────────────┘ │
         ▼                        └─────────────────┘
┌─────────────────┐
│   RosBridge     │
│   (TCP Server)  │
└─────────────────┘
```

## Code Snippets

### Unity Robot Controller Script (C#)

```csharp
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using RosSharp.RosBridgeClient;
using RosSharp.Messages.Geometry;
using RosSharp.Messages.Sensor;

public class UnityRobotController : MonoBehaviour
{
    private RosSocket rosSocket;
    private string robotName = "unity_robot";

    [Header("Robot Configuration")]
    public Transform robotBase;
    public Transform[] joints;
    public float[] jointPositions;

    [Header("Sensors")]
    public Camera cameraSensor;
    public GameObject lidarSensor;

    // ROS topics
    private string jointStateTopic = "/joint_states";
    private string cmdVelTopic = "/cmd_vel";
    private string cameraTopic = "/unity_camera/image_raw";

    void Start()
    {
        // Initialize ROS connection
        InitializeRosConnection();

        // Subscribe to ROS topics
        SubscribeToTopics();

        // Initialize joint positions
        jointPositions = new float[joints.Length];
    }

    private void InitializeRosConnection()
    {
        // Create ROS socket (adjust IP and port as needed)
        RosBridgeClient.Protocols.WebSocketNetProtocol protocol =
            new RosBridgeClient.Protocols.WebSocketNetProtocol("ws://localhost:9090");

        rosSocket = new RosSocket(protocol);
        Debug.Log("ROS connection initialized");
    }

    private void SubscribeToTopics()
    {
        // Subscribe to joint states
        rosSocket.Subscribe<JointState>(jointStateTopic, JointStateCallback);

        // Subscribe to velocity commands
        rosSocket.Subscribe<Twist>(cmdVelTopic, VelocityCallback);
    }

    private void JointStateCallback(JointState jointState)
    {
        // Update joint positions based on ROS messages
        for (int i = 0; i < Mathf.Min(jointState.name.Count, jointState.position.Count); i++)
        {
            // Find matching joint in Unity
            for (int j = 0; j < joints.Length; j++)
            {
                if (jointState.name[i] == joints[j].name)
                {
                    jointPositions[j] = (float)jointState.position[i];
                    UpdateJoint(joints[j], jointPositions[j]);
                    break;
                }
            }
        }
    }

    private void VelocityCallback(Twist twist)
    {
        // Apply velocity commands to robot base
        Vector3 linear = new Vector3(
            (float)twist.linear.x,
            (float)twist.linear.y,
            (float)twist.linear.z
        );

        Vector3 angular = new Vector3(
            (float)twist.angular.x,
            (float)twist.angular.y,
            (float)twist.angular.z
        );

        // Apply movement to robot base
        robotBase.Translate(linear * Time.deltaTime);
        robotBase.Rotate(angular * Mathf.Rad2Deg * Time.deltaTime);
    }

    private void UpdateJoint(Transform joint, float angle)
    {
        // Update joint rotation based on position
        joint.localRotation = Quaternion.Euler(0, angle * Mathf.Rad2Deg, 0);
    }

    void Update()
    {
        // Publish camera data periodically
        if (Time.time % 2.0f < Time.deltaTime) // Every 2 seconds
        {
            PublishCameraData();
        }
    }

    private void PublishCameraData()
    {
        if (cameraSensor != null)
        {
            // Capture image from camera and publish
            RenderTexture currentRT = RenderTexture.active;
            RenderTexture.active = cameraSensor.targetTexture;
            cameraSensor.Render();

            Texture2D image = new Texture2D(cameraSensor.targetTexture.width,
                                          cameraSensor.targetTexture.height);
            image.ReadPixels(new Rect(0, 0, cameraSensor.targetTexture.width,
                                    cameraSensor.targetTexture.height), 0, 0);
            image.Apply();

            // Convert to ROS image message and publish
            ImageMessage rosImage = new ImageMessage();
            rosImage.header.frame_id = "camera_link";
            rosImage.header.stamp = new TimeMessage();
            rosImage.height = (uint)image.height;
            rosImage.width = (uint)image.width;
            rosImage.encoding = "rgb8";
            rosImage.is_bigendian = 0;
            rosImage.step = (uint)(image.width * 3); // 3 bytes per pixel (RGB)

            // Convert texture to bytes
            byte[] imageData = image.EncodeToPNG();
            rosImage.data = imageData;

            rosSocket.Publish(cameraTopic, rosImage);
            RenderTexture.active = currentRT;
            Destroy(image);
        }
    }

    void OnDestroy()
    {
        if (rosSocket != null)
        {
            rosSocket.Close();
        }
    }
}
```

### Unity Scene Manager Script (C#)

```csharp
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using RosSharp.RosBridgeClient;
using RosSharp.Messages.Geometry;
using RosSharp.Messages.Std;

public class UnitySceneManager : MonoBehaviour
{
    [Header("UI Elements")]
    public Button connectButton;
    public Button resetButton;
    public Text connectionStatus;
    public Slider linearVelocitySlider;
    public Slider angularVelocitySlider;

    [Header("Robot Control")]
    public GameObject robot;
    public Camera mainCamera;

    private RosSocket rosSocket;
    private bool isConnected = false;

    void Start()
    {
        // Setup UI event listeners
        connectButton.onClick.AddListener(ToggleConnection);
        resetButton.onClick.AddListener(ResetScene);
        linearVelocitySlider.onValueChanged.AddListener(OnLinearVelocityChanged);
        angularVelocitySlider.onValueChanged.AddListener(OnAngularVelocityChanged);

        // Initialize UI
        UpdateConnectionUI();
    }

    public void ToggleConnection()
    {
        if (!isConnected)
        {
            ConnectToRos();
        }
        else
        {
            DisconnectFromRos();
        }
    }

    private void ConnectToRos()
    {
        try
        {
            RosBridgeClient.Protocols.WebSocketNetProtocol protocol =
                new RosBridgeClient.Protocols.WebSocketNetProtocol("ws://localhost:9090");

            rosSocket = new RosSocket(protocol);

            rosSocket.OnConnected += (sender, s) => {
                isConnected = true;
                UpdateConnectionUI();
                Debug.Log("Connected to ROS bridge");
            };

            rosSocket.OnClosed += (sender, s) => {
                isConnected = false;
                UpdateConnectionUI();
                Debug.Log("Disconnected from ROS bridge");
            };

            connectionStatus.text = "Connecting...";
        }
        catch (System.Exception e)
        {
            Debug.LogError($"Failed to connect to ROS: {e.Message}");
        }
    }

    private void DisconnectFromRos()
    {
        if (rosSocket != null)
        {
            rosSocket.Close();
            rosSocket = null;
            isConnected = false;
            UpdateConnectionUI();
        }
    }

    private void UpdateConnectionUI()
    {
        if (isConnected)
        {
            connectionStatus.text = "Connected to ROS";
            connectionStatus.color = Color.green;
            connectButton.GetComponentInChildren<Text>().text = "Disconnect";
        }
        else
        {
            connectionStatus.text = "Disconnected";
            connectionStatus.color = Color.red;
            connectButton.GetComponentInChildren<Text>().text = "Connect";
        }
    }

    public void OnLinearVelocityChanged(float value)
    {
        if (isConnected)
        {
            // Publish velocity command
            Twist twist = new Twist();
            twist.linear = new Vector3Msg(value, 0, 0);
            twist.angular = new Vector3Msg(0, 0, 0);

            rosSocket.Publish("/cmd_vel", twist);
        }
    }

    public void OnAngularVelocityChanged(float value)
    {
        if (isConnected)
        {
            // Publish velocity command
            Twist twist = new Twist();
            twist.linear = new Vector3Msg(0, 0, 0);
            twist.angular = new Vector3Msg(0, 0, value);

            rosSocket.Publish("/cmd_vel", twist);
        }
    }

    public void ResetScene()
    {
        // Reset robot position
        if (robot != null)
        {
            robot.transform.position = Vector3.zero;
            robot.transform.rotation = Quaternion.identity;
        }

        // Reset sliders
        linearVelocitySlider.value = 0;
        angularVelocitySlider.value = 0;
    }

    void OnDestroy()
    {
        DisconnectFromRos();
    }
}
```

### Simple ROS Bridge Server Script

```python
#!/usr/bin/env python3
"""
Simple ROS Bridge server for Unity communication
"""
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist, Vector3
from sensor_msgs.msg import JointState
from std_msgs.msg import Header
import math
import time

class UnityBridgeNode(Node):
    def __init__(self):
        super().__init__('unity_bridge_node')

        # Publisher for Unity visualization
        self.unity_cmd_pub = self.create_publisher(Twist, '/unity_cmd_vel', 10)

        # Subscriber for robot state
        self.robot_cmd_sub = self.create_subscription(
            Twist,
            '/cmd_vel',
            self.robot_cmd_callback,
            10
        )

        # Publisher for joint states (for Unity visualization)
        self.joint_state_pub = self.create_publisher(JointState, '/joint_states', 10)

        # Timer for publishing joint states
        self.joint_timer = self.create_timer(0.1, self.publish_joint_states)

        # Joint position tracking
        self.joint_positions = [0.0, 0.0, 0.0]  # Example: 3 joints
        self.time = 0.0

        self.get_logger().info('Unity Bridge Node initialized')

    def robot_cmd_callback(self, msg):
        # Forward robot commands to Unity
        self.unity_cmd_pub.publish(msg)
        self.get_logger().info(f'Forwarded cmd_vel to Unity: linear={msg.linear.x}, angular={msg.angular.z}')

    def publish_joint_states(self):
        # Create and publish joint state message
        msg = JointState()
        msg.name = ['joint1', 'joint2', 'joint3']  # Example joint names

        # Update joint positions with oscillating values for demo
        self.time += 0.1
        self.joint_positions[0] = 0.5 * math.sin(self.time)
        self.joint_positions[1] = 0.3 * math.sin(self.time * 0.7)
        self.joint_positions[2] = 0.4 * math.sin(self.time * 1.3)

        msg.position = self.joint_positions
        msg.velocity = [0.0] * len(self.joint_positions)
        msg.effort = [0.0] * len(self.joint_positions)

        msg.header.stamp = self.get_clock().now().to_msg()
        msg.header.frame_id = 'base_link'

        self.joint_state_pub.publish(msg)

def main(args=None):
    rclpy.init(args=args)
    bridge_node = UnityBridgeNode()

    try:
        rclpy.spin(bridge_node)
    except KeyboardInterrupt:
        pass
    finally:
        bridge_node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
```

## Lab Instructions

### Lab 2.3.1: Setting up Unity with ROS Integration

#### Objective
Install Unity, set up ROS# integration, and create a basic robot visualization scene.

#### Prerequisites
- Unity Hub and Unity 2022.3 LTS installed
- ROS 2 Humble Hawksbill installed
- Completed previous chapters

#### Steps

1. **Install Unity ROS# Package**
   - Open Unity Hub and create a new 3D project
   - In Unity, go to Window > Package Manager
   - Click the + button and select "Add package from git URL..."
   - Add: `https://github.com/siemens/ros-sharp.git`
   - Install the RosBridgeClient and Unity3D packages

2. **Set up RosBridge Server**
   ```bash
   # Install rosbridge_suite
   sudo apt install ros-humble-rosbridge-suite
   ```

3. **Start RosBridge Server**
   ```bash
   # Terminal 1: Start the bridge server
   ros2 launch rosbridge_server rosbridge_websocket_launch.xml
   ```

4. **Create Unity Robot Model**
   - Create a simple humanoid robot using Unity primitives (cubes for body parts)
   - Add joints using Unity's Configurable Joint component
   - Set up a basic hierarchy: Robot (parent) -> Body -> Head, Arms, Legs

5. **Add Robot Controller Script**
   - Create a new C# script named "UnityRobotController"
   - Copy the Unity Robot Controller Script from the code snippet above
   - Attach the script to your robot's root GameObject
   - Assign the robot parts to the appropriate fields in the inspector

6. **Test Basic Connection**
   - Build and run the Unity scene
   - Check that the connection to ROS bridge is established
   - Verify that Unity can receive and display robot state

#### Expected Results
- Unity scene with a basic humanoid robot model
- Connection established with ROS bridge server
- Robot responds to basic commands from ROS

### Lab 2.3.2: Creating Unity Interaction Demo

#### Objective
Create an interactive Unity demo that allows teleoperation of a simulated robot.

#### Steps

1. **Create UI for Robot Control**
   - Create a Canvas with UI elements:
     - Connect/Disconnect button
     - Linear velocity slider
     - Angular velocity slider
     - Connection status text
   - Add the Unity Scene Manager script to control these elements

2. **Implement Teleoperation Interface**
   - Use the Unity Scene Manager script from the code snippets
   - Connect UI elements to appropriate functions
   - Implement velocity control via sliders

3. **Test Teleoperation**
   ```bash
   # Terminal 1: Start Gazebo simulation with a simple robot
   ros2 launch gazebo_simulation gazebo_simulation.launch.py

   # Terminal 2: Start RosBridge server
   ros2 launch rosbridge_server rosbridge_websocket_launch.xml

   # Terminal 3: Start the bridge node
   ros2 run unity_bridge unity_bridge_node
   ```

4. **Run Unity Scene**
   - Start your Unity scene with the teleoperation interface
   - Connect to the ROS bridge
   - Use sliders to control the robot in Gazebo simulation

5. **Add Camera Integration**
   - Add a camera to your Unity robot model
   - Configure it to publish images to ROS
   - Test that camera images are properly transmitted to ROS

#### Expected Results
- Interactive Unity interface for robot teleoperation
- Real-time control of simulated robot in Gazebo
- Bidirectional communication between Unity and ROS
- Camera feed visualization from Unity robot

## Key Takeaways

- Unity provides rich visualization and interaction capabilities for robotics
- ROS# enables seamless communication between Unity and ROS 2
- Unity excels at creating intuitive human-robot interfaces
- Unity is ideal for teleoperation and human-robot interaction studies
- Unity can complement Gazebo by providing visual-rich interfaces
- Proper scene setup and component configuration is essential for Unity-ROS integration

With this foundation in both Gazebo and Unity, you now have a comprehensive toolkit for simulation and visualization in robotics. In the next module, we'll explore AI frameworks for implementing intelligent robot behaviors.