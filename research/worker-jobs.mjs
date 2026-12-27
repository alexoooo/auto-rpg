/**
 * Persistent workers own queued and active jobs until each settles or the pool closes. `create(signal)`
 * makes a worker, at once or as a promise (`simulationWorker` waits for a lane of the machine's), and
 * gives its wait up where `signal` aborts, as it does when the pool closes. The pool grows as workers
 * come, up to `lanes` and no more than its jobs need, running jobs on those it has while it waits.
 * Told no more jobs come (`last`), it ends each worker as none is left for it: its lane is another process's while the last ones run.
 * A worker may say how its job goes before it answers (`{ progress }`), each told to `progress`.
 */
export function workerJobPool({ lanes, create, message = (job) => job, result = (answer) => answer.result, onError, progress }) {
  if (!Number.isSafeInteger(lanes) || lanes < 1) throw new Error("worker lanes must be a positive integer");
  const workers = [], ended = [], queue = [], coming = new Set(), closed = new AbortController();
  let closing = null, serial = 0, failed = false, failure, last = false;
  const close = (reason) => {
    if (closing) return closing;
    closed.abort();
    if (reason !== undefined) { failed = true; failure = reason; }
    const refusal = reason ?? new Error("worker pool closed");
    for (const entry of queue.splice(0)) entry.reject(refusal);
    for (const slot of workers) { slot.current?.reject(refusal); slot.current = null; }
    closing = Promise.allSettled(coming).then(() => Promise.allSettled([...ended, ...workers.map(({ worker }) => Promise.resolve().then(() => worker.terminate()))])).then(results => {
      const stopped = results.find(result => result.status === "rejected");
      if (!failed && stopped) throw stopped.reason;
    });
    return closing;
  };
  /** A worker made and put to work; one that comes after the pool closed is kept only to be terminated. */
  const add = async () => {
    const worker = await create(closed.signal), slot = { worker, current: null };
    workers.push(slot);
    worker.on("error", error => { void close(error); });
    worker.on("exit", code => { if (!closed.signal.aborted && workers.includes(slot)) void close(new Error(`research worker exited (${code})`)); });
    worker.on("message", answer => {
      if (closed.signal.aborted) return;
      const entry = slot.current;
      try {
        if (!entry) throw new Error("research worker answered without a job");
        if (answer && "progress" in answer) { progress?.(answer.progress, entry.job); return; }
        if (answer?.error) { onError?.(answer, entry.job); throw new Error(answer.error); }
        const value = result(answer, entry.job, entry.index);
        slot.current = null; entry.resolve(value); pump();
      } catch (error) { void close(error); }
    });
  };
  const pump = () => {
    if (closed.signal.aborted) return;
    try {
      while (queue.length && workers.length + coming.size < Math.min(lanes, queue.length + workers.filter(slot => slot.current).length)) {
        const adding = add();
        coming.add(adding);
        adding.then(() => { coming.delete(adding); pump(); }, error => { coming.delete(adding); void close(error); });
      }
      for (const slot of [...workers]) if (!slot.current) {
        const entry = slot.current = queue.shift() ?? null;
        if (entry) slot.worker.postMessage(message(entry.job, entry.index));
        else if (last) ended.push(workers.splice(workers.indexOf(slot), 1)[0].worker.terminate());
      }
    } catch (error) { void close(error); }
  };
  return {
    async run(jobs) {
      if (closed.signal.aborted) throw failed ? failure : new Error("worker pool closed");
      const promises = jobs.map(job => new Promise((resolve, reject) => queue.push({ job, resolve, reject, index: serial++ })));
      pump();
      try { return await Promise.all(promises); }
      catch (error) { try { await close(error); } finally { throw error; } }
    },
    last() { last = true; pump(); },
    close,
  };
}

/** One job per worker at a time; every completion or defect ends the owned pool before returning. */
export async function workerJobs(jobs, options) {
  const pool = workerJobPool(options);
  let results;
  try {
    const running = pool.run(jobs);
    pool.last();
    results = await running;
  }
  catch (error) { try { await pool.close(); } finally { throw error; } }
  await pool.close();
  return results;
}
