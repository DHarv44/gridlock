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
  },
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
