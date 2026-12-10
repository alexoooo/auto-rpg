import { attributeEditor } from "../ui/attribute-editor.ts";
import { readAttributes, writeAttributes } from "../../../game/attribute-link.ts";
import type { AttributeOverrides } from "../../../core/bodies/character-attributes.ts";
import { modelLabel, type BodyModel } from "../../../core/bodies/models.ts";
import { MOST_COMPANIONS, partyIds, type Participant } from "../../../game/dungeon/run.ts";
import { ENCOUNTER_MODELS } from "../../../game/dungeon/encounters.ts";

/** Party overrides belong to a slot; enemy overrides belong to a model's encounter template. */
function attributeScope(participant: Participant): string {
  return participant.side === "enemy" ? `enemy.${participant.model}` : participant.id;
}

/** Shared attribute editors for the selected roster and enemy types, held only by this setup. */
export function runAttributes(holder: HTMLElement, search: string) {
  const query = new URLSearchParams(search);
  const drafts = new Map<string, AttributeOverrides>();
  const editors = new Map<string, ReturnType<typeof attributeEditor>>();
  let rows: { scope: string; model: BodyModel; label: string }[] = [];
  const scopes = [...partyIds(MOST_COMPANIONS), ...ENCOUNTER_MODELS.map(m => `enemy.${m}`)];
  for (const scope of scopes) drafts.set(scope, readAttributes(query, scope));
  return {
    update(hero: BodyModel, companions: readonly BodyModel[]) {
      const party = partyIds(companions.length);
      rows = [...[hero, ...companions].map((model, i) => ({ scope: party[i]!, model, label: i === 0 ? "Hero" : `Companion ${i}` })),
        ...ENCOUNTER_MODELS.map(model => ({ scope: `enemy.${model}`, model, label: "Enemies" }))];
      editors.clear();
      holder.replaceChildren(...rows.map(row => {
        const section = document.createElement("section");
        const heading = document.createElement("h3");
        heading.textContent = `${row.label} · ${modelLabel(row.model)}`;
        const editor = attributeEditor({ model: row.model, attributes: drafts.get(row.scope) }, {
          change: values => drafts.set(row.scope, values),
        });
        editors.set(row.scope, editor);
        section.append(heading, editor.element);
        return section;
      }));
    },
    read(): ((participant: Participant) => AttributeOverrides) | null {
      const snapshot = new Map<string, AttributeOverrides>();
      for (const row of rows) {
        const draft = editors.get(row.scope)!.read();
        if (!draft) return null;
        snapshot.set(row.scope, draft);
      }
      return participant => snapshot.get(attributeScope(participant)) ?? Object.freeze({});
    },
    write(url: URL): void {
      const attributes = this.read();
      if (!attributes) return;
      for (const scope of scopes) writeAttributes(url.searchParams, scope, {});
      for (const row of rows) writeAttributes(url.searchParams, row.scope, attributes({ id: row.scope, model: row.model, side: row.scope.startsWith("enemy.") ? "enemy" : "party" }));
    },
  };
}
