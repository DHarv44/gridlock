// What Bayhaven's people say when you walk up to them (packs/chatter.ts): {first} is their first
// name, {you} yours.
import type { Chatter } from '../../shared/packs';

export const CHATTER: Chatter = {
  greet: {
    hates: [
      "You've got some nerve showing your face around me.",
      'Get away from me. I know what you did.',
      "Keep walking, {you}. I've got nothing to say to you.",
      "Don't. Just don't.",
    ],
    wary: [
      "Uh, hi. What do you want?",
      "I remember you. Make it quick.",
      "Do I know you? ...Oh. Right. You.",
      "I'm keeping my eye on you.",
    ],
    stranger: [
      "Hey. Can I help you?",
      "Hi there. I'm {first}.",
      "Oh, hello. Nice day for it.",
      "Yeah? What's up?",
      "Hey. Don't think we've met. {first}.",
      "Hi. You new around here?",
    ],
    known: [
      "Oh, hey. {you}, right?",
      "Hi again. What's up?",
      "{you}. How's it going?",
      "Back again? What can I do for you?",
    ],
    friendly: [
      "Hey, {you}! Good to see you.",
      "Oh, hi again. How's it going?",
      "{you}! What's new?",
      "Hey there. Staying out of trouble?",
    ],
    likes: [
      "{you}! My favorite person in Bayhaven.",
      "Hey, friend! Anything you need, just ask.",
      "There they are! Come here.",
      "Always a pleasure, {you}.",
    ],
  },
  scared: [
    "Whoa, whoa! I don't want any trouble!",
    "Please, I've got a family!",
    "Somebody call the cops!",
    "Take whatever you want, just leave me alone!",
  ],
  busy: [
    "Sorry, I'm working. Catch me later.",
    "Can't talk right now.",
    "Not now, I'm in the middle of something.",
  ],
};
