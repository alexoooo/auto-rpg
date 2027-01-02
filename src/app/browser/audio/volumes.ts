/** What is heard: what the worlds sound of, and the music. */
export type Channel = "effects" | "music";

/** Where the browser keeps the volumes. */
const STORAGE = "auto-rpg-volumes-v1";

/**
 * **The game's volumes**, one set for every screen, kept by the browser between visits: whether it is heard at all, and how
 * loud each channel is.
 */
class Volumes {
  private readonly watchers = new Set<() => void>();
  private readonly broken = new Set<Channel>();
  private sounding = true;
  /** Each channel's share of full volume, half before a person moves it. */
  private readonly volume: Record<Channel, number> = { effects: .5, music: .5 };

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null");
      if (typeof saved?.on === "boolean") this.sounding = saved.on;
      for (const channel of ["effects", "music"] as const) {
        const volume = saved?.[channel];
        if (typeof volume === "number" && Number.isFinite(volume)) this.volume[channel] = Math.max(0, Math.min(1, volume));
      }
    } catch { /* Storage is optional. */ }
  }

  get on(): boolean { return this.sounding; }
  /** Where `channel`'s slider stands. */
  of(channel: Channel): number { return this.volume[channel]; }
  /** The share of full volume `channel` is heard at now. */
  level(channel: Channel): number { return this.sounding && !this.broken.has(channel) ? this.volume[channel] : 0; }
  /** Whether `channel` cannot be heard on this page. */
  failed(channel: Channel): boolean { return this.broken.has(channel); }

  turn(on: boolean): void {
    this.sounding = on;
    this.changed();
  }

  set(channel: Channel, volume: number): void {
    this.volume[channel] = volume;
    this.changed();
  }

  /** `channel` cannot be heard on this page. */
  fail(channel: Channel): void {
    if (this.broken.has(channel)) return;
    this.broken.add(channel);
    this.tell();
  }

  /** Calls `watcher` at each change, until `signal` ends. */
  watch(watcher: () => void, signal?: AbortSignal): void {
    this.watchers.add(watcher);
    signal?.addEventListener("abort", () => this.watchers.delete(watcher), { once: true });
  }

  private changed(): void {
    try {
      localStorage.setItem(STORAGE, JSON.stringify({ on: this.sounding, ...this.volume }));
    } catch { /* Storage is optional. */ }
    this.tell();
  }

  private tell(): void {
    for (const watcher of this.watchers) watcher();
  }
}

export const volumes = new Volumes();
