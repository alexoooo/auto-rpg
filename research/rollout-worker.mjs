// One rollout at a time (`rollouts.mjs`): each job is answered only when its rollout is done.
// The option fork's hook, the move prior's and the switch costs' are registered first, so a job may
// name an Option, measure its run and give its Mind switch costs (`rollout`'s `option`, its `measure`
// and `switchCosts`); a job that does none plays as it did without them.
import { register } from "node:module";
import { parentPort } from "node:worker_threads";

register("./option-fork-hook.mjs", import.meta.url);
register("./minds/move-prior-hook.mjs", import.meta.url);
register("./minds/switch-costs-hook.mjs", import.meta.url);
const { rollout } = await import("./rollouts.mjs");

parentPort.on("message", async ({ id, ...job }) => {
  try { parentPort.postMessage({ id, result: await rollout(job) }); }
  catch (error) { parentPort.postMessage({ id, error: String(error?.stack ?? error) }); }
});
