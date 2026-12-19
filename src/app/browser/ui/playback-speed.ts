import { selectInput } from "./inputs.ts";
import "./playback-speed.css";

/** World seconds per real second. A clip has no physics steps, so it shows just the multiplier. */
const SPEEDS = [
  { scale: 1, label: "1×" },
  { scale: 2 / 3, label: "⅔×" },
  { scale: 1 / 2, label: "½×" },
  { scale: 1 / 3, label: "⅓×" },
  { scale: 1 / 4, label: "¼×" },
  { scale: 1 / 10, label: "⅒×" },
];

/** One picker per screen. A new world may have a different step rate, but keeps the chosen speed. */
export class PlaybackSpeed {
  private selected = 1;
  readonly element = selectInput(SPEEDS.map(({ scale, label }) => ({ value: String(scale), text: label })),
    String(this.selected), value => { this.selected = Number(value); });

  constructor() {
    this.element.className = "playback-speed";
    this.element.title = "Playback speed";
    this.element.setAttribute("aria-label", this.element.title);
    for (const type of ["pointerdown", "pointermove", "wheel"])
      this.element.addEventListener(type, event => event.stopPropagation());
  }

  get scale(): number { return this.selected; }

  /** Label each speed with the number of steps played per real second at the world's fixed rate. */
  showRate(hz: number): void {
    SPEEDS.forEach(({ scale, label }, index) => {
      this.element.options[index]!.text = `${label} · ${Math.round(hz * scale)} steps/s`;
    });
  }
}
