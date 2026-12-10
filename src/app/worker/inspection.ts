import { engagementSnapshot, type Engagement } from "../../minds/engagement.ts";
import type { PhysicalBody } from "../../minds/seat/physical-body.ts";
import type { SkillOwners } from "../../skills/framework/skills.ts";
import type { MindReport } from "../../minds/report.ts";
import type { Combatant } from "../../game/combatant.ts";

/**
 * A mind's public ownership and execution facts, with no executor-specific state: what holds the
 * body (its skills' report), and what the mind reports doing (`MindReport`). Plain data where a
 * worker sends it.
 */
export interface Inspected {
  readonly body: Pick<PhysicalBody, "holder" | "level">;
  readonly skills: { readonly report: SkillOwners } | null;
  readonly report: Pick<MindReport, "engagement" | "actions" | "ended"> | null;
}

/** An Arena inspector gets the full engagement on its first read and whenever its fields change. */
export type InspectionUpdate = Omit<Inspected, "report"> & {
  readonly report: Pick<MindReport, "actions" | "ended"> | null;
  readonly engagement?: Engagement | null;
};

export function inspectionUpdates() {
  let last: Engagement | null = null;
  return ({ body, skills, report }: Inspected): InspectionUpdate => {
    const engagement = engagementSnapshot(report?.engagement ?? null, last);
    const changed = engagement !== last;
    last = engagement;
    return { body, skills, report: report && { actions: report.actions, ended: report.ended }, ...(changed ? { engagement } : {}) };
  };
}

/** Apply every update in order, including those between rendered frames. One reader per fighter and bout. */
export function inspectionReader() {
  let engagement: Engagement | null = null;
  return (update: InspectionUpdate): Inspected => {
    if (update.engagement !== undefined) engagement = update.engagement;
    return { body: update.body, skills: update.skills, report: update.report && { ...update.report, engagement } };
  };
}

/** **What an inspector is shown of `fighter`'s mind** as it stands (`Inspected`). */
export function inspectedOf({ body, minded }: Pick<Combatant, "body" | "minded">): Inspected {
  const owners = minded.owners?.();
  const report = minded.report ?? null;
  return { body: { holder: body.holder, level: body.level },
    skills: owners ? { report: owners } : null,
    report: report ? { engagement: report.engagement, actions: report.actions, ended: report.ended } : null };
}
