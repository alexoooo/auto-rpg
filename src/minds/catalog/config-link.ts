import type { Catalog, EntryRule } from "./catalog.ts";
import type { MindConfig } from "./config.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { renamedMind } from "./renamed.ts";

/** A mind a link carries, as a panel shows it: its config and what is wrong with it (`mindFaults`). */
export interface LinkedMind {
  readonly config: MindConfig;
  readonly faults: readonly string[];
}

/** Named minds a screen offers, by id: a link names one by its id. */
type Presets = Readonly<Record<string, { readonly config: MindConfig }>>;

/** The entry rules of its scenario (`EntryRule`): none where absent. */
export interface Staging {
  readonly entry?: readonly EntryRule[];
}

/** Bind mindLinks to one immutable application context. */
export function mindLinks(catalog: Catalog) {
  const { isKind, partOf, stageRefusal, treeFaults, withoutTuning } = catalog;


  /**
   * What is wrong with `config` for a body of `spec` (`treeFaults`), or that it does not fit the
   * body or meet the scenario's `entry` rules (`stageRefusal`).
   */
  function mindFaults(config: MindConfig, spec: BodySpec, { entry = [] }: Staging = {}): readonly string[] {
    const faults = treeFaults(config);
    if (faults.length > 0) return faults;
    const refused = stageRefusal(spec, config, entry);
    return refused === null ? faults : [`the mind cannot play this body: ${refused}`];
  }

  /**
   * The tree rooted in a mind that `text` holds as JSON, its settings named as today (`renamedMind`)
   * and any research `tuning` dropped; null for text that is none.
   */
  function treeOf(text: string | null): MindConfig | null {
    if (text === null) return null;
    let value: unknown;
    try { value = JSON.parse(text); } catch { return null; }
    const kind = (value as { kind?: unknown } | null)?.kind;
    if (!isKind(kind) || partOf({ kind }).role !== "mind") return null;
    return withoutTuning(renamedMind(value as MindConfig));
  }

  /**
   * **The mind `text` carries** (`writeMind`), for a body of `spec` in a scenario of `entry` rules, faults and all; null for text
   * that is no tree rooted in a mind. Any research `tuning` in it is dropped: a link carries a
   * person's settings and no experiment's.
   */
  function parseMind(text: string | null, spec: BodySpec, entry: readonly EntryRule[]): LinkedMind | null {
    const config = treeOf(text);
    return config && { config, faults: mindFaults(config, spec, { entry }) };
  }

  /** `config` as a link carries it: its tree as JSON, with no part's `tuning`. */
  const writeMind = (config: MindConfig): string => JSON.stringify(withoutTuning(config));

  /**
   * The mind `text` names: one of `presets` by its id, or a whole tree (`parseMind`); null for
   * neither. Its faults are its screen's to find.
   */
  function readMind(text: string | null, presets: Presets): MindConfig | null {
    return text !== null && Object.hasOwn(presets, text) ? presets[text]!.config : treeOf(text);
  }

  /** What a link writes for `config` (`readMind`): the id of the preset whose tree it is, or its whole tree. */
  function mindText(config: MindConfig, presets: Presets): string {
    const text = writeMind(config);
    return Object.keys(presets).find((id) => writeMind(presets[id]!.config) === text) ?? text;
  }
  return { mindFaults, parseMind, writeMind, readMind, mindText };
}
