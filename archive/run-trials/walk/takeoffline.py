import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  const launches = sprung ? sprung.unloaded && u.y > 0 : leaving && (r.y >= high && (vy >= launch || peaked) || reached);""",
 """  const pitches = sprung !== null && bearing !== null && overToe(s, bearing, sprung.a, goal.heading);
  const launches = sprung ? sprung.unloaded && u.y > 0 || pitches : leaving && (r.y >= high && (vy >= launch || peaked) || reached);"""),
("""/** The pelvis's turn and its up (`pelvisLean`): scratch. */""",
 """/** Whether the centre is past `foot`'s toe further than the push `a` asked, as a line from the toe, can carry it unpitched. */
function overToe(s: CarryPiece, foot: FootState, a: readonly number[], heading: number): boolean {
  const hx = sin(heading);
  const hz = cos(heading);
  const front = foot.ends.front.middle;
  const toe = ((front.x - foot.middle.x) * hx + (front.z - foot.middle.z) * hz) * (1 - SOLE_MARGIN);
  const c = s.state.reading.centre;
  const past = (c.x - foot.middle.x) * hx + (c.z - foot.middle.z) * hz - toe;
  const h = c.y - foot.middle.y;
  const along = a[0]! * hx + a[2]! * hz;
  return past > 0 && past * a[1]! > h * along;
}

/** The pelvis's turn and its up (`pelvisLean`): scratch. */"""),
])
