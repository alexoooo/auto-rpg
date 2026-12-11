/**
 * **The hub's jobs, in the order asked** (`scheduler`): a skill job (`task`, its lane: a task's id, or
 * its probes' apart from it) runs beside another lane's, `most` at once of its `pool`, and never
 * beside its own lane's; a job of no lane (the ratings' bouts, compute readings and lapses) runs
 * alone, so nothing of the hub's runs beside a reading of compute. A pool is counted apart from the
 * others: the workers' probes (`"probes"`) beside the hub's own measures and searches (`"jobs"`),
 * where three measures reading fights held every probe for an hour and a half. A job that may not
 * start yet waits and keeps its place: one alone holds back those asked after it, so it is never
 * passed over. One task's look waited an hour behind another's fight reading while they ran one at a
 * time.
 */
export function scheduler(most, failed = (error) => console.error(`a job stopped: ${error.stack ?? error}`)) {
  const waiting = [], busy = new Set(), pools = new Map();
  let running = 0, alone = false;
  const inPool = (pool) => pools.get(pool) ?? 0;
  const next = () => {
    for (let k = 0; k < waiting.length && !alone; k++) {
      const one = waiting[k];
      if (one.task === undefined ? running > 0 : inPool(one.pool) >= most || busy.has(one.task)) { if (one.task === undefined) return; continue; }
      waiting.splice(k--, 1);
      running++;
      pools.set(one.pool, inPool(one.pool) + 1);
      if (one.task === undefined) alone = true; else busy.add(one.task);
      Promise.resolve().then(one.job).catch(failed).finally(() => {
        running--;
        pools.set(one.pool, inPool(one.pool) - 1);
        if (one.task === undefined) alone = false; else busy.delete(one.task);
        next();
      });
    }
  };
  /** Run `job` in its turn: of skill task `task` where given, else alone; counted in `pool`. */
  return (job, task = undefined, pool = "jobs") => { waiting.push({ job, task, pool }); next(); };
}
