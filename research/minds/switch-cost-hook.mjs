/**
 * The load hook that lets a fork's Mind read switch costs of its own (`rollout`'s `switchCost`,
 * `rollouts.mjs`): it rewrites their reader (`switchCost`, `src/minds/option/predictions/switch-cost.ts`)
 * to read `globalThis.__switchCosts` in place of the asset while it is set, as it is while a fork's
 * bout is built. With none set, the reader reads the asset as it always does. It sets
 * `globalThis.__switchCostsHook`, so `rollout` knows it is in place.
 */
const READER = "/src/minds/option/predictions/switch-cost.ts";
const HEAD = /export function switchCost\(value: SwitchCostFit, body: BodySpec\): SwitchCost \| null \{\r?\n/;
const MARK = "\nglobalThis.__switchCostsHook = true;\n";
const textOf = (source) => typeof source === "string" ? source : new TextDecoder().decode(source);

export async function load(url, context, next) {
  const out = await next(url, context);
  if (!url.endsWith(READER)) return out;
  const text = textOf(out.source);
  if (!HEAD.test(text)) throw new Error("the switch costs' reader no longer starts where its hook looks");
  return { ...out, source: text.replace(HEAD, (head) => `${head}  value = globalThis.__switchCosts ?? value;\n`) + MARK };
}
