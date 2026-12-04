import type { FriendSpec, TableSpec, VenueSpec } from '../../shared/packs/types';

// Bayhaven's card and casino games (shared/games; world/tables.ts places them). Honest odds: the
// house edge is each game's own rules. The better the company at a poker table, the bigger its
// stakes: a buddy's garage game is easy and pays peanuts; a crew's back-room game is sharks.
export const TABLES: TableSpec[] = [
  { id: 'slots', name: 'Slots', game: 'slots', stakes: [1, 25], prop: 'slots' },
  { id: 'roulette', name: 'Roulette', game: 'roulette', stakes: [5, 1000] },
  { id: 'craps', name: 'Craps', game: 'craps', stakes: [5, 1000] },
  { id: 'blackjack', name: 'Blackjack', game: 'blackjack', stakes: [10, 2000] },
  { id: 'holdem_25', name: 'Hold\'em 25/50', game: 'holdem', stakes: [25, 50], buyIn: [1000, 5000], players: 5, skill: 0.5, rake: [0.05, 300], sharps: 0.03, caught: 'throwOut', model: 'poker_oval' },
  { id: 'holdem_100', name: 'High-limit hold\'em 100/200', game: 'holdem', stakes: [100, 200], buyIn: [5000, 20000], players: 5, skill: 0.68, rake: [0.05, 500], sharps: 0.04, caught: 'throwOut', model: 'poker_oval' },
  // The crews' games: invite only the first time, sharks at the table, and they don't throw you out.
  { id: 'backroom', name: 'Back-room hold\'em 500/1000', game: 'holdem', stakes: [500, 1000], buyIn: [20000, 100000], players: 4, skill: 0.88, sharps: 0.15, caught: 'shoot' },
  // Friends' games: penny ante.
  { id: 'garage_holdem', name: 'Garage hold\'em 1/2', game: 'holdem', stakes: [1, 2], buyIn: [40, 200], players: 4, skill: 0.15, caught: 'throwOut', model: 'folding' },
  { id: 'garage_draw', name: 'Garage five-card draw', game: 'draw', stakes: [1, 2], buyIn: [40, 200], players: 3, skill: 0.18, caught: 'throwOut', model: 'folding' },
  // The bars: pool (eight-ball or nine-ball), darts (501, cricket, killer and the rest) and shuffleboard for money, against the regulars or other players.
  { id: 'pool', name: 'Pool', game: 'pool', stakes: [20, 1000], prop: 'pool', skill: 0.55,
    rivals: ['Rack Jack', 'Slim', 'Big Lou', 'Toni', 'Eddie', 'Marisol', 'Chalky', 'Dutch'] },
  { id: 'darts', name: 'Darts', game: 'darts', stakes: [10, 500], prop: 'dartboard', skill: 0.55,
    rivals: ['Nan', 'Gordie', 'Tex', 'Bullseye Bev', 'Murph', 'Sully', 'Wanda'] },
  { id: 'shuffleboard', name: 'Shuffleboard', game: 'shuffleboard', stakes: [10, 500], prop: 'shuffleboard', skill: 0.55,
    rivals: ['Hank', 'Dottie', 'Big Ed', 'Lorraine', 'Skip', 'Gus', 'Peg'] },
  // The bars' jukebox: a dollar a song, three to jump the queue.
  { id: 'jukebox', name: 'Jukebox', game: 'jukebox', stakes: [1, 3], prop: 'jukebox', prompt: 'Pick a song' },
  // The bars' keno screen: a draw a minute, a dollar to twenty a draw, one to ten spots. What a
  // dollar pays, by spots marked (the row) and caught (along it): a lottery's bar keno table.
  { id: 'keno', name: 'Keno', game: 'keno', stakes: [1, 20], prop: 'keno', keno: {
    every: 60, bets: [1, 2, 3, 5, 10, 20], draws: [1, 2, 3, 4, 5, 10, 20],
    pays: [
      [],
      [0, 2],
      [0, 0, 11],
      [0, 0, 2, 27],
      [0, 0, 1, 5, 72],
      [0, 0, 0, 2, 18, 410],
      [0, 0, 0, 1, 7, 57, 1100],
      [0, 0, 0, 1, 5, 11, 100, 2000],
      [0, 0, 0, 0, 2, 15, 50, 300, 10000],
      [0, 0, 0, 0, 2, 5, 20, 100, 2000, 25000],
      [5, 0, 0, 0, 0, 2, 10, 50, 500, 5000, 100000],
    ],
  } },
  // The arcades: a cabinet of each game round the walls, a dollar a play; a new top score on one
  // pays its second stake. The board by the door shows every cabinet's best.
  { id: 'arcade_bricks', name: 'Brickyard', game: 'arcade', cabinet: 'bricks', stakes: [1, 100], prop: 'cabinet' },
  { id: 'arcade_chase', name: 'Street Heat', game: 'arcade', cabinet: 'chase', stakes: [1, 100], prop: 'cabinet' },
  { id: 'arcade_shooter', name: 'Riptide', game: 'arcade', cabinet: 'shooter', stakes: [1, 100], prop: 'cabinet' },
  { id: 'arcade_racer', name: 'Mudline', game: 'arcade', cabinet: 'racer', stakes: [1, 100], prop: 'cabinet' },
  { id: 'arcade_route', name: 'Paper Route', game: 'arcade', cabinet: 'route', stakes: [1, 100], prop: 'cabinet' },
  { id: 'arcade_moto', name: 'Holeshot', game: 'arcade', cabinet: 'moto', stakes: [1, 100], prop: 'cabinet' },
  { id: 'arcade_board', name: 'High scores', game: 'arcade', stakes: [0, 0], prop: 'scoreboard', prompt: 'Read the high scores', model: 'score_board' },
];

export const VENUES: VenueSpec[] = [
  // In the order of the Golden Anchor's tables (interiorPlans.ts): two blackjack tables.
  { at: { layout: 'casino' }, tables: ['slots', 'roulette', 'craps', 'blackjack', 'blackjack', 'holdem_25', 'holdem_100'] },
  { at: { layout: 'barroom' }, tables: ['pool', 'darts', 'shuffleboard', 'jukebox', 'keno'] },
  { at: { layout: 'arcade' }, tables: ['arcade_bricks', 'arcade_chase', 'arcade_shooter', 'arcade_racer', 'arcade_route', 'arcade_moto', 'arcade_board'] },
  { at: { backroom: true }, tables: ['backroom'] },
  { at: { home: true }, tables: ['garage_holdem', 'garage_draw'] },
];

export const FRIENDS: FriendSpec[] = [
  {
    id: 'walt', name: 'Walt', table: 'garage_holdem', arch: 'worker',
    meet: 'You play cards? Few of us have a game out here most nights. Penny ante, nobody gets hurt. Here, take my number.',
    invite: ['Game\'s on tonight, out front of my place. Bring cash, leave the attitude.', 'Marty\'s bringing chili. Cards at mine, you in?'],
    on: ['Yeah, come on by, we\'re dealing.', 'Pull up a chair, we just started.'],
    busy: ['Not tonight, the wife\'s got her sister over.', 'Nah, Marty owes everybody. Game\'s off till he pays up.'],
  },
  {
    id: 'dee', name: 'Dee', table: 'garage_holdem', arch: 'civilian',
    meet: 'Oh, you\'re the new face. We play hold\'em on the porch some nights. Low stakes, loud mouths. I\'ll text you.',
    invite: ['Porch game, tonight. Bring snacks or bring money, ideally both.', 'We\'re short a player. Get over here.'],
    on: ['Door\'s open, cards are out.', 'Come on, I need someone to take money off.'],
    busy: ['Can\'t tonight, double shift.', 'Not tonight, babe. Rain check.'],
  },
  {
    id: 'lenny', name: 'Lenny', table: 'garage_draw', arch: 'worker',
    meet: 'Draw poker, the old way, none of that hold\'em stuff. Couple of the guys from the yard. You want in, call me.',
    invite: ['Draw tonight, my driveway. Old man rules: jacks to open, no whining.', 'Got a fresh deck and a cold six-pack. You coming?'],
    on: ['Yeah, we\'re on. Get here before the beer\'s gone.', 'Cards are out. Hurry up.'],
    busy: ['Not tonight, my back\'s killing me.', 'Off tonight. Ma\'s birthday.'],
  },
];
