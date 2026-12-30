/** The control's style, in line with what holds it. */
const STYLE = "display:flex;align-items:center;gap:8px;font:12px system-ui;white-space:nowrap;pointer-events:auto";

/** What a volume control is of, and what it tells. */
interface VolumeOptions {
  /** What it turns on and off, as its button says it. */
  readonly name: string;
  /** Where the browser keeps it. */
  readonly storage: string;
  /** The slider before a person moves it. */
  readonly volume: number;
  /** A person moved it. */
  readonly changed: () => void;
}

/** A button that mutes and a slider, kept by the browser between visits. */
export class VolumeControl {
  readonly element = document.createElement("div");
  private readonly button = document.createElement("button");
  private readonly options: VolumeOptions;
  private muted = false;
  private volume: number;
  private failed = false;

  constructor(options: VolumeOptions) {
    this.options = options;
    this.volume = options.volume;
    try {
      const saved = JSON.parse(localStorage.getItem(options.storage) ?? "null");
      if (typeof saved?.muted === "boolean") this.muted = saved.muted;
      if (typeof saved?.volume === "number" && Number.isFinite(saved.volume)) this.volume = Math.max(0, Math.min(1, saved.volume));
    } catch { /* Storage is optional. */ }
    this.element.style.cssText = STYLE;
    this.button.type = "button";
    this.button.style.cssText = "font:inherit;color:inherit;background:transparent;border:0;cursor:pointer";
    const label = document.createElement("label");
    label.textContent = "Volume ";
    label.style.cssText = "display:flex;align-items:center;gap:6px";
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.value = String(this.volume * 100);
    slider.setAttribute("aria-label", `${options.name} volume`);
    slider.style.width = "80px";
    label.append(slider);
    this.element.append(this.button, label);
    this.button.addEventListener("click", () => {
      this.muted = !this.muted;
      this.save();
      this.button.blur();
    });
    slider.addEventListener("input", () => {
      this.volume = Number(slider.value) / 100;
      this.save();
    });
    slider.addEventListener("change", () => slider.blur());
    for (const type of ["pointerdown", "pointermove", "keydown"]) this.element.addEventListener(type, (event) => event.stopPropagation());
    this.show();
  }

  /** The share of full volume asked for: none while muted, or once it has failed. */
  get level(): number { return this.muted || this.failed ? 0 : this.volume; }

  /** What it controls cannot be heard on this page. */
  fail(): void {
    this.failed = true;
    this.show();
  }

  private save(): void {
    try {
      localStorage.setItem(this.options.storage, JSON.stringify({ volume: this.volume, muted: this.muted }));
    } catch { /* Storage is optional. */ }
    this.show();
    this.options.changed();
  }

  private show(): void {
    this.button.textContent = `${this.options.name} ${this.failed ? "unavailable" : this.muted ? "off" : "on"}`;
    this.button.setAttribute("aria-pressed", String(!this.muted && !this.failed));
  }
}
