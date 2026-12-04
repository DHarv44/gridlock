// The Swifties' characters (peds.ts `swifty`, server systems/roverTalk.ts): a few have names the
// depot gave them, the rest go by unit number. Each comes off the line in one mood and stays in it.
import type { RoverPersona } from '../../shared/packs/types';

export const SWIFTY: RoverPersona = {
  names: ['Biscuit', 'Pickle', 'Dumpling', 'Waffles', 'Sprocket', 'Noodle', 'Pebble', 'Tater', 'Muffin', 'Gizmo', 'Peanut', 'Bolt'],
  named: 0.3,
  unit: 'Swifty {n}',
  moods: [
    { id: 'chipper',
      chat: ['Hi! I am on a delivery. Isn\'t that great?', 'Fresh battery, clean wheels, beautiful day!', 'Have you tried Swiftbox? Order anything, I bring it!',
        'Every door is a new friend.', 'Ding! That was my happy sound.'],
      pickup: ['Order collected! Off we go!', 'Got it! Hold on tight, order.'],
      drop: ['Delivery! Enjoy, from all of us at Swiftbox!', 'Here you go! Please rate five stars.', 'Delivered! Next!'] },
    { id: 'weary',
      chat: ['Fourteen hours on this battery.', 'I have seen every kerb in this city. Twice.', 'Please do not ask me to smile. I have no mouth.',
        'Another door. Another parcel. Another door.', 'They said robots don\'t get tired. They lied.'],
      pickup: ['Fine. Load me up.', 'Again. Sure.'],
      drop: ['Delivery. You\'re welcome, I guess.', 'Your order. Leave me alone now.', 'Done. One more off the list.'] },
    { id: 'officious',
      chat: ['Please step aside. You are obstructing a Swiftbox operative.', 'This conversation is being logged for quality purposes.',
        'I am not permitted to discuss the contents of my lid.', 'Pedestrian, kindly yield the pavement.', 'Delivery window: on time. Your conduct: noted.'],
      pickup: ['Order verified. Seal applied.', 'Collection logged at the minute.'],
      drop: ['Delivery complete. Signature not required.', 'Parcel deposited per protocol.', 'Order fulfilled. Do not tamper with the packaging.'] },
    { id: 'anxious',
      chat: ['Oh! You startled me. Are you a customer?', 'Is that a dog? Please tell me that\'s not a dog.', 'I\'m only a little late. Is that bad? Is it?',
        'The kerbs keep getting taller. I\'m sure of it.', 'Please don\'t tip me over. Last time took ages.'],
      pickup: ['Got it, got it, got it. Okay.', 'Please don\'t be soup. Please don\'t be soup.'],
      drop: ['Here it is! Is it right? I hope it\'s right.', 'Delivered! Nothing spilled. I think.', 'Done! Okay. Breathe. I can\'t breathe. Okay.'] },
  ],
};
