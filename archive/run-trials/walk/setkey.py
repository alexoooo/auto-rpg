# Set run/braking settings in its-way.json as text (args: key=value for the run, b:key=value for braking), every other byte kept: python setkey.py <record> a=1 b:c=2
import re, sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
for arg in sys.argv[2:]:
    block, kv = ('braking', arg[2:]) if arg.startswith('b:') else ('run', arg)
    key, val = kv.split('=')
    start = s.index(f'\n      "{block}": {{\n'); end = s.index('\n      }', start)
    body = s[start:end]
    line = re.search(rf'\n        "{key}": [^,\n]*(,?)', body)
    if line:
        body = body[:line.start()] + f'\n        "{key}": {val}{line.group(1)}' + body[line.end():]
    else:
        body = body + f',\n        "{key}": {val}'
    s = s[:start] + body + s[end:]
open(p, 'w', encoding='utf-8', newline='').write(s)
