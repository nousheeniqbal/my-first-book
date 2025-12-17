# Data Model: Physical AI & Humanoid Robotics Book

## Book Module
- **name**: String (required) - Module name (e.g., "ROS 2 – Robotic Nervous System")
- **description**: String (required) - Module description and learning objectives
- **chapters**: List<Chapter> (required) - List of chapters in the module (2-3 items)
- **duration**: Integer (required) - Estimated duration in weeks (typically 3-4)
- **prerequisites**: List<String> - Prerequisites for this module
- **learning_outcomes**: List<String> - What students will learn by completing this module

## Book Chapter
- **title**: String (required) - Chapter title
- **module_id**: String (required) - Reference to parent module
- **content**: String (required) - Theoretical content in Markdown format
- **lab_exercises**: List<LabExercise> (required) - Hands-on lab exercises for this chapter
- **duration**: Integer (required) - Estimated duration in hours
- **objectives**: List<String> - Learning objectives for this chapter

## Lab Exercise
- **title**: String (required) - Exercise title
- **description**: String (required) - Exercise description and goals
- **instructions**: String (required) - Step-by-step instructions
- **prerequisites**: List<String> - Software/hardware requirements
- **expected_outcome**: String (required) - What the student should achieve
- **difficulty**: Enum ("beginner", "intermediate", "advanced") (required)
- **estimated_time**: Integer (required) - Time to complete in minutes

## Capstone Project
- **title**: String (required) - Project title
- **description**: String (required) - Project description and requirements
- **components**: List<String> - Required components (voice, vision, planning, motion)
- **instructions**: String (required) - Step-by-step implementation guide
- **evaluation_criteria**: List<String> - How the project will be evaluated
- **duration**: Integer (required) - Estimated duration in weeks (typically 2-3)

## Simulation Environment
- **name**: String (required) - Environment name (e.g., "Gazebo", "Unity")
- **description**: String (required) - Purpose and use cases
- **setup_guide**: String (required) - Installation and configuration instructions
- **requirements**: SystemRequirements (required) - Hardware and software requirements
- **tutorials**: List<String> - Available tutorials and examples

## System Requirements
- **os**: List<String> - Supported operating systems
- **gpu**: String (required) - GPU requirements (minimum 8GB VRAM)
- **memory**: String (required) - RAM requirements
- **storage**: String (required) - Storage requirements
- **additional_software**: List<String> - Additional software requirements

## Student Profile
- **prerequisites**: Prerequisites (required) - Required knowledge level
- **background**: Enum ("AI", "Robotics", "Software Engineering") (required)
- **skill_level**: Enum ("intermediate", "advanced") (required)

## Prerequisites
- **python_level**: String (required) - Python knowledge level (e.g., "intermediate with classes and modules")
- **ai_level**: String (required) - AI/ML knowledge level (e.g., "basic ML concepts")
- **linux_level**: String (required) - Linux knowledge level (e.g., "command-line proficiency")