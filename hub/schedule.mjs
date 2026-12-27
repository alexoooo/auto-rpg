/**
 * **The hub's jobs, in the order asked** (`scheduler`). A skill job has a lane (`task`: a task's
 * id, or its probes' lane apart from it), and the sets of lapses have one between them. It runs
 * beside jobs of other lanes, `most` at once of its `pool`, and never beside a job of its own lane.
 * A job of no lane (the ratings' bouts and compute readings) runs alone, so nothing of the hub's
 * runs beside a reading of compute.
 *
 * Each pool is counted apart from the others: the workers' probes (`"probes"`) beside the hub's own
 * measures and searches (`"jobs"`). When they shared one count, three measures reading fights held
 * every probe back for an hour and a half.
 *
 * A job that may not start yet waits and keeps its place. A job that runs alone holds back every job
 * asked after it, so it is never passed over, but a probe (`"probes"`), which is looked at before
 * every other job waiting: a probe is minutes, a rating half an hour. The check of a fix (`"fixes"`) is looked at before them all.
 * While `held()` nothing begins; `resume()` looks again.
 * While the hub ran one job at a time, one task's look waited an hour behind another task's fight reading;
 * while a set of lapses ran alone, four sets waited on one probe with half the machine idle.
 *
 * A job asked is withdrawn by what asking it gives back, while it waits (true; false, it has begun).
 * `running()`, on what the scheduler gives, is the jobs that have begun and not ended; `waiting()`, those
 * asked and not begun, in the order asked. Each says what asked it (`what`), where it was given.
 */
export function scheduler(most, { failed = (error) => console.error(`a job stopped: ${error.stack ?? error}`), held: standing = () => false } = {}) {
  const waiting = [], begun = new Set(), busy = new Set(), pools = new Map();
  let running = 0, alone = false;
  const inPool = (pool) => pools.get(pool) ?? 0;
  const said = ({ task, pool, what }) => ({ task: task ?? null, pool, ...what === undefined ? {} : { what } });
  const next = () => {
    if (standing()) return;
    let held = false;
    // Fixes first and then probes, each kind in the order asked.
    const turn = ({ pool }) => pool === "fixes" ? 0 : pool === "probes" ? 1 : 2, turns = [...waiting].sort((a, b) => turn(a) - turn(b));
    for (const one of turns) {
      if (alone) break;
      const lone = one.task === undefined;
      // A lone job waits for every running job to end, and the jobs after it wait behind it.
      if (held) continue;
      if (lone && running > 0) { held = true; continue; }
      // A task's job waits for a free place in its pool and for its own lane's job to end; later jobs may pass it.
      if (!lone && (inPool(one.pool) >= most || busy.has(one.task))) continue;
      waiting.splice(waiting.indexOf(one), 1);
      running++;
      pools.set(one.pool, inPool(one.pool) + 1);
      if (lone) alone = true; else busy.add(one.task);
      const at = { ...said(one), since: new Date().toISOString() };
      begun.add(at);
      Promise.resolve().then(one.job).catch(failed).finally(() => {
        running--;
        begun.delete(at);
        pools.set(one.pool, inPool(one.pool) - 1);
        if (lone) alone = false; else busy.delete(one.task);
        next();
      });
    }
  };
  /** Run `job` in its turn: in the lane `task` where given, else alone; counted in `pool`, asked by `what`. What withdraws it while it waits. */
  const ask = (job, task = undefined, pool = "jobs", what = undefined) => {
    const one = { job, task, pool, what, asked: new Date().toISOString() };
    waiting.push(one);
    next();
    return () => {
      const at = waiting.indexOf(one);
      if (at < 0) return false;
      waiting.splice(at, 1);
      next();
      return true;
    };
  };
  return Object.assign(ask, { resume: next, running: () => [...begun], waiting: () => waiting.map((one) => ({ ...said(one), asked: one.asked })) });
}
