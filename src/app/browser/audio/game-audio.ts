import type { Air } from "../../../game/audio/body-sounds.ts";
import { CueInbox, soundPlacement, swishStrength, type SoundCue, type SoundKind, type SoundPoint } from "../../../game/audio/cues.ts";
import type { Substance } from "../../../core/bodies/spec/body.ts";
import { loadRecordings, RECORDINGS, type Layer } from "./recordings.ts";
import { VolumeControl } from "./volume-control.ts";

/** A playing sound: its nodes, and the gain it was played at. */
type Voice = { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode; level: number };
/** A body's air: its looping voice, and what the page last gave of it. */
type Moving = { voice: Voice; strength: number; thing: Substance; point: SoundPoint; given: boolean };
/** Everything the page synthesizes: a body's air, and the crypt's air, fire and drips. What meets is recorded (`RECORDINGS`). */
type Sound = "air" | "fire" | "drip" | "swish";
/** Each sound's length, s; a loop's is its period. Set by ear. */
const SOUND_SECONDS: Readonly<Record<Sound, number>> = {
  drip: .26,
  air: 6,
  fire: 6,
  swish: 3,
};
/** The sounds that loop: their buffers have no attack or tail, and fade through their seam. */
const LOOPS: ReadonlySet<Sound> = new Set<Sound>(["air", "fire", "swish"]);
/**
 * The mix, set by ear. A gain is a share of full scale; a time is in seconds unless
 * it says ms.
 */
const MIX = Object.freeze({
  /** The slider before a person moves it; the master's gain at a full slider, and the time constant it is reached with. */
  volume: .5, master: .65, masterSeconds: .025,
  /** The limiter on the master: its threshold, dB, and its ratio. */
  compressor: { threshold: -12, ratio: 8 },
  /**
   * Each room's reverb: an impulse of unit energy, so `wet` is how loud the room is beside a sound itself. It is noise this
   * long, s, decaying at this rate, 1/s, with `echoes` first reflections off the walls in its first `early` s, each `echo`
   * times the noise. Stone gives back less of the high the longer it rings: the noise is smoothed by a share that falls
   * from 1 to `dull` by its end.
   */
  reverb: {
    arena: { seconds: 1.2, decay: 5, wet: .35 }, dungeon: { seconds: 1.6, decay: 4, wet: .55 },
    echoes: 6, early: .06, echo: 12, dull: .08,
  },
  /** The crypt's air; and the fire of the `fires` nearest torches, each at its placement's gain times `fire`, followed
   * with the time constant `ambienceSeconds`. */
  air: .04, fires: 3, fire: .06, ambienceSeconds: .3,
  /** A drip, and the wait before the first and between two, ms: `least` and a draw of up to `spread` more. */
  drip: { gain: .065, first: { least: 4000, spread: 5000 }, next: { least: 5000, spread: 8000 } },
  /** A body's air (`GameAudio.swish`): noise through a band of width 1 over `q`, whose middle climbs from `slow` to `fast`,
   * Hz, with its strength; the thinner the thing, the higher. Its gain at full strength is `gain`, and falls with the
   * strength's power `power`. All follow with the time constant `seconds`. */
  swish: {
    gain: .84, power: 1.5, q: 1.1, seconds: .03,
    bands: {
      flesh: { slow: 220, fast: 700 }, bone: { slow: 260, fast: 900 }, wood: { slow: 260, fast: 900 },
      metal: { slow: 500, fast: 2200 }, stone: { slow: 220, fast: 700 },
    } satisfies Record<Substance, { slow: number; fast: number }>,
  },
  /** A cue placed quieter than this plays nothing. */
  audible: .001,
  /** A touch's gain before its placement: `floor` and `perStrength` of its strength, and each sound's own share of that. */
  impact: {
    floor: .27, perStrength: .96,
    shares: {
      boot: .85, paw: 1, boneFoot: 1, fall: 1, flesh: .85, bone: .8, wood: 1, metal: .9, armour: .12, gore: .6, bones: .6,
    } satisfies Record<SoundKind, number>,
  },
  /** What tells one touch from the next of its kind: a draw of up to this share either way of its gain, and of its pitch. */
  vary: { gain: .35, rate: .1 },
  /** A touch of more mass than its recording's is played lower, by the mass's power `power`, within `least` and `most`. */
  pitch: { power: 1 / 6, least: .75, most: 1.4 },
  /** A touch at no strength is cut above `dull`, Hz, and one as strong as its recording above `bright`, which cuts nothing. */
  tone: { dull: 1200, bright: 20000 },
  /** A synthesized voice's playback rate, `least` and a draw of up to `spread` more: a loop's, and a one-shot's. */
  rate: { loop: { least: .94, spread: .12 }, shot: { least: .9, spread: .2 } },
  /** A voice that is stopped fades with this time constant, and stops after `stop`. */
  fade: .008, stop: .04,
});
/** The most one-shot voices at once: a numeric setting, which bounds the work and not the mix. */
const VOICES = 24;

/** The page's sound: one per browser page. No import from a body, mind or headless harness. */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  /** The recordings by file, once loaded: until then no touch is heard. */
  private recordings: ReadonlyMap<string, AudioBuffer> | null = null;
  /** Each layer's recordings, the longest unplayed first. */
  private readonly unplayed = new Map<Layer, string[]>();
  private buffers = new Map<Sound, AudioBuffer>();
  private voices = new Set<Voice>();
  private ambience: Voice[] = [];
  /** Each body's air, by its key. */
  private airs = new Map<string, Moving>();
  private inbox = new CueInbox();
  private active = false;
  private disposed = false;
  private failed = false;
  private readonly volume: VolumeControl;
  private listener: SoundPoint = { x: 0, z: 0 };
  private toward: SoundPoint = { x: 0, z: 1 };
  private torches: SoundPoint[] = [];
  private nextDrip = 0;
  private readonly dungeon: boolean;
  private readonly abort = new AbortController();
  // Own stream: random audio variation cannot perturb any fight's RNG.
  private randomState = 0x71a3b95;
  private random = () => {
    let x = this.randomState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.randomState = x;
    return (x >>> 0) / 4294967296;
  };

  /** `mount` takes the volume control, in line with what it holds. */
  constructor({ dungeon = false, mount }: { readonly dungeon?: boolean; readonly mount: HTMLElement }) {
    this.dungeon = dungeon;
    this.volume = new VolumeControl({
      name: "Sound", storage: "auto-rpg-sound-v1", volume: MIX.volume,
      changed: () => {
        if (this.volume.level === 0) this.reset();
        this.refreshGain();
        void this.unlock();
      },
    });
    mount.append(this.volume.element);
    void loadRecordings().then((recordings) => { this.recordings = recordings; }, (error: unknown) => this.fail(error));
    const signal = this.abort.signal;
    // Capture unlocks even when a HUD control stops the combat gesture later.
    for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => { void this.unlock(); }, { capture: true, signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.setActive(false); }, { signal });
    window.addEventListener("pagehide", () => this.dispose(), { once: true, signal });
  }
  private refreshGain(): void {
    if (this.context && this.master) {
      const gain = this.active ? this.volume.level * MIX.master : 0;
      this.master.gain.setTargetAtTime(gain, this.context.currentTime, MIX.masterSeconds);
    }
  }
  private async unlock(): Promise<void> {
    if (this.disposed || this.failed || this.volume.level === 0) return;
    try {
      if (!this.context) {
        const ctx = this.context = new AudioContext();
        this.master = ctx.createGain();
        this.master.gain.value = 0;
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = MIX.compressor.threshold;
        compressor.ratio.value = MIX.compressor.ratio;
        this.master.connect(compressor);
        compressor.connect(ctx.destination);
        const room = this.dungeon ? MIX.reverb.dungeon : MIX.reverb.arena;
        this.reverb = new ConvolverNode(ctx, { disableNormalization: true });
        const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * room.seconds), ctx.sampleRate);
        for (let c = 0; c < 2; c++) {
          const data = impulse.getChannelData(c);
          let smooth = 0;
          for (let i = 0; i < data.length; i++) {
            const noise = this.random() * 2 - 1;
            smooth += (noise - smooth) * MIX.reverb.dull ** (i / data.length);
            data[i] = smooth * Math.exp(-i / ctx.sampleRate * room.decay);
          }
          for (let echo = 0; echo < MIX.reverb.echoes; echo++) {
            data[Math.floor(this.random() * MIX.reverb.early * ctx.sampleRate)]! += (this.random() * 2 - 1) * MIX.reverb.echo;
          }
          const energy = data.reduce((sum, sample) => sum + sample ** 2, 0);
          for (let i = 0; i < data.length; i++) data[i]! /= Math.sqrt(energy);
        }
        this.reverb.buffer = impulse;
        const wet = ctx.createGain();
        wet.gain.value = room.wet;
        this.reverb.connect(wet);
        wet.connect(this.master);
      }
      if (this.context.state === "suspended") await this.context.resume();
      this.refreshGain();
    } catch (error) { this.fail(error); }
  }
  private fail(error: unknown): void {
    this.failed = true;
    this.volume.fail();
    this.reset();
    this.refreshGain();
    console.warn("Game audio disabled:", error);
  }
  setActive(active: boolean): void {
    active = active && !document.hidden && !this.disposed;
    if (active === this.active) return;
    this.active = active;
    if (!active) this.reset();
    this.refreshGain();
  }
  /** Queue a cue the page read (`hearTouches`, `impactCue`, `debrisCues`). */
  cue(cue: SoundCue | null): void {
    if (cue && this.ready()) this.inbox.add(cue, performance.now());
  }
  /**
   * The air of the body `key` this frame (`airOf`), and where that is. A body has one looping voice,
   * made when its air is first heard and stopped at the next `update` it is not given before, or is
   * given still.
   */
  swish(key: string, { speed, thing }: Air, point: SoundPoint): void {
    if (!this.ready()) return;
    const strength = swishStrength(speed);
    const air = this.airs.get(key);
    if (air) {
      air.strength = strength;
      air.thing = thing;
      air.point = { x: point.x, z: point.z };
      air.given = true;
    }
    else if (strength > 0) {
      const voice = this.synthesize("swish", 0);
      voice.filter.type = "bandpass";
      voice.filter.Q.value = MIX.swish.q;
      voice.filter.frequency.value = MIX.swish.bands[thing].slow;
      this.airs.set(key, { voice, strength, thing, point: { x: point.x, z: point.z }, given: true });
    }
  }
  private ready(): boolean { return this.active && this.volume.level > 0 && this.context?.state === "running"; }
  setView(listener: SoundPoint, toward: SoundPoint, torches: readonly SoundPoint[] = []): void {
    // Babylon Vector3 stores coordinates behind prototype getters; spread drops them.
    this.listener = { x: listener.x, z: listener.z };
    this.toward = { x: toward.x, z: toward.z };
    this.torches = torches.map(point => ({ x: point.x, z: point.z }));
  }
  update(): void {
    try { this.updateAudio(); } catch (error) { this.fail(error); }
  }
  private updateAudio(): void {
    if (!this.ready()) {
      this.inbox.clear();
      return;
    }
    const now = performance.now();
    for (const cue of this.inbox.drain(now)) this.impact(cue);
    for (const [key, air] of this.airs) {
      const { voice } = air;
      const at = this.context!.currentTime;
      if (!air.given || air.strength === 0) {
        this.stop(voice);
        this.airs.delete(key);
        continue;
      }
      const place = soundPlacement(air.point, { listener: this.listener, toward: this.toward, dungeon: this.dungeon });
      const { slow, fast } = MIX.swish.bands[air.thing];
      voice.gain.gain.setTargetAtTime(MIX.swish.gain * air.strength ** MIX.swish.power * place.gain, at, MIX.swish.seconds);
      voice.filter.frequency.setTargetAtTime(slow * (fast / slow) ** air.strength, at, MIX.swish.seconds);
      voice.pan.pan.setTargetAtTime(place.pan, at, MIX.swish.seconds);
      air.given = false;
    }
    if (!this.dungeon) return;
    if (!this.ambience.length) {
      this.ambience.push(this.synthesize("air", MIX.air));
      for (let i = 0; i < MIX.fires; i++) this.ambience.push(this.synthesize("fire", 0));
      this.nextDrip = now + MIX.drip.first.least + this.random() * MIX.drip.first.spread;
    }
    const nearby = this.torches
      .map(p => soundPlacement(p, { listener: this.listener, toward: this.toward, dungeon: true }))
      .sort((a, b) => b.gain - a.gain)
      .slice(0, MIX.fires);
    for (let i = 0; i < MIX.fires; i++) {
      const voice = this.ambience[i + 1];
      const place = nearby[i];
      voice.gain.gain.setTargetAtTime((place?.gain ?? 0) * MIX.fire, this.context!.currentTime, MIX.ambienceSeconds);
      voice.pan.pan.setTargetAtTime(place?.pan ?? 0, this.context!.currentTime, MIX.ambienceSeconds);
    }
    if (now >= this.nextDrip) {
      if (this.voices.size < VOICES) this.synthesize("drip", MIX.drip.gain);
      this.nextDrip = now + MIX.drip.next.least + this.random() * MIX.drip.next.spread;
    }
  }
  /** Plays `cue`: a recording of each layer of each sound it is of, as loud, as low and as bright as the touch was. */
  private impact(cue: SoundCue): void {
    if (!this.recordings) return;
    const place = soundPlacement(cue.point, { listener: this.listener, toward: this.toward, dungeon: this.dungeon });
    if (place.gain <= MIX.audible) return;
    const loud = (MIX.impact.floor + cue.strength * MIX.impact.perStrength) * place.gain;
    for (const kind of cue.kinds) {
      const { layers, bright, kg } = RECORDINGS[kind];
      const pitch = Math.max(MIX.pitch.least, Math.min(MIX.pitch.most, (kg / cue.kg) ** MIX.pitch.power));
      const share = Math.min(1, cue.strength / bright);
      const tone = MIX.tone.dull * (MIX.tone.bright / MIX.tone.dull) ** share;
      for (const layer of layers) {
        const level = loud * MIX.impact.shares[kind] * layer.gain * share ** layer.swell * this.vary(MIX.vary.gain);
        if (!this.makeRoom(level)) continue;
        const voice = this.voice(this.recordings.get(this.take(layer))!, { level, pan: place.pan, rate: pitch * this.vary(MIX.vary.rate) });
        voice.filter.frequency.value = tone;
        this.shoot(voice);
      }
    }
  }
  /** A draw about 1, up to `share` either way. */
  private vary(share: number): number { return 1 + (this.random() * 2 - 1) * share; }
  /** One of `layer`'s recordings, drawn from the half of them longest unplayed, so none is heard twice running. */
  private take(layer: Layer): string {
    let order = this.unplayed.get(layer);
    if (!order) this.unplayed.set(layer, order = [...layer.files]);
    const [file] = order.splice(Math.floor(this.random() * Math.ceil(order.length / 2)), 1);
    order.push(file!);
    return file!;
  }
  /** Whether a voice at `level` may play: with every voice playing, a louder one takes the quietest one's place. */
  private makeRoom(level: number): boolean {
    if (this.voices.size < VOICES) return true;
    let quietest: Voice | null = null;
    for (const voice of this.voices) if (!quietest || voice.level < quietest.level) quietest = voice;
    if (!quietest || level <= quietest.level) return false;
    this.stop(quietest);
    this.voices.delete(quietest);
    return true;
  }
  /** A voice on `buffer`, not yet started: its source, a filter that cuts nothing until told, its gain and its pan. */
  private voice(buffer: AudioBuffer, { level, pan, rate }: { level: number; pan: number; rate: number }): Voice {
    const ctx = this.context!;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: MIX.tone.bright });
    const gain = new GainNode(ctx, { gain: level });
    const panner = new StereoPannerNode(ctx, { pan });
    source.connect(filter).connect(gain).connect(panner).connect(this.master!);
    const voice = { source, filter, gain, pan: panner, level };
    source.onended = () => {
      this.voices.delete(voice);
      for (const node of [source, filter, gain, panner]) node.disconnect();
    };
    return voice;
  }
  /** Plays `voice` once, heard in the room. */
  private shoot(voice: Voice): void {
    voice.pan.connect(this.reverb!);
    this.voices.add(voice);
    voice.source.start();
  }
  /** Plays the synthesized `kind` from the middle: a loop from a place in it drawn at random. */
  private synthesize(kind: Sound, level: number): Voice {
    const loop = LOOPS.has(kind);
    const rate = loop ? MIX.rate.loop : MIX.rate.shot;
    const voice = this.voice(this.buffer(kind), { level, pan: 0, rate: rate.least + this.random() * rate.spread });
    if (!loop) {
      this.shoot(voice);
      return voice;
    }
    if (kind === "swish") voice.pan.connect(this.reverb!);
    voice.source.loop = true;
    voice.source.start(0, this.random() * voice.source.buffer!.duration);
    return voice;
  }
  private buffer(kind: Sound): AudioBuffer {
    const cached = this.buffers.get(kind);
    if (cached) return cached;
    const ctx = this.context!;
    const loop = LOOPS.has(kind);
    const duration = SOUND_SECONDS[kind];
    const buffer = ctx.createBuffer(1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const noise = this.random() * 2 - 1;
      low += (noise - low) * (kind === "air" ? .008 : .12);
      const attack = Math.min(1, t / .002);
      const tail = Math.min(1, (duration - t) / .02);
      let value: number;
      // Each sound is its own formula, set by ear.
      switch (kind) {
        case "drip":
          value = Math.sin(2 * Math.PI * (650 * t + 1800 * t * t)) * .3 * Math.exp(-t * 28);
          break;
        case "air":
          value = low * 2;
          break;
        case "fire":
          value = low * .35 + (this.random() > .997 ? noise * .6 : 0);
          break;
        // A body's air is noise: its voice's band is its sound.
        case "swish":
          value = noise * .5;
          break;
        default: {
          const never: never = kind;
          throw new Error(`no sound ${String(never)}`);
        }
      }
      data[i] = value * (loop ? 1 : attack * tail);
    }
    // Fade the noise loop through its seam over 50 ms, avoiding a discontinuity.
    if (loop) {
      const n = Math.floor(ctx.sampleRate * .05);
      for (let i = 0; i < n; i++) {
        const a = i / n;
        data[i] *= a;
        data[data.length - 1 - i] *= a;
      }
    }
    this.buffers.set(kind, buffer);
    return buffer;
  }
  /** Fade `voice` out and stop it. */
  private stop(voice: Voice): void {
    const ctx = this.context;
    if (ctx) {
      voice.gain.gain.cancelScheduledValues(ctx.currentTime);
      voice.gain.gain.setTargetAtTime(0, ctx.currentTime, MIX.fade);
    }
    try { voice.source.stop((ctx?.currentTime ?? 0) + MIX.stop); } catch { /* Already stopped. */ }
  }
  reset(): void {
    this.inbox.clear();
    for (const voice of [...this.voices, ...this.ambience, ...[...this.airs.values()].map((air) => air.voice)]) this.stop(voice);
    this.voices.clear();
    this.ambience = [];
    this.airs.clear();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    this.reset();
    this.abort.abort();
    this.volume.element.remove();
    void this.context?.close().catch(() => {});
    this.buffers.clear();
  }
}
