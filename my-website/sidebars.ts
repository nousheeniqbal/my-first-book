import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

/**
 * Creating a sidebar enables you to:
 - create an ordered group of docs
 - render a sidebar for each doc of that group
 - provide next/previous navigation

 The sidebars can be generated from the filesystem, or explicitly defined here.

 Create as many sidebars as you want.
 */
const sidebars: SidebarsConfig = {
  // Manual sidebar for the textbook
  textbookSidebar: [
    'intro',
    {
      type: 'category',
      label: 'Module 1: ROS 2 – Robotic Nervous System',
      items: [
        'module-1-ros2/index',
        'module-1-ros2/chapter-1',
        'module-1-ros2/chapter-2',
        'module-1-ros2/chapter-3',
        {
          type: 'category',
          label: 'Lab Exercises',
          items: [
            'module-1-ros2/lab-exercises/lab-1-rclpy-basics',
            'module-1-ros2/lab-exercises/lab-2-ros2-communication',
            'module-1-ros2/lab-exercises/humanoid-urdf-tutorial'
          ]
        }
      ]
    },
    {
      type: 'category',
      label: 'Module 2: Digital Twins – Gazebo & Unity',
      items: [
        'module-2-digital-twins/index',
        'module-2-digital-twins/chapter-1',
        'module-2-digital-twins/chapter-2',
        'module-2-digital-twins/chapter-3',
        {
          type: 'category',
          label: 'Lab Exercises',
          items: [
            'module-2-digital-twins/lab-exercises/lab-1-gazebo-basics',
            'module-2-digital-twins/lab-exercises/lab-2-unity-basics'
          ]
        }
      ]
    },
    {
      type: 'category',
      label: 'Module 3: AI Robot Brain – Open-Source Frameworks',
      items: [
        'module-3-ai-brain/index',
        'module-3-ai-brain/chapter-1',
        'module-3-ai-brain/chapter-2',
        'module-3-ai-brain/chapter-3',
        {
          type: 'category',
          label: 'Lab Exercises',
          items: [
            'module-3-ai-brain/lab-exercises/lab-1-ai-frameworks-setup',
            'module-3-ai-brain/lab-exercises/lab-2-vslam-implementation'
          ]
        }
      ]
    },
    {
      type: 'category',
      label: 'Module 4: Vision-Language-Action Systems',
      items: [
        'module-4-vla-systems/index',
        'module-4-vla-systems/chapter-1',
        'module-4-vla-systems/chapter-2',
        'module-4-vla-systems/chapter-3',
        {
          type: 'category',
          label: 'Lab Exercises',
          items: [
            'module-4-vla-systems/lab-exercises/lab-1-whisper-integration',
            'module-4-vla-systems/lab-exercises/lab-2-llm-planning'
          ]
        }
      ]
    },
    {
      type: 'category',
      label: 'Capstone: Autonomous Humanoid Robot',
      items: [
        'capstone-project/index',
        'capstone-project/project-requirements',
        'capstone-project/implementation-guide',
        'capstone-project/integration-tutorial',
        'capstone-project/evaluation-criteria'
      ]
    }
  ]
};

export default sidebars;
