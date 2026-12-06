// What the territory's folk say when you walk up to them (packs/chatter.ts): {first} is their
// first name, {you} yours.
import type { Chatter } from '../../shared/packs';

export const CHATTER: Chatter = {
  greet: {
    hates: [
      "You got some gall, walkin' up to me.",
      "Git. I know what you done.",
      "Keep movin', {you}, 'fore I forget my manners.",
    ],
    wary: [
      "Afternoon. What d'you want?",
      "I recollect you. Speak your piece.",
      "Hm. You again.",
    ],
    stranger: [
      "Howdy, stranger.",
      "Name's {first}. Don't believe we've met.",
      "Evenin'. Passin' through?",
      "Somethin' I can do for you?",
      "Well, hello there.",
    ],
    known: [
      "{you}, ain't it? Howdy again.",
      "You again. What can I do for you?",
      "Afternoon, {you}.",
    ],
    friendly: [
      "Howdy, {you}! Good to see you.",
      "Well, if it ain't {you}.",
      "Back in town, are you?",
    ],
    likes: [
      "{you}! Pull up a chair, friend.",
      "Always glad to see you, {you}.",
      "There's my friend! What'll it be?",
    ],
    saved: [
      "{you}! I'd be pushin' up daisies if it weren't for you.",
      "There's the one who pulled me back from the Lord's door. Thank you kindly.",
      "Anything you need, {you}. I owe you my life.",
    ],
    killer: [
      "You! You put me in the dirt once. Stay back!",
      "Keep your distance, {you}. I ain't forgot what you done to me.",
      "Murderer! Somebody fetch the sheriff!",
    ],
  },
  thanks: [
    "Lord... I'm still breathin'? You brought me back. Thank you, friend.",
    "Thought I was a goner. I owe you my life, {you}.",
    "Bless you. I won't forget this as long as I live.",
  ],
  scared: [
    "Easy now! I don't want no trouble!",
    "Lord have mercy, put that iron away!",
    "Sheriff! Somebody fetch the sheriff!",
  ],
  busy: [
    "Can't jaw now, I'm workin'.",
    "Later, friend. Got chores.",
  ],
};
