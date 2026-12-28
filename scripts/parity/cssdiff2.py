import re, sys, json

def blocks(path):
    html=open(path,encoding='utf-8').read()
    out=[]
    for m in re.finditer(r'<style[^>]*>', html):
        s=m.end(); e=html.find('</style>',s); out.append(html[s:e])
    return out

def parse(css):
    css = re.sub(r'/\*.*?\*/','',css,flags=re.S)
    i=0; n=len(css); rules={}
    while i<n:
        j=css.find('{',i)
        if j<0: break
        sel=css[i:j].strip()
        depth=1; k=j+1
        while k<n and depth:
            if css[k]=='{': depth+=1
            elif css[k]=='}': depth-=1
            k+=1
        body=css[j+1:k-1]
        if sel.startswith('@') and ('@media' in sel or '@supports' in sel or '@layer' in sel):
            sub=parse(body)
            for s2,d2 in sub.items():
                rules.setdefault(normsel(sel)+'||'+s2,[]).append(d2)
        elif sel.startswith('@'):
            pass
        else:
            rules.setdefault(normsel(sel),[]).append(decls(body))
        i=k
    return rules

def normsel(sel):
    s=re.sub(r'\s+',' ',sel.strip())
    s=re.sub(r'\s*\(\s*','(',s)
    s=re.sub(r'\s*\)',')',s)
    s=re.sub(r'\s*:\s*',':',s)
    s=re.sub(r'\s*,\s*',',',s)
    s=re.sub(r'\s*>\s*','>',s)
    s=re.sub(r'\(max-width:(\d+)px\)', r'(width<=\1px)', s)
    s=re.sub(r'\(min-width:(\d+)px\)', r'(width>=\1px)', s)
    return s

def decls(body):
    d={}; parts=[]; depth=0; cur=''
    for ch in body:
        if ch=='(': depth+=1
        elif ch==')': depth-=1
        if ch==';' and depth==0:
            parts.append(cur); cur=''
        else: cur+=ch
    if cur.strip(): parts.append(cur)
    for p in parts:
        if ':' in p:
            k,v=p.split(':',1)
            d[k.strip()]=re.sub(r'\s+',' ',v.strip())
    return d

def flat(d):
    if isinstance(d, list):
        out=[]
        for e in d: out.extend(flat(e))
        return out
    return list(d.items())

def norm(d):
    return tuple(sorted(flat(d)))

def load(path, idxs):
    bs=blocks(path); out={}
    for i in idxs:
        for k,v in parse(bs[i]).items():
            out.setdefault(k,[]).append(v)
    return out

live = load('live/index.html',[0,1,2,3,4,5,6])
mine = load('work/dist/app.html',[0])
print('live selectors',len(live),'mine selectors',len(mine))
only_live=sorted(set(live)-set(mine)); only_mine=sorted(set(mine)-set(live))
print('\n== ONLY IN LIVE:',len(only_live))
for k in only_live: print('  -',k[:150],'=>',';'.join(f'{a}:{b}' for a,b in norm(live[k]))[:150])
print('\n== ONLY IN MINE:',len(only_mine))
for k in only_mine[:250]: print('  +',k[:150])
diff=[k for k in sorted(set(live)&set(mine)) if norm(live[k][0])!=norm(mine[k][0])]
print('\n== DIFFERENT DECLS:',len(diff))
for k in diff:
    l=dict(norm(live[k])); m=dict(norm(mine[k]))
    added={a:b for a,b in m.items() if l.get(a)!=b}
    removed={a:b for a,b in l.items() if m.get(a)!=b}
    print('  ~',k[:130])
    if removed: print('      live:',removed)
    if added: print('      mine:',added)
