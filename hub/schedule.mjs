/**
 * **The hub's jobs, in the order asked** (`scheduler`). A skill job has a lane (`task`: a task's
 * id, or its probes' lane apart from it). It runs beside jobs of other lanes, `most` at once, and
 * never beside a job of its own lane. A job of no lane (the ratings' bouts, compute readings and
 * lapses) runs alone, so nothing of the hub's runs beside a reading of compute.
 *
 * A job that may not start yet waits and keeps its place. A job that runs alone holds back every job
 * asked after it, so it is never passed over. While the hub ran one job at a time, one task's look
 * waited an hour behind another task's fight reading.
 */
export function scheduler(most, failed = (error) => console.error(`a job stopped: ${error.stack ?? error}`)) {
  const waiting = [], busy = new Set();
  let running = 0, alone = false;
  const next = () => {
    for (let k = 0; k < waiting.length && !alone; k++) {
      const one = waiting[k], lone = one.task === undefined;
      // A lone job waits for every running job to end, and the jobs after it wait behind it.
      if (lone && running > 0) return;
      // A task's job waits for a free place and for its own lane's job to end; later jobs may pass it.
      if (!lone && (running >= most || busy.has(one.task))) continue;
      waiting.splice(k--, 1);
      running++;
      if (lone) alone = true; else busy.add(one.task);
      Promise.resolve().then(one.job).catch(failed).finally(() => {
        running--;
        if (lone) alone = false; else busy.delete(one.task);
        next();
      });
    }
  };
  /** Run `job` in its turn: in the lane `task` where given, else alone. */
  return (job, task = undefined) => { waiting.push({ job, task }); next(); };
}
