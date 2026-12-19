import io
# Probe: a bearing sole's ankle hold, in the shares, at its ankle's strength now (its speed's), as the solve clips its torques.
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("""  b: WholeBodyWork, bearing: readonly Limb[], R: MuscleReading["dynamics"]["root"], lever: number, yaw: number,
): GroundWrenchShare {
  const { wrench, patches, parts, shares, missed, at } = b;
  for (let k = 0; k < bearing.length; k++) {
    patches[k] = bearing[k]!.work.patch!;
    parts[k] = bearing[k]!.work.share;
  }""","""  b: WholeBodyWork, bearing: readonly Limb[], R: MuscleReading["dynamics"]["root"], lever: number, yaw: number, muscles: MuscleReading,
): GroundWrenchShare {
  const { wrench, patches, parts, shares, missed, at } = b;
  for (let k = 0; k < bearing.length; k++) {
    const patch = bearing[k]!.work.patch!;
    patches[k] = patch.kind === "sole" ? { ...patch, hold: holdNow(muscles, bearing[k]!, patch.hold) } : patch;
    parts[k] = bearing[k]!.work.share;
  }""")
ed("""/** Prepare the bearing contacts shared by every pass of this motor update. */""","""/**
 * What a bearing sole's ankle holds now (`BearingSole.hold`): its dorsiflexors' and plantar flexors' strength at the ankle's
 * speed, and the lesser of its invertors' and evertors', as its torques are clipped; the hold it was given, where it has none, and none where it was given none.
 */
function holdNow(muscles: MuscleReading, limb: Limb, given: AnkleHold): AnkleHold {
  let toe = given.toe;
  let heel = given.heel;
  let side = given.side;
  for (const i of limb.memory.channels) {
    const positive = muscles.channels[i]!.dof.spec.positive;
    if (!muscles.channels[i]!.name.startsWith("ankle")) continue;
    if (positive === "dorsiflexion") {
      heel = muscles.strength(i, 1);
      toe = muscles.strength(i, -1);
    } else if (positive === "inversion") side = Math.min(muscles.strength(i, 1), muscles.strength(i, -1));
  }
  return { toe, heel, side };
}

/** Prepare the bearing contacts shared by every pass of this motor update. */""")
ed("prepareShares(b, bearing, R, ask.lever, ask.yaw)","prepareShares(b, bearing, R, ask.lever, ask.yaw, muscles)")
io.open(p,'w',encoding='utf8',newline='').write(s)
s=io.open(p,encoding='utf8',newline='').read()
a="  groundWrenchWork, patchPlace, prepareGroundWrench, type GroundWrenchShare, type GroundWrenchWork, type Patch,\n"
assert s.count(a)==1
s=s.replace(a,"  groundWrenchWork, patchPlace, prepareGroundWrench, type AnkleHold, type GroundWrenchShare, type GroundWrenchWork, type Patch,\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
