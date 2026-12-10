import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { damageDiagram, type FighterReading } from "../../../game/arena/fighter-readout.ts";
import { SVG, svgIcon } from "../dom.ts";

/** Damage moves from a neutral body through amber to red, independently of side colours. */
function damageColour(remaining: number): string {
  const loss = 1 - remaining;
  const neutral = [102, 121, 137];
  const amber = [225, 161, 63];
  const red = [220, 59, 61];
  const from = loss < .5 ? neutral : amber;
  const to = loss < .5 ? amber : red;
  const amount = loss < .5 ? loss * 2 : (loss - .5) * 2;
  return `rgb(${from.map((value, i) => Math.round(value + (to[i]! - value) * amount)).join(" ")})`;
}

/** What a part's line says: off, its limb crippled, or what is left of its limb's bar or of the body's life. */
function partText(label: string, part: FighterReading["parts"][number]): string {
  if (!part.attached) return `${label}: severed`;
  if (part.crippled) return `${label}: crippled`;
  return `${label}: ${Math.round(part.remaining * 100)}% ${part.limb === null ? "life" : "limb"}`;
}

/**
 * **A skill's chip**: its picture (`icon`), or the first letter of `label` where it has none, and
 * the side of the limb it uses, L or R, where it uses one with a side. How it stands is marked on
 * its line (`data-state`, `data-working`), in the style sheet.
 */
function feedChip(label: string, icon: string | null, limb: string | null): HTMLElement {
  const chip = document.createElement("span");
  chip.className = "feed-chip";
  chip.setAttribute("aria-hidden", "true");
  if (icon === null) chip.append(label.charAt(0));
  else chip.append(svgIcon(icon));
  const sided = limb?.split(".").find(word => word === "left" || word === "right");
  if (sided) chip.append(Object.assign(document.createElement("b"), { className: "feed-limb", textContent: sided === "left" ? "L" : "R" }));
  return chip;
}

/**
 * One fighter's diagram and its two streams own DOM only: what they show is read where the bout
 * steps (`fighterReading`). The feed is its recent actions, each a line of its chip (`feedChip`)
 * and its words; the row above it is the skills always on that run now, its gait and its guard,
 * each a round chip, lit while it is at work. A narrow window shows the chips alone. `skill` gives
 * a skill's part by its kind, for its picture and its label (`Part.icon`, `Part.label`).
 */
export function fighterHud(side: string, skill: (kind: string) => { readonly label: string; readonly icon?: string } | undefined) {
  const element = document.createElement("section");
  const damage = document.createElement("div");
  const feed = document.createElement("ol");
  const diagram = document.createElementNS(SVG, "svg");
  const caption = document.createElement("output");
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  const list = document.createElement("ul");
  const unavailable = document.createElement("small");
  const now = document.createElement("ul");
  element.className = "fighter-readout";
  element.setAttribute("aria-label", `${side} fighter condition and actions`);
  damage.className = "fighter-damage";
  diagram.classList.add("damage-diagram");
  diagram.setAttribute("viewBox", "0 0 100 204");
  diagram.setAttribute("role", "group");
  diagram.setAttribute("aria-label", `${side} fighter body damage`);
  caption.className = "damage-caption";
  caption.textContent = "No damage";
  details.className = "damage-details";
  summary.textContent = "Damage details";
  details.append(summary, list);
  feed.className = "fighter-feed";
  feed.setAttribute("aria-label", `${side} fighter recent actions`);
  feed.setAttribute("aria-live", "off");
  unavailable.className = "feed-unavailable";
  unavailable.textContent = "Action reporting unavailable";
  unavailable.hidden = true;
  now.className = "fighter-now";
  now.setAttribute("aria-label", `${side} fighter gait, navigation and guard`);
  damage.append(diagram, caption, details);
  element.append(damage, now, feed, unavailable);
  for (const type of ["pointerdown", "pointermove", "wheel"]) element.addEventListener(type, event => event.stopPropagation());
  element.addEventListener("keydown", event => { if (event.key !== "Escape") event.stopPropagation(); });
  summary.addEventListener("click", () => summary.blur());
  const nodes = new Map<string, { path: SVGPathElement; text: HTMLLIElement; previous: string }>();
  const entries = new Map<string, { readonly node: HTMLLIElement; readonly words: HTMLSpanElement }>();
  // Each skill running now by what it runs (`Running.service`), and the skill and name its line was last drawn for.
  const running = new Map<string, { readonly node: HTMLLIElement; readonly words: HTMLSpanElement; shown: string }>();
  let parts: readonly { readonly name: string; readonly label: string; readonly path: string }[] | null = null;
  let reading: FighterReading | null = null;
  let selected: string | null = null;
  let pinned: string | null = null;
  let description = "";
  const reset = () => {
    parts = null;
    reading = null;
    selected = null;
    pinned = null;
    description = "";
    nodes.clear();
    entries.clear();
    running.clear();
    diagram.replaceChildren();
    list.replaceChildren();
    feed.replaceChildren();
    now.replaceChildren();
    details.open = false;
    unavailable.hidden = true;
    caption.textContent = "No damage";
  };
  const labelOf = (name: string) => parts?.find(part => part.name === name)?.label ?? name;
  const describe = () => {
    const part = reading?.parts.find(part => part.name === (selected ?? pinned));
    const text = part ? partText(labelOf(part.name), part) : description;
    if (caption.textContent !== text) caption.textContent = text;
  };
  return { element, reset,
    /** Draw `spec`'s diagram, every part whole. */
    bind(spec: BodySpec): void {
      reset();
      parts = damageDiagram(spec);
      for (const [x, label] of [[9, "R"], [91, "L"]] as const) {
        const text = document.createElementNS(SVG, "text");
        text.setAttribute("x", String(x));
        text.setAttribute("y", "11");
        text.setAttribute("aria-hidden", "true");
        text.textContent = label;
        diagram.append(text);
      }
      for (const part of parts) {
        const path = document.createElementNS(SVG, "path");
        const text = document.createElement("li");
        path.setAttribute("d", part.path);
        path.dataset.part = part.name;
        path.setAttribute("tabindex", "0");
        path.setAttribute("role", "button");
        const show = () => {
          selected = part.name;
          describe();
        };
        path.addEventListener("pointerenter", show);
        path.addEventListener("focus", show);
        path.addEventListener("pointerleave", () => {
          selected = null;
          describe();
        });
        path.addEventListener("blur", () => {
          selected = null;
          describe();
        });
        const pin = () => {
          pinned = pinned === part.name ? null : part.name;
          selected = null;
          path.blur();
          describe();
        };
        path.addEventListener("click", pin);
        path.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          pin();
        } });
        diagram.append(path);
        list.append(text);
        nodes.set(part.name, { path, text, previous: "" });
      }
    },
    /** Show `next`, read at `time`, the bout's s. */
    render(next: FighterReading, time: number): void {
      if (!parts) return;
      reading = next;
      unavailable.hidden = next.reports;
      const crippled = new Set<string>();
      const severed = new Set<string>();
      let wounded = false;
      for (const part of reading.parts) {
        if (part.limb !== null && !part.attached) severed.add(part.limb);
        else if (part.limb !== null && part.crippled) crippled.add(part.limb);
        wounded ||= part.remaining < 1;
        const node = nodes.get(part.name)!;
        const flash = part.flashUntil > time;
        const signature = `${part.remaining}/${part.attached}/${part.crippled}/${flash}`;
        if (signature === node.previous) continue;
        node.previous = signature;
        const text = partText(labelOf(part.name), part);
        node.path.setAttribute("fill", damageColour(part.remaining));
        node.path.setAttribute("aria-label", text);
        node.path.dataset.remaining = part.remaining.toFixed(4);
        node.path.dataset.attached = String(part.attached);
        node.path.classList.toggle("is-missing", !part.attached);
        node.path.classList.toggle("is-crippled", part.attached && part.crippled);
        node.path.classList.toggle("is-flashing", flash);
        node.text.textContent = text;
      }
      for (const limb of severed) crippled.delete(limb);
      description = crippled.size || severed.size
        ? [crippled.size ? `${crippled.size} crippled` : "", severed.size ? `${severed.size} severed` : ""].filter(Boolean).join(" · ")
        : wounded ? "Wounded" : "No damage";
      describe();
      for (const [service, { node }] of running) if (!next.now.some(one => one.service === service)) {
        node.remove();
        running.delete(service);
      }
      next.now.forEach((one, i) => {
        let made = running.get(one.service);
        if (!made) {
          made = { node: document.createElement("li"), words: document.createElement("span"), shown: "" };
          made.node.dataset.service = one.service;
          made.words.className = "feed-words";
          running.set(one.service, made);
        }
        const part = skill(one.kind);
        const label = one.label ?? part?.label ?? one.kind;
        const shown = `${one.kind} ${label}`;
        if (made.shown !== shown) {
          made.shown = shown;
          made.words.textContent = label;
          made.node.title = label;
          made.node.replaceChildren(feedChip(label, part?.icon ?? null, null), made.words);
        }
        const working = String(one.working);
        if (made.node.dataset.working !== working) made.node.dataset.working = working;
        if (now.children[i] !== made.node) now.insertBefore(made.node, now.children[i] ?? null);
      });
      const visible = next.feed;
      const keys = new Set(visible.map(entry => entry.key));
      for (const [key, { node }] of entries) if (!keys.has(key)) {
        node.remove();
        entries.delete(key);
      }
      visible.forEach((entry, i) => {
        let made = entries.get(entry.key);
        if (!made) {
          made = { node: document.createElement("li"), words: document.createElement("span") };
          made.node.dataset.key = entry.key;
          made.words.className = "feed-words";
          made.node.append(feedChip(entry.label, skill(entry.skill)?.icon ?? null, entry.limb), made.words);
          entries.set(entry.key, made);
        }
        const { node, words } = made;
        const text = `${entry.label}${entry.detail ? ` — ${entry.detail}` : ""}`;
        if (words.textContent !== text) {
          words.textContent = text;
          node.title = text;
        }
        if (node.dataset.state !== entry.state) node.dataset.state = entry.state;
        const opacity = String(Number(entry.opacity.toFixed(3)));
        if (node.style.opacity !== opacity) node.style.opacity = opacity;
        if (feed.children[i] !== node) feed.insertBefore(node, feed.children[i] ?? null);
      });
    },
  };
}
