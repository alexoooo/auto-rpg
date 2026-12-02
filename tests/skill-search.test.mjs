import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, searchOn, startOf } from '../research/skills/skill-search.mjs';
import { moveValue } from '../research/skills/locomotion/move-drill.mjs';
import { HUMANOID_MODELS, modelSpec } from '../src/core/bodies/models.ts';
import { SIT_BACK, stageFaults } from '../src/skills/recovery/shared/staged/stages.ts';
import { stepUpRecipe, stepUpTuningWith } from '../src/skills/recovery/shared/staged/records.ts';

/**
 * The Skeleton roll search decoded hip flexion below its anatomical minimum, so candidate trials
 * threw rather than testing a roll. Check both decoded endpoints through the staged recipe's
 * admission on each humanoid and each searched recovery; successful drill trials do not cover the
 * search's range.
 */
test('searched recovery angles remain inside the body ranges at both decoded endpoints', () => {
  for (const model of HUMANOID_MODELS) for (const skill of ['roll', 'sit-back']) {
    const search = searchOn(skill, model), spec = modelSpec(model), start = startOf(skill, model);
    const unit = search.dims.map(([key, lo, hi]) => (search.get(start, key) - lo) / (hi - lo));
    for (let i = 0; i < unit.length; i++) for (const end of [0, 1]) {
      const candidate = [...unit]; candidate[i] = end;
      const settings = decode(search, start, candidate);
      const tuning = stepUpTuningWith(spec, skill === 'roll' ? { stepUp: settings } : { sitBack: settings });
      const recipe = skill === 'roll' ? stepUpRecipe(tuning) : stepUpRecipe(tuning, SIT_BACK);
      assert.deepEqual(stageFaults(recipe, spec), [], `${model}, ${skill}, ${search.dims[i][0]}, endpoint ${end}`);
    }
  }
});

/**
 * A move's research settings tuning two gaits at once (the run and the quick run, each its actor
 * scaled off) played the record: each gait's tuning was laid on the stock gaits afresh, so only the
 * last one named was kept. Tune two gaits and verify both carry their settings in the mind.
 */
test('every gait a move\'s settings name keeps its tuning', () => {
  const value = moveValue({ kind: 'option', chooser: { kind: 'ranked' }, rate: 60 }, { gaits: { run: { alone: true }, 'quick-run': { alone: true } } });
  const tuned = value.tuning.parts.legs.gaits.filter((gait) => gait.legs.tuning?.alone === true).map((gait) => gait.name).sort();
  assert.deepEqual(tuned, ['quick-run', 'run']);
});
