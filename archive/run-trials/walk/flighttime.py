import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""    const seconds = flying && underway.flown ? Math.min(planned, underway.time + FLIGHT_SECONDS) : planned;"""
b="""    // Its flight is the rise it took off with brings it down (`FLIGHT_SECONDS` the least).
    const held = underway as unknown as { lands?: number };
    if (flying && underway.flown) held.lands ??= underway.time + Math.max(2 * Math.max(reading.velocity.y, 0) / gravityOf(s), FLIGHT_SECONDS);
    const seconds = flying && underway.flown ? Math.min(planned, held.lands!) : planned;"""
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
