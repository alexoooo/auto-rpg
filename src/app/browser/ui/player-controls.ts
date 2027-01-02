import type { GroundPoint } from "../../../skills/framework/movement.ts";
import type { PlayerLead } from "../../../minds/command/senses.ts";
import { control, type ControlSource } from "./control-mode.ts";
import { ThumbStick } from "./thumb-stick.ts";

/**
 * How long a finger rests before it orders, ms. A second finger that lands within it makes the two
 * a camera gesture, and nothing is ordered.
 */
const TOUCH_BEAT_MS = 120;

/** A person's pointer and keys over a canvas (`playerControls`). */
export interface PlayerControls<T> {
  /** What the pointer held down now first gave an order of; null while none is held or it has given none. */
  readonly first: T | null;
  /** What the person last led with. */
  readonly source: ControlSource;
  /** What a screen that is touched has for the movement keys. */
  readonly stick: ThumbStick;
  /** Lets go of every key and pointer held. */
  reset(): void;
  /** Sample after positioning the camera so a held pointer keeps pointing at the floor under it. */
  sample(toward: GroundPoint): PlayerLead;
}

/** An aim is sent to the nearest this much of a metre, so that one held still is sent once. */
const AIM_STEPS = 50;

/**
 * Clicks and held pointers give the same order; keys, or the thumbstick, steer relative to the camera. Where the person
 * aims the fighter (`control`), the pointer orders nothing: the fighter faces it, and strikes while it is pressed. A lone finger
 * orders as the left button does: a tap when it lifts, a hold after a beat (`TOUCH_BEAT_MS`). Two
 * fingers order nothing: they are the camera's (`cameraControls`).
 */
export function playerControls<T>(canvas: HTMLCanvasElement, options: {
  readonly signal: AbortSignal;
  readonly enabled: () => boolean;
  readonly select?: (point: { clientX: number; clientY: number }, extend: boolean) => boolean;
  /** The order a pointer at `point` gives; `first` is the one it gave first since it was pressed, null at the press. */
  readonly pick: (point: { clientX: number; clientY: number }, first: T | null) => T | null;
  readonly order: (point: T) => void;
  /** The floor under a pointer at `point`, or null where it is off it. */
  readonly floor: (point: { clientX: number; clientY: number }) => GroundPoint | null;
}): PlayerControls<T> {
  const { signal } = options;
  const state = { keys: new Set<string>(), pointer: null as { clientX: number; clientY: number } | null,
    pressed: null as number | null, first: null as T | null, sent: "", from: 0, source: "mouse" as ControlSource };
  const stick = new ThumbStick(signal);
  /** Each finger down on the canvas. */
  const fingers = new Set<number>();
  const release = () => {
    const id = state.pressed;
    state.pressed = null;
    state.first = null;
    state.sent = "";
    if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  };
  const reset = () => {
    release();
    state.keys.clear();
    fingers.clear();
    stick.reset();
  };
  const point = () => {
    if (control.terms.aims || state.pressed === null || !state.pointer || !options.enabled() || performance.now() < state.from) return;
    const picked = options.pick(state.pointer, state.first);
    if (picked === null) return;
    state.first ??= picked;
    const sent = JSON.stringify(picked);
    if (sent === state.sent) return;
    state.sent = sent;
    options.order(picked);
  };
  /** Where the person aims the fighter, and whether they have it strike; null where they leave that to it. */
  const aim = (): PlayerLead["aim"] => {
    const at = control.terms.aims && state.pointer ? options.floor(state.pointer) : null;
    const near = (x: number) => Math.round(x * AIM_STEPS) / AIM_STEPS;
    return at && { at: { x: near(at.x), z: near(at.z) }, strike: state.pressed !== null && performance.now() >= state.from };
  };
  canvas.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse") {
      stick.element.classList.add("touched");
      fingers.add(event.pointerId);
      // The first finger stays captured while it is down: only its order is dropped.
      if (fingers.size > 1) {
        state.pressed = null;
        state.first = null;
        state.sent = "";
        return;
      }
    }
    if (event.button !== 0 || !options.enabled()) return;
    canvas.focus();
    state.source = event.pointerType === "mouse" ? "mouse" : "touch";
    if (!control.terms.aims && options.select?.(event, event.shiftKey)) return;
    state.pointer = { clientX: event.clientX, clientY: event.clientY };
    state.pressed = event.pointerId;
    state.first = null;
    state.sent = "";
    state.from = event.pointerType === "mouse" ? 0 : performance.now() + TOUCH_BEAT_MS;
    canvas.setPointerCapture(event.pointerId);
    point();
  }, { signal });
  canvas.addEventListener("pointermove", event => {
    state.pointer = { clientX: event.clientX, clientY: event.clientY };
    if (!(event.buttons & 1)) release();
  }, { signal });
  canvas.addEventListener("pointerup", event => {
    fingers.delete(event.pointerId);
    if (event.button !== 0 || event.pointerId !== state.pressed) return;
    state.pointer = { clientX: event.clientX, clientY: event.clientY };
    state.from = 0;
    point();
    release();
  }, { signal });
  canvas.addEventListener("pointercancel", event => {
    fingers.delete(event.pointerId);
    release();
  }, { signal });
  canvas.addEventListener("lostpointercapture", release, { signal });
  const movement = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
  window.addEventListener("keydown", event => {
    if (!options.enabled() || !movement.has(event.code)
      || event.target instanceof HTMLElement && event.target.matches("input, select, textarea, [contenteditable]")) return;
    event.preventDefault();
    state.source = "keys";
    state.keys.add(event.code);
    state.sent = "";
  }, { signal });
  window.addEventListener("keyup", event => { if (state.keys.delete(event.code)) state.sent = ""; }, { signal });
  window.addEventListener("blur", reset, { signal });
  signal.addEventListener("abort", reset, { once: true });
  return {
    get first() { return state.first; },
    get source() { return state.source; },
    stick,
    reset,
    sample(toward: GroundPoint): PlayerLead {
      if (!options.enabled()) {
        reset();
        return control.rest;
      }
      point();
      const push = stick.push;
      if (push) state.source = "touch";
      const held = (a: string, b: string) => Number(state.keys.has(a) || state.keys.has(b));
      const right = push?.right ?? held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
      const up = push?.up ?? held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
      const norm = Math.hypot(right, up);
      return { keys: norm ? { x: (-right * toward.z - up * toward.x) / norm, z: (right * toward.x - up * toward.z) / norm } : null,
        walk: push?.walk ?? (state.keys.has("ShiftLeft") || state.keys.has("ShiftRight")),
        aim: aim(), auto: control.terms.auto };
    },
  };
}
