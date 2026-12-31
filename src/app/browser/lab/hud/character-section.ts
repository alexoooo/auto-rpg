import { appearancesFor, wearsClothing } from "../../../../game/appearance/appearance.ts";
import { garmentsFor, SLOTS, wearing, wornIn, type Slot } from "../../../../game/appearance/garments.ts";
import { modelCharacter } from "../../../../core/bodies/models.ts";
import { LOOKS, wornBy } from "../../../../game/appearance/models.ts";
import { loadoutAttributes } from "../../../../game/lab/loadout.ts";
import { attributeEditor } from "../../ui/attribute-editor.ts";
import { LAB_HANDS, MODELS, labStaging } from "../../../../game/lab/scenarios.ts";
import { labPresets, labWithMind, scenarioMind } from "../../setup.ts";
import { CARRIED, carriedName } from "../../../../core/bodies/items/carried.ts";
import { choice, fold, following, group, menu, when, type Control } from "../../ui/controls.ts";
import { mindEditor } from "../../ui/mind-editor.ts";
import { writeMind } from "../../setup.ts";
import type { LabPage } from "./sections.ts";
import type { BodySpec } from "../../../../core/bodies/spec/body.ts";

const HANDS: Readonly<Record<(typeof LAB_HANDS)[number], string>> = { right: "Right hand", left: "Left hand" };
const HOLDS = CARRIED.map((value) => ({ value, name: carriedName(value) }));

/** A limb's name as a person reads it: `leg.front.left`, "Left front leg". */
const limbName = (name: string): string => {
  const words = name.split(".").reverse().join(" ");
  return words[0]!.toUpperCase() + words.slice(1);
};

/** None, or one of `spec`'s limbs. */
const limbChoices = (spec: BodySpec) => [
  { value: null, name: "None" },
  ...spec.wounds.limbs.map((limb) => ({ value: limb.name, name: limbName(limb.name) })),
];

/**
 * The character, in the order each part depends on the last: its body (a limb of it crippled, one
 * cut off, or none), what the body holds and wears, and the mind that drives them, its tree folded away until opened.
 */
export function characterSection(page: LabPage): readonly Control[] {
  const attributes = attributeEditor({ model: page.shown.model, attributes: loadoutAttributes(page.shown) }, {
    apply: values => page.load({ ...page.shown, attributes: values, steadiness: null, haste: null }),
  });
  let key = JSON.stringify([page.shown.model, loadoutAttributes(page.shown)]);
  const attributeControl: Control = { element: attributes.element, refresh() {
    const next = JSON.stringify([page.shown.model, loadoutAttributes(page.shown)]);
    if (next !== key) {
      key = next;
      attributes.set({ model: page.shown.model, attributes: loadoutAttributes(page.shown) });
    }
  } };
  return [
    group("Body", [
      choice("Type", MODELS.map(({ id, name }) => ({ value: id, name })), () => page.shown.model,
        (model) => page.load({ ...page.shown, model, appearance: "default", wears: wornBy(modelCharacter(model)) })),
      when(() => appearancesFor(page.shown.model).length > 1,
        following(() => page.shown.model, model => menu("Appearance", appearancesFor(model).map(row => ({ value: row.id, name: row.name })),
          () => page.shown.appearance, appearance => page.show({ ...page.shown, appearance })))),
      attributeControl,
      following(() => page.spec, spec => menu("Crippled", limbChoices(spec), () => page.shown.crippled,
        crippled => page.load({ ...page.shown, crippled }))),
      following(() => page.spec, spec => menu("Cut off", limbChoices(spec), () => page.shown.cut,
        cut => page.load({ ...page.shown, cut }))),
    ]),
    group("Items", [
      ...LAB_HANDS.map((hand) =>
        choice(HANDS[hand], HOLDS, () => page.shown[hand], (one) => page.load({ ...page.shown, [hand]: one }))),
    ]),
    when(() => wearsClothing(page.shown.model, page.shown.appearance),
      following(() => page.shown.model, model => group("Clothes", (Object.keys(SLOTS) as Slot[]).flatMap((slot) => {
        const garments = garmentsFor(LOOKS[model].art, slot);
        return garments.length === 0 ? [] : [menu(SLOTS[slot], garments, () => wornIn(page.shown.wears, slot),
          (garment) => page.show({ ...page.shown, wears: wearing(page.shown.wears, slot, garment) }))];
      })))),
    group("Mind", [
      following(() => page.spec, spec => {
        const presets = labPresets(spec, page.shown.scenario, page.shown);
        return choice("Preset", presets.map(preset => ({ value: preset.id, name: preset.label })),
          () => presets.find(preset => writeMind(preset.config) === writeMind(page.shown.mind))?.id ?? "",
          // A preset's character comes with it (`MindPreset.character`).
          id => {
            const preset = presets.find(preset => preset.id === id);
            if (!preset) return;
            const withMind = labWithMind(page.shown, preset.config);
            page.load({ ...withMind, ...(preset.character ? { attributes: { ...page.shown.attributes, ...preset.character } } : {}) });
          });
      }),
      // Its tree, drawn again for each body loaded; a change loads a body under the mind changed.
      fold("Edit the mind", [following(() => page.spec, (spec) => {
        const editor = mindEditor(page.shown.mind, {
          spec,
          ...labStaging(page.shown.scenario),
          onFault: `${scenarioMind(page.shown.scenario).label} is used`,
          onChange: (mind) => page.load(labWithMind(page.shown, mind)),
        });
        return { element: editor.element, refresh() {} };
      })]),
    ]),
  ];
}
