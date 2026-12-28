import re, sys, json

def blocks(path):
    html = open(path, encoding='utf-8').read()
    out = []
    for m in re.finditer(r'<style[^>]*>', html):
        s = m.end(); e = html.find('</style>', s)
        out.append(html[s:e])
    return out

def parse(css):
    # strip comments
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    rules = {}
    # handle @media by prefixing selector
    i = 0
    stack = []
    buf = ''
    for ch in css:
        if ch == '{':
            sel = buf.strip(); buf = ''
            stack.append(sel)
            if sel.startswith('@media') or sel.startswith('@supports'):
                continue
            # collect until }
        elif ch == '}':
            body = buf.strip(); buf = ''
            if stack:
                sel = stack[-1]
                if not (sel.startswith('@media') or sel.startswith('@supports')):
                    stack.pop()
                    ctx = [s for s in stack if s.startswith('@')]
                    key = ('|'.join(ctx) + '||' if ctx else '') + re.sub(r'\s+', ' ', sel)
                    rules.setdefault(key, []).append(re.sub(r'\s+', ' ', body))
                else:
                    stack.pop()
        else:
            buf += ch
    return rules

live = blocks('live/index.html')
mine = blocks('work/dist/app.html')
print('live blocks', [len(b) for b in live])
print('mine blocks', [len(b) for b in mine])
L = parse(live[0])
M = parse(mine[0] if len(mine)==1 else ''.join(mine))
print('live rules', len(L), 'mine rules', len(M))
only_mine = sorted(set(M) - set(L))
only_live = sorted(set(L) - set(M))
print('\n== rules only in MINE:', len(only_mine))
for k in only_mine[:80]: print('  +', k[:160], '=>', ';'.join(M[k])[:160])
print('\n== rules only in LIVE:', len(only_live))
for k in only_live[:40]: print('  -', k[:160], '=>', ';'.join(L[k])[:160])
diff = [k for k in sorted(set(L) & set(M)) if L[k] != M[k]]
print('\n== same selector, different body:', len(diff))
for k in diff[:60]: print('  ~', k[:120], '\n     live:', ';'.join(L[k])[:200], '\n     mine:', ';'.join(M[k])[:200])
