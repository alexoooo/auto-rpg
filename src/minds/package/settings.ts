import type { PackageSetting, PackageSettings } from "./format.ts";

/** Whether `value` is one that `setting` may hold. */
export function mayHold(setting: PackageSetting, value: unknown): value is boolean | number | string {
  switch (setting.kind) {
    case "switch": return typeof value === "boolean";
    case "number": return typeof value === "number" && value >= setting.least && value <= setting.most;
    case "choice": return setting.options.some((one) => one.value === value);
  }
}

/** What `setting` is under `settings`, by its own id alone; what it starts at where nothing sets it. */
export const settingIn = (setting: PackageSetting, settings: PackageSettings): unknown =>
  Object.hasOwn(settings, setting.id) ? settings[setting.id] : setting.start;

/**
 * **What `settings` sets of an AI that offers `offered`**, in the order it offers them: what it offers no more, what a setting may not
 * hold, and what it starts at are left out, so one choice is always written one way. An address may have none, which sets nothing.
 */
export const heldSettings = (offered: readonly PackageSetting[], settings: PackageSettings | null | undefined): PackageSettings =>
  Object.fromEntries(offered.flatMap((setting) => {
    const value = settingIn(setting, settings ?? {});
    return value !== setting.start && mayHold(setting, value) ? [[setting.id, value]] : [];
  }));
