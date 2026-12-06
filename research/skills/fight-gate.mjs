/**
 * **The numbers a skill's fight reading is taken at** (`fightReader`, `hub/fights.mjs`): part of
 * the code a measure reads (`FIGHTS`), so a measure is of the code at them.
 */

/**
 * Under how many nudges a fight state is forked, and how many of the measuring protocol's bouts a
 * matchup with no bank is banked on (`bank.mjs --bouts`), each from both sides.
 */
export const FIGHT_NUDGES = 4, FIGHT_BOUTS = 6;

/**
 * **How many fight states a code is read at**, its skill added and on offer (`fork-bank.mjs
 * --skill`), shared among its matchups, each forking its share of what those before it did not (one
 * where the skill is never on offer, a body that falls limp, forks none). Every reading is whole:
 * a game is forked at about these states once (`fork-bank.mjs --total`, their order drawn once, so
 * two codes are read at the same states wherever the skill is on offer at them under both, and a
 * change is set beside its baseline at those), and its gate decides on them (`notWinning`). At
 * the head punch's spread, about 0.1 a state, 960 states read a gap to about ±0.003 and a change
 * against its baseline to about ±0.002, an hour of forks a game. A quarter of them read ±0.0055,
 * and its gate, twice that, passed nothing under 0.011 of a bar where the head punch read 0.002
 * to 0.007 ahead on five games running: a reading whose error is the size of what it reads says
 * neither that a skill helps nor which change to it does.
 * Read at more states each time it is asked, a gate at twice its error passes a skill that does
 * not help many times more often than the one in forty it says.
 */
export const FIGHT_GATE = 960;
