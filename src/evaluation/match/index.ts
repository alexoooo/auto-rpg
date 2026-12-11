/**
 * **The standard match**: does one mind beat another, each on each side, over the protocol's
 * bodies, loadouts, levels and gaps? A claim names the match's digest.
 */
import { loadoutKey } from "../../core/bodies/items/carried.ts";
import { recordingKey } from "../../core/world/recording.ts";

import { mindSubject, type Evaluation, type Json, type Table } from "../evaluation.ts";
import { sha256Text } from "../sha256.ts";
import { CONTEST_FIGURES, type BoutReading } from "../contest.ts";

import { createMatchCases, type MatchCondition } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";
import { type ArenaSeat as Side, otherSeat as otherSide } from "../../game/arena/seat.ts";

const digest = (value: Json | string): string => sha256Text(typeof value === "string" ? value : recordingKey(value)).slice(0, 16);

type Bout = Table<MatchCondition, BoutReading>["cases"][number];

/** A's score over `bouts` (a win 1, a draw a half), and its bouts, wins, draws and losses. */
function tally(bouts: readonly { bout: Bout; a: Side }[]) {
  const t = { bouts: bouts.length, wins: 0, draws: 0, losses: 0 };
  for (const { bout, a } of bouts) bout.reading.winner === null ? t.draws++ : bout.reading.winner === a ? t.wins++ : t.losses++;
  return { ...t, score: t.bouts ? (t.wins + t.draws / 2) / t.bouts : null };
}

export const createMatchIndex = perContext((context: GameContext) => {
  const { controllers: CONTROLLERS, minds: MINDS } = context.catalog;
  const { MATCH_CASES } = createMatchCases(context);

  const MATCH: Evaluation<MatchCondition, BoutReading> = {
    id: "match",
    title: "The standard match",
    group: "fighters",
    question: "Does one mind beat another, each on each side, over fixed bodies, loadouts, levels and gaps?",
    protocols: MATCH_CASES,
    defaultProtocol: "standard",
    analysis: {},
    subjects(choice) {
      return choice.map((one) => {
        if (typeof one !== "string") return mindSubject(one.id, one.label, one.value, one);
        if (Object.hasOwn(MINDS, one)) return mindSubject(one, MINDS[one].label, MINDS[one].config, MINDS[one]);
        if (Object.hasOwn(CONTROLLERS, one)) return mindSubject(one, CONTROLLERS[one].label, CONTROLLERS[one].defaults);
        const minds = Object.keys(MINDS).join(", ");
        const kinds = Object.keys(CONTROLLERS).join(", ");
        throw new Error(`${one} is no mind: name a mind (${minds}), a kind (${kinds}), or a config`);
      });
    },
    figures: CONTEST_FIGURES,
    /**
     * The match's digest over its bouts' digests with the first mind on the left, then the second,
     * each in the conditions' order; each mind's digest; and the first mind's score by what the
     * protocol varies.
     */
    summary({ subjects, cases }) {
      const [a, b] = subjects;
      const aLeft = cases.filter((bout) => bout.subjects[0] === a.id);
      const bLeft = cases.filter((bout) => bout.subjects[0] === b.id);
      const bouts = [...aLeft, ...bLeft].map((bout) => ({ bout, a: (bout.subjects[0] === a.id ? "left" : "right") as Side }));
      const by = (key: (one: { bout: Bout; a: Side }) => string) =>
        Object.fromEntries([...new Set(bouts.map(key))].map((k) => [k, tally(bouts.filter((one) => key(one) === k))]));
      const score = {
        all: tally(bouts),
        side: by((one) => one.a),
        bodies: by(({ bout, a: side }) => `${bout.condition[side]} v ${bout.condition[otherSide(side)]}`),
        loadout: by(({ bout }) => loadoutKey(bout.condition.loadout)),
        level: by(({ bout }) => bout.condition.level),
        gap: by(({ bout }) => `${bout.condition.level} ${bout.condition.gap}`),
        ending: by(({ bout, a: side }) => {
          if (bout.reading.winner === null) return "draw";
          return `${bout.reading.winner === side ? "won" : "lost"} by ${bout.reading.ending}`;
        }),
      };
      const match = digest(bouts.map(({ bout }) => bout.digest).join());
      const lines = [
        `match ${match}`,
        `a: ${a.label} (${digest(a.value)}); b: ${b.label} (${digest(b.value)})`,
        "",
        "| a's body | b's body | Hands (left,right) | Level | Gap, m | a's side | Winner | Ending | Seconds | Blows | a's bar | b's bar |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|",
        ...bouts.map(({ bout: { condition: c, reading: r }, a: side }) => {
          const bars = { left: r.bars[0], right: r.bars[1] };
          const other = otherSide(side);
          const winner = r.winner === null ? "draw" : r.winner === side ? "a" : "b";
          const setting = `| ${c[side]} | ${c[other]} | ${loadoutKey(c.loadout)} | ${c.level} | ${c.gap} | ${side} |`;
          const outcome = `${winner} | ${r.ending} | ${r.seconds.toFixed(1)} | ${r.blows}`;
          return `${setting} ${outcome} | ${bars[side].toFixed(2)} | ${bars[other].toFixed(2)} |`;
        }),
        "",
        "a's score (a win 1, a draw a half), by what the protocol varies:",
        "",
        "| Over | Bouts | Won | Drawn | Lost | Score |",
        "|---|---|---|---|---|---|",
        ...Object.entries(score).flatMap(([over, table]) => Object.entries(over === "all" ? { all: table } : table).map(([key, t]) => {
          const name = over === "all" ? "all" : `${over}: ${key}`;
          return `| ${name} | ${t.bouts} | ${t.wins} | ${t.draws} | ${t.losses} | ${t.score!.toFixed(3)} |`;
        })),
      ];
      const minds = { a: { label: a.label, digest: digest(a.value) }, b: { label: b.label, digest: digest(b.value) } };
      return { lines, json: { digest: match, minds, score } };
    },
  };

  return { MATCH };
});
