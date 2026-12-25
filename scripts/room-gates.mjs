/**
 * **The gates of the Arena's room** (`docs/plans/2026-12-25-arena-room.md`): each prints its readings, then one
 * `GATE <name> PASS` or `GATE <name> FAIL` line. It goes when the plan does.
 *
 *   node scripts/room-gates.mjs build --site <folder>                           the art and the page as the working copy has them
 *   node scripts/room-gates.mjs look  --site <built page> [--out <folder>]      what the pictures read, and the pictures
 *   node scripts/room-gates.mjs sight --site <built page>                       nothing stands before the fighters, all round
 *   node scripts/room-gates.mjs cost  --site <built page> --base <built page>   a frame's cost against the page before
 *   node scripts/room-gates.mjs files                                           what the plan's commits touch, and the art's size
 *
 * A built page keeps the commit it was built from, and every gate prints it. The browser is this machine's Edge,
 * headless; it and the servers run on ports of their own and stop with the script.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { build as buildPage, preview } from "vite";

const ROOT = resolve(import.meta.dirname, "..");
const WORK = join(ROOT, ".tmp/arena-room");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORTS = { site: 5197, base: 5196, edge: 9337 };
const FIGHT = "play=arena&matchup=warrior,warrior&seed=7";
/** The moment the concept's frame is drawn at: this step of the fight, and this second of the flames. */
const MOMENT = { step: 480, flames: 5 };

/** The concept's camera: where it stands and how it looks, and the picture it draws, whose lowest `rows` are the concept's frame. */
const CONCEPT = {
  image: "docs/plans/2026-12-25-arena-room.webp", at: [-3.503, 2.297, -6.3], turn: .194, down: .111, width: 2048, height: 1131, rows: 864,
};

/** Parts of the concept's frame, clear of the fighters: left, top, right and bottom, as shares of it. */
const PARTS = { backdrop: [.02, 0, .98, .2], wall: [.4, .245, .47, .325], floor: [.02, .62, .36, .95], frame: [0, 0, 1, 1] };
/** Close parts of the frame, drawn beside the concept's own for the review. */
const CLOSE = {
  arcade: [.3, 0, .56, .34], brazier: [.1, .05, .26, .42], banner: [.2, 0, .36, .36], "low-wall": [.18, .18, .5, .36],
  "near-floor": [0, .55, .4, 1], "star-floor": [.5, .4, 1, 1],
};
/** The ring's fires (`ARENA_POSTS`), how many and how far out, m. */
const FIRES = { count: 8, ring: 12.3 };

/** What the concept's frame must read, at least and at most: there is a room, its floor is sharp, it is warm, little is burnt out. */
const LOOK = {
  "backdrop.detail": [1.5, 12], "floor.detail": [4, 14], "frame.warmth": [1.3, 2.4], "frame.burnt": [0, .02],
};
/** The fighters' own light, and the share of them burnt out to white. */
const FIGHTERS = { light: [42, 110], burnt: [0, .01] };

/** The most a frame may cost against the page before, by page and size; the Arena's from afar, where most of the room shows. */
const COST = {
  arena: { address: FIGHT, width: 2048, height: 864, wheel: 1200, most: 1.3 },
  crowd: { address: "play=crowd", width: 2048, height: 864, most: 1.3 },
  phone: { address: FIGHT, width: 780, height: 360, mobile: true, most: 1.2 },
};

/** The commits of the plan carry this trailer, and touch only these: nothing that a fight is computed from. */
const TRAILER = "Plan: arena-room";
const ALLOWED = ["src/app/browser/", "assets/art/", "assets/forge/", "assets/crypt-kit/", "assets/dungeon-reference/",
  "scripts/art/", "scripts/forge/", "scripts/dungeon/", "scripts/room-gates.mjs", "docs/", "tests/"];
const ART_BYTES = 35_000_000;
/** Art the new room replaces. */
const REPLACED = ["stone-color", "stone-normal", "stone-orm", "carved-normal", "carved-orm"].map((name) => `forge/${name}.png`);

const PICTURES = [
  { name: "arena-desktop", address: FIGHT, width: 1713, height: 933 },
  { name: "arena-landscape", address: FIGHT, width: 780, height: 360, mobile: true },
  { name: "arena-portrait", address: FIGHT, width: 390, height: 780, mobile: true },
  { name: "arena-court", address: `${FIGHT}&level=obstacle-court`, width: 1713, height: 933 },
  { name: "arena-tactical", address: `${FIGHT}&view=tactical`, width: 1713, height: 933 },
  { name: "crowd-desktop", address: "play=crowd", width: 1713, height: 933 },
  { name: "crowd-landscape", address: "play=crowd", width: 780, height: 360, mobile: true },
  { name: "dungeon-desktop", address: "play=dungeon&seed=7", width: 1713, height: 933 },
];

let failed = false;
function gate(name, good) {
  console.log(`GATE ${name} ${good ? "PASS" : "FAIL"}`);
  failed ||= !good;
}
/** Prints each reading beside its limits; whether all are within them. */
function within(readings, limits) {
  let good = true;
  for (const [name, [least, most]] of Object.entries(limits)) {
    const value = readings[name];
    const ok = value >= least && value <= most;
    console.log(`  ${ok ? "ok  " : "MISS"} ${name} ${value?.toFixed(3)} (${least} to ${most})`);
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

/** A built page served from `folder` on `port`. */
async function serve(folder, port) {
  const outDir = resolve(ROOT, folder);
  if (!existsSync(join(outDir, "index.html"))) throw new Error(`${folder} holds no built page`);
  console.log(`${folder} is the page of ${readFileSync(join(outDir, "commit.txt"), "utf8")}`);
  return preview({ configFile: join(ROOT, "vite.config.ts"), logLevel: "error", build: { outDir }, preview: { port, strictPort: true } });
}

/** This machine's Edge, headless; `tab` opens a tab driven over its debugging protocol. */
async function browser() {
  const profile = join(WORK, "edge");
  mkdirSync(profile, { recursive: true });
  const options = ["--headless=new", `--remote-debugging-port=${PORTS.edge}`, `--user-data-dir=${profile}`, "about:blank"];
  const edge = spawn(EDGE, options, { stdio: "ignore" });
  const ask = (path, method) => fetch(`http://127.0.0.1:${PORTS.edge}/json/${path}`, { method }).then((answer) => answer.json());
  for (let tries = 0; !await ask("version", "GET").catch(() => null); tries++) {
    if (tries > 60) throw new Error("Edge did not answer");
    await sleep(250);
  }
  const sockets = [];
  return {
    tab: async () => drive(sockets, (await ask("new?about:blank", "PUT")).webSocketDebuggerUrl),
    async close() {
      for (const socket of sockets) socket.onclose = null;
      edge.kill();
      await Promise.race([new Promise((done) => { edge.once("exit", done); }), sleep(3000)]);
      await sleep(500);
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** One tab, driven over the debugging protocol at `address`. */
async function drive(sockets, address) {
  const socket = new WebSocket(address);
  sockets.push(socket);
  await new Promise((open) => { socket.onopen = open; });
  socket.onclose = ({ code, reason }) => { throw new Error(`the browser's connection closed: ${code} ${reason}`); };
  const waiting = new Map(), errors = [];
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) waiting.get(message.id)(message);
    else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description ?? "an exception");
    }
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
    async open(port, { address, width, height, mobile = false, wheel = 0 }) {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
      await send("Page.navigate", { url: `http://localhost:${port}/?${address}` });
      const hook = { arena: "__arena", crowd: "__crowd", dungeon: "__dungeon" }[new URLSearchParams(address).get("play")];
      // The Dungeon waits for its start button; the others start by themselves.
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
      const at = { x: width / 5, y: height * .7 };
      if (wheel) await send("Input.dispatchMouseEvent", { type: "mouseWheel", ...at, deltaX: 0, deltaY: wheel });
      await sleep(1500);
    },
  };
}

/** Draws the concept's frame from its camera, `before` run first, and returns the picture. */
const conceptFrame = (before) => `(async () => {
  const { scene, engine } = game, camera = scene.activeCamera, Vector = camera.position.constructor;
  engine.stopRenderLoop();
  scene.getMaterialByName("volume.fire")?.setFloat("time", ${MOMENT.flames});
  ${before}
  camera.position.set(${CONCEPT.at});
  camera.setTarget(camera.position.add(new Vector(${Math.sin(CONCEPT.turn) * Math.cos(CONCEPT.down)}, ${-Math.sin(CONCEPT.down)},
    ${Math.cos(CONCEPT.turn) * Math.cos(CONCEPT.down)})));
  for (let frame = 0; frame < 25; frame++) {
    engine.beginFrame(); scene.render(); engine.endFrame();
    await new Promise((next) => setTimeout(next, 40));
  }
  engine.beginFrame(); scene.render();
  window.picture = engine.getRenderingCanvas().toDataURL("image/png").split(",")[1];
  engine.endFrame();
  return window.picture.length;
})()`;
/** Every mesh of a fighter: under a part of its puppet, or skinned. */
const FIGHTER_MESHES = `(() => {
  const nodes = new Set(game.puppets.flatMap((puppet) => [...puppet.segments.values()].map((segment) => segment.node)));
  const held = (node) => node && (nodes.has(node) || held(node.parent));
  return game.scene.meshes.filter((mesh) => mesh.skeleton || held(mesh));
})()`;

/** A picture's pixels at half the concept's frame. */
const SIZE = { width: CONCEPT.width / 2, height: CONCEPT.rows / 2 };
const pixels = (image) => sharp(image).removeAlpha().resize({ ...SIZE, fit: "fill" }).raw().toBuffer();
const light = (data, at) => .2126 * data[at] + .7152 * data[at + 1] + .0722 * data[at + 2];

/** The mean light of a part, its warmth (red over blue), its detail (the mean step between neighbours) and its brightest hundredth. */
function readPart(data, [left, top, right, bottom]) {
  const lights = [];
  let red = 0, blue = 0, steps = 0;
  for (let y = Math.floor(top * SIZE.height); y < Math.min(SIZE.height - 1, Math.floor(bottom * SIZE.height)); y++) {
    for (let x = Math.floor(left * SIZE.width); x < Math.min(SIZE.width - 1, Math.floor(right * SIZE.width)); x++) {
      const at = 3 * (y * SIZE.width + x), here = light(data, at);
      lights.push(here);
      red += data[at];
      blue += data[at + 2];
      steps += (Math.abs(here - light(data, at + 3)) + Math.abs(here - light(data, at + 3 * SIZE.width))) / 2;
    }
  }
  const count = lights.length;
  return { light: lights.reduce((sum, value) => sum + value, 0) / count, warmth: red / Math.max(1, blue), detail: steps / count,
    burnt: lights.filter((value) => value > 245).length / count };
}
/** Where a point of the floor falls in the concept's frame, as shares of it. */
function onFrame(x, z) {
  const { at, turn, down, width, height, rows } = CONCEPT, focal = height / 2 / Math.tan(.95 / 2);
  const east = x - at[0], north = z - at[2];
  const right = east * Math.cos(turn) - north * Math.sin(turn), ahead = east * Math.sin(turn) + north * Math.cos(turn);
  const depth = ahead * Math.cos(down) + at[1] * Math.sin(down), up = ahead * Math.sin(down) - at[1] * Math.cos(down);
  return [.5 + focal * right / depth / width, (height / 2 - focal * up / depth - (height - rows)) / rows];
}
/** The brightest floor on the way from each fire in sight to the camera, against the same between that fire and the next. */
function glows(data) {
  const brightest = (bearing) => {
    const post = [Math.sin(bearing) * FIRES.ring, Math.cos(bearing) * FIRES.ring];
    const toward = (share) => post.map((from, axis) => from + (CONCEPT.at[axis * 2] - from) * share);
    const lights = [.15, .25, .35, .45, .55].map((share) => onFrame(...toward(share)))
      .filter(([x, y]) => x > .05 && x < .95 && y > 0 && y < .95)
      .map(([x, y]) => readPart(data, [x - .02, y - .02, x + .02, y + .02]).light);
    return lights.length === 5 ? Math.max(...lights) : null;
  };
  const step = Math.PI * 2 / FIRES.count;
  return Array.from({ length: FIRES.count }, (_, fire) => [brightest(fire * step), brightest((fire + .5) * step)])
    .flatMap(([lit, beside]) => lit === null || beside === null ? [] : [(lit / beside).toFixed(2)]);
}
/** The frame's readings; those with no limit are printed for the eye. */
function readFrame(data) {
  const readings = {};
  for (const [name, part] of Object.entries(PARTS)) {
    for (const [key, value] of Object.entries(readPart(data, part))) readings[`${name}.${key}`] = value;
  }
  const others = Object.entries(readings).filter(([name]) => !(name in LOOK)).map(([name, value]) => `${name} ${value.toFixed(2)}`);
  console.log(`  for the eye: ${others.join(", ")}, the glow before each fire in sight ${glows(data).join(" ")}`);
  return readings;
}

/** The concept's part on the left, ours on the right. */
async function pair(name, [left, top, right, bottom], ours, out) {
  const height = 900, width = Math.round(height * (right - left) * CONCEPT.width / ((bottom - top) * CONCEPT.rows));
  const part = async (image) => {
    const { width: across, height: down } = await sharp(image).metadata();
    return sharp(image).extract({ left: Math.round(left * across), top: Math.round(top * down),
      width: Math.floor((right - left) * across), height: Math.floor((bottom - top) * down) })
      .resize(width, height, { fit: "fill" }).toBuffer();
  };
  const [theirs, mine] = [await part(join(ROOT, CONCEPT.image)), await part(ours)];
  await sharp({ create: { width: 2 * width + 20, height, channels: 3, background: "white" } })
    .composite([{ input: theirs, left: 0, top: 0 }, { input: mine, left: width + 20, top: 0 }])
    .jpeg({ quality: 92 }).toFile(join(out, `pair-${name}.jpg`));
}

async function look({ site, out = join(WORK, "look") }) {
  mkdirSync(out, { recursive: true });
  console.log("the concept's own readings against the limits:");
  gate("concept", within(readFrame(await pixels(join(ROOT, CONCEPT.image))), LOOK));
  const server = await serve(site, PORTS.site), edge = await browser(), tab = await edge.tab();
  try {
    await tab.open(PORTS.site, { address: FIGHT, width: CONCEPT.width, height: CONCEPT.height });
    // The same moment of the same fight each time: paused before it, then stepped to it.
    await tab.run("window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }))");
    await sleep(500);
    await tab.run(`(async () => { await game.step(Math.max(1, ${MOMENT.step} - Math.round(game.world.newest[0] * 120))); })()`);
    console.log(`  the fight at ${(await tab.run("game.world.newest[0]")).toFixed(3)} s`);
    const shoot = async (name, before) => {
      const length = await tab.run(conceptFrame(before)), pieces = [];
      // A detailed picture is larger than one message may be.
      for (let from = 0; from < length; from += 1e6) pieces.push(await tab.run(`picture.slice(${from}, ${from + 1e6})`));
      const full = Buffer.from(pieces.join(""), "base64");
      const { width, height } = await sharp(full).metadata();
      const top = Math.round(height * (1 - CONCEPT.rows / CONCEPT.height));
      const frame = await sharp(full).extract({ left: 0, top, width, height: height - top }).png().toBuffer();
      writeFileSync(join(out, `${name}.png`), frame);
      writeFileSync(join(out, `${name}-full.png`), full);
      return pixels(frame);
    };
    const whole = await shoot("concept-view", "");
    const room = await shoot("concept-view-room", `for (const mesh of ${FIGHTER_MESHES}) mesh.isVisible = false;`);
    for (const [name, part] of Object.entries(CLOSE)) await pair(name, part, join(out, "concept-view-room.png"), out);
    console.log("the room from the concept's camera:");
    gate("look", within(readFrame(room), LOOK));
    let count = 0, sum = 0, burnt = 0;
    for (let at = 0; at < whole.length; at += 3) {
      // Shadows only darken a little; the fighters themselves change a pixel by more.
      if (Math.abs(whole[at] - room[at]) + Math.abs(whole[at + 1] - room[at + 1]) + Math.abs(whole[at + 2] - room[at + 2]) < 60) continue;
      count++;
      sum += light(whole, at);
      burnt += light(whole, at) > 245 ? 1 : 0;
    }
    console.log(`the fighters, ${count} pixels:`);
    gate("fighters", count > 1000 && within({ light: sum / count, burnt: burnt / count }, FIGHTERS));
    for (const picture of PICTURES) {
      await tab.open(PORTS.site, picture);
      const { data } = await tab.send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
      writeFileSync(join(out, `${picture.name}.jpg`), Buffer.from(data, "base64"));
    }
    console.log(`pictures in ${out}`);
    for (const error of tab.errors.slice(0, 5)) console.log(`  page error: ${error.slice(0, 300)}`);
    gate("errors", tab.errors.length === 0);
  } finally {
    await edge.close();
    await server.close();
  }
}

/** The first opaque mesh of the room drawn between the camera and each fighter's head and hips, or null. */
const BLOCKED = `(() => {
  const { scene, puppets } = game;
  if (!puppets?.length) return ["(the page's console hook has no puppets)"];
  const from = scene.activeCamera.position, fighters = new Set(${FIGHTER_MESHES});
  const Ray = scene.createPickingRay(0, 0, null, scene.activeCamera).constructor;
  const stands = (mesh) => mesh.isVisible && mesh.isEnabled() && !fighters.has(mesh) && mesh.material
    && !mesh.material.needAlphaBlending();
  return puppets.flatMap((puppet) => {
    const heights = [...puppet.segments.values()].map((segment) => segment.node.getAbsolutePosition()).sort((a, b) => b.y - a.y);
    return [heights[0], heights[Math.floor(heights.length / 2)]].map((to) => {
      const way = to.subtract(from), length = way.length();
      return scene.pickWithRay(new Ray(from, way.normalize(), length - .3), stands)?.pickedMesh?.name ?? null;
    });
  });
})()`;

/** Turns the camera all the way round, near and far, low and high, with the pointer and the wheel, as a player does. */
async function sight({ site }) {
  const server = await serve(site, PORTS.site), edge = await browser(), tab = await edge.tab();
  const mouse = (type, x, y, more = {}) => tab.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, ...more });
  const blocked = [];
  let looks = 0;
  const read = async (shown) => {
    looks++;
    const at = await tab.run("(({ x, y, z }) => [x, y, z].map((value) => value.toFixed(1)).join(' '))(game.scene.activeCamera.position)");
    const names = (await tab.run(BLOCKED)).filter(Boolean);
    if (names.length) blocked.push(`from ${at}: ${[...new Set(names)].join(", ")}`);
    if (shown) console.log(`  the camera at ${at}`);
  };
  try {
    for (const address of ["play=crowd&camera=isometric", `${FIGHT}&camera=side`, `${FIGHT}&camera=isometric`]) {
      await tab.open(PORTS.site, { address, width: 1713, height: 933 });
      await read(true);
    }
    // The crowd: round it from afar. The Arena: near, then far, then from above, then low and far.
    const rounds = [["play=crowd", 1200, 0], [FIGHT, 0, 0], [null, 1200, 0], [null, 0, 130], [null, 0, -260]], turns = 12;
    for (const [address, zoom, tilt] of rounds) {
      if (address) await tab.open(PORTS.site, { address: `${address}&camera=free`, width: 1713, height: 933 });
      await mouse("mouseWheel", 300, 650, { deltaX: 0, deltaY: zoom, button: "none" });
      for (let turn = 0; turn < turns; turn++) {
        const across = Math.PI * 2 / turns / .006, down = turn === 0 ? tilt : 0;
        await mouse("mousePressed", 300, 500, { buttons: 1 });
        await mouse("mouseMoved", 300 + across, 500 + down, { buttons: 1 });
        await mouse("mouseReleased", 300 + across, 500 + down);
        await sleep(250);
        await read(turn % 4 === 0);
      }
    }
    for (const line of blocked) console.log(`  blocked ${line}`);
    console.log(`  ${blocked.length} of ${looks} looks blocked`);
    gate("sight", blocked.length === 0);
  } finally {
    await edge.close();
    await server.close();
  }
}

/** The median cost of a frame drawn to its end, ms. */
const FRAME_COST = `(async () => {
  const { scene, engine } = game, gl = engine._gl, pixel = new Uint8Array(4), costs = [];
  engine.stopRenderLoop();
  for (let frame = 0; frame < 45; frame++) {
    const from = performance.now();
    engine.beginFrame(); scene.render(); engine.endFrame();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    if (frame >= 15) costs.push(performance.now() - from);
  }
  return costs.sort((a, b) => a - b)[costs.length >> 1];
})()`;

/** Old and new by turns, so that a machine that warms or slows does so to both. */
async function cost({ site, base }) {
  const servers = [await serve(site, PORTS.site), await serve(base, PORTS.base)], edge = await browser();
  const tabs = { site: await edge.tab(), base: await edge.tab() };
  const middle = (values) => values.toSorted((a, b) => a - b)[values.length >> 1];
  try {
    for (const [name, page] of Object.entries(COST)) {
      const costs = { site: [], base: [] };
      for (const [which, tab] of Object.entries(tabs)) await tab.open(PORTS[which], page);
      let ratio;
      do {
        for (const which of ["base", "site", "site", "base", "base", "site"]) costs[which].push(await tabs[which].run(FRAME_COST));
        ratio = middle(costs.site) / middle(costs.base);
        // A near thing is measured again, and all its runs count.
      } while (Math.abs(ratio / page.most - 1) < .1 && costs.site.length < 9);
      const shown = (values) => values.map((value) => value.toFixed(1)).join(", ");
      console.log(`  ${name}: ${shown(costs.site)} ms against ${shown(costs.base)} ms: ${ratio.toFixed(2)} (at most ${page.most})`);
      gate(`cost ${name}`, ratio <= page.most);
    }
  } finally {
    await edge.close();
    for (const server of servers) await server.close();
  }
}

function files() {
  const commits = git("log", "--format=%H", `--grep=^${TRAILER}$`).split("\n").filter(Boolean);
  const touched = [...new Set(commits.flatMap((commit) => git("show", "--format=", "--name-only", commit).split("\n")))];
  const others = touched.filter((file) => !ALLOWED.some((folder) => file.startsWith(folder)));
  console.log(`  ${commits.length} commits touch ${touched.length} files${others.map((file) => `\n  not the room's: ${file}`).join("")}`);
  const since = git("log", "--format=%h %s", "--diff-filter=A", "--", "scripts/room-gates.mjs").split(" ")[0];
  const unmarked = since ? git("log", "--format=  unmarked: %h %s", "--invert-grep", `--grep=^${TRAILER}$`, `${since}..HEAD`) : "";
  if (unmarked) console.log(unmarked);
  gate("fights unchanged", commits.length > 0 && others.length === 0);
  const catalog = JSON.parse(readFileSync(join(ROOT, "assets/art/catalog.json"), "utf8"));
  const report = JSON.parse(execFileSync(process.execPath, ["scripts/art/assets.mjs", "report"], { cwd: ROOT, encoding: "utf8" }));
  const kept = REPLACED.filter((name) => name in catalog.textures);
  console.log(`  the art is ${report.totalBytes} bytes, its ceiling ${catalog.profile.totalBudgetBytes}`);
  console.log(`  replaced art still listed: ${kept.join(", ") || "none"}`);
  gate("art", report.totalBytes <= ART_BYTES && catalog.profile.totalBudgetBytes === ART_BYTES && kept.length === 0);
}

const { positionals, values } = parseArgs({ allowPositionals: true,
  options: { site: { type: "string" }, base: { type: "string" }, out: { type: "string" } } });
const gates = { build, look, sight, cost, files };
const run = gates[positionals[0]];
if (!run) throw new Error(`name one of ${Object.keys(gates).join(", ")}`);
await run(values);
process.exit(failed ? 1 : 0);
