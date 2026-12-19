import io,sys
mode=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
if mode=="A":
    rep("const ax = sprung ? fx + sprung.a[0] +","const ax = sprung ? sprung.a[0] +")
    rep("const az = sprung ? fz + sprung.a[2] +","const az = sprung ? sprung.a[2] +")
else:
    rep("const ax = sprung ? fx + sprung.a[0] +","const ax = sprung ? fx - pendulum * (r.x - bearing!.middle.x) + sprung.a[0] +")
    rep("const az = sprung ? fz + sprung.a[2] +","const az = sprung ? fz - pendulum * (r.z - bearing!.middle.z) + sprung.a[2] +")
io.open(p,'w',encoding='utf8',newline='').write(s)
