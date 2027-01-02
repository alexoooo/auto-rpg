# Traps

What has bitten in code that calls Rapier or Babylon, handles a pointer or is checked in a browser,
and in the tools on the development machine. Read the section before work of its kind.

## Rapier

- **Motor impulse** is applied to the joint's parent; `jointMotorImpulse` reads the last substep,
  `jointMotorStepImpulse` sums the step. Neither measures work.
- **A joint's angles are the ones its limit reads** (`jointAngles`); press a limit before trusting
  a reading. **Build a jointed body in the pose its joints demand**, or the solver flings it.
- **A fast chain's controller asks for the motion under way** (`bias` in `bodyDynamics`,
  gyroscopic torque included).
- **Bodies never sleep**; **linear velocity is the centre of mass's**, not the node's.
- **Zero self-contacts proves only that no pair was admitted**: measure clearance geometrically.
- **A muscle's velocity motor is a servo whose gain the step sets**: the same activation and ceiling
  deliver another torque at another rate. A motion tuned at 120 Hz is read at 120 Hz.
- **Fixed boxes set end to end trap a small part at their joint.** Make a straight wall one box, or let
  its boxes overlap (`wallRuns`, [solids.ts](../src/game/dungeon/solids.ts)).
- **A box that ends at the floor's face holds a foot pressed under its edge**: it pushes the foot down, the floor pushes it
  up. Sink what stands on the floor into it (`addSolid`, [standing.ts](../src/game/environment/standing.ts)).

## Babylon

- **Side-effect imports are load-bearing** (shadows, depth renderer, post-process, HDR, shaders,
  `Culling/ray.js` for `scene.pick`, the glTF loader).
- **A shader of our own imports each part it `#include`s** (`Shaders/ShadersInclude/`): one not yet imported is asked of the
  server, whose page of HTML is then kept in its place, and every material after it fails.
- **Read a mesh's transform from `position` and `rotationQuaternion`**: `getWorldMatrix()` caches
  per render id. Turn a vector with `applyRotationQuaternionToRef`, never `rotateByQuaternionToRef`.
- **Materials belong to the scene**: a body part disposes with `dispose(false, false)`.
- **Material plugins on one material share one shader**: a GLSL function a plugin adds is named by that
  plugin. `getCustomCode` is first called from `MaterialPluginBase`'s constructor, before a subclass
  has set its fields.
- **Two materials can share a compiled program that has the code of one's plugins only**: Babylon keys a program by its
  material's defines, and names there no plugin but the last one attached. A plugin that not every material with the same last plugin
  has needs a define of its own (`CryptGround`), or its code is silently left out. To see whether it is in, look for it in what
  `shaderSource` is given.
- **Observers are removed asynchronously**: count the active ones, not the calls to remove.
- **A HighlightLayer fills what hides a mesh with the mesh's colour**: it paints wherever the stencil does not say the mesh is
  in sight. Outline through `Outlines` (`src/app/browser/render/outlines.ts`), which marks the whole mesh and lets nothing else mark.
- **An environment map's brightest pixel must fit a half float** (65504): a phone makes a brighter one
  infinite and every surface reflecting it loses that channel. `node scripts/art/radiance.mjs cap` dims
  such pixels, and `npm run assets:check` refuses them.
- **The Tactical view turns the scene's textures off** (`scene.texturesEnabled`): a material that is only
  its textures draws black there. What must read in both views carries a colour of its own or draws
  with a `ShaderMaterial`. A `PBRMaterial` already drawn with its images is not drawn there at all: Babylon leaves them in its
  shader and no longer binds them, and WebGL refuses the draw (`Two textures of different types use the same sampler
  location`), though the mesh still counts as ready. Give the Tactical view its own mesh with a plain material.
- **A light's range means three things.** A `StandardMaterial` fades a light evenly out to its range, so
  one strong enough for stone burns it white; a `PBRMaterial` lets it fall by the square and never end; a
  clustered container stops it at its range, an edge that shows without `useGLTFLightFalloff`
  (`fadeAtRange`, `burning-lights.ts`).
- **`bakeTransformIntoVertices` leaves the old bounds**: call `refreshBoundingInfo()` after it, or the mesh
  is culled by where it was. A mirroring transform needs the triangles turned round too.
- **`renderListPredicate` rebuilds its list each frame** and marks every light changed: give a `renderList`
  where what is drawn does not change.
- **A directional light's shadow map fits what casts by its bounds**, and a skin's stay where it was made:
  give the light a `shadowFrustumSize` and its depths. A shadow's bias is a share of that depth range.
- **A room that reflects itself** (`reflect`, `forge-room.ts`) can come out empty with no error. Import
  `Materials/Textures/baseTexture.polynomial.js`, or it gives no soft light. Draw plain copies: an instance
  shows on the first of a cube's faces only, `geometry.applyToMesh` drops `sideOrientation`, and a copy's
  matrix is not computed until asked. Wait for `isReadyForRendering()`, as each face has its own shaders.
  A target of `refreshRate = 0` drawn by hand is drawn again unless `_shouldRender()` was asked first.
- **A colour map's alpha thins a `PBRMaterial` only with `useAlphaFromAlbedoTexture`**; else it is a solid patch.
- **Thin bright lines alias before tone mapping**: a slab's rim that leans toward a light breaks into a
  dashed white line far off. Keep the lean small and the rim dark.
- `Material.isReady(mesh)` is false outside a render pass; use `mesh.material`, not `scene.materials`.

## Pointers

- **Pointer events only**; read `event.buttons`. A DOM control over the canvas stops `pointerdown`
  and `pointermove`, lets `pointerup` through, and blurs on click.

## In a browser

- **A hidden tab does not render**: check `document.visibilityState` and that `engine.frameId` moves.
  An open page keeps the code it loaded: refresh it after a change.
- **The browser tools can reach a browser on another computer**: use the one that loads this machine's
  preview server. Without it, or for a given screen size, drive this machine's Edge headless
  (`msedge.exe --headless=new --remote-debugging-port=<port>`, a `--user-data-dir` under `.tmp/`) over
  its debugging protocol: `Runtime.evaluate`, `Page.captureScreenshot`,
  `Emulation.setDeviceMetricsOverride`.
- **An Arena link that names a fighter starts the bout itself**: clicking Fight again restarts it.
- **The Arena's, crowd's and Crypt's worlds are in workers**: `await __arena.step(n)` (or `__crowd`,
  `__dungeon`) steps and draws; `__arena.world.tape()`, `__arena.verdict` and `__dungeon.run` read the
  state. `__arena.world.newest[0]` is the newest step's time in seconds; `received()` is emptied by the
  page every frame.
- **A file at one address that names hashed files is fetched with `cache: "no-cache"`** (the art list,
  `assets/generated/manifest.json`): GitHub Pages lets a browser keep it ten minutes, and an old list
  names files the publish replaced. A body whose skin does not load is drawn as its plain shapes.
- **Two pages' frame times compare only from the front tab**: one behind draws up to twice as slowly, even
  headless. `Page.bringToFront` before each reading, and time one page against itself first.

## Worktrees and packages

- **`git worktree remove`, or `npm ci`, on a worktree whose `node_modules` is a junction empties the main
  checkout's.** Remove the junction itself first, with backslashes (`cmd /c rmdir <tree>\node_modules`),
  and see it gone. Git Bash's `ls` shows it as a plain folder; PowerShell's
  `(Get-Item -Force <tree>\node_modules).LinkType` says `Junction`. A `.cache` junction the same.
- **A worktree keeps what it played in its own `.cache/evaluations/`**: copy what is worth keeping to
  `research/runs/<task>/` before the tree is deleted.
- **`npm ci` cannot run while a dev server holds the native bindings** (`EPERM` on `rolldown-binding`), and a
  failed one has already deleted `node_modules`. Move `node_modules` into `.tmp/` (Windows renames a
  loaded binding), then run `npm ci`, never `--silent`. After a merge it is needed only where
  `package-lock.json` changed.
- **Dev servers share `node_modules/.vite`**: when another rebuilds it, one already running loads two copies of
  Babylon. Contact shading then has no depth to read and smudges the whole screen. Restart the older server.

## Tools on Windows

- **PowerShell refuses `npm.ps1`** (`Restricted`): call `npm.cmd`.
- **Python writes cp1252 and `\r\n` by default**: pass `encoding='utf-8', newline='\n'`. Vite refuses the
  first while `tsc` and the tests pass; a research load hook that patches source by `\n` refuses the
  second. `git ls-files --eol` names such a file.
- **A shell rewrites quotes, backticks and `$` in text passed inline**: write an edit script or a commit
  message to a file and pass its path (`git commit -F <file>`).
- **Stopping a background task leaves its children running**, and the chain's later lines still run. Stop
  the tree by its PID (`taskkill /PID <pid> /T /F`), and give a wait a timeout.
- **Git Bash dies in its own startup at times**, leaving `bash.exe.stackdump`, mostly when many start at once.

## Measuring

- **Every simulation worker holds the game and a physics world**, 150 to 200 MB. `AUTO_RPG_LANES` is the
  machine's lanes, shared by every run on it (`simulationWorker`, `scripts/lanes.mjs`).
- **A thread's CPU time reads up to twice its quiet figure on a loaded machine**: compute is read alone.
- **A saved row is found by its question, not by the code**: a reading of a code change finds the old
  code's rows. Play it with `--fresh`, or read it only where its header says `0 found`. The same where
  only the foe's character changed: a strike rung's key does not hold it.
- **A hub probe of the main tree waits** until the hub has measured main's committed code, which a change
  not committed prevents; `GET /probes` says why. A worktree's probe does not wait.
- **A shared array posted to a worker past 4 GB arrives cut short, and nothing says so** (Node 24): keep
  such rows in blocks under 1 GB (`priorLaid`).
- **The run's envelope is not measured on a body whose character has no run**: `walk-envelope.mjs --legs run` stops, saying it
  runs no one variation. The man has had none since `8ae484d04`.
- **A constant a state points at must be frozen** (`deepFreeze`): `loadState` writes into what is not. From `e0745420c` to `33a21e2c7` a fork on
  a fight used again could overwrite what a strike holds: it stopped with "does not reserve its effector", or between two strikes of one hand went on wrong
  and said nothing. Readings of forks made between the two may be off by it; fights played from their start are not.
