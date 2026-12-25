import "./playback-speed.css";

/** World seconds per real second, slowest first, each a stop of the slider with its mark. */
const SPEEDS = [
  { scale: 1 / 10, mark: "⅒" },
  { scale: 1 / 4, mark: "¼" },
  { scale: 1 / 3, mark: "⅓" },
  { scale: 1 / 2, mark: "½" },
  { scale: 2 / 3, mark: "⅔" },
  { scale: 1, mark: "1" },
] as const;

/**
 * **The playback speed**: a slider with a stop for each speed, its marks under it and the speed it
 * is at beside it. It takes effect as it is dragged; its `element` passes on the slider's `input`
 * events. One per screen: a new world may have a different step rate, but keeps the chosen speed.
 */
export class PlaybackSpeed {
  readonly element = document.createElement("div");
  private readonly slider = Object.assign(document.createElement("input"),
    { type: "range", min: "0", max: String(SPEEDS.length - 1), step: "1", value: String(SPEEDS.length - 1) });
  private readonly marks = SPEEDS.map(({ mark }) => Object.assign(document.createElement("span"), { textContent: mark }));
  private readonly reading = document.createElement("output");
  /** The world's steps a second, once it is known. A clip has none, so it shows just the multiplier. */
  private hz: number | null = null;

  constructor() {
    this.element.className = "playback-speed";
    this.element.title = "Playback speed";
    this.slider.setAttribute("aria-label", this.element.title);
    const marks = Object.assign(document.createElement("div"), { className: "marks" });
    marks.setAttribute("aria-hidden", "true");
    marks.append(...this.marks);
    const track = Object.assign(document.createElement("div"), { className: "track" });
    track.append(this.slider, marks);
    this.element.append(track, this.reading);
    this.slider.addEventListener("input", () => this.show());
    // A pointer's pick gives the keyboard back to the screen; one made with the keyboard keeps it.
    this.slider.addEventListener("change", () => { if (!this.slider.matches(":focus-visible")) this.slider.blur(); });
    for (const type of ["pointerdown", "pointermove", "wheel"])
      this.element.addEventListener(type, event => event.stopPropagation());
    this.show();
  }

  get scale(): number { return SPEEDS[Number(this.slider.value)]!.scale; }

  /** Says each speed's steps a real second too, at the world's fixed rate. */
  showRate(hz: number): void {
    this.hz = hz;
    this.show();
  }

  private show(): void {
    const at = Number(this.slider.value);
    const { scale, mark } = SPEEDS[at]!;
    const text = this.hz === null ? `${mark}×` : `${mark}× · ${Math.round(this.hz * scale)} steps/s`;
    this.reading.textContent = text;
    this.slider.setAttribute("aria-valuetext", text);
    this.marks.forEach((element, k) => element.classList.toggle("chosen", k === at));
  }
}
