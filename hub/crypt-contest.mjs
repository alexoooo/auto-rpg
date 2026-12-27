/**
 * **What a study plays the empty-handed Warrior on** (`Contest`, `model.ts`): the Rootbound Crypt, or one skeleton lying limp on open
 * ground (`fallen-play.mjs`), a start a seed, a set of them one of `POST /tasks/rootbound`'s.
 */
import { changed } from "./crypt-play.mjs";
import { FIGURES as FALLEN } from "./fallen-play.mjs";
import { mixFault } from "./mixed.mjs";
import { SET } from "./study.ts";

/** What each of a Crypt start's figures (`figuresOf`) is, and which way is better. */
const CRYPT = {
  won: { says: "all three killed and the door reached within 180 s: 1, else 0", better: "higher" },
  seconds: { says: "time to clear, s, 180 where not won", better: "lower" },
  falls: { says: "times he went down", better: "lower" },
  unbroken: { says: "won with no gap over 10 s between damage: 1, else 0", better: "higher" },
  killed: { says: "when the last of them died, s, 180 where one lived", better: "lower" },
  down: { says: "time he lay on the ground, s", better: "lower" },
  longest: { says: "the longest gap between damage, s", better: "lower" },
  kicks: { says: "low kicks begun", better: null },
  walking: { says: "time walking to a low kick's spot beside a fallen foe, s", better: null },
  life: { says: "life he had left", better: "higher" },
};

/** Where a study's starts begin: past every seed the Crypt's own sets and its plan have read. */
const FROM = 20000;

/**
 * One of them for the hub's studies, its starts read for `figures` and asked with `scene` beside. `fighter` is the Warrior as the game has
 * him, `{ mind, skills }` and in the Crypt his `party`, `refused` says why the game does not take one, and `ask(asked, ended)` has a set
 * played, answers as its route does, and calls `ended` once it is over with its log's name, its commit, its hours and its plays, null
 * where it did not end.
 */
const contest = (figures, scene) => ({ fighter, refused, ask }) => ({
  from: FROM, fighter, figures,
  changed: (base, change) => changed(base, [change]),
  fault(base, changes) {
    const list = Object.entries(changes).map(([name, change]) => ({ name, ...change })), fake = list.find(change => change.fakes);
    // What is faked is no change he could be given: a best fighter that held one could not be put in the game.
    if (fake) return `${fake.name}: a fake says what a skill mended would be worth (POST /tasks/rootbound), and is no change to him`;
    return mixFault(base, list, SET, refused);
  },
  play: ({ fighter: base, changes, starts }, by) => new Promise(done => {
    const list = Object.entries(changes).map(([name, change]) => ({ name, ...change }));
    const { status, body } = ask({ by, set: starts.join(","), ...scene, ...base, ...list.length && { changes: list } }, ({ plays, ...ended }) =>
      done(plays ? { ...ended, plays } : { stopped: `it did not play to its end, see .tmp/rootbound/${ended.log}.log` }));
    if (status !== 202) done({ stopped: body.error });
  }),
});

export const cryptContest = contest(CRYPT, {});
export const fallenContest = contest(FALLEN, { fallen: true });
