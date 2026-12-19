import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
parts=s.split("step.running = false;")
out=parts[0]
for i,rest in enumerate(parts[1:]):
    out+="step.running = false; (s.state.plan as unknown as { ended?: string }).ended = \"e%d@\" + s.state.reading.velocity.length().toFixed(2);" % i + rest
io.open(p,'w',encoding='utf8',newline='').write(out)
print(len(parts)-1)
