import type { SoundKind } from "../../../game/audio/cues.ts";
import { publicAssetUrl } from "../asset-url.ts";

/**
 * Recordings a sound draws one of each time it plays, by file; how loud it is beside the sound's other layers; and how it
 * swells: its gain goes as the strength's power `swell`, up to the strength the sound is as bright as recorded at. One that
 * swells by 0 is heard at any strength alike.
 */
export interface Layer {
  readonly files: readonly string[];
  readonly gain: number;
  readonly swell: number;
}

/** A sound: the layers that play at once, and the meeting its recordings are heard as. */
interface Recording {
  readonly layers: readonly Layer[];
  /** The strength from which it is as bright as it was recorded; a softer one is duller. */
  readonly bright: number;
  /** The mass that met in it, kg: a cue of more is played lower, and one of less higher. */
  readonly kg: number;
}

/** `count` recordings of a layer, as `docs/art/sounds.md` numbers them. */
const takes = (name: string, count: number, type: "flac" | "ogg" | "wav"): readonly string[] =>
  Array.from({ length: count }, (_, i) => `${name}-${i + 1}.${type}`);

/** A dry weight coming down; and a body's, of flesh. */
const DROPS = takes("drop", 2, "ogg");
const THUDS = [...takes("fall", 5, "flac"), ...DROPS];

/** What each sound is made of. Which recordings serve, and their levels, are chosen by ear. */
export const RECORDINGS: Readonly<Record<SoundKind, Recording>> = {
  boot: {
    bright: .16, kg: 1.5,
    // A light step is mostly the sole's scuff, and a planted one mostly the heel.
    layers: [{ files: takes("boot", 5, "ogg"), gain: 1, swell: .7 }, { files: takes("grit", 6, "ogg"), gain: .3, swell: 0 }],
  },
  paw: {
    bright: .1, kg: .3,
    layers: [{ files: takes("pad", 4, "ogg"), gain: 1, swell: 0 }, { files: takes("claw", 6, "wav"), gain: .35, swell: 0 }],
  },
  boneFoot: {
    bright: .12, kg: .2,
    layers: [{ files: takes("bone-step", 6, "wav"), gain: .5, swell: 0 }, { files: takes("rattle", 10, "ogg"), gain: 1, swell: 0 }],
  },
  fall: { bright: .5, kg: 5, layers: [{ files: THUDS, gain: 1, swell: 0 }] },
  // The bones knock, the harder they land the more they rattle and scatter, and their weight comes down with them.
  boneFall: {
    bright: .3, kg: .5,
    layers: [
      { files: takes("bone", 5, "ogg"), gain: 1, swell: 0 }, { files: takes("rattle", 10, "ogg"), gain: .8, swell: .5 },
      { files: takes("scatter", 2, "ogg"), gain: .6, swell: 1 }, { files: DROPS, gain: .6, swell: 1 },
    ],
  },
  // A light touch is a pat on cloth, a blow is a punch over it, and a heavy one a thud under both.
  flesh: {
    bright: 1, kg: .8,
    layers: [
      { files: [...takes("pat", 2, "ogg"), ...takes("cushion", 1, "wav")], gain: .65, swell: 0 },
      { files: takes("punch", 8, "flac"), gain: .65, swell: .25 },
      { files: THUDS, gain: 1.4, swell: .5 },
    ],
  },
  bone: {
    bright: .35, kg: .5,
    layers: [{ files: takes("bone", 5, "ogg"), gain: 1, swell: 0 }, { files: takes("crack", 3, "ogg"), gain: .4, swell: 1 }],
  },
  wood: { bright: .35, kg: .5, layers: [{ files: takes("wood", 5, "ogg"), gain: 1, swell: 0 }] },
  metal: { bright: .3, kg: .25, layers: [{ files: takes("metal", 6, "ogg"), gain: 1, swell: .5 }] },
  armour: { bright: 1, kg: 1, layers: [{ files: takes("armour", 4, "ogg"), gain: 1, swell: 1 }] },
  gore: { bright: .3, kg: 1, layers: [{ files: takes("gore", 2, "ogg"), gain: 1, swell: 0 }] },
  bones: { bright: .3, kg: .5, layers: [{ files: takes("scatter", 2, "ogg"), gain: 1, swell: 0 }] },
};

/** What cutting the air sounds of: one is played each time a body swings something fast (`GameAudio.swish`). */
export const SWINGS = takes("swing", 9, "flac");
/** A crypt's water dripping. */
export const DRIPS = takes("drip", 6, "wav");
/** A torch burning: it loops, its end running into its beginning. */
export const FIRE = "fire-1.wav";

/** How a recording is made ready: numeric settings, but the loudness, which the mix's levels are set against. */
const READY = Object.freeze({
  /** The rate it is decoded at, Hz. */
  rate: 44100,
  /** Every recording's loudness: the greatest root mean square of its ear-weighted samples over `window` s. */
  loudness: .2, window: .05,
  /** Nothing under this is kept, Hz: a blow's rumble, echoed by a hall, is a gunshot's. */
  rumble: 100,
  /** It begins `lead` s before it first reaches `begins` of its peak, so a sound is heard as its meeting lands; and a swing, which
   * is given its rise by the limb's own (`GameAudio.swish`), at `swings` of it. */
  begins: .1, lead: .003, swings: .5,
  /** It ends where it last reaches `ends` of its peak, and fades over `fade` s. */
  ends: .03, fade: .05,
});

/** `buffer` as `filters` leave it, its channels as one. */
async function filtered(buffer: AudioBuffer, filters: readonly BiquadFilterOptions[]): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(1, buffer.length, buffer.sampleRate);
  const source = new AudioBufferSourceNode(context, { buffer });
  filters.reduce<AudioNode>((from, options) => from.connect(new BiquadFilterNode(context, options)), source).connect(context.destination);
  source.start();
  return context.startRendering();
}

/** Weighs a sound as the ear does: less of the lowest, more of the high (ITU-R BS.1770). */
const EAR: readonly BiquadFilterOptions[] = [
  { type: "highpass", frequency: 38, Q: .5 },
  { type: "highshelf", frequency: 1500, gain: 4 },
];

/** The greatest root mean square of `samples` over a window of `length`. */
function loudest(samples: Float32Array, length: number): number {
  let sum = 0;
  let most = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i]! ** 2;
    if (i >= length) sum -= samples[i - length]! ** 2;
    most = Math.max(most, sum);
  }
  return Math.sqrt(most / length);
}

/** `file` decoded, in one channel, brought to the common loudness and, unless it loops, cut to its sound (`READY`). */
async function ready(file: string): Promise<AudioBuffer> {
  const response = await fetch(publicAssetUrl(`/assets/sounds/${file}`));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  // An offline context decodes before a person's first click, and a buffer plays in any context.
  const context = new OfflineAudioContext(1, 1, READY.rate);
  const given = await context.decodeAudioData(await response.arrayBuffer());
  const clean = await filtered(given, [{ type: "highpass", frequency: READY.rumble }]);
  const mono = clean.getChannelData(0);
  const heard = (await filtered(clean, EAR)).getChannelData(0);
  const gain = READY.loudness / loudest(heard, READY.window * READY.rate);
  if (file === FIRE) {
    mono.forEach((sample, i) => { mono[i] = sample * gain; });
    return clean;
  }
  const peak = mono.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  const begins = peak * (SWINGS.includes(file) ? READY.swings : READY.begins);
  const from = Math.max(0, mono.findIndex((sample) => Math.abs(sample) >= begins) - READY.lead * READY.rate | 0);
  let to = mono.length;
  while (Math.abs(mono[to - 1]!) < peak * READY.ends) to--;
  const buffer = context.createBuffer(1, to - from, READY.rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const rise = Math.min(1, i / (READY.lead * READY.rate));
    const fall = Math.min(1, (data.length - i) / (READY.fade * READY.rate));
    data[i] = mono[from + i]! * gain * rise * fall;
  }
  return buffer;
}

/** Every recording by its file, loaded once a page. */
let loading: Promise<ReadonlyMap<string, AudioBuffer>> | null = null;

/** Every recording, ready to play, by its file. */
export function loadRecordings(): Promise<ReadonlyMap<string, AudioBuffer>> {
  const files = [...Object.values(RECORDINGS).flatMap(({ layers }) => layers.flatMap((layer) => layer.files)), ...SWINGS, ...DRIPS, FIRE];
  return loading ??= Promise.all(files.map(async (file) => [file, await ready(file)] as const)).then((all) => new Map(all));
}
