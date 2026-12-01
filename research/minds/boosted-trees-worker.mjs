/**
 * **A thread of a boosted trees' fit** (`boost`, `boosted-trees.mjs`): it waits on its fit's
 * control for each pass and runs its share of the chunks (`pass`), every one whose place it names
 * of `of`; it ends when told.
 */
import { workerData } from "node:worker_threads";
import { CHUNKS, pass } from "./boosted-trees.mjs";

const { s, control, w, of } = workerData;
for (let seen = 0; ;) {
  // A wake is no new pass until the generation moves: a thread back at its wait before the notify that woke it is done may be woken by it again.
  while (Atomics.load(control, 0) === seen) Atomics.wait(control, 0, seen);
  seen = Atomics.load(control, 0);
  const op = Atomics.load(control, 1);
  if (op < 0) break;
  for (let c = w; c < CHUNKS; c += of) pass(s, op, c);
  Atomics.add(control, 2, 1); Atomics.notify(control, 2);
}
