import { publicAssetUrl } from "../asset-url.ts";
import { VolumeControl } from "./volume-control.ts";

/** What the music is for: the menus and a quiet dungeon, or a fight. */
export type Mood = "calm" | "fight";

/** A piece: its file, and the beats after which it starts again, on a bar's first, while its last notes still ring. */
interface Piece {
  readonly file: string;
  readonly beats: number;
  readonly beatsPerMinute: number;
}

const PIECES: Readonly<Record<Mood, Piece>> = {
  calm: { file: "ash-beneath-the-bell.mp3", beats: 76, beatsPerMinute: 52 },
  fight: { file: "black-iron-heart.mp3", beats: 72, beatsPerMinute: 58 },
};

/** The mix, set by ear. */
const MIX = Object.freeze({
  /** The slider before a person moves it, and the gain at a full slider. */
  volume: .5, full: .5,
  /** The time constant the volume follows the slider with, s. */
  volumeSeconds: .05,
  /** A piece that gives way fades with this time constant, s, and stops after `stop`. */
  fade: .5, stop: 3,
});

/**
 * Makes `buffer` loop without a gap, `period` seconds long. Its opening is added under its last notes, so the loop
 * leaves from the buffer's end and comes back just after that opening. Gives where it comes back, s.
 */
function joinLoop(buffer: AudioBuffer, period: number): number {
  const from = Math.round(period * buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = from; i < data.length; i++) data[i]! += data[i - from]!;
  }
  return (buffer.length - from) / buffer.sampleRate;
}

/** A piece ready to play, and where its loop comes back, s. */
interface Loaded {
  readonly buffer: AudioBuffer;
  readonly back: number;
}

/** A piece that is playing. */
interface Voice {
  readonly mood: Mood;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

/**
 * The page's music: one player, which outlives its screens, so a piece plays on from one to the next. A browser lets it
 * be heard only after a person's first click or key.
 */
export class Music {
  /** The volume's control, one element, which the screen on show mounts. */
  readonly control: HTMLElement;
  private readonly volume: VolumeControl;
  private output: { readonly context: AudioContext; readonly master: GainNode } | null = null;
  private readonly loaded = new Map<Mood, Promise<Loaded>>();
  private mood: Mood | null = null;
  private voice: Voice | null = null;
  private touched = false;

  constructor() {
    this.volume = new VolumeControl({ name: "Music", storage: "auto-rpg-music-v1", volume: MIX.volume, changed: () => this.refresh() });
    this.control = this.volume.element;
    for (const type of ["pointerdown", "keydown"]) {
      window.addEventListener(type, () => {
        this.touched = true;
        this.refresh();
      }, { capture: true, once: true });
    }
    document.addEventListener("visibilitychange", () => this.refresh());
  }

  /** Plays the piece for `mood` from its start, or on where it already plays; null fades to silence. */
  play(mood: Mood | null): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.refresh();
  }

  private refresh(): void {
    void this.follow().catch((error: unknown) => {
      this.volume.fail();
      void this.output?.context.suspend();
      console.warn("Music disabled:", error);
    });
  }

  /** Brings what is heard to what is asked for. */
  private async follow(): Promise<void> {
    const level = this.volume.level;
    if (!this.touched || level === 0 || document.hidden) {
      await this.output?.context.suspend();
      return;
    }
    const { context, master } = this.output ??= this.open();
    master.gain.setTargetAtTime(level * MIX.full, context.currentTime, MIX.volumeSeconds);
    void context.resume();
    if (this.voice && this.voice.mood !== this.mood) {
      const { source, gain } = this.voice;
      gain.gain.setTargetAtTime(0, context.currentTime, MIX.fade);
      source.stop(context.currentTime + MIX.stop);
      this.voice = null;
    }
    const mood = this.mood;
    if (mood === null || this.voice) return;
    const { buffer, back } = await this.load(context, mood);
    // Another piece may have been asked for, or this one begun, while it loaded.
    if (this.mood !== mood || this.voice) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = back;
    source.loopEnd = buffer.duration;
    const gain = context.createGain();
    source.connect(gain).connect(master);
    source.onended = () => gain.disconnect();
    source.start();
    this.voice = { mood, source, gain };
  }

  private open(): { readonly context: AudioContext; readonly master: GainNode } {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    return { context, master };
  }

  private load(context: AudioContext, mood: Mood): Promise<Loaded> {
    const known = this.loaded.get(mood);
    if (known) return known;
    const { file, beats, beatsPerMinute } = PIECES[mood];
    const read = async (): Promise<Loaded> => {
      const response = await fetch(publicAssetUrl(`/assets/music/${file}`));
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      return { buffer, back: joinLoop(buffer, beats * 60 / beatsPerMinute) };
    };
    const loading = read();
    this.loaded.set(mood, loading);
    return loading;
  }
}
