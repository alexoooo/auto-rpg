/**
 * **The gates of the Crypt's look** (`docs/plans/2026-12-26-crypt-look.md`): each prints its readings, then one
 * `GATE <name> PASS` or `GATE <name> FAIL` line. It goes when the plan does.
 *
 *   node scripts/crypt-gates.mjs build --site <folder>                        the art and the page as the working copy has them
 *   node scripts/crypt-gates.mjs look  --site <built page> [--out <folder>]   what the pictures read, and the pictures
 *   node scripts/crypt-gates.mjs pages --site <built page> [--out <folder>]  each level at each size, and that none logs an error
 *   node scripts/crypt-gates.mjs cost  --site <built page>                    what a frame costs; nothing else running
 *   node scripts/crypt-gates.mjs files                                        what the plan's commits touch, and the art's size
 *
 * A built page keeps the commit it was built from, and every gate prints it. The browser is this machine's Edge,
 * headless; it and the server run on ports of their own and stop with the script.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { build as buildPage, preview } from "vite";
import { referenceChamber } from "../src/game/dungeon/reference.ts";

const ROOT = resolve(import.meta.dirname, "..");
const WORK = join(ROOT, ".tmp/crypt-look");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORTS = { site: 5197, edge: 9377 };
const CRYPT = "play=dungeon&scene=reference&seed=7";
/** The moment the concept's frame is drawn at, and the pages: these seconds of the fight, and this second of the flames. */
const MOMENT = { seconds: 11, pages: 4, flames: 5 };

/**
 * The concept, a phone's canvas, and the camera that draws the same frame: the fire by the left edge at `fire`, px of the
 * frame, and `scale` px to a metre.
 */
const CONCEPT = {
  image: "docs/plans/2026-12-26-crypt-look.webp", width: 841, height: 1435, css: { width: 412, height: 703 },
  torch: [12, 2.05, 13.35], fire: [52, 362], scale: 225,
};
/** Patches of the frame clear of the fighters and the panels: left, top, right and bottom, px. */
const PATCHES = {
  "by the fire": [20, 612, 200, 852], middle: [450, 632, 800, 752], far: [560, 392, 830, 512], frame: [0, 380, 841, 1435],
};
/** What the frame must read, at least and at most. */
const LOOK = {
  "firelight falls off": [2.5, 8], "warmth by the fire": [1.6, 3], "detail of the floor": [3, 9], "light of the floor": [30, 75],
  "burnt out": [0, .02],
};
/** Parts of the frame drawn beside the concept's own for the review. */
const CLOSE = {
  fire: [0, 220, 260, 620], floor: [0, 560, 460, 960], corner: [240, 370, 841, 760],
};
/** The concept's bodies, drawn beside the game's own at the same scale. */
const BODIES = { skeleton: { from: [580, 1060, 841, 1435], side: "enemy" }, hero: { from: [210, 730, 560, 1150], side: "party" } };

/** The most a frame may cost, ms: 30 frames a second is one each 33.3, and the graphics chip is left some of it. */
const COST = { gpu: 25, frame: 34 };
/** The canvas draws at least this many of the screen's pixels to a CSS pixel, where the screen has them. */
const SHARP = 2;
const PHONE = { width: 412, height: 703, dense: 2.6, mobile: true };
const DESKTOP = { width: 1536, height: 730, dense: 1.25 };
const TIMED = [
  { name: "crypt-phone", address: CRYPT, ...PHONE },
  { name: "crypt-desktop", address: CRYPT, ...DESKTOP },
  { name: "random-crypt-phone", address: "play=dungeon&scene=random-crypt&seed=7", ...PHONE },
  { name: "arena-phone", address: "play=arena&matchup=warrior,warrior&seed=7", ...PHONE },
];
const PICTURES = [
  { name: "crypt-phone", address: CRYPT, ...PHONE },
  { name: "crypt-landscape", address: CRYPT, ...PHONE, width: 780, height: 360 },
  { name: "crypt-desktop", address: CRYPT, ...DESKTOP },
  ...[1, 2, 3].map((turn) => ({ name: `crypt-turned-${turn}`, address: `${CRYPT}&camera=free`, ...DESKTOP, turn: turn * 300 })),
  { name: "crypt-tactical", address: `${CRYPT}&view=tactical`, ...DESKTOP },
  { name: "random-crypt-phone", address: "play=dungeon&scene=random-crypt&seed=7", ...PHONE },
  { name: "random-crypt-desktop", address: "play=dungeon&scene=random-crypt&seed=7", ...DESKTOP },
  { name: "generated-desktop", address: "play=dungeon&seed=7", ...DESKTOP },
  { name: "arena-phone", address: "play=arena&matchup=warrior,skeleton&seed=7", ...PHONE },
  { name: "arena-desktop", address: "play=arena&matchup=warrior,skeleton&seed=7", ...DESKTOP },
];

/** The commits of the plan carry this trailer, and touch only these: nothing that a fight is computed from. */
const TRAILER = "Plan: crypt-look";
const ALLOWED = ["src/app/browser/", "assets/art/", "assets/forge/", "assets/crypt-kit/", "assets/dungeon-reference/", "assets/skeleton/skeleton-source.blend",
  "scripts/art/", "scripts/forge/", "scripts/dungeon/", "scripts/skeleton/", "scripts/crypt-gates.mjs", "src/game/dungeon/reference.ts", "docs/", "tests/"];
/** The chamber the fight is fought in, of any seed, as it was before the work. */
const CHAMBER = "8ea42edb390f79fd";
const ART_BYTES = 35_000_000;

let failed = false;
function gate(name, good) {
  console.log(`GATE ${name} ${good ? "PASS" : "FAIL"}`);
  failed ||= !good;
}
/** Prints each reading beside its limits; whether all are within them. */
function within(readings, limits) {
  let good = true;
  for (const [name, [least, most]] of Object.entries(limits)) {
    const ok = readings[name] >= least && readings[name] <= most;
    console.log(`  ${ok ? "ok  " : "MISS"} ${name} ${readings[name]?.toFixed(3)} (${least} to ${most})`);
    good &&= ok;
  }
  return good;
}

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
/** Builds the art, then the page, into `site`, and keeps there the commit it was built from. */
async function build({ site }) {
  execFileSync(process.execPath, ["scripts/art/assets.mjs", "build"], { cwd: ROOT, stdio: "ignore" });
  await buildPage({ configFile: join(ROOT, "vite.config.ts"), logLevel: "error", build: { outDir: resolve(ROOT, site) } });
  const changed = git("status", "--porcelain");
  writeFileSync(join(ROOT, site, "commit.txt"), `${git("rev-parse", "HEAD")}${changed ? " with changes not committed" : ""}`);
  console.log(`${site} is the page of ${readFileSync(join(ROOT, site, "commit.txt"), "utf8")}`);
}

/** The built page in `site` served, and this machine's Edge with one tab at the front, driven over its debugging protocol. */
async function withPage(site, work) {
  const outDir = resolve(ROOT, site);
  if (!existsSync(join(outDir, "index.html"))) throw new Error(`${site} holds no built page`);
  console.log(`${site} is the page of ${readFileSync(join(outDir, "commit.txt"), "utf8")}`);
  const server = await preview({ configFile: join(ROOT, "vite.config.ts"), logLevel: "error", build: { outDir },
    preview: { port: PORTS.site, strictPort: true } });
  mkdirSync(WORK, { recursive: true });
  const profile = mkdtempSync(join(WORK, "edge-"));
  const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORTS.edge}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  try {
    const tabs = () => fetch(`http://127.0.0.1:${PORTS.edge}/json/list`).then((answer) => answer.json()).catch(() => []);
    let front;
    for (let tries = 0; !(front = (await tabs()).find((tab) => tab.type === "page")); tries++) {
      if (tries > 60) throw new Error("Edge did not answer");
      await sleep(250);
    }
    await work(await drive(front.webSocketDebuggerUrl));
  } finally {
    edge.kill();
    await Promise.race([new Promise((done) => { edge.once("exit", done); }), sleep(3000)]);
    await server.close();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

async function drive(address) {
  const socket = new WebSocket(address);
  await new Promise((open) => { socket.onopen = open; });
  const waiting = new Map(), errors = [];
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) waiting.get(message.id)(message);
    else if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description ?? "an exception");
    else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
    }
  };
  const send = (method, params = {}) => new Promise((done, refuse) => {
    waiting.set(++last, (message) => message.error ? refuse(new Error(`${method}: ${message.error.message}`)) : done(message.result));
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  await send("Runtime.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  return {
    send, run, errors,
    /** Opens a game page and waits until its fight is drawn; `game` names it for the scripts run in it. */
    async open({ address, width, height, dense, mobile = false, turn = 0 }) {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dense, mobile });
      await send("Page.navigate", { url: `http://localhost:${PORTS.site}/?${address}` });
      const hook = address.startsWith("play=arena") ? "__arena" : "__dungeon";
      // The Dungeon waits for its start button; the Arena starts by itself.
      const ready = `(() => {
        const start = document.querySelector("#start");
        if (start?.offsetParent && !start.disabled) start.click();
        return !!window.${hook} && !!document.querySelector(".step-rate")?.offsetParent;
      })()`;
      for (let tries = 0; ; tries++) {
        await sleep(250);
        if (await run(ready).catch(() => false)) break;
        if (tries > 160) throw new Error(`${address} did not start`);
      }
      await run(`window.game = ${hook}, 0`);
      if (turn) {
        const mouse = (type, x) => send("Input.dispatchMouseEvent", { type, x, y: height / 2, button: "middle", buttons: 4, clickCount: 1 });
        await mouse("mousePressed", width / 4);
        for (let step = 1; step <= 10; step++) await mouse("mouseMoved", width / 4 + turn * step / 10);
        await mouse("mouseReleased", width / 4 + turn);
      }
      await sleep(1500);
    },
    /** Pauses the fight, then steps it to `seconds`. */
    async at(seconds) {
      await run(`[...document.querySelectorAll("button")].find((b) => b.offsetParent && b.getAttribute("aria-label") === "Pause")?.click()`);
      await sleep(400);
      await run(`(async () => { await game.step(Math.max(1, Math.round((${seconds} - game.world.newest[0]) * 120))); })()`);
      return run("game.world.newest[0]");
    },
  };
}

/** Draws one picture straight from the canvas: `aim` says what the camera looks at and `half`, m, how much of it. */
const drawn = (before, aim, half) => `(async () => {
  const { scene, engine } = game, camera = scene.activeCamera, Vector = camera.position.constructor;
  engine.stopRenderLoop();
  scene.getMaterialByName("volume.fire")?.setFloat("time", ${MOMENT.flames});
  ${before}
  const forward = camera.getTarget().subtract(camera.position).normalize();
  const right = Vector.Cross(new Vector(0, 1, 0), forward).normalize(), up = Vector.Cross(forward, right);
  const across = engine.getRenderWidth() / engine.getRenderHeight();
  const half = ${half}, target = ${aim};
  camera.position.copyFrom(target.subtract(forward.scale(30)));
  camera.setTarget(target);
  camera.mode = 1;
  Object.assign(camera, { orthoTop: half, orthoBottom: -half, orthoRight: half * across, orthoLeft: -half * across });
  for (let frame = 0; frame < 25; frame++) {
    engine.beginFrame(); scene.render(); engine.endFrame();
    await new Promise((next) => setTimeout(next, 40));
  }
  engine.beginFrame(); scene.render();
  window.picture = engine.getRenderingCanvas().toDataURL("image/png").split(",")[1];
  engine.endFrame();
  return picture.length;
})()`;
/** The concept's frame: its fire where the concept has it. */
const FRAMED = `new Vector(${CONCEPT.torch}).subtract(right.scale(${(CONCEPT.fire[0] - CONCEPT.width / 2) / CONCEPT.scale}))
  .subtract(up.scale(${(CONCEPT.height / 2 - CONCEPT.fire[1]) / CONCEPT.scale}))`;
const HALF = CONCEPT.height / 2 / CONCEPT.scale;

async function picture(tab, ...what) {
  const length = await tab.run(drawn(...what)), pieces = [];
  // A detailed picture is larger than one message may be.
  for (let from = 0; from < length; from += 1e6) pieces.push(await tab.run(`picture.slice(${from}, ${from + 1e6})`));
  return Buffer.from(pieces.join(""), "base64");
}

const light = (data, at) => .2126 * data[at] + .7152 * data[at + 1] + .0722 * data[at + 2];
/** The mean light of a patch, its warmth (red over blue), its detail (the mean step between neighbours) and the share burnt out. */
function readPatch(data, [left, top, right, bottom]) {
  let sum = 0, red = 0, blue = 0, steps = 0, burnt = 0, count = 0;
  for (let y = top; y < Math.min(bottom, CONCEPT.height - 1); y++) for (let x = left; x < Math.min(right, CONCEPT.width - 1); x++) {
    const at = 3 * (y * CONCEPT.width + x), here = light(data, at);
    count++;
    sum += here;
    red += data[at];
    blue += data[at + 2];
    burnt += here > 245 ? 1 : 0;
    steps += (Math.abs(here - light(data, at + 3)) + Math.abs(here - light(data, at + 3 * CONCEPT.width))) / 2;
  }
  return { light: sum / count, warmth: red / Math.max(1, blue), detail: steps / count, burnt: burnt / count };
}
async function readFrame(image) {
  const data = await sharp(image).removeAlpha().resize(CONCEPT.width, CONCEPT.height, { fit: "fill" }).raw().toBuffer();
  const [fire, middle, far, frame] = Object.values(PATCHES).map((patch) => readPatch(data, patch));
  return { "firelight falls off": fire.light / far.light, "warmth by the fire": fire.warmth, "detail of the floor": middle.detail,
    "light of the floor": middle.light, "burnt out": frame.burnt };
}

/** The concept's part on the left, ours on the right. */
async function pair(name, theirs, ours, out) {
  const height = 900, size = await sharp(theirs).metadata(), width = Math.round(height * size.width / size.height);
  const fit = (image) => sharp(image).resize(width, height, { fit: "cover" }).toBuffer();
  await sharp({ create: { width: 2 * width + 20, height, channels: 3, background: "white" } })
    .composite([{ input: await fit(theirs), left: 0, top: 0 }, { input: await fit(ours), left: width + 20, top: 0 }])
    .jpeg({ quality: 92 }).toFile(join(out, `pair-${name}.jpg`));
}
const part = (image, [left, top, right, bottom]) => sharp(image).extract({ left, top, width: right - left, height: bottom - top }).png().toBuffer();

async function look({ site, out = join(WORK, "look") }) {
  mkdirSync(out, { recursive: true });
  const concept = join(ROOT, CONCEPT.image);
  console.log("the concept's own readings against the limits:");
  gate("concept", within(await readFrame(concept), LOOK));
  await withPage(site, async (tab) => {
    const { css, width, height } = CONCEPT;
    await tab.open({ address: CRYPT, ...css, dense: width / css.width, mobile: true });
    console.log(`  the fight at ${(await tab.at(MOMENT.seconds)).toFixed(3)} s`);
    const scaling = await tab.run("game.engine.getHardwareScalingLevel()");
    const bodies = "game.run.actors.flatMap((actor) => actor.meshes)";
    const whole = await sharp(await picture(tab, "", FRAMED, HALF)).resize(width, height, { fit: "fill" }).png().toBuffer();
    writeFileSync(join(out, "concept-view.png"), whole);
    // The bodies and their shade are taken out: the readings and the close-ups are the room's.
    const room = await sharp(await picture(tab, `for (const mesh of ${bodies}) mesh.isVisible = false;`, FRAMED, HALF))
      .resize(width, height, { fit: "fill" }).png().toBuffer();
    writeFileSync(join(out, "concept-view-room.png"), room);
    for (const [name, at] of Object.entries(CLOSE)) await pair(name, await part(concept, at), await part(room, at), out);
    for (const [name, { from, side }] of Object.entries(BODIES)) {
      const half = (from[3] - from[1]) / 2 / CONCEPT.scale;
      // Upright where one stands, so that the most of it shows.
      const body = `game.run.actors.filter((actor) => actor.side === "${side}").sort((a, b) => b.centre.y - a.centre.y)[0].centre.clone()`;
      await pair(name, await part(concept, from), await picture(tab, `for (const mesh of ${bodies}) mesh.isVisible = true;`, body, half), out);
    }
    console.log("the room from the concept's camera:");
    gate("look", within(await readFrame(room), LOOK));
    gate("sharp", Math.round(100 / scaling) / 100 >= Math.min(SHARP, width / css.width) - .01);
  });
}

async function pages({ site, out = join(WORK, "look") }) {
  mkdirSync(out, { recursive: true });
  await withPage(site, async (tab) => {
    for (const shown of PICTURES) {
      await tab.open(shown);
      await tab.at(MOMENT.pages);
      await sleep(500);
      const { data } = await tab.send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
      writeFileSync(join(out, `${shown.name}.jpg`), Buffer.from(data, "base64"));
    }
    console.log(`pictures in ${out}`);
    for (const error of tab.errors.slice(0, 5)) console.log(`  page error: ${error.slice(0, 300)}`);
    gate("errors", tab.errors.length === 0);
  });
}

/** The graphics chip's mean time for a frame, and the mean time from one frame to the next, over `frames` of the running fight, ms. */
const FRAME_COST = `(async (frames) => {
  const engine = game.scene.getEngine(), gpu = engine.getGPUFrameTimeCounter();
  engine.captureGPUFrameTime(true);
  const next = () => new Promise((done) => game.scene.onAfterRenderObservable.addOnce(done));
  for (let frame = 0; frame < 30; frame++) await next();
  const [count, total, from] = [gpu.count, gpu.total, performance.now()];
  for (let frame = 0; frame < frames; frame++) await next();
  return { gpu: (gpu.total - total) / (gpu.count - count) / 1e6, frame: (performance.now() - from) / frames };
})(90)`;
const middle = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function cost({ site }) {
  await withPage(site, async (tab) => {
    for (const page of TIMED) {
      await tab.open(page);
      const readings = [];
      for (let time = 0; time < 5; time++) readings.push(await tab.run(FRAME_COST));
      const gpu = middle(readings.map((reading) => reading.gpu)), frame = middle(readings.map((reading) => reading.frame));
      const pixels = await tab.run("game.scene.getEngine().getRenderWidth() + ' by ' + game.scene.getEngine().getRenderHeight()");
      console.log(`  ${page.name}, ${pixels}: the graphics chip ${gpu.toFixed(1)} ms (at most ${COST.gpu}), a frame each ${frame.toFixed(1)} ms (at most ${COST.frame})`);
      gate(`cost ${page.name}`, gpu <= COST.gpu && frame <= COST.frame);
    }
  });
}

/** What of the chamber a fight is computed from. */
const chamber = () => createHash("sha256").update(JSON.stringify(referenceChamber(7), (_, value) => ArrayBuffer.isView(value) ? [...value] : value)).digest("hex").slice(0, 16);

function files() {
  const commits = git("log", "--format=%H", `--grep=^${TRAILER}$`).split("\n").filter(Boolean);
  const touched = [...new Set(commits.flatMap((commit) => git("show", "--format=", "--name-only", commit).split("\n")))];
  const others = touched.filter((file) => !ALLOWED.some((folder) => file.startsWith(folder)));
  console.log(`  ${commits.length} commits touch ${touched.length} files${others.map((file) => `\n  not the look's: ${file}`).join("")}`);
  const since = git("log", "--format=%h", "--diff-filter=A", "--", "scripts/crypt-gates.mjs");
  const unmarked = since ? git("log", "--format=  unmarked: %h %s", "--invert-grep", `--grep=^${TRAILER}$`, `${since}..HEAD`) : "";
  if (unmarked) console.log(unmarked);
  console.log(`  the chamber is ${chamber()}, and was ${CHAMBER}`);
  gate("fights unchanged", commits.length > 0 && others.length === 0 && chamber() === CHAMBER);
  const catalog = JSON.parse(readFileSync(join(ROOT, "assets/art/catalog.json"), "utf8"));
  const report = JSON.parse(execFileSync(process.execPath, ["scripts/art/assets.mjs", "report"], { cwd: ROOT, encoding: "utf8" }));
  console.log(`  the art is ${report.totalBytes} bytes, its ceiling ${catalog.profile.totalBudgetBytes}`);
  gate("art", report.totalBytes <= ART_BYTES && catalog.profile.totalBudgetBytes === ART_BYTES);
}

const { positionals, values } = parseArgs({ allowPositionals: true, options: { site: { type: "string" }, out: { type: "string" } } });
const gates = { build, look, pages, cost, files };
const run = gates[positionals[0]];
if (!run) throw new Error(`name one of ${Object.keys(gates).join(", ")}`);
await run(values);
process.exit(failed ? 1 : 0);
