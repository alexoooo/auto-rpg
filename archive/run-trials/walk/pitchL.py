import io,sys
seconds, weight, sign = sys.argv[1], sys.argv[2], sys.argv[3]
def sub(p, pairs):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in pairs:
        assert s.count(a)==1, (p,a); s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
sub('src/control/solve.ts', [
("""  turn: number;
  readonly root: Float64Array;""",
"""  turn: number;
  /**
   * A moment about the whole body's centre, N m, along a horizontal `axis`, the first pass asks the ground for at `weight`,
   * so that the body's angular momentum comes where its asker wants it; the root's spin found for it is then held at
   * `turn`'s weight. Off, none.
   */
  readonly pitch: { on: boolean; readonly axis: Vector3; readonly centre: Vector3; moment: number; weight: number };
  readonly root: Float64Array;"""),
("""    if (rootToWrench) rows = rootRows(b, rows, R, ask.lever);
""","""    if (rootToWrench) rows = rootRows(b, rows, R, ask.lever);
    else if (ask.pitch.on) rows = pitchRow(b, rows, R, ask);
"""),
("""        if (!ask.turn) rigidTurn(b, R, x);""","""        if (!ask.turn || ask.pitch.on) rigidTurn(b, R, x);"""),
("""/**
 * The least of the `rows` rows' weighted misses""","""/**
 * The row asking the ground's moment about the body's centre along the pitch's axis (`WholeBodyAsk.pitch`): the root's rows'
 * wrench about its own centre, d from it to the body's, moved to the body's, M - d x F, in the body's weight at the lever.
 */
function pitchRow(b: WholeBodyWork, rows: number, R: MuscleReading["dynamics"]["root"], ask: WholeBodyAsk): number {
  const n = b.count;
  const { A } = b;
  const { axis: e, centre } = ask.pitch;
  const d0 = centre.x - R.centre[0], d1 = centre.y - R.centre[1], d2 = centre.z - R.centre[2];
  const along = [e.x, e.y, e.z, -(e.y * d2 - e.z * d1), -(e.z * d0 - e.x * d2), -(e.x * d1 - e.y * d0)];
  const g = R.gravity;
  const scale = 1 / (Math.sqrt(g[3]! * g[3]! + g[4]! * g[4]! + g[5]! * g[5]!) * ask.lever);
  let free = 0;
  for (let r = 0; r < 6; r++) free += along[r]! * (R.bias[r]! - g[r]!);
  const at = openRow(b, rows++, (ask.pitch.moment - free) * scale, ask.pitch.weight);
  for (let r = 0; r < 6; r++) {
    const k = along[r]! * scale;
    for (let c = 0; c < 6; c++) A[at + c] += k * R.mass[r]![c]!;
    const coupling = R.coupling[r]!;
    for (let i = 0; i < n; i++) A[at + 6 + i] += k * coupling[i]!;
  }
  return rows;
}

/**
 * The least of the `rows` rows' weighted misses"""),
])
sub('src/control/balance/state.ts', [("lever: 0, turn: 0, root:", "lever: 0, turn: 0, pitch: { on: false, axis: new Vector3(), centre: new Vector3(), moment: 0, weight: 0 }, root:")])
sub('src/control/balance/balance.ts', [
("""      s.ask.turn = under.phase === "swing" && "flies" in under.swing && under.swing.flies !== undefined && !under.flown ? RUN_TURN : 0;
""","""      const running = under.phase === "swing" && "flies" in under.swing && under.swing.flies !== undefined && !under.flown;
      s.ask.turn = running ? RUN_TURN : 0;
      // And it asks the ground's moment that brings the body's pitch momentum to a run's at its speed (`RUN_PITCH`).
      const { velocity: v, momentum: L, centre } = s.state.reading;
      const speed = Math.hypot(v.x, v.z);
      const pitch = s.ask.pitch;
      pitch.on = running && speed > 0.1;
      if (pitch.on) {
        pitch.axis.set(v.z / speed, 0, -v.x / speed);
        pitch.centre.copyFrom(centre);
        const carries = L.x * pitch.axis.x + L.z * pitch.axis.z;
        const wanted = Math.min(RUN_PITCH.rate * (speed - RUN_PITCH.from), RUN_PITCH.most);
        pitch.moment = RUN_PITCH.sign * (wanted - carries) / RUN_PITCH.seconds;
        pitch.weight = RUN_PITCH.weight;
      }
"""),
("""const RUN_TURN = 10;
""","""const RUN_TURN = 10;

/** A run's pitch momentum, kg m^2/s, at its speed: `rate` a m/s past `from`, up to `most`; taken up over `seconds` at `weight`. */
const RUN_PITCH = { rate: 3.2, from: 0.6, most: 8, seconds: %s, weight: %s, sign: %s };
""" % (seconds, weight, sign)),
])
sub('src/control/motor.ts', [("""    lever: ask.lever,
    turn: ask.turn,
""","""    lever: ask.lever,
    turn: ask.turn,
    pitch: ask.pitch,
""")])
