import type { Air } from "../../../game/audio/body-sounds.ts";
import {
  CueInbox, INBOX, soundPlacement, swishStrength, type DueCue, type SoundCue, type SoundKind, type SoundPoint,
} from "../../../game/audio/cues.ts";
import type { Substance } from "../../../core/bodies/spec/body.ts";
import { DRIPS, FIRE, loadRecordings, RECORDINGS, SWINGS } from "./recordings.ts";
import { VolumeControl } from "./volume-control.ts";

/** A playing sound: its nodes, and the gain it was played at. */
type Voice = { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode; level: number };
/** A swing under way: when it began, ms; its air as last given, and when that was; and its sound, none where there was no room. */
type Swing = { readonly began: number; air: Air; given: number; sound: SwingSound | null };
/** A swing's sound: its voice, the most air it has cut, and what its pitch is drawn as. */
type SwingSound = { readonly voice: Voice; most: number; readonly vary: number };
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
  /** The crypt's air, `airSeconds` of noise that loops; and the fire of the `fires` nearest torches, each at its placement's
   * gain times `fire`, followed with the time constant `ambienceSeconds`. */
  air: .04, airSeconds: 6, fires: 2, fire: 1, ambienceSeconds: .3,
  /** A drip's gain, and how far to either side it falls, each at most; and the wait before the first and between two, ms:
   * `least` and a draw of up to `spread` more. */
  drip: { gain: .3, pan: .8, first: { least: 4000, spread: 5000 }, next: { least: 5000, spread: 8000 } },
  /** A swing (`GameAudio.swish`): its gain is `gain` times the most air it has cut, and its recording is played at a rate that
   * climbs with that from `slow` to `fast`; the thinner the thing, the higher. A thing of more than `kg` is as much larger as
   * the cube root of its mass, within `least` and `most`: it is that much louder, and lower. All follow with the time constant
   * `seconds`. One that slows and is fast again within `lapse` ms is one swing. */
  swing: {
    gain: 1.2, seconds: .015, lapse: 80, size: { kg: .5, least: .8, most: 1.5 },
    rates: {
      flesh: { slow: .85, fast: 1.3 }, bone: { slow: .9, fast: 1.4 }, wood: { slow: .85, fast: 1.3 },
      metal: { slow: 1, fast: 1.6 }, stone: { slow: .85, fast: 1.3 },
    } satisfies Record<Substance, { slow: number; fast: number }>,
  },
  /** The longest the sound card is taken to be behind the page, s; and how long before its time a sound is readied beside that, s:
   * over a frame, as the page readies them once a frame. */
  behind: .2, ready: .025,
  /** A cue placed quieter than this plays nothing. */
  audible: .001,
  /** A touch's gain before its placement: `floor` and `perStrength` of its strength, and each sound's own share of that. */
  impact: {
    floor: .27, perStrength: .96,
    shares: {
      boot: .85, paw: 1, boneFoot: 1, fall: 1, boneFall: 1.3, flesh: 1.8, bone: .7, wood: 1, metal: .9, armour: .05, gore: .6, bones: .6,
    } satisfies Record<SoundKind, number>,
  },
  /** What tells one touch from the next of its kind: a draw of up to this share either way of its gain, and of its pitch. */
  vary: { gain: .35, rate: .1 },
  /** A touch of more mass than its recording's is played lower, by the mass's power `power`, within `least` and `most`. */
  pitch: { power: 1 / 6, least: .75, most: 1.4 },
  /** A touch at no strength is cut above `dull`, Hz, and one as strong as its recording above `bright`, which cuts nothing. */
  tone: { dull: 1200, bright: 20000 },
  /** A loop's playback rate: `least` and a draw of up to `spread` more. */
  loop: { least: .94, spread: .12 },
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
  /** The recordings drawn from together, each set's longest unplayed first. */
  private readonly unplayed = new Map<readonly string[], string[]>();
  private voices = new Set<Voice>();
  private ambience: Voice[] = [];
  /** The swings under way, by their key. */
  private swings = new Map<string, Swing>();
  private inbox = new CueInbox();
  /** Whether its screen plays a world to be heard. */
  private playing = false;
  /** Whether it is heard: its screen plays, and the page shows. */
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
    document.addEventListener("visibilitychange", () => this.refreshActive(), { signal });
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
  /** Its screen plays a world to be heard, or stops. A hidden page is silent, and is heard again once it shows. */
  setActive(playing: boolean): void {
    this.playing = playing;
    this.refreshActive();
  }
  private refreshActive(): void {
    const active = this.playing && !document.hidden && !this.disposed;
    if (active === this.active) return;
    this.active = active;
    if (!active) this.reset();
    this.refreshGain();
  }
  /** How long before they are due this page is best given its sounds, s: they are then heard on time (`hear`). */
  get early(): number { return INBOX.coalesce / 1000 + MIX.ready + this.behind; }
  /** How far what is heard is behind what the page plays, s. */
  private get behind(): number { return Math.min(MIX.behind, this.context?.outputLatency || 0); }
  /** When to play what is to be heard at `due`, ms on `performance.now()`'s clock, on the audio clock. */
  private when(due: number): number {
    return this.context!.currentTime + Math.max(0, (due - performance.now()) / 1000 - this.behind);
  }
  /**
   * What a world sounded of at a step: its cues (`hearTouches`, `impactCue`, `debrisCues`) and the extremities cutting its air
   * (`airOf`), to be heard at `due`, ms on `performance.now()`'s clock.
   */
  hear({ cues, air }: { readonly cues: readonly SoundCue[]; readonly air: readonly Air[] }, due = performance.now()): void {
    if (!this.ready()) return;
    for (const cue of cues) this.inbox.add(cue, due);
    for (const one of air) this.swish(one, due);
  }
  /**
   * An extremity cutting the air at `due`. Its swing begins as it is first given, its sound follows it, and rings out once it is not.
   */
  private swish(air: Air, due: number): void {
    let swing = this.swings.get(air.key);
    if (!swing || due - swing.given > MIX.swing.lapse) this.swings.set(air.key, swing = { began: due, air, given: due, sound: null });
    swing.air = air;
    swing.given = due;
    this.swing(swing);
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
    for (const due of this.inbox.drain(now, now + (this.behind + MIX.ready) * 1000)) this.impact(due);
    if (!this.dungeon) return;
    if (!this.recordings) return;
    if (!this.ambience.length) {
      this.ambience.push(this.loop(this.noise(), MIX.air));
      for (let i = 0; i < MIX.fires; i++) this.ambience.push(this.loop(this.recordings.get(FIRE)!, 0));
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
      const level = MIX.drip.gain * this.random();
      if (this.makeRoom(level)) {
        const pan = (this.random() * 2 - 1) * MIX.drip.pan;
        this.shoot(this.voice(this.recordings.get(this.take(DRIPS))!, { level, pan, rate: this.vary(MIX.vary.rate) }));
      }
      this.nextDrip = now + MIX.drip.next.least + this.random() * MIX.drip.next.spread;
    }
  }
  /** Begins the sound of `swing`, or follows it as last given. */
  private swing(swing: Swing): void {
    const { air, given, began } = swing;
    if (!this.recordings) return;
    const strength = swishStrength(air.speed);
    const { gain, seconds, rates, size: { kg, least, most } } = MIX.swing;
    const { slow, fast } = rates[air.thing];
    const size = Math.max(least, Math.min(most, Math.cbrt(air.kg / kg)));
    const place = soundPlacement(air.at, { listener: this.listener, toward: this.toward, dungeon: this.dungeon });
    if (!swing.sound) {
      if (!this.makeRoom(strength * size * gain * place.gain)) return;
      const voice = this.voice(this.recordings.get(this.take(SWINGS))!, { level: 0, pan: place.pan, rate: slow / size });
      swing.sound = { voice, most: 0, vary: this.vary(MIX.vary.rate) };
      this.shoot(voice, this.when(began));
    }
    const { sound } = swing;
    sound.most = Math.max(sound.most, strength);
    sound.voice.level = sound.most * size * gain * place.gain;
    const at = this.when(given);
    sound.voice.gain.gain.setTargetAtTime(sound.voice.level, at, seconds);
    sound.voice.source.playbackRate.setTargetAtTime(slow * (fast / slow) ** sound.most * sound.vary / size, at, seconds);
  }
  /** Plays `cue`, heard at `due`: a recording of each layer of each sound it is of, as loud, as low and as bright as the touch was. */
  private impact({ cue, due }: DueCue): void {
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
        const recording = this.recordings.get(this.take(layer.files))!;
        const voice = this.voice(recording, { level, pan: place.pan, rate: pitch * this.vary(MIX.vary.rate) });
        voice.filter.frequency.value = tone;
        this.shoot(voice, this.when(due));
      }
    }
  }
  /** A draw about 1, up to `share` either way. */
  private vary(share: number): number { return 1 + (this.random() * 2 - 1) * share; }
  /** One of `files`, drawn from the half of them longest unplayed, so none is heard twice running. */
  private take(files: readonly string[]): string {
    let order = this.unplayed.get(files);
    if (!order) this.unplayed.set(files, order = [...files]);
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
  /** Plays `voice` once, heard in the room, from `when` on the audio clock. */
  private shoot(voice: Voice, when = 0): void {
    voice.pan.connect(this.reverb!);
    this.voices.add(voice);
    voice.source.start(when);
  }
  /** Plays `buffer` over and over from a place in it drawn at random, from the middle. */
  private loop(buffer: AudioBuffer, level: number): Voice {
    const voice = this.voice(buffer, { level, pan: 0, rate: MIX.loop.least + this.random() * MIX.loop.spread });
    voice.source.loop = true;
    voice.source.start(0, this.random() * buffer.duration);
    return voice;
  }
  /** The crypt's air: low noise, faded through its seam over 50 ms. */
  private noise(): AudioBuffer {
    const ctx = this.context!;
    const buffer = ctx.createBuffer(1, MIX.airSeconds * ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const seam = ctx.sampleRate * .05;
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low += (this.random() * 2 - 1 - low) * .008;
      data[i] = low * 2 * Math.min(1, i / seam, (data.length - 1 - i) / seam);
    }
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
    for (const voice of [...this.voices, ...this.ambience]) this.stop(voice);
    this.voices.clear();
    this.ambience = [];
    this.swings.clear();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    this.reset();
    this.abort.abort();
    this.volume.element.remove();
    void this.context?.close().catch(() => {});
  }
}
