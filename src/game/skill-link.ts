import type { SkillChoices } from "../core/bodies/spec/body.ts";

/** Each skill that went because another does all it did, or that goes by another name now, and that other. */
const REPLACED: Readonly<Record<string, string>> = Object.freeze({
  "local-navigation/local-navigation": "visibility-navigation/visibility-navigation",
  "bonk/swing": "club-swing/head",
  "club-blow/swing": "club-swing/trunk",
});

/**
 * `skills`, as an older link or the hub's record names them, under what the game has today
 * (`REPLACED`); `skills` itself where it names none that went.
 */
export const skillsToday = (skills: SkillChoices): SkillChoices =>
  skills.some((one) => Object.hasOwn(REPLACED, one))
    ? Object.freeze([...new Set(skills.map((one) => REPLACED[one] ?? one))]) : skills;

/**
 * **A scoped character's skills from a setup link** (`<scope>.skills=straight-punch/moving,low-kick/swing`):
 * each `skill/variation` it holds, none for an empty value; undefined where the link names none,
 * so its character's (`Character.skills`). A malformed name is kept as written, for the
 * character's resolution to refuse with its reason (`resolveCharacterChecked`).
 */
export function readSkills(query: URLSearchParams, scope: string): SkillChoices | undefined {
  const text = query.get(`${scope}.skills`);
  if (text === null) return undefined;
  return skillsToday(Object.freeze(text.split(",").map((one) => one.trim()).filter(Boolean)));
}

/** Writes `skills` as `scope`'s link parameter (`readSkills`); undefined removes it, its character's. */
export function writeSkills(query: URLSearchParams, scope: string, skills: SkillChoices | undefined): void {
  const key = `${scope}.skills`;
  if (skills === undefined) query.delete(key);
  else query.set(key, skills.join(","));
}
