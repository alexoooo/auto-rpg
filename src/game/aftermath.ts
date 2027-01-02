/** How long a game plays on once it is decided, s: long enough to see whoever fell last reach the ground. */
const AFTERMATH_SECONDS = 3;

/** How much of a game's aftermath is left at `clock`, s, where it was decided at `ended`; endless while it is not. */
export const aftermathLeft = (ended: number | null, clock: number): number => ended === null ? Infinity : ended + AFTERMATH_SECONDS - clock;
