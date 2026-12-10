import { isRefused } from "./refusal.ts";

interface Disposable {
  dispose(): void;
}

/** What is being built, and everything it has made so far that must be freed if the build fails. */
export interface ConstructionScope {
  /** Takes `value` into the scope, which disposes it when the scope is disposed. Answers `value`. */
  own<T extends Disposable | null | undefined>(value: T): T;

  /** Gives `value` up: a completed child has taken responsibility for it. */
  forget(value: Disposable): void;

  /** Disposes everything the scope owns, the last made first. A second call does nothing. */
  dispose(): void;
}

/** A scope that owns nothing yet. Whoever makes it disposes it, or hands `dispose` to what was built. */
export function constructionScope(): ConstructionScope {
  const resources: Disposable[] = [];
  let disposed = false;

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    try {
      while (resources.length) resources.pop()!.dispose();
    } finally {
      // A resource whose dispose threw is dropped, and the ones made before it are still disposed.
      if (resources.length) {
        disposed = false;
        dispose();
      }
    }
  };

  return {
    own<T extends Disposable | null | undefined>(value: T): T {
      if (disposed) throw new Error("a disposed construction cannot acquire resources");
      if (value) resources.push(value);
      return value;
    },
    forget(value: Disposable): void {
      const at = resources.lastIndexOf(value);
      if (at >= 0) resources.splice(at, 1);
    },
    dispose,
  };
}

/**
 * Runs `make` with a scope that owns what it builds.
 * If `make` throws or answers with a refusal, everything the scope owns is disposed.
 * Otherwise the scope belongs to what was made, which disposes it later.
 */
export function scoped<T>(make: (scope: ConstructionScope) => T): T {
  const scope = constructionScope();
  let kept = false;
  try {
    const result = make(scope);
    kept = !isRefused(result);
    return result;
  } finally {
    if (!kept) scope.dispose();
  }
}

/** `scoped` for a maker that awaits: the scope is kept only once the promise has an answer that is no refusal. */
export async function scopedAsync<T>(make: (scope: ConstructionScope) => Promise<T>): Promise<T> {
  const scope = constructionScope();
  let kept = false;
  try {
    const result = await make(scope);
    kept = !isRefused(result);
    return result;
  } finally {
    if (!kept) scope.dispose();
  }
}
