# Traps

What has bitten in code that calls Rapier or Babylon, handles a pointer, or is checked in a
browser, and in the tools on the development machine. Read the section before changing code of
its kind or running those tools.

## Rapier

- **Motor impulse** is applied to the joint's parent; `jointMotorImpulse` reads the last substep,
  `jointMotorStepImpulse` sums the step. Neither measures work.
- **A joint's angles are the ones its limit reads** (`jointAngles`); press a limit before trusting
  a reading. **Build a jointed body in the pose its joints demand**, or the solver flings it.
- **A fast chain's controller asks for the motion under way** (`bias` in `bodyDynamics`,
  gyroscopic torque included).
- **Bodies never sleep**; **linear velocity is the centre of mass's**, not the node's.
- **Zero self-contacts proves only that no pair was admitted**: measure clearance geometrically.
- **A muscle's velocity motor is a servo whose gain the step sets**: with infinite damping it
  takes the joint to its asked speed within each step, up to its ceiling, so the same activation
  and ceiling deliver another torque at another rate. The man's stock run on the dash (32 trials;
  reach to 2, 3 and 4 m/s, s): 2.05, 3.30, 5.33 at 120 Hz; 2.75, 4.54 and never at 240; 2.74,
  8.32, never at 480; 2.96, never, never at 960. One stance at 2.4 m/s, 120 against 480: the same
  activations; the bearing hip delivered −81 against −43 N m (its ceiling 431 against 423), the
  knee −95 against −91, the ankle −74 against −66, at its ceiling 49% against 67% of the stance.
  The skill reads nothing in ticks: its pace leads its speed by the same 0.39 to 0.41 m/s at both,
  and its strides at a speed match. A motion tuned at 120 Hz is read at 120 Hz; a search's
  confirmation at 480 reads the body's other answer, not the skill's luck.

## Babylon

- **Side-effect imports are load-bearing** (shadows, depth renderer, post-process, HDR, shaders,
  `Culling/ray.js` for `scene.pick`, the glTF loader).
- **Read a mesh's transform from `position` and `rotationQuaternion`**: `getWorldMatrix()` caches
  per render id. Turn a vector with `applyRotationQuaternionToRef`, never `rotateByQuaternionToRef`.
- **Materials belong to the scene**: a body part disposes with `dispose(false, false)`.
- **Material plugins on one material share one shader**: a GLSL function a plugin adds is named by
  that plugin (`valueNoise(name, …)`), or two plugins' copies of it fail to compile together.
  `getCustomCode` is first called from `MaterialPluginBase`'s constructor, before a subclass has
  set its fields, and again when the shader compiles: it reads a field as maybe unset.
- **Observers are removed asynchronously**: count the active ones, not the calls to remove.
- **A transparent overlay drawing over geometry keeps stencil masks read-only**
  (`material.stencil.enabled = true`, `mask = 0`); otherwise a HighlightLayer can fill its quad
  with a character's silhouette.
- **An environment map's brightest pixel must fit a half float** (65504): Babylon filters the map
  into half-float textures, and a phone uploads it as them. A desktop GPU clamps a brighter
  value; a phone's makes it infinite, and every surface whose reflection reaches it loses that
  channel. A clear sky's sun at 75776 red and 71168 green, with its blue under the limit, drew
  the Arena's floor and fighters saturated blue in blocks on a phone and nothing wrong on a
  desktop. `node scripts/art/radiance.mjs cap` dims such pixels, and `npm run assets:check`
  refuses them.
- **The Tactical view turns the scene's textures off** (`scene.texturesEnabled`): a standard
  material that is nothing but its textures then draws a black quad. What must read in both views
  carries a colour of its own (a route's chalk) or draws with a `ShaderMaterial`, which samples
  its texture whatever the flag (a contact marker).
- **A light's range means three things.** A `StandardMaterial` takes a light as fading evenly out to
  its range, so one strong enough for stone burns it out white; a `PBRMaterial` takes it as falling
  by the square and never ending; and a clustered container stops drawing it at its range, which
  then shows as an edge unless the material has `useGLTFLightFalloff` (`fadeAtRange`,
  `burning-lights.ts`).
- **`bakeTransformIntoVertices` leaves the old bounds**: call `refreshBoundingInfo()` after it, or
  the mesh is culled by where it was. A mirroring transform needs the triangles turned round too.
- **`renderListPredicate` rebuilds its list each frame** and marks every light changed with it. Give
  a `renderList` where what is drawn does not change.
- **A directional light's shadow map fits what casts by its bounds**, and a skin's bounds stay where
  it was made while its body walks away: give the light a `shadowFrustumSize` and its depths. A
  shadow's bias is a share of that depth range, so it is set again when the range is.
- **A room that reflects itself** (`reflect`, `forge-room.ts`) can come out empty with no error.
  `Materials/Textures/baseTexture.polynomial.js` must be imported, or it gives shine and no soft
  light. An instance is drawn on the first of a cube's six faces and lost on the others, so plain
  copies are drawn. `geometry.applyToMesh` does not carry `sideOrientation`, and the copy's
  matrix is not computed until asked. Each face has shaders of its own: wait for
  `isReadyForRendering()`. A target with `refreshRate = 0` that was drawn by hand is drawn again by
  the scene, over the filtered image, unless `_shouldRender()` was asked first.
- **A colour map's alpha does not thin a `PBRMaterial` out** by `hasAlpha` and a blending `transparencyMode` alone: without
  `useAlphaFromAlbedoTexture` it is drawn as a solid patch.
- **Thin bright lines alias before tone mapping**: a slab's rim that leans toward a light turns into
  a broken white line far off. Keep the lean small and the rim dark.

## Pointers

- **Pointer events only**; read `event.buttons`. A DOM control over the canvas stops `pointerdown`
  and `pointermove`, lets `pointerup` through, and blurs on click.

## In a browser

- **A browser check uses the Chrome on this machine**: the browser tools can reach the owner's
  other computer too, and both report themselves local; the one on this machine is the one that
  loads its preview server. Where only the other is connected, its tab shows an error page for a
  server `curl` reads; the look is then made headless with this machine's Edge
  (`msedge.exe --headless=new --remote-debugging-port=<port>`, a `--user-data-dir` under `.tmp/`),
  driven over its debugging protocol with Node's own `WebSocket`: `Runtime.evaluate` and
  `Page.captureScreenshot`. A look at a given screen size is made the same way
  (`Emulation.setDeviceMetricsOverride`, a phone's with `mobile: true`): the tools' own tab can
  be zoomed, 307 px wide at a device pixel ratio of 2.5, and resizing its window does not change
  that.
- **A link that names its matchup starts the bout itself**: clicking Fight again restarts it.
  The Arena keeps its world and mind workers until the screen closes. Each bout owns a fresh
  world, minds and message ports.
- **A hidden tab does not render**: check `document.visibilityState` and that `engine.frameId`
  moves.
- **The Arena's, crowd's and Crypt's worlds are in workers**: `await __arena.step(n)` (or
  `__crowd`, `__dungeon`) steps and draws; `__arena.world.tape()`, `__arena.verdict` and
  `__dungeon.run` read the state.
- **A probe of a page's frames reads the world's time**: `received()` empties on each call and the
  page's frame meter calls it every frame, so a probe reads none of it; `__arena.world.newest[0]`
  is the newest step's time in seconds. Headless Edge draws a frame every 18 ms, so a count of
  frames over 16.7 ms counts them all.
- **A file at one address that names hashed files is fetched with `cache: "no-cache"`** (the art
  list, `assets/generated/manifest.json`): GitHub Pages lets a browser keep a file ten minutes,
  and a list kept from before a publish names files the publish replaced. Their requests fail,
  and a body whose skin does not load is drawn as its plain shapes (`dresserFor`), which looks
  like the Tactical view; the Arena's setup then says so.
- **Two pages' frame times compare only from the front tab**: a page in a tab behind another draws up to twice as slowly here,
  even headless and visible to itself. Bring each page to the front (`Page.bringToFront`) before each of its readings, and
  time one page against itself first.
- `Material.isReady(mesh)` is false outside a render pass; use `mesh.material`, not
  `scene.materials`; after a hot reload, navigate.

## Tools on Windows

- **In Claude Code's auto mode a command can be refused by the session's own permission check,
  which is not this repository's rule, and not the same way twice.** On 2026-12-08 a call to a
  new hub route that runs `research/minds/measure.mjs` (a script `.claude/settings.json`
  refuses an agent's shell), the commit of that route and two `git revert`s restoring it were
  each refused as "undermining oversight", and the same `git revert` then passed. The owner
  had asked for the route: "You *must* be able to use the hub to to develop skills and other
  mind work". A refusal is said once, with its message word for word, and the work goes on with
  what does not need the command; the owner can run it (`! <command>` at the prompt). It is
  not a reason to take the change back out or to hand the choice to the owner again.
- **PowerShell runs `npm` as `npm.ps1`, which its execution policy refuses** (`Restricted`):
  call `npm.cmd` there, with the same arguments; the policy is left as it is.

- **`git worktree remove` on a worktree with a `node_modules` junction empties the main
  checkout's**, and so does `npm ci` in it (it deletes through the junction, then installs a
  folder of the tree's own). Delete the folder with `npm run clean` (or Node's `rmSync`), then
  `git worktree prune`; before an `npm ci` in a worktree (an old commit's lockfile), remove the
  junction itself (`cmd /c rmdir <tree>\node_modules`). `npm ci` in the main checkout restores it.
  Git Bash's `ls` shows the junction as a plain folder; PowerShell's
  `(Get-Item -Force <tree>\node_modules).LinkType` says `Junction`. From Git Bash, `cmd /c rmdir`
  takes backslashes: a path with forward slashes is read as a switch ("Invalid switch") and the
  junction stays, so see it gone before the tree is removed.
- **A worktree at a commit that does not ignore `.cache/` lists a `.cache/bank` junction's every
  save as untracked**, and that commit's `evaluate` fails on `git status`'s output (over a MiB).
  Remove the junction itself (`cmd /c rmdir`) before moving the tree to such a commit.
- **`npm ci` cannot run while a dev server holds the native bindings** (`EPERM` unlinking
  `rolldown-binding.win32-x64-msvc.node`), and port 5180's is the owner's: restore a gutted
  `node_modules` with `npm install --no-save`, which installs the lockfile's versions around the
  held files, then check each package's version against `package-lock.json`. Or move the gutted
  `node_modules` into `.tmp/` (Windows renames a loaded binding) and run `npm ci`, which then
  installs the exact lockfile; the server runs on from the moved folder until it is restarted.
  After a merge, `npm ci` is needed only where `package-lock.json` changed. Run it without
  `--silent`: a failed one deletes `node_modules` first, and silent it says nothing, so every
  measure and check after it fails to resolve a package.
- **A worktree keeps what it played in its own `.cache/evaluations/`**, not the main checkout's,
  so deleting the tree deletes every row it played. Copy that folder (and the tree's `.tmp/`) under
  `research/runs/<task>/` first.
- **A worktree at a commit before `c8dce4e31` reads three `.blend` files as modified**
  (`chamber.blend`, `forge.blend`, `skeleton-source.blend`: plain blobs there, LFS-tracked by the
  attributes Git applies), so its build is "uncommitted" and `evaluate --write` (and `table
  --fresh`, which writes) refuses to keep what it played. `git status --porcelain` shows them;
  `git update-index --assume-unchanged` on the three makes it clean.
- **Python's `open(path, 'w')` writes cp1252**: Vite's build then refuses the file while `tsc` and
  `npm test` pass. Pass `encoding='utf-8'`.
- **Python's text mode writes `\r\n`**: Git commits the file as LF, so the commit looks right, but
  the working copy keeps CRLF, and a research load hook that finds the source it patches by `\n`
  (`move-prior-hook.mjs`, `option-fork-hook.mjs`) refuses it there. Pass `newline='\n'`;
  `git ls-files --eol` names a file left so, and deleting it and checking it out again mends it.
- **Git Bash dies in its own startup at times**, leaving `bash.exe.stackdump` in the repository
  root (every frame in `msys-2.0.dll`, the runtime's fatal-error exit). Many bash launches at
  once or in quick succession are the common thread. A dump's first lines and time, and what was
  running, are read before `npm run clean` deletes it; the remedy left is a newer Git for Windows.
- **A shell rewrites quotes, backticks and `$` in text passed inline** (`node -e`, a heredoc,
  `git commit -m`): an edit script or a commit message is written to a file with the file tool,
  then run or passed by path (`node <file>`, `git commit -F <file>`). One file is edited with the
  edit tool, not a script.
- **A background wait ends on its own**: a watcher loop outlives the tool that started it, so it
  gets a timeout or an exit condition, and its pattern must be able to match (a training run's
  checkpoints are named by decisions, `model-12060672`, not round millions).
- **A background chain stopped by its tool goes on**: stopping the task leaves `npm`'s and
  `node`'s children and the shell's chain alive, and the chain's later lines still run, a
  restore `cp` among them, over whatever was set in its place since. A chain is stopped by its
  tree's PID (`taskkill /PID <pid> /T /F`), and a chain that restores a file is not left to run
  past a change to that file.
- **A child of the hub that fails to start is its probe's answer**: Windows refused to start
  `git rev-parse HEAD^{tree}` (exit 3221225794, `0xC0000142`). A git or node child that never
  started says so in words ("git rev-parse HEAD^{tree} failed to start: ...", `unstarted`,
  `hub/code.mjs`, `hub/runs.mjs`), the listed probe that met it is answered with those words at
  `GET /probes`, and the list plays its next. A probe lost so is posted again.
- **A hub started again holds a listed probe of the main tree until it has measured main's
  committed code**: the task's step reads "measure" where its baseline's code is not HEAD's, a
  probe of the main tree waits on that step, and the measure refuses a main tree with a change not
  committed. `GET /probes` says so of each probe it holds ("state": "waiting", its "why" naming
  the files). A probe of a worktree to its cell does not wait: it plays beside the measure, on a
  commit of main's (`treeRefusal`).
- **The laptop sustains about half its CPU for simulation**: its lanes are set once to half its
  hardware threads (`setx AUTO_RPG_LANES 50%`). A run on 18 workers crashed it.
- **Every simulation worker holds the game and a physics world, some 150 to 200 MB**: runs that
  each took every lane at once (the hub's measures and probes beside a fingerprint and a test
  run) ran the 64 GB desktop out of memory, and the hub was killed. `AUTO_RPG_LANES` is the
  machine's lanes, shared by every run on it (`simulationWorker`, `scripts/lanes.mjs`): its
  workers are never more than that, whatever runs.
- **A bout's thread CPU time is not its own on a loaded machine**: a fighter's compute, its mirror
  bout's thread CPU time over the no-op Mind's (`process.threadCpuUsage`), read beside a refit
  and the search's bouts (2026-12-21) was 1.2 to 2.3 times its quiet reading (reflex-dfbb15 2.72
  against 1.36, option-c18162 5.90 against 3.01), where two quiet readings differ by a median
  1.2%. Cores that share caches and a clock slow each other's threads, and the thread's time
  counts it. Compute is read alone, in the ratings job.
- **A bare `python` is the Microsoft Store stub**: it is not on `PATH`, and the stub can hang a
  command rather than fail. Python is `py`.
- **A saved evaluation result is found again when only the foe's character changed**: a strike
  rung's foe is its body as its character holds its skills (`assets/characters/characters.json`),
  and the key a result is kept by does not hold them. A subject played against a foe holding one
  variation is "found" against a foe holding another and reads the first; play it with `--fresh`.
- **A change to code alone finds the rows played before it**: a row's key holds the question and
  the mind data it loads, not the code (`keyOf`, `run.ts`), so a reading of a code change made in
  place, committed or not, or of a worktree moved from one commit to another, reads the old code's
  rows as the new code's. A records change plays fresh rows; a code change does not. The header
  says it (`0 cases to play, 1200 found`, then "4 of the 1200 rows found from other code played
  again: 3 read as kept", the one other a row the new code no longer plays). An A/B of code is
  read where its header says `0 found`, or with `--fresh`.
- **A shared array posted to a worker past 4 GB arrives cut short, and nothing says so** (Node
  24): a `Float32Array` of 1.1 billion numbers, 4.4 GB, arrived with 26 million, its length taken
  modulo 2^32 bytes. The prior's lines laid out whole were past it, and every curve read 0.000:
  the trees were fitted on their binned copy, under 4 GB, and read on lines cut short. Rows past
  it are kept in blocks under 1 GB (`priorLaid`), and the curves refuse to post an array past it
  (`curvesOf`).
