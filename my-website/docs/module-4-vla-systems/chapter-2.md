---
sidebar_position: 3
---

# Chapter 2: Language Processing - Understanding Human Commands

## Introduction to Language Processing in Robotics

Natural Language Processing (NLP) enables robots to understand and respond to human commands, making them more intuitive and accessible. In Vision-Language-Action (VLA) systems, language processing serves as the bridge between human intentions and robot actions, allowing for complex, context-aware interactions.

### The Role of Language in Robotics

Language processing in robotics encompasses several key capabilities:

- **Command Understanding**: Interpreting natural language instructions
- **Dialogue Management**: Maintaining conversations with users
- **Context Awareness**: Understanding commands in environmental context
- **Intent Recognition**: Determining what the user wants the robot to do
- **Feedback Generation**: Providing natural language responses to users

### Language Processing Architecture

A typical language processing system for robotics includes:

1. **Speech Recognition**: Converting speech to text
2. **Natural Language Understanding**: Interpreting text commands
3. **Context Integration**: Combining language with visual and environmental context
4. **Action Planning**: Converting language understanding to executable actions
5. **Response Generation**: Providing feedback to users
6. **Speech Synthesis**: Converting text responses to speech

## Speech Recognition Systems

### Overview of Speech Recognition

Speech recognition converts spoken language to text, enabling voice-based interaction with robots. Modern systems use deep learning models trained on large datasets to achieve high accuracy.

### Basic Speech Recognition Implementation

```python
import speech_recognition as sr
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Twist

class SpeechRecognitionNode(Node):
    def __init__(self):
        super().__init__('speech_recognition_node')

        # Initialize speech recognizer
        self.recognizer = sr.Recognizer()
        self.microphone = sr.Microphone()

        # Adjust for ambient noise
        with self.microphone as source:
            self.recognizer.adjust_for_ambient_noise(source)

        # ROS 2 interfaces
        self.command_pub = self.create_publisher(String, '/voice_command', 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)

        # Start speech recognition timer
        self.speech_timer = self.create_timer(1.0, self.listen_for_speech)

        self.get_logger().info('Speech Recognition Node initialized')

    def listen_for_speech(self):
        """Listen for speech and convert to text"""
        try:
            with self.microphone as source:
                self.get_logger().info('Listening...')
                audio = self.recognizer.listen(source, timeout=2, phrase_time_limit=5)

            # Recognize speech using Google Web Speech API
            text = self.recognizer.recognize_google(audio)
            self.get_logger().info(f'Recognized: {text}')

            # Publish recognized text
            command_msg = String()
            command_msg.data = text
            self.command_pub.publish(command_msg)

            # Process the command
            self.process_command(text)

        except sr.WaitTimeoutError:
            pass  # No speech detected, continue
        except sr.UnknownValueError:
            self.get_logger().info('Could not understand audio')
        except sr.RequestError as e:
            self.get_logger().error(f'Error with speech recognition service: {e}')
        except Exception as e:
            self.get_logger().error(f'Error in speech recognition: {e}')

    def process_command(self, text):
        """Process recognized speech command"""
        # Convert to lowercase for easier processing
        text_lower = text.lower()

        # Simple command mapping
        cmd_vel = Twist()

        if 'forward' in text_lower or 'go' in text_lower:
            cmd_vel.linear.x = 0.3
            self.get_logger().info('Moving forward')
        elif 'backward' in text_lower or 'back' in text_lower:
            cmd_vel.linear.x = -0.3
            self.get_logger().info('Moving backward')
        elif 'left' in text_lower:
            cmd_vel.angular.z = 0.5
            self.get_logger().info('Turning left')
        elif 'right' in text_lower:
            cmd_vel.angular.z = -0.5
            self.get_logger().info('Turning right')
        elif 'stop' in text_lower:
            # Already zero, just log
            self.get_logger().info('Stopping')
        else:
            self.get_logger().info(f'Unknown command: {text}')
            return

        self.cmd_vel_pub.publish(cmd_vel)
```

### Advanced Speech Recognition with Context

```python
import speech_recognition as sr
import threading
import queue
import time

class ContextAwareSpeechRecognizer:
    def __init__(self):
        self.recognizer = sr.Recognizer()
        self.microphone = sr.Microphone()
        self.audio_queue = queue.Queue()
        self.result_queue = queue.Queue()
        self.running = False
        self.context = {}  # Store environmental context

        # Adjust for ambient noise
        with self.microphone as source:
            self.recognizer.adjust_for_ambient_noise(source)

        # Grammar/keyword spotting
        self.commands = {
            'move_forward': ['forward', 'go forward', 'move forward', 'ahead'],
            'move_backward': ['backward', 'back', 'go back', 'move back'],
            'turn_left': ['turn left', 'left', 'rotate left'],
            'turn_right': ['turn right', 'right', 'rotate right'],
            'stop': ['stop', 'halt', 'freeze', 'wait'],
            'find_object': ['find', 'look for', 'search for', 'where is'],
            'follow': ['follow', 'chase', 'go after'],
            'bring': ['bring', 'fetch', 'get', 'pick up']
        }

    def start_listening(self):
        """Start listening in a separate thread"""
        self.running = True
        self.listening_thread = threading.Thread(target=self._listening_loop)
        self.listening_thread.start()

    def stop_listening(self):
        """Stop listening"""
        self.running = False
        if hasattr(self, 'listening_thread'):
            self.listening_thread.join()

    def _listening_loop(self):
        """Continuous listening loop"""
        while self.running:
            try:
                with self.microphone as source:
                    audio = self.recognizer.listen(source, timeout=1, phrase_time_limit=5)
                    self.audio_queue.put(audio)
            except sr.WaitTimeoutError:
                continue
            except Exception as e:
                print(f"Listening error: {e}")

    def process_audio(self):
        """Process audio from queue"""
        try:
            audio = self.audio_queue.get_nowait()

            # Recognize speech
            text = self.recognizer.recognize_google(audio)

            # Parse command with context
            parsed_command = self.parse_command(text)

            return parsed_command
        except queue.Empty:
            return None
        except Exception as e:
            print(f"Processing error: {e}")
            return None

    def parse_command(self, text):
        """Parse command with context awareness"""
        text_lower = text.lower().strip()

        # Apply context-specific parsing
        for command_type, keywords in self.commands.items():
            for keyword in keywords:
                if keyword in text_lower:
                    # Extract additional information based on context
                    parsed = {
                        'command': command_type,
                        'original_text': text,
                        'confidence': 0.9,  # Simplified confidence
                        'parameters': self.extract_parameters(text_lower, command_type)
                    }
                    return parsed

        return None

    def extract_parameters(self, text, command_type):
        """Extract parameters from command text"""
        params = {}

        if command_type.startswith('find_') or command_type.startswith('bring'):
            # Extract object to find/bring
            words = text.split()
            for i, word in enumerate(words):
                if word in ['find', 'look', 'search', 'where', 'bring', 'fetch', 'get']:
                    if i + 1 < len(words):
                        params['object'] = words[i + 1]
                        break

        elif command_type.startswith('follow'):
            # Extract what to follow
            words = text.split()
            for i, word in enumerate(words):
                if word == 'follow':
                    if i + 1 < len(words):
                        params['target'] = words[i + 1]
                        break

        return params
```

## Natural Language Understanding

### Intent Recognition

Intent recognition determines what the user wants the robot to do:

```python
import spacy
import re
from typing import Dict, List, Tuple

class IntentRecognizer:
    def __init__(self):
        """Initialize intent recognition system"""
        try:
            # Load spaCy English model (install with: python -m spacy download en_core_web_sm)
            self.nlp = spacy.load("en_core_web_sm")
        except OSError:
            print("spaCy English model not found. Install with: python -m spacy download en_core_web_sm")
            self.nlp = None

        # Define intent patterns
        self.intent_patterns = {
            'navigation': {
                'patterns': [
                    r'move (forward|backward|left|right)',
                    r'go (forward|backward|left|right)',
                    r'go to (the )?(.+)',
                    r'bring me (the )?(.+)',
                    r'fetch (the )?(.+)',
                    r'get (the )?(.+)'
                ],
                'keywords': ['move', 'go', 'navigate', 'travel', 'bring', 'fetch', 'get']
            },
            'object_interaction': {
                'patterns': [
                    r'pick up (the )?(.+)',
                    r'grasp (the )?(.+)',
                    r'hold (the )?(.+)',
                    r'put (the .+ )?down',
                    r'release (the )?(.+)'
                ],
                'keywords': ['pick', 'grasp', 'hold', 'put', 'release', 'drop']
            },
            'information_request': {
                'patterns': [
                    r'what is (the )?(.+)',
                    r'where is (the )?(.+)',
                    r'how many (.+)',
                    r'can you see (the )?(.+)',
                    r'is there (a|an) (.+)'
                ],
                'keywords': ['what', 'where', 'how', 'see', 'there']
            },
            'action_control': {
                'patterns': [
                    r'stop',
                    r'wait',
                    r'pause',
                    r'resume',
                    r'continue',
                    r'help'
                ],
                'keywords': ['stop', 'wait', 'pause', 'resume', 'continue', 'help']
            }
        }

    def recognize_intent(self, text: str) -> Dict:
        """Recognize intent from text command"""
        if not self.nlp:
            return {'intent': 'unknown', 'confidence': 0.0, 'entities': []}

        # Preprocess text
        text_lower = text.lower().strip()

        # Pattern matching
        for intent_name, patterns_data in self.intent_patterns.items():
            # Check patterns
            for pattern in patterns_data['patterns']:
                if re.search(pattern, text_lower):
                    entities = self.extract_entities(text)
                    return {
                        'intent': intent_name,
                        'confidence': 0.9,
                        'entities': entities
                    }

            # Check keywords
            for keyword in patterns_data['keywords']:
                if keyword in text_lower:
                    entities = self.extract_entities(text)
                    return {
                        'intent': intent_name,
                        'confidence': 0.7,
                        'entities': entities
                    }

        # Use spaCy for more sophisticated analysis
        doc = self.nlp(text)

        # Extract intent based on dependency parsing
        intent = self.analyze_dependencies(doc)
        entities = self.extract_entities(text)

        return {
            'intent': intent,
            'confidence': 0.8,
            'entities': entities
        }

    def analyze_dependencies(self, doc) -> str:
        """Analyze sentence dependencies to determine intent"""
        for token in doc:
            if token.dep_ == "ROOT":
                root_word = token.lemma_.lower()
                if root_word in ['go', 'move', 'travel', 'navigate']:
                    return 'navigation'
                elif root_word in ['pick', 'grasp', 'hold', 'take', 'get']:
                    return 'object_interaction'
                elif root_word in ['what', 'where', 'how', 'is']:
                    return 'information_request'
                elif root_word in ['stop', 'wait', 'pause', 'help']:
                    return 'action_control'

        return 'unknown'

    def extract_entities(self, text: str) -> List[Dict]:
        """Extract named entities from text"""
        if not self.nlp:
            return []

        doc = self.nlp(text)
        entities = []

        for ent in doc.ents:
            entities.append({
                'text': ent.text,
                'label': ent.label_,
                'start': ent.start_char,
                'end': ent.end_char
            })

        # Also extract noun chunks
        for chunk in doc.noun_chunks:
            # Avoid adding entities that are already captured
            if not any(ent['text'] == chunk.text for ent in entities):
                entities.append({
                    'text': chunk.text,
                    'label': 'NOUN_CHUNK',
                    'start': chunk.start_char,
                    'end': chunk.end_char
                })

        return entities
```

### Named Entity Recognition for Robotics

```python
class RobotEntityRecognizer:
    def __init__(self):
        """Initialize robot-specific entity recognition"""
        # Define robot-specific entities
        self.location_entities = [
            'kitchen', 'living room', 'bedroom', 'office', 'bathroom',
            'corridor', 'hallway', 'dining room', 'garage', 'garden'
        ]

        self.object_entities = [
            'bottle', 'cup', 'plate', 'book', 'phone', 'keys', 'wallet',
            'chair', 'table', 'sofa', 'bed', 'lamp', 'plant', 'computer',
            'laptop', 'ball', 'toy', 'food', 'drink'
        ]

        self.action_entities = [
            'left', 'right', 'forward', 'backward', 'up', 'down',
            'clockwise', 'counterclockwise', 'near', 'far', 'close', 'far'
        ]

    def recognize_robot_entities(self, text: str) -> Dict:
        """Recognize robot-specific entities in text"""
        entities = {
            'locations': [],
            'objects': [],
            'actions': [],
            'quantities': [],
            'people': []
        }

        text_lower = text.lower()

        # Extract locations
        for loc in self.location_entities:
            if loc in text_lower:
                entities['locations'].append(loc)

        # Extract objects
        for obj in self.object_entities:
            if obj in text_lower:
                entities['objects'].append(obj)

        # Extract actions/directions
        for action in self.action_entities:
            if action in text_lower:
                entities['actions'].append(action)

        # Extract quantities and numbers
        import re
        numbers = re.findall(r'\d+', text_lower)
        entities['quantities'] = [int(num) for num in numbers]

        # Extract people (simple approach)
        if 'person' in text_lower or 'people' in text_lower:
            entities['people'].append('person')

        return entities
```

## Large Language Models for Robotics

### Integration with LLMs

Large Language Models (LLMs) can enhance robot language understanding:

```python
import openai
import json
from typing import Dict, Any

class LLMRobotInterface:
    def __init__(self, api_key: str = None):
        """Initialize LLM interface for robotics"""
        if api_key:
            openai.api_key = api_key
        self.model = "gpt-3.5-turbo"  # or "gpt-4" for better performance

        # Define robot capabilities for context
        self.robot_capabilities = {
            "navigation": ["move forward", "move backward", "turn left", "turn right", "stop"],
            "manipulation": ["pick up", "put down", "grasp", "release"],
            "perception": ["detect objects", "recognize people", "find items"],
            "communication": ["speak", "listen", "respond"]
        }

    def understand_command(self, command: str, context: Dict = None) -> Dict:
        """Use LLM to understand complex commands"""
        # Create a prompt for the LLM
        prompt = self.create_understanding_prompt(command, context)

        try:
            response = openai.ChatCompletion.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": self.get_system_prompt()},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.1,  # Low temperature for consistency
                max_tokens=150
            )

            # Parse the response
            result = self.parse_llm_response(response.choices[0].message.content)
            return result

        except Exception as e:
            print(f"LLM error: {e}")
            return self.fallback_understanding(command)

    def create_understanding_prompt(self, command: str, context: Dict = None) -> str:
        """Create prompt for command understanding"""
        prompt = f"Command: {command}\n\n"

        if context:
            prompt += f"Context: {json.dumps(context)}\n\n"

        prompt += (
            "Please analyze this command and provide:\n"
            "1. The main intent (navigation, manipulation, information request, etc.)\n"
            "2. Key objects mentioned\n"
            "3. Locations mentioned\n"
            "4. Actions to perform\n"
            "5. Any quantitative information\n\n"
            "Respond in JSON format with keys: intent, objects, locations, actions, quantities"
        )

        return prompt

    def get_system_prompt(self) -> str:
        """Get system prompt for robotics context"""
        return (
            "You are a language understanding system for a household robot. "
            "Your role is to interpret human commands and extract structured information "
            "that can be used to control the robot. Be precise and focus on actionable items. "
            f"Robot capabilities: {json.dumps(self.robot_capabilities)}"
        )

    def parse_llm_response(self, response: str) -> Dict:
        """Parse LLM response into structured format"""
        try:
            # Try to extract JSON from response
            import re
            json_match = re.search(r'\{.*\}', response, re.DOTALL)
            if json_match:
                json_str = json_match.group()
                result = json.loads(json_str)
                return result
        except:
            pass

        # Fallback: return the raw response
        return {"raw_response": response}

    def fallback_understanding(self, command: str) -> Dict:
        """Fallback understanding using simpler methods"""
        recognizer = IntentRecognizer()
        entities = RobotEntityRecognizer()

        intent_result = recognizer.recognize_intent(command)
        entity_result = entities.recognize_robot_entities(command)

        return {
            "intent": intent_result["intent"],
            "objects": entity_result["objects"],
            "locations": entity_result["locations"],
            "actions": entity_result["actions"],
            "quantities": entity_result["quantities"]
        }

    def generate_robot_response(self, intent: str, success: bool = True,
                              details: str = "") -> str:
        """Generate natural language response for user"""
        prompt = (
            f"Intent: {intent}\n"
            f"Success: {success}\n"
            f"Details: {details}\n\n"
            "Generate a natural, friendly response that acknowledges the user's request "
            "and informs them of the robot's status or actions. Keep it concise."
        )

        try:
            response = openai.ChatCompletion.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are a helpful robot assistant. Respond naturally and conversationally."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.7,
                max_tokens=60
            )

            return response.choices[0].message.content

        except Exception as e:
            print(f"Response generation error: {e}")
            if success:
                return f"I have completed the {intent} task."
            else:
                return f"I encountered an issue with the {intent} task."
```

## Dialogue Management

### Context-Aware Dialogue System

```python
from typing import List, Dict
import time

class DialogueManager:
    def __init__(self):
        """Initialize dialogue management system"""
        self.context = {
            'current_task': None,
            'task_history': [],
            'user_preferences': {},
            'environment_state': {},
            'conversation_turn': 0
        }

        self.intent_recognizer = IntentRecognizer()
        self.entity_recognizer = RobotEntityRecognizer()
        self.llm_interface = None  # Initialize with API key if needed

    def process_user_input(self, user_input: str) -> Dict:
        """Process user input and generate response"""
        self.context['conversation_turn'] += 1

        # Recognize intent and entities
        intent_result = self.intent_recognizer.recognize_intent(user_input)
        entity_result = self.entity_recognizer.recognize_robot_entities(user_input)

        # Update context
        self.update_context(user_input, intent_result, entity_result)

        # Generate response based on intent
        response = self.generate_response(user_input, intent_result, entity_result)

        # Determine robot action
        action = self.determine_action(intent_result, entity_result)

        return {
            'response': response,
            'action': action,
            'context': self.context.copy()
        }

    def update_context(self, user_input: str, intent_result: Dict, entity_result: Dict):
        """Update conversation context"""
        # Update current task if navigation intent
        if intent_result['intent'] == 'navigation' and entity_result['locations']:
            self.context['current_task'] = {
                'type': 'navigation',
                'destination': entity_result['locations'][0],
                'start_time': time.time()
            }

        # Store task history
        if self.context['current_task']:
            self.context['task_history'].append(self.context['current_task'])

    def generate_response(self, user_input: str, intent_result: Dict, entity_result: Dict) -> str:
        """Generate appropriate response based on intent and context"""
        intent = intent_result['intent']

        if intent == 'navigation':
            if entity_result['locations']:
                return f"Okay, I'll navigate to the {entity_result['locations'][0]}."
            else:
                return "Where would you like me to go?"

        elif intent == 'object_interaction':
            if entity_result['objects']:
                return f"I'll help you with the {entity_result['objects'][0]}."
            else:
                return "What object would you like me to interact with?"

        elif intent == 'information_request':
            return "I'm processing your request for information."

        elif intent == 'action_control':
            return "I understand. How can I help?"

        else:
            return "I'm not sure I understand. Can you please rephrase?"

    def determine_action(self, intent_result: Dict, entity_result: Dict) -> Dict:
        """Determine robot action based on understanding"""
        intent = intent_result['intent']

        action = {
            'type': 'idle',
            'parameters': {},
            'confidence': intent_result['confidence']
        }

        if intent == 'navigation':
            action['type'] = 'navigate'
            if entity_result['locations']:
                action['parameters']['destination'] = entity_result['locations'][0]

        elif intent == 'object_interaction':
            action['type'] = 'manipulate'
            if entity_result['objects']:
                action['parameters']['object'] = entity_result['objects'][0]
            if any(word in ['pick', 'grasp', 'get'] for word in user_input.lower()):
                action['parameters']['action'] = 'pick_up'
            elif any(word in ['put', 'down', 'release'] for word in user_input.lower()):
                action['parameters']['action'] = 'put_down'

        elif intent == 'information_request':
            action['type'] = 'perceive'
            if entity_result['objects']:
                action['parameters']['target'] = entity_result['objects'][0]
            elif entity_result['locations']:
                action['parameters']['location'] = entity_result['locations'][0]

        elif intent == 'action_control':
            if 'stop' in user_input.lower():
                action['type'] = 'stop'
            elif 'wait' in user_input.lower():
                action['type'] = 'wait'
            elif 'help' in user_input.lower():
                action['type'] = 'request_help'

        return action

    def handle_confirmation(self, action: Dict) -> bool:
        """Handle action confirmation if needed"""
        # For complex or potentially dangerous actions, ask for confirmation
        if action['type'] in ['manipulate', 'navigate'] and action['confidence'] < 0.8:
            return self.request_confirmation(action)
        return True

    def request_confirmation(self, action: Dict) -> bool:
        """Request user confirmation for action"""
        if action['type'] == 'navigate':
            print(f"Should I navigate to {action['parameters'].get('destination', 'unknown location')}?")
        elif action['type'] == 'manipulate':
            obj = action['parameters'].get('object', 'unknown object')
            act = action['parameters'].get('action', 'interact with')
            print(f"Should I {act} the {obj}?")

        # In a real system, you would wait for user confirmation
        return True  # For simulation purposes
```

## Language-Guided Action Planning

### Natural Language to Action Mapping

```python
class LanguageToActionMapper:
    def __init__(self):
        """Initialize mapping from language to robot actions"""
        # Define action templates
        self.action_templates = {
            'navigation': {
                'move_to_location': self.move_to_location,
                'follow_person': self.follow_person,
                'avoid_obstacle': self.avoid_obstacle
            },
            'manipulation': {
                'pick_up_object': self.pick_up_object,
                'place_object': self.place_object,
                'handover_object': self.handover_object
            },
            'perception': {
                'find_object': self.find_object,
                'identify_person': self.identify_person,
                'count_objects': self.count_objects
            }
        }

        # Define spatial relations
        self.spatial_relations = {
            'near': self.move_near,
            'far_from': self.move_away,
            'left_of': self.move_left_relative,
            'right_of': self.move_right_relative,
            'in_front_of': self.move_in_front,
            'behind': self.move_behind
        }

    def map_language_to_action(self, parsed_command: Dict) -> List[Dict]:
        """Map parsed language command to sequence of robot actions"""
        actions = []

        intent = parsed_command.get('intent', 'unknown')
        entities = parsed_command.get('entities', {})

        if intent == 'navigation':
            actions.extend(self.plan_navigation(entities))
        elif intent == 'object_interaction':
            actions.extend(self.plan_manipulation(entities))
        elif intent == 'information_request':
            actions.extend(self.plan_perception(entities))

        return actions

    def plan_navigation(self, entities: Dict) -> List[Dict]:
        """Plan navigation actions based on entities"""
        actions = []

        if 'locations' in entities and entities['locations']:
            location = entities['locations'][0]
            actions.append({
                'action_type': 'navigate',
                'target_location': location,
                'parameters': {'speed': 'medium', 'avoid_obstacles': True}
            })

        # Handle spatial relations
        for entity in entities.get('objects', []):
            if any(rel in entity for rel in self.spatial_relations.keys()):
                # Parse spatial relation
                for rel, func in self.spatial_relations.items():
                    if rel in entity:
                        actions.append({
                            'action_type': 'navigate',
                            'target_object': entity.replace(rel, '').strip(),
                            'spatial_relation': rel,
                            'function': func
                        })

        return actions

    def plan_manipulation(self, entities: Dict) -> List[Dict]:
        """Plan manipulation actions based on entities"""
        actions = []

        if 'objects' in entities and entities['objects']:
            obj = entities['objects'][0]

            # Determine manipulation action based on command context
            if any(word in ['pick', 'grasp', 'take', 'get'] for word in entities.get('raw_text', '').lower()):
                actions.append({
                    'action_type': 'manipulate',
                    'action': 'pick_up',
                    'target_object': obj,
                    'parameters': {'grip_strength': 'medium'}
                })
            elif any(word in ['put', 'place', 'down', 'release'] for word in entities.get('raw_text', '').lower()):
                actions.append({
                    'action_type': 'manipulate',
                    'action': 'place_down',
                    'target_object': obj,
                    'parameters': {'placement_height': 'table_level'}
                })

        return actions

    def plan_perception(self, entities: Dict) -> List[Dict]:
        """Plan perception actions based on entities"""
        actions = []

        if 'objects' in entities and entities['objects']:
            obj = entities['objects'][0]
            actions.append({
                'action_type': 'perceive',
                'task': 'find_object',
                'target_object': obj,
                'parameters': {'search_area': 'current_room', 'confidence_threshold': 0.7}
            })
        elif 'people' in entities and entities['people']:
            actions.append({
                'action_type': 'perceive',
                'task': 'identify_person',
                'parameters': {'search_area': 'current_room'}
            })

        return actions

    # Action implementation methods
    def move_to_location(self, location: str, parameters: Dict = None):
        """Move robot to specified location"""
        print(f"Moving to {location}")
        # Implementation would involve path planning and navigation

    def pick_up_object(self, obj: str, parameters: Dict = None):
        """Pick up specified object"""
        print(f"Picking up {obj}")
        # Implementation would involve object detection, approach, and grasping

    def find_object(self, obj: str, parameters: Dict = None):
        """Find specified object in environment"""
        print(f"Looking for {obj}")
        # Implementation would involve search patterns and object detection
```

## Integration with ROS 2

### Language Processing ROS Node

```python
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from geometry_msgs.msg import Twist
from sensor_msgs.msg import Image
from cv_bridge import CvBridge
import json

class LanguageProcessingNode(Node):
    def __init__(self):
        super().__init__('language_processing_node')

        # Initialize components
        self.bridge = CvBridge()
        self.dialogue_manager = DialogueManager()
        self.action_mapper = LanguageToActionMapper()

        # ROS 2 interfaces
        self.command_sub = self.create_subscription(
            String, '/voice_command', self.command_callback, 10)
        self.text_command_sub = self.create_subscription(
            String, '/text_command', self.text_command_callback, 10)
        self.image_sub = self.create_subscription(
            Image, '/camera/image_raw', self.image_callback, 10)
        self.cmd_vel_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.response_pub = self.create_publisher(String, '/robot_response', 10)

        # Store visual context
        self.latest_image = None

        self.get_logger().info('Language Processing Node initialized')

    def command_callback(self, msg):
        """Handle voice command"""
        self.process_command(msg.data, source='voice')

    def text_command_callback(self, msg):
        """Handle text command"""
        self.process_command(msg.data, source='text')

    def image_callback(self, msg):
        """Store latest image for visual context"""
        try:
            self.latest_image = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')
        except Exception as e:
            self.get_logger().error(f'Error processing image: {e}')

    def process_command(self, command: str, source: str = 'voice'):
        """Process natural language command"""
        self.get_logger().info(f'Received {source} command: {command}')

        # Create context including visual information
        context = {
            'visual_context': self.latest_image is not None,
            'timestamp': self.get_clock().now().nanoseconds
        }

        # Process through dialogue manager
        result = self.dialogue_manager.process_user_input(command)

        # Publish robot response
        response_msg = String()
        response_msg.data = result['response']
        self.response_pub.publish(response_msg)

        # Execute actions
        self.execute_actions(result['action'])

        self.get_logger().info(f'Processed command: {result["response"]}')

    def execute_actions(self, action: Dict):
        """Execute robot actions based on language understanding"""
        action_type = action.get('type', 'idle')

        if action_type == 'navigate':
            self.execute_navigation(action)
        elif action_type == 'manipulate':
            self.execute_manipulation(action)
        elif action_type == 'perceive':
            self.execute_perception(action)
        elif action_type == 'stop':
            self.stop_robot()
        elif action_type == 'wait':
            self.wait_robot()

    def execute_navigation(self, action: Dict):
        """Execute navigation action"""
        destination = action.get('parameters', {}).get('destination')
        if destination:
            self.get_logger().info(f'Navigating to {destination}')
            # In a real system, this would call navigation stack
            cmd_vel = Twist()
            cmd_vel.linear.x = 0.2  # Move forward
            self.cmd_vel_pub.publish(cmd_vel)

    def execute_manipulation(self, action: Dict):
        """Execute manipulation action"""
        obj = action.get('parameters', {}).get('object')
        robot_action = action.get('parameters', {}).get('action')
        if obj and robot_action:
            self.get_logger().info(f'{robot_action} {obj}')
            # In a real system, this would call manipulation stack

    def execute_perception(self, action: Dict):
        """Execute perception action"""
        target = action.get('parameters', {}).get('target')
        if target:
            self.get_logger().info(f'Perceiving {target}')
            # In a real system, this would call perception stack

    def stop_robot(self):
        """Stop robot movement"""
        cmd_vel = Twist()
        self.cmd_vel_pub.publish(cmd_vel)
        self.get_logger().info('Robot stopped')

    def wait_robot(self):
        """Put robot in wait state"""
        self.get_logger().info('Robot waiting')
        # In a real system, this might involve more sophisticated waiting behavior

def main(args=None):
    rclpy.init(args=args)
    node = LanguageProcessingNode()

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

## Performance Considerations

### Optimizing Language Processing

For real-time robotics applications, consider these optimizations:

```python
import asyncio
import concurrent.futures
from functools import lru_cache

class OptimizedLanguageProcessor:
    def __init__(self):
        """Initialize optimized language processing system"""
        self.executor = concurrent.futures.ThreadPoolExecutor(max_workers=2)
        self.cache_size = 100

    @lru_cache(maxsize=100)
    def cached_intent_recognition(self, text: str) -> str:
        """Cached intent recognition for frequently used commands"""
        recognizer = IntentRecognizer()
        result = recognizer.recognize_intent(text)
        return result['intent']

    async def async_process_command(self, command: str):
        """Asynchronously process command to avoid blocking"""
        loop = asyncio.get_event_loop()
        with self.executor:
            future = loop.run_in_executor(
                self.executor,
                self._process_command_blocking,
                command
            )
            return await future

    def _process_command_blocking(self, command: str):
        """Blocking command processing (runs in thread)"""
        # Process command using multiple methods
        intent_result = self.cached_intent_recognition(command)
        entities = self._extract_entities_fast(command)

        return {
            'intent': intent_result,
            'entities': entities,
            'timestamp': time.time()
        }

    def _extract_entities_fast(self, text: str):
        """Fast entity extraction using simple patterns"""
        entities = {
            'locations': [],
            'objects': [],
            'actions': []
        }

        # Simple keyword matching for common entities
        for loc in ['kitchen', 'bedroom', 'office']:
            if loc in text.lower():
                entities['locations'].append(loc)

        for obj in ['bottle', 'cup', 'book']:
            if obj in text.lower():
                entities['objects'].append(obj)

        for act in ['left', 'right', 'forward', 'backward']:
            if act in text.lower():
                entities['actions'].append(act)

        return entities
```

## Summary

This chapter covered the essential aspects of language processing for robotics:

- Speech recognition systems for voice input
- Natural language understanding and intent recognition
- Large language model integration for complex command interpretation
- Dialogue management for context-aware interactions
- Language-to-action mapping for robot control
- ROS 2 integration for real-world deployment
- Performance optimization techniques

Language processing enables robots to understand and respond to human commands naturally, bridging the gap between human intentions and robot actions. The integration of language with vision and action systems creates powerful Vision-Language-Action capabilities that enable more intuitive and sophisticated human-robot interaction.

The next chapter will focus on action execution, completing the VLA system by implementing the physical manifestation of language-understood commands.