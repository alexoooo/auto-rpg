import sys
f=sys.argv[1]; s=open(f,encoding='utf-8').read()
i=s.index('        const ahead = (c.x - hp[0]!)')
j=s.index('\n',i)+1
line=s[i:j].replace('const ahead = ','const wants = ',1)
s=s[:i]+line+'''        // At most where the leg, straight, meets the ground from its hip: a lead past it swings the sole at the air, the hip on its ceiling and the trunk taking its reaction.
        const ahead = Math.min(wants, Math.sqrt(Math.max(0, (upper + lower) ** 2 - down * down)));
'''+s[j:]
open(f,'w',encoding='utf-8',newline='').write(s)
