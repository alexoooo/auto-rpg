import "./sound-menu.css";
import { volumes, type Channel } from "../audio/volumes.ts";
import { svgIcon } from "../dom.ts";
import { floatingPanel } from "./floating-panel.ts";

const SPEAKER = "M3 9v6h4l5 5V4L7 9Z";
const ICON = {
  on: `${SPEAKER}M16.5 12A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4ZM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z`,
  off: `${SPEAKER}M15 9.4 16.4 8l2.1 2.1L20.6 8 22 9.4l-2.1 2.1L22 13.6 20.6 15l-2.1-2.1L16.4 15 15 13.6l2.1-2.1Z`,
};

const NAMES: Readonly<Record<Channel, string>> = { effects: "Effects", music: "Music" };

/** `input` beside its `name`. */
function row(name: string, input: HTMLInputElement): HTMLElement {
  const element = document.createElement("label");
  element.append(Object.assign(document.createElement("span"), { textContent: name }), input);
  return element;
}

/**
 * **The sound menu**, the same on every screen: a button whose picture says whether the game is heard, and the panel it
 * opens, which turns it on and off and sets how loud each channel is (`volumes`).
 */
export function soundMenu(signal: AbortSignal): HTMLElement {
  const element = Object.assign(document.createElement("div"), { className: "sound-menu" });
  const button = Object.assign(document.createElement("button"), { type: "button", title: "Sound" });
  button.setAttribute("aria-label", "Sound");
  button.addEventListener("click", () => button.blur());
  const panel = document.createElement("div");
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "Sound");

  const on = Object.assign(document.createElement("input"), { type: "checkbox" });
  on.setAttribute("role", "switch");
  on.addEventListener("change", () => volumes.turn(on.checked));
  const sliders = (Object.keys(NAMES) as Channel[]).map((channel) => {
    const input = Object.assign(document.createElement("input"), { type: "range", min: "0", max: "100" });
    input.addEventListener("input", () => volumes.set(channel, Number(input.value) / 100));
    return { channel, input };
  });
  panel.append(row("Sound", on), ...sliders.map(({ channel, input }) => row(NAMES[channel], input)));

  const show = (): void => {
    button.replaceChildren(svgIcon(volumes.on ? ICON.on : ICON.off));
    on.checked = volumes.on;
    for (const { channel, input } of sliders) {
      input.value = String(volumes.of(channel) * 100);
      input.disabled = !volumes.on || volumes.failed(channel);
    }
  };
  volumes.watch(show, signal);
  show();

  element.append(button, panel);
  // What is done here is not the screen's too: it turns no camera, points no order and steers nobody.
  for (const type of ["pointerdown", "pointermove", "wheel"]) element.addEventListener(type, (event) => event.stopPropagation());
  panel.addEventListener("keydown", (event) => event.stopPropagation());
  floatingPanel(button, panel, signal);
  return element;
}
