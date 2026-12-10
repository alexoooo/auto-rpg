import type { ActionStatus, Ended } from "../../../skills/framework/action.ts";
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
  if (engagement.reads?.length) lines.push(`Profiles: ${engagement.reads.map((read) => `${read.what}: ${sourceWords(read.source)}`).join(" | ")}`);
  for (const offer of engagement.offers ?? []) {
    const terms = offer.terms;
    const percent = (life: number) => `${(life * 100).toFixed(1)} %`;
    lines.push(`${offer.name === engagement.phase ? "Chosen · " : ""}${offer.name} · ${terms ? `${percent(offer.worth)} · ${terms.duration.toFixed(1)} s, dealt ${percent(terms.dealt)}, taken ${percent(terms.taken)}, orders ${terms.orders.toFixed(2)} m, position ${percent(offer.moves ?? 0)} to ${terms.exit.range.toFixed(2)} m, down ${terms.exit.down.toFixed(2)}${offer.letGo ? `, let go ${percent(offer.letGo)}` : ""}`
      : offer.worth.toFixed(2)}`);
  }
  for (const candidate of engagement.candidates ?? []) {
    const ready = candidate.readiness;
    const region = candidate.target.region;
    lines.push(`${candidate.key === engagement.pending?.key ? "Pending · " : ""}${candidate.action} · ${candidate.effector} · ${candidate.target.body}/${region.kind === "mark" ? region.mark : region.segment} · ${ready.kind}${"reason" in ready ? `: ${ready.reason}` : ""}${candidate.estimate ? ` · ${candidate.estimate.value.toFixed(3)} ${candidate.estimate.unit}` : ""}`);
  }
  return lines;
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
    const phases = (["prepare", "commit", "release"] as const).map(phase => `${phase}: ${Object.entries(counts[phase]).map(([kind, count]) => `${kind} ${count}`).join(", ")}`);
    const total = Object.values(counts).reduce((sum, phase) => sum + Object.values(phase).reduce((a, b) => a + b, 0), 0);
    text(phases.join("; "));
    for (const observation of record.observations) text(`${observation.time.toFixed(3)} s · ${observation.phase} · ${observation.kind} · ${observation.struck ? `${observation.struck.body}/${observation.struck.segment}` : "world or object"}`);
    if (total > record.observations.length) text(`${total - record.observations.length} observation entries omitted; totals include every onset.`);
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
      text(`#${action.id} ${action.action} · ${action.effector} · ${action.phase}/${action.stage} · holds ${action.holds.join(", ") || "none"}`);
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
        row.textContent = `#${record.id} ${record.action} · ${record.ending.kind}${record.ending.reason ? `: ${record.ending.reason}` : ""} · committed ${record.committed ? "yes" : "no"} · target ${record.contacts.counts.commit.target}, blocked ${record.contacts.counts.commit.block}, incidental ${record.contacts.counts.commit.incidental}, world ${record.contacts.counts.commit.world} · ${record.observed} onsets, ${record.observed - record.observations.length} omitted`;
        history.append(row);
        for (const observation of record.observations) {
          const event = document.createElement("p");
          event.textContent = `${observation.time.toFixed(3)} s · ${observation.phase} · ${observation.kind} · ${observation.struck ? `${observation.struck.body}/${observation.struck.segment}` : "world or object"}`;
          history.append(event);
        }
      }
    }
  } };
}
