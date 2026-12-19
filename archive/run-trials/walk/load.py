import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/goal.ts', [(
"  readonly asked: { readonly at: Vector3; readonly force: Vector3; readonly moment: Vector3 };\n}\n",
"  readonly asked: { readonly at: Vector3; readonly force: Vector3; readonly moment: Vector3 };\n"
"  /**\n"
"   * The ground's force on the sole in the last step, up, N: its contacts' impulses along up over the step. Where `touching`\n"
"   * says whether the ground pushed at all, this says by how much: a sole rolling on an edge is pushed in one step and not the\n"
"   * next, a millimetre's motion, and bears nothing to speak of in either.\n"
"   */\n"
"  readonly load: number;\n}\n")])
edit('src/control/balance/state.ts', [(
"        return [foot.name, { middle: foot.middle, touching: false, asked }];",
"        return [foot.name, { middle: foot.middle, touching: false, asked, load: 0 }];")])
edit('src/control/balance/sense.ts', [(
"    end.touching = soleOnGround(body, foot);\n",
"    end.touching = soleOnGround(body, foot);\n    end.load = soleLoad(body, foot, dt);\n"),
("/** Whether the ground pushed on `foot` in the last step, from below (`LANDED_NORMAL`). */\n",
"/** The ground's force up on `foot` in the last step, N (`FootReading.load`). */\n"
"function soleLoad(body: BalanceBody, foot: FootState, dt: number): number {\n"
"  let impulse = 0;\n"
"  for (const part of foot.contactParts) if (part.chain.every(joint => joint.attached()))\n"
"    for (const c of body.built.physics.contactsOf(part.segment.body, groundOnly)) if (groundContact(c, LANDED_NORMAL)) impulse -= c.impulse * c.normal[1];\n"
"  return dt > 0 ? impulse / dt : 0;\n"
"}\n\n"
"/** Whether the ground pushed on `foot` in the last step, from below (`LANDED_NORMAL`). */\n")])
edit('src/control/balance/sense.ts', [("export function sense(body: BalanceBody, bearing: readonly BearingEnd[] | null, reading: ReadingRecord): void {",
 "export function sense(body: BalanceBody, bearing: readonly BearingEnd[] | null, reading: ReadingRecord, dt: number): void {")])
edit('src/control/balance/balance.ts', [("      sense(s, s.state.plan.bearing, s.state.reading);", "      sense(s, s.state.plan.bearing, s.state.reading, s.work.dt);")])
edit('src/control/quadruped/paw-motor.ts', [(
"    return [end.segment, { middle: paw.at, get touching() { return paw.contact; }, asked }];",
"    return [end.segment, { middle: paw.at, get touching() { return paw.contact; }, asked, load: 0 }];")])
