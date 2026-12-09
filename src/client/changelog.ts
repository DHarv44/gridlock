// Newest updates first. Earlier entries are preserved byte-for-byte in changelogHistory.ts.
import { CHANGELOG as HISTORY, type ChangeEntry } from './changelogHistory';
export type { ChangeEntry } from './changelogHistory';

export const CHANGELOG: ChangeEntry[] = [
  { id: 523, date: '2026-12-08', title: 'Grand downtown holiday light bridges & candy-cane poles', items: [
    'Upgraded December over-street holiday bridges to six full-span illuminated truss designs: warm-gold icicle curtains, ice-blue & violet starburst arches, Santa & golden jingle bells, emerald leaping reindeer & baubles, snowman & crimson velvet ribbon, and star-curtain cascades.',
    'Anchored every over-street light bridge cleanly into flanking building walls—or onto tall red-and-white striped candy-cane holiday support poles wherever a curb is open—eliminating floating light cables.',
    'Cantilevered all street-lamp and traffic-light holiday motifs cleanly to the side of each pole on twin steel mounting brackets so decorations never clip through the pole shaft.',
  ] },
  { id: 522, date: '2026-12-08', title: 'New Bayhaven signage, lighting & holiday streets', items: [
    'Rebuilt Gas & Go stations with dark basalt and crimson-amber canopies, illuminated corner price pylons, multi-grade fuel pumps, and a twin-spire storefront entrance.',
    'Upgraded For Sale signs to colonial wooden hanging-arm posts and added illuminated Bayhaven L elevated station entrance marquees.',
    'Named Bayhaven\'s streets with backlit mast-arm street-name lightboxes, stacked corner signposts, matched 25/35/45 MPH speed limits, crosswalk signs, and full school zones with live flashing amber beacons during weekday drop-off and pick-up hours.',
    'Upgraded traffic lights with tapered bolted mast poles, modular signal heads, readable pedestrian push-button plaques, and live Walk / flashing countdown crosswalk displays, alongside smoother cobra-head street lamps and gooseneck alley wall lamps.',
    'In December, downtown and busy shopping streets now light up with avenue-themed street-lamp holiday motifs, traffic-light mast garlands, and overhead street-bridging Christmas light canopies.',
  ] },
  { id: 521, date: '2026-12-08', title: 'A familiar world when you return', items: [
    'The splash artwork remembers the season of the last game you joined, instead of switching back to the real-world month.',
    'The title scene uses that world\'s universe, city seed, calendar and last observed time of day, including custom month lengths.',
    'Changes during play are remembered when you leave, refresh or disconnect. Failed joins and browsing New game do not replace the remembered world.',
    'This is a browser-side visual bookmark, not a world save. New games and server calendars keep their own settings.',
  ] },
  { id: 520, date: '2026-12-08', title: 'Your game keeps its calendar', items: [
    'World updates and city rebuilds keep the saved date, time of day and month length instead of jumping to the real-world month.',
    'A compatible backup can recover a game even when its primary save belongs to an older layout. Recovery tells you when an earlier checkpoint was used.',
    'Continue refuses to replace a missing or unreadable saved game. Check the original server and save folder, or restore a backup before trying again.',
    'Recovery preserves the original save files outside the rotating backup. New games still start in the month you choose.',
    'No world wipe is required. Dates already overwritten by an older build need a surviving backup to recover.',
  ] },
  { id: 519, date: '2026-12-07', title: 'Straighter, sharper street signs', items: [
    'NO PARKING / TOW-AWAY ZONE and STOP signs now mount straight on their posts instead of tilting backward, with solid aluminum backs and rear brackets so text never shows mirrored from behind.',
    'Upgraded road signs with galvanized U-channel posts, base sleeves, and higher-resolution Bayhaven DOT lettering.',
    'Bus stops now have matching double-sided Bayhaven Transit signs instead of plain colored boxes.',
  ] },
  { id: 518, date: '2026-12-07', title: 'Fairer multiplayer and safer purchases', items: [
    'Sending extra or repeated controls no longer speeds up movement or weapon timers. Short network delays still have time to catch up.',
    'Bought equipment inside found bags is kept when a game is deleted or its world resets.',
    'Outstanding full-bail refunds are returned when a game is deleted or reset, without paying the same refund twice.',
    'Trading a duplicate gun now checks space for every attachment before taking money or moving equipment. A full inventory leaves the trade unchanged.',
    'Insurance keeps every valid replacement claim, including more than 20 outstanding claims. Paid replacements wait safely when your garage is full.',
    'No world wipe or new character is required. These fixes prevent future losses; they cannot restore items or claims already discarded by an older version.',
  ] },
  { id: 517, date: '2026-12-07', title: 'Cleaner passing at the speedway', items: [
    'Computer racers choose passing lanes from their actual position on the course instead of repeatedly moving their target toward the wall.',
    'Drivers check for cars alongside and slow down behind blocked traffic until they have room to pass.',
    'Race damage, lap counting, prizes and best-lap records keep their existing rules.',
  ] },
  { id: 516, date: '2026-12-07', title: 'Stability patch: safer sessions and saves', items: [
    'Fixed network-message and radio-file errors that could shut down the server and interrupt everyone.',
    'Severely backed-up connections disconnect instead of silently missing updates and showing an out-of-sync world. Rejoin the game to continue.',
    'Busy hosts limit how many games can open at once. You may be asked to try again later; games already running still accept players when they have room.',
    'Older character imports can retry after a temporary browser storage failure instead of being marked complete too early.',
    'Horse equipment and grooming kits are now included in browser character saves and follow your character between games.',
    'Requests for game files are restricted to the game assets folder, protecting other files on the host.',
    'No world wipe or new character is needed. Combat, driving and progression rules are unchanged.',
    'The latest patch notes now appear in What\'s new and the title screen news, including updates added after the older changelog was archived.',
  ] },
  { id: 515, date: '2026-12-07', title: 'Safer connections and more reliable character saves', items: [
    'A broken connection no longer takes down other games. Severely backed-up connections disconnect instead of silently losing updates.',
    'Busy servers limit how many games can start at once, while players can still join games that are already running.',
    'Older character imports can retry after a storage failure. Horse equipment and grooming kits stay with your character between games.',
  ] },
  ...HISTORY,
];

/** Build the displayed news from every entry, not just the archived history. Keep pinned updates first. */
export const NEWS: ChangeEntry[] = [...CHANGELOG.filter((e) => e.pinned), ...CHANGELOG.filter((e) => !e.pinned)];
