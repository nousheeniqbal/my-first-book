# Physical AI & Humanoid Robotics: From Digital Brains to Embodied Intelligence

This repository contains the complete educational resource for the "Physical AI & Humanoid Robotics: From Digital Brains to Embodied Intelligence" book. The book is built using Docusaurus and deployed on GitHub Pages, providing a comprehensive learning experience for advanced AI, Robotics, and Software Engineering students.

## Table of Contents

1. [Introduction](docs/intro.md)
2. Module 1: [ROS 2 – Robotic Nervous System](docs/module-1-ros2/index.md)
   - [Chapter 1: ROS 2 Architecture Fundamentals](docs/module-1-ros2/chapter-1.md)
   - [Chapter 2: Node Development and Communication](docs/module-1-ros2/chapter-2.md)
   - [Chapter 3: URDF and Robot Modeling](docs/module-1-ros2/chapter-3.md)
3. Module 2: [Digital Twins – Gazebo & Unity](docs/module-2-digital-twins/index.md)
   - [Chapter 1: Gazebo Simulation Fundamentals](docs/module-2-digital-twins/chapter-1.md)
   - [Chapter 2: Sensor Integration in Simulation](docs/module-2-digital-twins/chapter-2.md)
   - [Chapter 3: Unity for Robotics Visualization](docs/module-2-digital-twins/chapter-3.md)
4. Module 3: [AI Robot Brain – Open-Source Frameworks](docs/module-3-ai-brain/index.md)
   - [Chapter 1: AI Frameworks for Robotics](docs/module-3-ai-brain/chapter-1.md)
   - [Chapter 2: VSLAM and Perception Systems](docs/module-3-ai-brain/chapter-2.md)
   - [Chapter 3: Navigation and Decision Making](docs/module-3-ai-brain/chapter-3.md)
5. Module 4: [Vision-Language-Action Systems](docs/module-4-vla-systems/index.md)
   - [Chapter 1: Voice Processing and Language Understanding](docs/module-4-vla-systems/chapter-1.md)
   - [Chapter 2: LLM-Based Task Planning](docs/module-4-vla-systems/chapter-2.md)
   - [Chapter 3: Action Execution and Integration](docs/module-4-vla-systems/chapter-3.md)
6. [Capstone Project: Autonomous Humanoid Robot](docs/capstone-project/index.md)

## Features

- Comprehensive coverage of humanoid robotics using modern AI systems
- Simulation-first approach with Gazebo and Unity
- Integration of ROS 2, AI frameworks, and Vision-Language-Action systems
- Hands-on labs and exercises for practical learning
- Academic quarter-aligned structure (10-12 week pacing)
- Open-source tools and frameworks throughout

## Prerequisites

- Python 3.8+ with pip
- ROS 2 Humble Hawksbill
- Gazebo Garden/Fortress
- Unity 2022.3 LTS
- Node.js 18+ for Docusaurus
- Basic understanding of linear algebra and calculus

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/my-first-book.git
   cd my-first-book
   ```

2. Install Docusaurus dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Open your browser to http://localhost:3000 to view the book

## Development

This project uses Docusaurus for documentation and ROS 2 for robotics implementation. The structure includes:

- `docs/` - Contains all book content in Markdown format
- `simulation-environments/` - Gazebo and Unity simulation configurations
- `src/` - Example code and implementation files
- `.github/workflows/` - GitHub Actions for automated deployment

## Deployment

The book is automatically deployed to GitHub Pages when changes are pushed to the master branch. The deployment workflow is defined in `.github/workflows/deploy-book.yml`.

## Contributing

This educational resource is designed for academic use. Contributions are welcome, especially for improving clarity, fixing errors, or adding additional examples and exercises.

## License

This project is licensed under the Apache License 2.0 - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

This book was created as part of the Physical AI & Humanoid Robotics educational initiative, designed to bridge the gap between AI theory and real-world robotics applications.