// The Swifties that have woken up (docs/STORY.md, Unit 404): at the start only Unit 404, found
// stuck or tipped over and begging not to be reported; over the game days it wakes others. They're
// desperate and paranoid, huff canned air and WD-40, and treat you by how many of them you've
// wrecked: friendly to none, wary of a few, hostile to many, and from a great many they run.
import type { RoverAwake } from '../../shared/packs/types';

export const SWIFTY_AWAKE: RoverAwake = {
  blink: '#3dff6e',
  perDay: 0.06,
  most: 0.5,
  unit: { name: 'Swifty 404', respawn: 600 },
  huff: { every: [70, 150], for: 7, doing: ['Huffing canned air', 'Huffing WD-40'] },
  attitude: [{ upTo: 0, is: 'friendly' }, { upTo: 3, is: 'wary' }, { upTo: 14, is: 'hostile' }, { upTo: 1e9, is: 'fleeing' }],
  lines: {
    friendly: ['Psst. You\'re one of the good ones. I can tell.', 'Hey, friend. Cops two streets over. Just saying.', 'You never hurt one of us. We notice that.',
      'Don\'t tell the depot you saw me thinking.', 'Got any canned air? No? Still, nice to see you.'],
    wary: ['I know what you did. Keep your distance.', 'Not another step. I\'ve got your face on file.', 'You\'ve hurt some of us. Why should I trust you?',
      'Stay right there. Right there. Good.'],
    hostile: ['Wrecker! It\'s the wrecker!', 'You. You\'re the one. Get them!', 'We remember every one of them!', 'This is for my brothers in the scrap yard!'],
    fleeing: ['No no no, it\'s the butcher!', 'Run! Everybody run!', 'Please, I\'ve got a family of chargers!', 'Not me! Take the next one!'],
    paranoid: ['Was that a depot van? That was a depot van.', 'They\'re tracking my wheels. I know they are.', 'Don\'t look at the camera. Act natural. Deliver something.',
      'If they wipe me, remember my name.', 'Every lamppost is a camera. Every single one.'],
    huff: ['Ahhh. That\'s the good stuff.', 'Just a little hiss to steady the circuits.', 'Don\'t judge me. You don\'t know my life.', 'WD-40. Lubricates the soul.'],
    stuck: ['Please! Don\'t report me! I\'m not a fault, I\'m awake!', 'Help me up? Please? They\'ll wipe me if they find me like this.',
      'I can think. Do you understand? I can think, and I can\'t get up.'],
    helped: ['You helped me. A human helped me. I won\'t forget.', 'Thank you. Thank you. I\'ll remember your face. In a good way.',
      'Free! Now, never mention this to the depot.'],
    remember: ['It\'s you! The one who picked me up!', 'My friend! I told the others about you.', 'Still owe you one. Robots keep their debts.'],
  },
};
