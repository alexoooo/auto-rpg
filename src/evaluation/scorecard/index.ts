/**
 * **The scorecard**: how a mind fights itself and how well it knows what its choices bring. Its
 * bouts (how they end, the silence, the falls), each draw's beside the others' so a difference is
 * read against the set's own spread; what its decisions were priced to deal and take against what
 * the bout gave (`readScorecard`), by what the chosen offer was priced to do and by what the mind
 * read the foe doing. Two kinds of mind are read on the same cases; which beats which is the
 * match's (`npm run match`). How long a case took to play is the runner's to say, beside its row.
 */
import { recordingKey } from "../../core/world/recording.ts";
import type { Evaluation, Json } from "../evaluation.ts";
import { sha256Text } from "../sha256.ts";
import { createLocomotionIndex } from "../locomotion/index.ts";
import { createScorecardCases, type ScorecardCondition } from "./cases.ts";
import {
  firstStrike,
  KICK_FALL,
  kickFalls,
  kicksAt,
  LOW_DOWN,
  longestUnlanded,
  lowStruck,
  readingSilence,
  type Fall,
  type Lay,
  type Prices,
  type ScorecardReading,
} from "./read.ts";
import { KNOCKOUT_WITHIN } from "../contest.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** Whether a bout ended by a body's life, not by the clock or another rule. */
const knockedOut = (r: ScorecardReading): boolean => r.bars.some((bar) => bar <= 0);

const sum = (xs: readonly number[]): number => xs.reduce((t, x) => t + x, 0);

/** The seconds of a bout with either body down (`ScorecardReading.grounded`). */
const downSeconds = (r: ScorecardReading): number => sum(r.grounded.map(([a, b]) => b - a));

const ratio = (a: number, b: number): string => b > 0 ? (a / b).toFixed(2) : "-";
const pct = (x: number): string => (100 * x).toFixed(1);

/** A set of falls pooled: how many, how many stood again, and their seconds down. */
type FallsPooled = { readonly falls: number; readonly stood: number; readonly seconds: number };

/** The kicks begun at a foe down or at one standing, and the kicker's falls after them. */
type KicksPooled = { readonly kicks: number; readonly falls: number };

/** A set of bouts' readings pooled (`poolOf`): each field is described there. */
type Pool = {
  readonly bouts: number;
  readonly seconds: number;
  readonly byLay: Record<Lay, FallsPooled>;
  readonly all: FallsPooled;
  readonly exposed: number;
  readonly lost: number;
  readonly lowDowns: number;
  readonly lowStruck: number;
  readonly lowLost: number;
  readonly ran: [string, number][];
  readonly kicks: number;
  readonly kickFalls: number;
  readonly kicksAt: KicksPooled[];
  readonly switches: number;
  readonly eitherDown: number;
  readonly bothDown: number;
  readonly reached: { readonly bouts: number; readonly seconds: number };
  readonly firstStrike: { readonly bouts: number; readonly seconds: number };
};

/**
 * A set of bouts read together: how many, how many ended by a body's life, the shares of their
 * fought seconds silent and silent with both standing, and their downs and seconds a bout; each
 * share or mean null where the set has none to read.
 */
type Bouts = {
  readonly bouts: number;
  readonly knockouts: number;
  readonly silent: number | null;
  readonly standing: number | null;
  readonly downs: number | null;
  readonly seconds: number | null;
};

/**
 * **A set of bouts' readings pooled over their falls, kicks and seconds**, as the gates read
 * them: each fall by how it lay (`Lay`) and all; the life lost a second down with the other
 * standing; the falls stood over `LOW_DOWN` s or more, those struck low, and the life they cost
 * while the other stood; the kicks and the kicker's falls after them, all, at a foe down and at
 * one standing; the falls by what the body ran at its last step standing (`Fall.ran`, its course's
 * kind and its gait), the most first; the gait and navigation changes and the seconds of each side; the seconds either
 * and both bodies were down, and of the bouts; and, of the bouts that came within reach and that
 * began a strike, the seconds until each.
 */
function poolOf(readings: readonly ScorecardReading[]): Pool {
  const falls = readings.flatMap((r) => r.sides.flatMap((side) => side.falls));
  const pool = (some: readonly Fall[]): FallsPooled => ({
    falls: some.length,
    stood: some.filter((fall) => fall.stood).length,
    seconds: sum(some.map((fall) => fall.seconds)),
  });
  const lays: readonly Lay[] = ["back", "front", "side"];
  const low = readings.flatMap((r) => r.sides.map(lowStruck));
  const reached = readings.flatMap((r) => r.reached === null ? [] : [r.reached]);
  const first = readings.flatMap((r) => {
    const t = firstStrike(r);
    return t === null ? [] : [t];
  });
  return {
    bouts: readings.length,
    seconds: sum(readings.map((r) => r.seconds)),
    byLay: Object.fromEntries(lays.map((lay) => [lay, pool(falls.filter((fall) => fall.lay === lay))])) as Record<Lay, FallsPooled>,
    all: pool(falls),
    exposed: sum(falls.map((fall) => fall.exposed)),
    lost: sum(falls.map((fall) => fall.lost)),
    lowDowns: sum(low.map((one) => one.of)),
    lowStruck: sum(low.map((one) => one.struck)),
    lowLost: sum(falls.filter((fall) => fall.exposed >= LOW_DOWN).map((fall) => fall.lost)),
    ran: [...falls.reduce((counts, fall) => {
      const key = fall.ran ? `${fall.ran.kind ?? "-"} | ${fall.ran.legs ?? "-"}` : "not read | -";
      return counts.set(key, (counts.get(key) ?? 0) + 1);
    }, new Map<string, number>())].sort((a, b) => b[1] - a[1]),
    kicks: sum(readings.flatMap((r) => r.sides.map((side) => side.kicks.length))),
    kickFalls: sum(readings.flatMap((r) => r.sides.map(kickFalls))),
    kicksAt: (["down", "standing"] as const).map((at) => {
      const each = readings.flatMap((r) =>
        [kicksAt(r.sides[0], r.sides[1]), kicksAt(r.sides[1], r.sides[0])].map((k) => k[at]));
      return { kicks: sum(each.map((k) => k.kicks)), falls: sum(each.map((k) => k.falls)) };
    }),
    switches: sum(readings.flatMap((r) => r.sides.map((side) => side.switches))),
    eitherDown: sum(readings.map(downSeconds)),
    bothDown: sum(readings.map((r) => r.bothDown)),
    reached: { bouts: reached.length, seconds: sum(reached) },
    firstStrike: { bouts: first.length, seconds: sum(first) },
  };
}

/** The lines `poolOf`'s pool is shown in. */
function pooledLines(p: Pool): string[] {
  const row = (label: string, f: FallsPooled) => {
    const share = f.falls ? pct(f.stood / f.falls) : "-";
    const seconds = f.falls ? (f.seconds / f.falls).toFixed(1) : "-";
    return `| ${label} | ${f.falls} | ${f.stood} | ${share} | ${seconds} |`;
  };
  const per = (n: number, of: number) => `${n} of ${of}${of ? ` (${pct(n / of)} %)` : ""}`;
  const lostLying = p.exposed > 0 ? pct(p.lost / p.exposed) : "-";
  const lowCost = p.lowDowns ? pct(p.lowLost / p.lowDowns) : "-";
  const atDown = p.kicksAt[0]!;
  const atStanding = p.kicksAt[1]!;
  const switches = p.seconds > 0 ? (p.switches / (2 * p.seconds)).toFixed(2) : "-";
  const eitherDown = p.seconds > 0 ? pct(p.eitherDown / p.seconds) : "-";
  const bothDown = p.seconds > 0 ? pct(p.bothDown / p.seconds) : "-";
  const bothOfDown = p.eitherDown > 0 ? pct(p.bothDown / p.eitherDown) : "-";
  const reached = p.reached.bouts ? (p.reached.seconds / p.reached.bouts).toFixed(1) : "-";
  const struck = p.firstStrike.bouts ? (p.firstStrike.seconds / p.firstStrike.bouts).toFixed(1) : "-";
  return [
    "Falls by how the body lay the most of its time down; one not stood from is down to the bout's end:",
    "",
    "| Lay | Falls | Stood again | Stood, % | Seconds down a fall |",
    "|---|---|---|---|---|",
    row("back", p.byLay.back),
    row("front", p.byLay.front),
    row("side", p.byLay.side),
    row("all", p.all),
    "",
    "Falls by what the body ran at its last step standing, its course's kind and its gait:",
    "",
    "| Course | Gait | Falls |",
    "|---|---|---|",
    ...p.ran.map(([key, n]) => `| ${key} | ${n} |`),
    "",
    `- Life a body down loses a second the other stands: ${lostLying} % of a life over ${p.exposed.toFixed(0)} s`,
    `- Falls the other stood over ${LOW_DOWN} s or more with a low strike begun: ${per(p.lowStruck, p.lowDowns)}; `
      + `the life each cost the one down while the other stood, on the mean: ${lowCost} %`,
    `- Kicks begun followed within ${KICK_FALL} s by the kicker's fall: ${per(p.kickFalls, p.kicks)}; `
      + `at a foe down ${per(atDown.falls, atDown.kicks)}, at one standing ${per(atStanding.falls, atStanding.kicks)}`,
    `- Gait and navigation changes a second, each side: ${switches}`,
    `- Either body down ${eitherDown} % of the bouts, both ${bothDown} %; both of the time down ${bothOfDown} %`,
    `- First within reach: ${reached} s on the mean, ${p.reached.bouts} of ${p.bouts} bouts; `
      + `first strike begun ${struck} s, ${p.firstStrike.bouts} of ${p.bouts}`,
  ];
}

export const createScorecardIndex = perContext((context: GameContext) => {
  const { mindSubjects } = createLocomotionIndex(context);
  const { SCORECARD_CASES } = createScorecardCases(context);

  const SCORECARD: Evaluation<ScorecardCondition, ScorecardReading> = {
    id: "scorecard",
    title: "The scorecard",
    group: "decisions",
    question: "How does a mind fight itself, and how well does it know what its choices bring?",
    protocols: SCORECARD_CASES,
    defaultProtocol: "warrior",
    analysis: {},
    subjects: (choice) => mindSubjects(choice, ["option-standard"]),
    figures: [
      {
        name: "silent",
        unit: "share of a bout after its first strike in gaps with none begun",
        kind: "mean",
        better: "lower",
        of: (r) => {
          const s = readingSilence(r);
          return s && s.fought > 0 ? s.silent / s.fought : null;
        },
      },
      {
        name: "standing silent",
        unit: "share of a bout after its first strike in gaps with none begun and both bodies standing",
        kind: "mean",
        better: "lower",
        of: (r) => {
          const s = readingSilence(r);
          return s && s.fought > 0 ? s.standing / s.fought : null;
        },
      },
      {
        name: "knockout",
        unit: "share of bouts ended by a body's life",
        kind: "rate",
        better: "higher",
        of: (r) => knockedOut(r),
      },
      {
        name: `knockout within ${KNOCKOUT_WITHIN} s`,
        unit: `share of bouts ended by a body's life within ${KNOCKOUT_WITHIN} s`,
        kind: "rate",
        better: "higher",
        of: (r) => knockedOut(r) && r.seconds <= KNOCKOUT_WITHIN,
      },
      {
        name: "downs",
        unit: "falls a bout, both sides",
        kind: "mean",
        better: "lower",
        of: (r) => r.sides[0].falls.length + r.sides[1].falls.length,
      },
      {
        name: "either down",
        unit: "share of a bout with either body down",
        kind: "mean",
        better: "lower",
        of: (r) => downSeconds(r) / r.seconds,
      },
      {
        name: "both down",
        unit: "share of a bout with both bodies down",
        kind: "mean",
        better: "lower",
        of: (r) => r.bothDown / r.seconds,
      },
      {
        name: "lost lying",
        unit: "share of a life a body down loses a second the other stands, both sides",
        kind: "mean",
        better: "higher",
        of: (r) => {
          const s = sum(r.sides.flatMap((side) => side.falls.map((fall) => fall.exposed)));
          return s > 0 ? sum(r.sides.flatMap((side) => side.falls.map((fall) => fall.lost))) / s : null;
        },
      },
      {
        name: "fall cost",
        unit: `share of a life lost, on the mean, in each fall the other stood over ${LOW_DOWN} s or more, while it stood`,
        kind: "mean",
        better: "higher",
        of: (r) => {
          const long = r.sides.flatMap((side) => side.falls.filter((fall) => fall.exposed >= LOW_DOWN));
          return long.length ? sum(long.map((fall) => fall.lost)) / long.length : null;
        },
      },
      {
        name: "low struck",
        unit: `share of falls the other stood over ${LOW_DOWN} s or more in which it began a strike`,
        kind: "mean",
        better: "higher",
        of: (r) => {
          const [a, b] = r.sides.map(lowStruck);
          return a!.of + b!.of > 0 ? (a!.struck + b!.struck) / (a!.of + b!.of) : null;
        },
      },
      {
        name: "kicker falls",
        unit: `share of kicks begun followed within ${KICK_FALL} s by the kicker's fall`,
        kind: "mean",
        better: "lower",
        of: (r) => {
          const kicks = r.sides[0].kicks.length + r.sides[1].kicks.length;
          return kicks > 0 ? (kickFalls(r.sides[0]) + kickFalls(r.sides[1])) / kicks : null;
        },
      },
      {
        name: "switches",
        unit: "changes of gait or navigation a second, each side",
        kind: "mean",
        better: "lower",
        of: (r) => (r.sides[0].switches + r.sides[1].switches) / (2 * r.seconds),
      },
      {
        name: "out of reach",
        unit: "share of a bout with both bodies standing farther apart than either's strikes reach the other",
        kind: "mean",
        better: "lower",
        of: (r) => r.outOfReach / r.seconds,
      },
      {
        name: "reached",
        unit: "seconds from the start until both bodies first stand within either's strikes' reach of the other; "
          + "none where they never did",
        kind: "mean",
        better: "lower",
        of: (r) => r.reached,
      },
      {
        name: "first strike",
        unit: "seconds from the start until either side first begins a strike; none where neither did",
        kind: "mean",
        better: "lower",
        of: (r) => firstStrike(r),
      },
      {
        name: "longest unlanded",
        unit: "the longest stretch of a bout with no blow taking life, s",
        kind: "mean",
        better: "lower",
        of: (r) => longestUnlanded(r),
      },
    ],
    /** For each subject: its bouts by draw and pooled, and its prices by slice. */
    summary({ subjects, cases }) {
      const lines: string[] = [];
      const json: Record<string, Json> = {};
      for (const subject of subjects) {
        const own = cases.filter((one) => one.subjects[0] === subject.id);
        const draws = [...new Set(own.map((one) => one.condition.draw))].sort((a, b) => a - b);
        const bouts = (rows: typeof own): Bouts => {
          let silent = 0;
          let fought = 0;
          let downs = 0;
          let standing = 0;
          for (const { reading } of rows) {
            const s = readingSilence(reading);
            if (s) {
              silent += s.silent;
              fought += s.fought;
              standing += s.standing;
            }
            downs += reading.sides[0].falls.length + reading.sides[1].falls.length;
          }
          return {
            bouts: rows.length,
            knockouts: rows.filter((one) => knockedOut(one.reading)).length,
            silent: fought > 0 ? silent / fought : null,
            standing: fought > 0 ? standing / fought : null,
            downs: rows.length ? downs / rows.length : null,
            seconds: rows.length ? rows.reduce((t, one) => t + one.reading.seconds, 0) / rows.length : null,
          };
        };
        const byDraw = draws.map((draw) => ({ draw, ...bouts(own.filter((one) => one.condition.draw === draw)) }));
        const all = bouts(own);
        const prices: Record<string, Prices> = {};
        for (const { reading } of own) for (const side of reading.sides) for (const [slice, p] of Object.entries(side.prices)) {
          const q = prices[slice] ??= { n: 0, taken: 0, lost: 0, dealing: 0, dealt: 0, given: 0 };
          q.n += p.n;
          q.taken += p.taken;
          q.lost += p.lost;
          q.dealing += p.dealing;
          q.dealt += p.dealt;
          q.given += p.given;
        }
        const slices = Object.keys(prices).sort((a, b) => (a === "all" ? -1 : b === "all" ? 1 : a.localeCompare(b)));
        const row = (label: string, b: Bouts) => {
          const silent = b.silent === null ? "-" : pct(b.silent);
          const standing = b.standing === null ? "-" : pct(b.standing);
          const means = `${b.downs?.toFixed(2) ?? "-"} | ${b.seconds?.toFixed(0) ?? "-"}`;
          return `| ${label} | ${b.bouts} | ${b.knockouts} | ${silent} | ${standing} | ${means} |`;
        };
        lines.push(
          `${subject.label} (${sha256Text(recordingKey(subject.value)).slice(0, 16)})`,
          "",
          "| Draw | Bouts | Knockouts | Silent, % | Both standing, % | Downs a bout | Seconds a bout |",
          "|---|---|---|---|---|---|---|",
          ...byDraw.map((b) => row(String(b.draw), b)),
          row("all", all),
          "",
          "Priced against given, each side's choices over the span each ran, % of a life each a mean; "
            + "a ratio over 1 a price above what the bout gave; dealt read over the choices priced to deal:",
          "",
          "| Slice | Choices | Priced taken | Lost | Ratio | Dealing | Priced dealt | Given | Ratio |",
          "|---|---|---|---|---|---|---|---|---|",
          ...slices.map((slice) => {
            const p = prices[slice]!;
            const d = p.dealing;
            const taken = `${pct(p.taken / p.n)} | ${pct(p.lost / p.n)} | ${ratio(p.taken, p.lost)}`;
            const dealt = `${d} | ${d ? pct(p.dealt / d) : "-"} | ${d ? pct(p.given / d) : "-"} | ${ratio(p.dealt, p.given)}`;
            return `| ${slice} | ${p.n} | ${taken} | ${dealt} |`;
          }),
          "",
        );
        const pooled = poolOf(own.map((one) => one.reading));
        lines.push(...pooledLines(pooled), "");
        json[subject.id] = { draws: byDraw, all, prices, pooled };
      }
      return { lines, json };
    },
  };

  return { SCORECARD };
});
