import type { ActionStatus, Ended, Observation } from "../../../skills/framework/action.ts";
import type { Engagement } from "../../../minds/engagement.ts";
import type { MindReport } from "../../../minds/report.ts";
import { sourceWords } from "../../../skills/framework/profile/source.ts";

/**
 * What a planner's report says (`Engagement`), a line each: its focus and phase, its own details
 * as it gives them, what it read to price the fight with where each reading comes from
 * (`sourceWords`), then the offers or candidates a stock planner chose among: an offer valued in
 * life (its terms, its worth, how much it moves the position and what letting it go costs, where it
 * costs anything) as per cent of a body's full life.
 */
function engagementLines(engagement: Engagement): string[] {
  const lines = [`Focus: ${engagement.focus ?? "none"}${engagement.lost ? " (lost)" : ""} · ${engagement.phase}`];
  for (const { label, value } of engagement.details ?? []) lines.push(`${label}: ${value}`);
  if (engagement.reads?.length) {
    const reads = engagement.reads.map((read) => `${read.what}: ${sourceWords(read.source)}`);
    lines.push(`Profiles: ${reads.join(" | ")}`);
  }
  for (const offer of engagement.offers ?? []) {
    const terms = offer.terms;
    const percent = (life: number) => `${(life * 100).toFixed(1)} %`;
    const chosen = offer.name === engagement.phase ? "Chosen · " : "";
    if (!terms) {
      lines.push(`${chosen}${offer.name} · ${offer.worth.toFixed(2)}`);
      continue;
    }
    const letGo = offer.letGo ? `, let go ${percent(offer.letGo)}` : "";
    lines.push(`${chosen}${offer.name} · ${percent(offer.worth)} · ${terms.duration.toFixed(1)} s, `
      + `dealt ${percent(terms.dealt)}, taken ${percent(terms.taken)}, orders ${terms.orders.toFixed(2)} m, `
      + `position ${percent(offer.moves ?? 0)} to ${terms.exit.range.toFixed(2)} m, down ${terms.exit.down.toFixed(2)}${letGo}`);
  }
  for (const candidate of engagement.candidates ?? []) {
    const ready = candidate.readiness;
    const region = candidate.target.region;
    const pending = candidate.key === engagement.pending?.key ? "Pending · " : "";
    const target = `${candidate.target.body}/${region.kind === "mark" ? region.mark : region.segment}`;
    const reason = "reason" in ready ? `: ${ready.reason}` : "";
    const estimate = candidate.estimate ? ` · ${candidate.estimate.value.toFixed(3)} ${candidate.estimate.unit}` : "";
    lines.push(`${pending}${candidate.action} · ${candidate.effector} · ${target} · ${ready.kind}${reason}${estimate}`);
  }
  return lines;
}

/** An observed contact's line: when, in which phase, of which kind, and what it struck. */
function observationLine(observation: Observation): string {
  const struck = observation.struck ? `${observation.struck.body}/${observation.struck.segment}` : "world or object";
  return `${observation.time.toFixed(3)} s · ${observation.phase} · ${observation.kind} · ${struck}`;
}

/** Public candidates, live commitments and exact contact totals for Arena and Lab inspection. */
export function actionReadout() {
  const element = document.createElement("div");
  element.className = "action-readout";
  const decision = document.createElement("div");
  const activity = document.createElement("div");
  element.append(decision, activity);
  let shown: Engagement | null = null;
  let previous = "";
  const text = (value: string) => {
    const row = document.createElement("p");
    row.textContent = value;
    activity.append(row);
  };
  const contacts = (record: ActionStatus | Ended) => {
    const counts = record.contacts.counts;
    const phases = (["prepare", "commit", "release"] as const).map(phase => {
      const kinds = Object.entries(counts[phase]).map(([kind, count]) => `${kind} ${count}`);
      return `${phase}: ${kinds.join(", ")}`;
    });
    const total = Object.values(counts).reduce((sum, phase) => sum + Object.values(phase).reduce((a, b) => a + b, 0), 0);
    text(phases.join("; "));
    for (const observation of record.observations) text(observationLine(observation));
    const omitted = total - record.observations.length;
    if (omitted > 0) text(`${omitted} observation entries omitted; totals include every onset.`);
  };
  return { element, refresh(report: Partial<Pick<MindReport, "engagement" | "actions" | "ended">> | null) {
    // The Arena keeps the same decision between updates. Its provenance can dwarf the visible lines.
    const engagement = report?.engagement ?? null;
    if (shown !== engagement) {
      decision.replaceChildren(...(engagement ? engagementLines(engagement) : []).map(line => {
        const row = document.createElement("p");
        row.textContent = line;
        return row;
      }));
      shown = engagement;
    }
    const state = JSON.stringify([report?.actions, report?.ended]);
    if (state === previous) return;
    const open = activity.querySelector("details")?.open ?? false;
    previous = state;
    activity.replaceChildren();
    if (!report) return;
    for (const action of report.actions ?? []) {
      const holds = action.holds.join(", ") || "none";
      text(`#${action.id} ${action.action} · ${action.effector} · ${action.phase}/${action.stage} · holds ${holds}`);
      contacts(action);
    }
    const ledger = report.ended ?? [];
    if (ledger.length) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      const history = document.createElement("div");
      details.open = open;
      summary.textContent = `Recent endings (${ledger.length})`;
      details.append(summary, history);
      activity.append(details);
      for (const record of ledger) {
        const row = document.createElement("p");
        const reason = record.ending.reason ? `: ${record.ending.reason}` : "";
        const commit = record.contacts.counts.commit;
        const struck = `target ${commit.target}, blocked ${commit.block}, incidental ${commit.incidental}, world ${commit.world}`;
        const omitted = record.observed - record.observations.length;
        const committed = record.committed ? "yes" : "no";
        row.textContent = `#${record.id} ${record.action} · ${record.ending.kind}${reason} · committed ${committed} · ${struck} · `
          + `${record.observed} onsets, ${omitted} omitted`;
        history.append(row);
        for (const observation of record.observations) {
          const event = document.createElement("p");
          event.textContent = observationLine(observation);
          history.append(event);
        }
      }
    }
  } };
}
