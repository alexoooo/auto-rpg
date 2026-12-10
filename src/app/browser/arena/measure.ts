/** Numeric settings: 600 active frames, excluding the first 2 simulated seconds, published every 500 ms. */
const WINDOW = { frames: 600, startup: 2, publish: 500 } as const;

interface FrameSample {
  readonly steps: number;
  readonly frame: number;
  readonly interval: number;
  readonly physics: number;
  readonly worker: number;
  readonly simulated: number;
  readonly time: number;
  readonly hz: number;
  readonly active: boolean;
}

/** Optional page measurement; timing stays outside the world and has no control or physics authority. */
export function arenaMeasurement(parent: HTMLElement) {
  const output = document.createElement("output");
  output.id = "arena-measurement";
  output.setAttribute("aria-label", "Arena frame measurement");
  Object.assign(output.style, { position: "fixed", bottom: "12px", left: "12px", zIndex: "10",
    background: "#101318e8", color: "#e3e7ed", padding: "8px", font: "12px monospace", pointerEvents: "none", whiteSpace: "pre" });
  output.textContent = "Measuring active combat…";
  parent.append(output);
  const samples: FrameSample[] = [];
  let last = 0;
  let activeMs = 0;
  let completed = 0;
  let shown = 0;
  const percentile = (values: number[], part: number) => {
    values.sort((a, b) => a - b);
    return values[Math.floor((values.length - 1) * part)]!;
  };
  return { record(sample: FrameSample) {
    if (!sample.active || sample.time < WINDOW.startup || samples.length >= WINDOW.frames) return;
    // Every active frame used wall time. Step-cost percentiles need a batch that actually stepped.
    activeMs += sample.interval;
    completed += sample.steps;
    shown += sample.simulated;
    if (sample.simulated <= 0 || sample.steps <= 0) return;
    samples.push(sample);
    const now = performance.now();
    if (now - last < WINDOW.publish && samples.length < WINDOW.frames) return;
    last = now;
    const steps = samples.reduce((sum, s) => sum + s.steps, 0);
    const physics = samples.reduce((sum, s) => sum + s.physics + s.worker, 0);
    const result = {
      frames: samples.length,
      steps,
      hz: sample.hz,
      simulated: shown,
      stepsPerSecond: activeMs ? completed * 1000 / activeMs : 0,
      meanStepMs: physics / steps,
      batchStepP95Ms: percentile(samples.map(s => (s.physics + s.worker) / s.steps), .95),
      frameCpuMedianMs: percentile(samples.map(s => s.frame), .5),
      frameCpuP95Ms: percentile(samples.map(s => s.frame), .95),
      frameIntervalMedianMs: percentile(samples.map(s => s.interval), .5),
      simulatedPerReal: activeMs ? shown * 1000 / activeMs : 0,
    };
    output.dataset.measurement = JSON.stringify(result);
    output.textContent = `${result.frames} frames · ${result.steps} steps · ${result.stepsPerSecond.toFixed(1)} / ${result.hz} steps/s\n`
      + `step mean ${result.meanStepMs.toFixed(2)} ms · batch p95 ${result.batchStepP95Ms.toFixed(2)} ms\n`
      + `frame CPU median ${result.frameCpuMedianMs.toFixed(2)} ms · p95 ${result.frameCpuP95Ms.toFixed(2)} ms\n`
      + `simulation / real time ${result.simulatedPerReal.toFixed(2)}`;
  }, dispose() { output.remove(); } };
}
