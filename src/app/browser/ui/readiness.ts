/** How long the opening view may finish nothing more before its loading has failed, ms of the time its tab shows. */
const STALLED_MS = 30000;

/**
 * Draws until two frames in a row are complete, which establishes that the opening view is ready. It waits as long as there is
 * progress: fewer things left to prepare than ever before. One frame may hold for many seconds and finish much at once, so what it
 * finished counts before how long it took.
 */
export async function readyFrames(options: {
  signal: AbortSignal;
  frame(): void;
  /** How many things the last frame drawn still lacked. */
  left(): number;
  next(): Promise<void>;
  clock(): number;
}): Promise<void> {
  let progressed = options.clock();
  let least = Infinity;
  let complete = 0;
  while (complete < 2) {
    options.signal.throwIfAborted();
    await options.next();
    options.signal.throwIfAborted();
    options.frame();
    const left = options.left();
    if (left < least) {
      least = left;
      progressed = options.clock();
    } else if (left > 0 && options.clock() - progressed >= STALLED_MS) {
      throw new Error("The opening view could not finish preparing. Please retry.");
    }
    complete = left === 0 ? complete + 1 : 0;
  }
}
