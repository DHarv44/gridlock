// Kids (docs/SPRINT.md 24). A FIXED RULE: a child (PedArchetype.child) can never be hurt or
// targeted by anything: shots and blasts pass them by, vehicles brush them aside, fire doesn't catch
// them, melee goes through them, and aim (a player's or anyone's) skips them. Every damage path and
// every target pick asks this, on the server and in the client's aim.

/** Whether nothing may hurt or target them. */
export const untouchable = (spec: { child?: boolean } | undefined): boolean => !!spec?.child;
