import type { GaitLimits } from "../skills/framework/locomotion-part.ts";
import type { Running, Skills } from "../skills/framework/skills.ts";
import type { ActionStatus, Ended } from "../skills/framework/action.ts";
import type { KitEntry, MenuAsk, MenuEntry } from "../skills/framework/menu.ts";
import type { NavigationReport } from "../skills/framework/navigation.ts";
import type { Engagement } from "./engagement.ts";

/**
 * **What a body expects of a fight with one foe**, at reach: the share of the foe's full life it
 * expects to deal it a second (`dealt`), and of its own it expects to take (`taken`).
 */
export interface Prospect {
  readonly foe: string;
  readonly dealt: number;
  readonly taken: number;
}

/**
 * **What a mind publishes of itself** (`MindSurface.report`), for a screen and its Commander, never
 * for the rules: what it reports doing (`Engagement`), what it expects of each foe it has priced
 * (`Prospect`), and where it walks, its heading, each of its gaits' limits (`GaitLimits`) and its
 * navigation's report; the skills always on that run now (`Running`); the actions its body has
 * (`KitEntry`), those under way and those ended, and its choices now (`MenuEntry`), all or those a
 * reader asks for (`MenuAsk`), read when asked and changing nothing of it; null for what it does not
 * say. A mind that runs the game's skills publishes theirs and its own (`skillsReport`); any
 * other may publish its own. Each field's owner gives it a new value when it changes and never
 * writes into one it has given: what a mind said is compared by identity and frozen (`saidNow`).
 */
export interface MindReport {
  /** The phase shown on the HUD, available independently of the detailed engagement. */
  readonly phase: string | null;
  /** The foe it is fighting or minding, by id (`Engagement.focus`); null for none, or where it says none. */
  readonly focus: string | null;
  readonly engagement: Engagement | null;
  readonly prospects: readonly Prospect[] | null;
  readonly heading: number | null;
  readonly gaits: readonly GaitLimits[] | null;
  readonly navigation: NavigationReport | null;
  readonly running: readonly Running[] | null;
  readonly kit: readonly KitEntry[] | null;
  readonly actions: readonly ActionStatus[] | null;
  readonly ended: readonly Ended[] | null;
  menu(asked?: MenuAsk): readonly MenuEntry[] | null;
}

/**
 * What a mind says of itself, live (`MindReport`): what the `mind` reports doing, and the rest as
 * its `skills` report it. Its menu moves nothing a mind keeps, whoever reads it and when: its aims
 * are asked keeping nothing (`SkillsActions.menu`).
 */
export function skillsReport(
  skills: Skills, mind: { readonly engagement: Engagement; readonly prospects: readonly Prospect[] },
): MindReport {
  return {
    get phase() { return mind.engagement.phase; },
    get focus() { return mind.engagement.focus ?? null; },
    get engagement() { return mind.engagement; },
    get prospects() { return mind.prospects; },
    get heading() { return skills.report.legs.heading; },
    get gaits() { return skills.legs.gaits; },
    get navigation() { return skills.report.navigation ?? null; },
    get running() { return skills.report.running; },
    kit: skills.actions.kit,
    get actions() { return skills.report.actions; },
    get ended() { return skills.report.ledger; },
    menu: (asked) => skills.actions.menu(asked),
  };
}
