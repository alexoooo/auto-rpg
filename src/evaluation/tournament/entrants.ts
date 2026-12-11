/**
 * **Entrants**: a mind on a character with a loadout, the tournament's subjects. A mind, by its id
 * (`MINDS`) or given whole, enters on each character and representative loadout it fits.
 */
import type { AttributeOverrides } from "../../core/bodies/character-attributes.ts";
import { loadoutKey, type Loadout } from "../../core/bodies/items/carried.ts";
import { offered, presetFitsModel } from "../../minds/catalog/controller.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { BODY_MODELS, type BodyModel } from "../../core/bodies/models.ts";
import { mindJson, mindOf, mindSubject, type Subject, type SubjectChoice } from "../evaluation.ts";
import { TOURNAMENT, type Entrant } from "./cases.ts";
import { FIGHT_ENTRY } from "../../minds/catalog/catalog.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/**
 * The entrant of mind `id` (`config`, shown as `label`) on `model` with `loadout`, its body
 * taking `character` (`MindPreset.character`).
 */
function entrant(
  id: string,
  label: string,
  config: MindConfig,
  model: BodyModel,
  loadout: Loadout,
  character: AttributeOverrides,
): Subject {
  const value: Entrant = { mind: mindJson(config), model, loadout };
  const own = Object.keys(character).length > 0;
  return {
    id: `${id}/${model}/${loadoutKey(loadout)}`,
    label: `${label}, ${model}, ${loadoutKey(loadout)}`,
    models: [model],
    value,
    ...(own ? { character } : {}),
  };
}

export const createTournamentEntrants = perContext((context: GameContext) => {
  const { modelRefusal } = context;
  const { minds: MINDS } = context.catalog;

  /** Whether `config` can play `model` with `character`'s attributes carrying `loadout` in a fight (`modelRefusal`). */
  const fits = (model: BodyModel, config: MindConfig, loadout: Loadout, character: AttributeOverrides): boolean =>
    modelRefusal({ model, loadout, attributes: character }, config, FIGHT_ENTRY) === null;

  /** Mind `id`'s entrants: one for each character and representative loadout it fits. */
  const entrantsOf = (
    id: string,
    label: string,
    config: MindConfig,
    models: readonly BodyModel[] = BODY_MODELS,
    character: AttributeOverrides = {},
  ): Subject[] => models.flatMap((model) => TOURNAMENT.loadouts
    .filter((loadout) => fits(model, config, loadout, character))
    .map((loadout) => entrant(id, label, config, model, loadout, character)));

  /**
   * The entrants `choice` names, in order: a mind's id gives its entrants, an entrant's id
   * (`mind/character/left,right`) that one, a mind given whole its entrants. None names the field:
   * every mind a person may pick (`MindPreset.offered`); any other enters when it is named.
   */
  function entrantSubjects(choice: SubjectChoice): Subject[] {
    const mind = (id: string) => {
      const preset = MINDS[id];
      if (preset === undefined) throw new Error(`no mind ${id}: ${Object.keys(MINDS).join(", ")}`);
      return preset;
    };
    const named = choice.length > 0 ? choice : Object.keys(MINDS).filter((id) => offered(MINDS[id]!));
    return named.flatMap((one) => {
      if (typeof one !== "string") {
        const subject = mindSubject(one.id, one.label, one.value, one);
        const models = BODY_MODELS.filter(model => presetFitsModel(subject, model));
        return entrantsOf(subject.id, subject.label, mindOf(subject.value), models, subject.character);
      }
      if (!one.includes("/")) {
        const preset = mind(one);
        const models = BODY_MODELS.filter(model => presetFitsModel(preset, model));
        return entrantsOf(one, preset.label, preset.config, models, preset.character);
      }
      const [id, model, carried] = one.split("/");
      const loadout = TOURNAMENT.loadouts.find((each) => loadoutKey(each) === carried);
      const preset = mind(id);
      const { label, config, character = {} } = preset;
      const fitsBody = BODY_MODELS.includes(model as BodyModel) && presetFitsModel(preset, model!);
      if (!fitsBody || !loadout || !fits(model as BodyModel, config, loadout, character)) throw new Error(`${one} is no entrant`);
      return [entrant(id, label, config, model as BodyModel, loadout, character)];
    });
  }

  return { entrantSubjects };
});
