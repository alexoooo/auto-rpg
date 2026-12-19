import sys
root=sys.argv[1]
def edit(p, pairs):
    p=root+'/'+p; s=open(p,'rb').read().decode('utf-8')
    for old,new in pairs:
        assert s.count(old)==1, (p, old[:90]); s=s.replace(old,new)
    open(p,'wb').write(s.encode('utf-8'))
edit('src/control/balance/step.ts',[("""      const edge = s.tuning.quicker && reach !== null && step.stride !== null && !onBeat(stepTuning.reserve);""","""      const edge = s.tuning.quicker && reach !== null && step.stride !== null && !onBeat(stepTuning.reserve);
      // PROBE: the share of the leg's reach the refused beat step needs.
      step.needed = null;
      if (edge) {
        let lo = stepTuning.reserve;
        let hi = 2;
        for (let k = 0; k < 14; k++) {
          const mid = (lo + hi) / 2;
          if (onBeat(mid)) hi = mid; else lo = mid;
        }
        step.needed = hi;
      }""")])
edit('src/control/balance/state.ts',[("""export interface StepState {
  underway: StepUnderway;""","""export interface StepState {
  /** PROBE. */
  needed: number | null;
  underway: StepUnderway;""")])
s=open(root+'/src/control/balance/state.ts','rb').read().decode('utf-8')
i=s.index("underway: { phase: \"stand\", whose: null, swing: null },")
s=s[:i]+"needed: null,\n      "+s[i:]
open(root+'/src/control/balance/state.ts','wb').write(s.encode('utf-8'))
