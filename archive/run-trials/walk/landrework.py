# Draft: a flying swing's lift over by its bearer's take-off; the hold hangs the sole on a landing line from the centre
# (RUN_LAND.line of the spring's reach), never under the floor nor, before take-off, within RUN_LAND.clear of it; the sole
# going RUN_LAND.back behind the body as it comes down, flown. argv: clear line back.
import io, sys
clear, line, back = sys.argv[1:4]
def edit(p, pairs):
    s = io.open(p, encoding='utf-8', newline='').read()
    for old, new in pairs:
        assert s.count(old) == 1, (p, old)
        s = s.replace(old, new)
    io.open(p, 'w', encoding='utf-8', newline='').write(s)
edit('src/control/balance/tuning.ts', [('export const RUN_HOLD = 0.575;\n',
  'export const RUN_HOLD = 0.575;\n\n'
  '/** A flying swing\'s landing (`swingFoot`): its sole hung `line` of the spring\'s reach under the centre, `clear` m over\n'
  ' * the floor until its bearer takes off, going `back` m/s behind the body as it comes down. */\n'
  'export const RUN_LAND = { clear: ' + clear + ', line: ' + line + ', back: ' + back + ' };\n')])
edit('src/control/balance/swing.ts', [
  ('import { BALANCE_ANKLE_SPARE, RUN_BRAKE, RUN_HOLD, RUN_SPRING } from "./tuning.ts";',
   'import { BALANCE_ANKLE_SPARE, RUN_BRAKE, RUN_HOLD, RUN_LAND, RUN_SPRING } from "./tuning.ts";'),
  ('  const tau = Math.min(1, sinceLifted(swing, underway.time) / T);\n',
   '  const tau = Math.min(1, sinceLifted(swing, underway.time) / T);\n'
   '  // A flying swing\'s lift is over by its bearer\'s take-off, its flight\'s time before its own end (`WalkSwing.flight`).\n'
   '  const rises = Math.max(T - (fliesOn(swing) ? swing.flight ?? FLIGHT_SECONDS : 0), dt);\n'
   '  const tauUp = Math.min(1, sinceLifted(swing, underway.time) / rises);\n'),
  ('  swingPathToRef(from, swing.to, swing.lift, bow, tau, T, eased, ds, dds, path, along, accel, progress);\n',
   '  swingPathToRef(from, swing.to, swing.lift, bow, tauUp, rises, eased, ds, dds, path, along, accel, progress);\n'),
  ('    const below = Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));\n'
   '    path.set(c.x + ahead * hx + lat * rx, c.y - below - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n'
   '    along.copyFrom(cv);\n',
   '    const line = RUN_LAND.line * reach;\n'
   '    const hangs = c.y - Math.sqrt(Math.max(line * line - ahead * ahead - lat * lat, 0));\n'
   '    const floor = memory.ground + drop + (underway.flown ? 0 : RUN_LAND.clear);\n'
   '    const back = !slowing && underway.flown && cv.y < 0 ? RUN_LAND.back : 0;\n'
   '    path.set(c.x + ahead * hx + lat * rx, Math.max(hangs, floor) - LATE_DESCENT * late, c.z + ahead * hz + lat * rz);\n'
   '    along.set(cv.x - back * hx, hangs > floor ? cv.y : 0, cv.z - back * hz);\n'),
])
