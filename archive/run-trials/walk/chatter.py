import io,sys
clear=sys.argv[1]
p='src/control/balance/balance.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  // A stride that pushes (`StepTuning.push`) flies once the foot swinging has lifted and the one behind, having borne, has left
  // the ground too.
  if (underway.phase === "swing" && work.stepTuning.push !== undefined) {
    const bearing = soleOnGround(s, otherFoot(feet, underway.swing.foot));""","""  // A stride that pushes (`StepTuning.push`) flies once the foot swinging has lifted and the one behind, having borne, has left
  // the ground too: its sole up off it (`DOWN`), not only pressing it for a step no more, as a sole landing flat does.
  if (underway.phase === "swing" && work.stepTuning.push !== undefined) {
    const behind = otherFoot(feet, underway.swing.foot);
    const bearing = soleOnGround(s, behind) || soleHeight(behind) < %s;""" % clear)
rep('import { landingHeading, soleMiddleToRef } from "../support.ts";','import { DOWN, landingHeading, soleHeight, soleMiddleToRef } from "../support.ts";')
io.open(p,'w',encoding='utf8',newline='').write(s)
