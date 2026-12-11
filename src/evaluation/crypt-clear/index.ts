/**
 * **The Crypt-clearing task**: how well does a party Commander bring the hero through generated
 * Crypt levels by itself? Over a fixed set of levels, against each enemy Commander, in repeated
 * trials: the score (`scoreOf`: life at the end less the time's price), the life at the end, the
 * share cleared (the hero standing at the exit) and the time taken. The subject is the party's
 * Commander; the reference is the level-clearer.
 */
import { commanderOf } from "../../minds/command/commander.ts";
import type { CommanderConfig } from "../../minds/command/kind.ts";
import { recordingKey } from "../../core/world/recording.ts";
import type { Evaluation, Json, Subject } from "../evaluation.ts";
import { sha256Text } from "../sha256.ts";
import type { BuiltCrypt } from "../crypt.ts";
import { medianOf } from "../stats.ts";
import { createCryptClearCases, type CryptCondition, type ClearReading } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/** A Commander as a subject. */
const commanderSubject = (id: string, label: string, value: Json): Subject => ({ id, label, value });

export const createCryptClearIndex = perContext((context: GameContext) => {
  const COMMANDERS = context.commanders;
  const { CRYPT_CLEAR_CASES } = createCryptClearCases(context);

  const CRYPT_CLEAR: Evaluation<CryptCondition, ClearReading, BuiltCrypt> = {
    id: "crypt-clear",
    title: "Clearing the Crypt",
    group: "decisions",
    question: "How much life does a party Commander bring the hero to the exit of generated Crypt levels with, "
      + "less a price on the time it takes, against each enemy Commander?",
    protocols: CRYPT_CLEAR_CASES,
    defaultProtocol: "alone",
    analysis: {},
    /** The Commanders named, by kind or given whole. None names the level-clearer. */
    subjects(choice) {
      return (choice.length > 0 ? choice : ["clearer"]).map((one) => {
        if (typeof one !== "string") return commanderSubject(one.id, one.label, one.value);
        const kind = commanderOf(COMMANDERS, one);
        if (kind) return commanderSubject(one, kind.label, kind.defaults as CommanderConfig & Json);
        throw new Error(`${one} is no Commander: name a kind (${Object.keys(COMMANDERS).join(", ")}), or a config`);
      });
    },
    figures: [
      { name: "score", unit: "share of full life", kind: "mean", better: "higher", of: (r) => r.score },
      { name: "life", unit: "share of full life, at the end", kind: "mean", better: "higher", of: (r) => r.life },
      { name: "cleared", unit: "share of runs", kind: "rate", better: "higher", of: (r) => r.status === "won" },
      { name: "time", unit: "s, of those cleared", kind: "median", better: "lower", of: (r) => r.status === "won" ? r.seconds : null },
      {
        name: "foes defeated",
        unit: "share of the level's",
        kind: "mean",
        better: "higher",
        of: (r) => r.enemies ? r.defeated / r.enemies : null,
      },
    ],
    /** Each subject's runs, by enemy Commander, then each run in the conditions' order. */
    summary({ subjects, cases }) {
      const rows = cases.map(({ subjects: [id], condition, reading }) => ({
        subject: id,
        seed: condition.seed,
        trial: condition.trial,
        against: condition.enemies.kind,
        ...reading,
      }));
      const kinds = [...new Set(rows.map((row) => row.against))];
      return {
        lines: subjects.flatMap((subject) => {
          const own = rows.filter((row) => row.subject === subject.id);
          return [
            `${subject.label} (${sha256Text(recordingKey(subject.value)).slice(0, 16)})`,
            "",
            "| Enemies | Runs | Score, mean | Life at the end, mean | Cleared | Median time cleared, s | Foes defeated, mean share |",
            "|---|---|---|---|---|---|---|",
            ...kinds.map((kind) => {
              const of = own.filter((row) => row.against === kind);
              const mean = (values: readonly number[]) => values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
              const won = of.filter((row) => row.status === "won");
              const score = mean(of.map((row) => row.score)).toFixed(3);
              const life = mean(of.map((row) => row.life)).toFixed(3);
              const time = medianOf(won.map((row) => row.seconds))?.toFixed(1) ?? "none";
              const defeated = mean(of.map((row) => row.enemies ? row.defeated / row.enemies : 0)).toFixed(2);
              return `| ${kind} | ${of.length} | ${score} | ${life} | ${won.length}/${of.length} | ${time} | ${defeated} |`;
            }),
            "",
            "| Enemies | Level | Trial | Ended | Score | Life | Seconds | Route left, m, of | Pace, m/s | Foes defeated |",
            "|---|---|---|---|---|---|---|---|---|---|",
            ...own.map((row) => {
              const run = `${row.against} | ${row.seed} | ${row.trial}`;
              const outcome = `${row.status} | ${row.score.toFixed(3)} | ${row.life.toFixed(3)} | ${row.seconds.toFixed(1)}`;
              const left = `${row.left.toFixed(1)} of ${row.route.toFixed(1)}`;
              return `| ${run} | ${outcome} | ${left} | ${row.pace.toFixed(2)} | ${row.defeated}/${row.enemies} |`;
            }),
            "",
          ];
        }),
        json: rows,
      };
    },
  };

  return { CRYPT_CLEAR };
});
