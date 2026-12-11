import { describeMind } from "../../../minds/catalog/catalog.ts";
import type { Inspected } from "../../worker/inspection.ts";
import { GAME, partOf } from "../../catalog.ts";
import { commandsBody } from "../../../control/body.ts";
import type { MindConfig } from "../../../minds/catalog/config.ts";
import type { Staging } from "../../../minds/catalog/config-link.ts";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { mindEditor } from "./mind-editor.ts";
import { actionReadout } from "./action-readout.ts";

/** A mind as it runs, shown (`mindInspector`). */
export interface MindInspector {
  readonly element: HTMLElement;
  /** Shows what the mind reports now. */
  refresh(): void;
}

/** Live owners and configured component paths come from the runtime and its controller. */
export function mindInspector(config: MindConfig, spec: BodySpec, inspected: () => Inspected | null,
  staging: Staging = {}): MindInspector {
  const element = document.createElement("div");
  const live = document.createElement("dl");
  element.className = "mind-inspector";
  live.className = "mind-live";
  const tree = mindEditor(config, { spec, ...staging, readOnly: true });
  const actions = actionReadout();
  const described = describeMind(GAME, spec, config);
  const diagnostics = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Diagnostics";
  diagnostics.append(summary, live, actions.element);
  element.append(tree.element, diagnostics);
  const row = (term: string): HTMLElement => {
    const name = document.createElement("dt");
    const value = document.createElement("dd");
    name.textContent = term;
    live.append(name, value);
    return value;
  };
  const has = row("Has the body");
  const holderRows = new Map<string, HTMLElement>();
  if (described) row("Configured services").textContent = described.components.filter(component => component.role !== "option")
    .map(component => partOf(component.config).label).join(", ") || "None";
  return { element, refresh() {
    const now = inspected();
    const report = now?.skills?.report;
    has.textContent = !now ? "no body" : commandsBody(now.body) ? "its mind" : now.body.holder;
    const holding = new Set<string>();
    for (const key of Object.keys(report?.holders ?? {})) if (!holderRows.has(key)) holderRows.set(key, row(key));
    for (const [key, value] of holderRows) {
      const holder = report?.holders?.[key];
      if (holder === undefined) {
        value.textContent = "—";
        continue;
      }
      if (typeof holder === "number") {
        const action = report?.actions?.find(action => action.id === holder);
        value.textContent = action ? `${action.action} #${holder} · ${action.phase}` : `instance #${holder}`;
        for (const source of described?.actions ?? []) {
          if (source.action.name === action?.action && source.path !== null) holding.add(JSON.stringify(source.path));
        }
      } else {
        const owner = report?.defaultOwners?.[key];
        const component = described?.components.find(component => component.owner === owner);
        if (component) value.textContent = `${partOf(component.config).label}${component.path === null ? " (implicit)" : ""}`;
        else value.textContent = owner ?? "Default control";
        if (component?.path) holding.add(JSON.stringify(component.path));
      }
    }
    for (const block of tree.element.querySelectorAll<HTMLElement>(".mind-part[data-path]")) {
      block.classList.toggle("live", holding.has(block.dataset.path!));
    }
    actions.refresh(now?.report ?? null);
  } };
}
