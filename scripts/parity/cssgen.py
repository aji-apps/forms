import re
src=open('/workspace/port/cssparse.py',encoding='utf-8').read().split("if __name__")[0]
exec(src)
live = open('/workspace/port/main/index.html', encoding='utf-8').read()
livecss = re.search(r'<style rel="stylesheet" crossorigin>(.*?)</style>', live, re.S).group(1)
built = open('/workspace/port/work/dist/app.html', encoding='utf-8').read()
mine = re.search(r'<style rel="stylesheet" crossorigin>(.*?)</style>', built, re.S).group(1)
L, Lord = parse(livecss)
M, _ = parse(mine)
out = ['/* Rules that exist in the live page stylesheet but not in src/style.css.',
       ' * Lifted verbatim from the live page so the shell renders the same. */']
n = 0
for k in Lord:
    media, sel = k
    if sel.startswith('@font-face') or sel.startswith('@keyframes'): continue
    if k in M and M[k] == L[k]: continue
    body = L[k]
    out.append(f'{media}{{{sel}{{{body}}}}}' if media else f'{sel}{{{body}}}')
    n += 1
open('/workspace/port/work/src/layers/live-style-gaps.css','w',encoding='utf-8').write('\n'.join(out) + '\n')
print('rules written', n)
