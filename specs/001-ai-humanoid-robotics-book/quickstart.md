# Quickstart Guide: Physical AI & Humanoid Robotics Book

## Prerequisites

Before starting with this book, ensure you have the following knowledge and tools:

### Knowledge Prerequisites
- **Python**: Intermediate level (classes, modules, object-oriented programming)
- **AI/ML**: Basic understanding of machine learning concepts
- **Linux**: Command-line proficiency (navigation, file operations, package management)

### System Requirements
- **Operating System**: Ubuntu 20.04/22.04, Windows with WSL2, or macOS
- **GPU**: Minimum 8GB VRAM, CUDA/OpenCL compatible
- **Memory**: 16GB RAM recommended
- **Storage**: 50GB free space for simulation environments
- **Additional Software**: Git, Python 3.11+, Node.js 18+

## Setup Process

### 1. Clone the Repository
```bash
git clone [repository-url]
cd [repository-name]
```

### 2. Install Docusaurus (for book access)
```bash
npm install
```

### 3. Install ROS 2 Environment
```bash
# Follow OS-specific installation guide for ROS 2 Humble Hawksbill
# Ubuntu: https://docs.ros.org/en/humble/Installation/Ubuntu-Install-Debians.html
# Windows: https://docs.ros.org/en/humble/Installation/Windows.html
# macOS: https://docs.ros.org/en/humble/Installation/macOS.html
```

### 4. Install Simulation Environments
```bash
# Install Gazebo (comes with ROS 2 installation)
# Install Unity (personal edition for educational use)
```

### 5. Install Open-Source AI Frameworks
```bash
pip install torch torchvision tensorflow numpy scikit-learn
```

## Running the Book Locally

### 1. Start Docusaurus Server
```bash
npm start
```
This will launch the book at `http://localhost:3000`

### 2. Access Module Content
The book is organized into 4 modules:
- Module 1: ROS 2 – Robotic Nervous System
- Module 2: Digital Twins – Gazebo & Unity
- Module 3: AI Robot Brain – Open-Source Frameworks
- Module 4: Vision-Language-Action Systems
- Capstone: Autonomous Humanoid Robot

## Running Lab Exercises

### 1. Navigate to Lab Directory
```bash
cd simulation-environments/
```

### 2. Run ROS 2 Examples
```bash
cd ros2-examples/python
python3 [example-file].py
```

### 3. Launch Simulation Environments
```bash
# Launch Gazebo simulation
ros2 launch [package] [launch-file].py

# Unity scenes are located in unity-scenes/ directory
```

## Module-Specific Setup

### Module 1: ROS 2 – Robotic Nervous System
- Ensure ROS 2 is properly installed and sourced
- Run `ros2 topic list` to verify installation
- Follow the setup guide in `simulation-environments/ros2-examples/setup-guide.md`

### Module 2: Digital Twins – Gazebo & Unity
- Verify Gazebo is installed and accessible
- For Unity: Download and install Unity Hub, then install Unity 2022.3 LTS
- Follow platform-specific guides in `simulation-environments/setup-guides/`

### Module 3: AI Robot Brain – Open-Source Frameworks
- Ensure Python AI libraries are installed
- Verify GPU compatibility with CUDA if using GPU acceleration
- Test with `python -c "import torch; print(torch.cuda.is_available())"`

### Module 4: Vision-Language-Action Systems
- Install additional vision and language processing libraries
- Ensure camera and audio input/output capabilities
- Verify GPU acceleration for deep learning models

## Troubleshooting

### Common Issues
1. **ROS 2 not found**: Ensure ROS 2 environment is sourced
   ```bash
   source /opt/ros/humble/setup.bash  # Adjust for your ROS 2 version
   ```

2. **GPU not detected**: Check CUDA installation and compatibility
   ```bash
   nvidia-smi
   ```

3. **Docusaurus build errors**: Clear cache and reinstall
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   npm start
   ```

### Getting Help
- Check the FAQ section in the book
- Review the troubleshooting guide in `docs/troubleshooting.md`
- Join the community Discord (link in the book introduction)

## Next Steps
1. Start with Module 1: ROS 2 – Robotic Nervous System
2. Complete the theoretical content and hands-on labs
3. Progress through each module sequentially
4. Complete the capstone project integrating all concepts