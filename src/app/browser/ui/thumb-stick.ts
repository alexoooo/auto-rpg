import "./control-mode.css";

/** How far the knob goes from the middle, px; a push under `dead` of it is none, and one under `walk` of it walks. */
const TRAVEL = 44;
const PUSH = Object.freeze({ dead: .2, walk: .65 });

/** Which way a thumbstick is pushed, to the right and up the screen, and whether gently. */
export interface Push {
  readonly right: number;
  readonly up: number;
  readonly walk: boolean;
}

/** **The thumbstick** of a screen that is touched: what the movement keys are to a keyboard. */
export class ThumbStick {
  readonly element = Object.assign(document.createElement("div"), { className: "thumb-stick", hidden: true });
  private readonly knob = document.createElement("span");
  private finger: number | null = null;
  private at = { x: 0, y: 0 };

  constructor(signal: AbortSignal) {
    const { element } = this;
    element.setAttribute("aria-hidden", "true");
    element.append(this.knob);
    element.addEventListener("pointerdown", event => {
      event.stopPropagation();
      if (this.finger !== null) return;
      this.finger = event.pointerId;
      element.setPointerCapture(event.pointerId);
      this.move(event);
    }, { signal });
    element.addEventListener("pointermove", event => {
      event.stopPropagation();
      if (event.pointerId === this.finger) this.move(event);
    }, { signal });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      element.addEventListener(type, event => { if (event.pointerId === this.finger) this.reset(); }, { signal });
    }
  }

  /** The push now; null for none. */
  get push(): Push | null {
    const { x, y } = this.at;
    const far = Math.hypot(x, y) / TRAVEL;
    return far < PUSH.dead ? null : { right: x / (far * TRAVEL), up: -y / (far * TRAVEL), walk: far < PUSH.walk };
  }

  /** Lets go of it. */
  reset(): void {
    this.finger = null;
    this.put(0, 0);
  }

  private move(event: PointerEvent): void {
    const box = this.element.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const over = Math.max(1, Math.hypot(x, y) / TRAVEL);
    this.put(x / over, y / over);
  }

  private put(x: number, y: number): void {
    this.at = { x, y };
    this.knob.style.transform = `translate(${x}px, ${y}px)`;
  }
}
