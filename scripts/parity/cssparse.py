import re, json, sys

def parse(css):
    rules = {}   # (media, selector) -> body
    order = []
    i, n = 0, len(css)
    media = ''
    stack = []
    buf = []
    while i < n:
        c = css[i]
        if c == '/' and css[i:i+2] == '/*':
            j = css.find('*/', i+2)
            i = n if j < 0 else j+2
            continue
        if c == '{':
            sel = ''.join(buf).strip(); buf = []
            if sel.startswith('@media') or sel.startswith('@supports') or sel.startswith('@layer'):
                stack.append(sel); media = sel if sel.startswith('@media') else media
                i += 1; continue
            # find matching close brace (no nesting expected inside a rule)
            depth = 1; j = i+1
            while j < n and depth:
                if css[j] == '{': depth += 1
                elif css[j] == '}': depth -= 1
                j += 1
            body = css[i+1:j-1].strip()
            key = (media if stack else '', sel)
            if key not in rules: order.append(key)
            rules[key] = body
            i = j; continue
        if c == '}':
            if stack: stack.pop(); media = stack[-1] if stack and stack[-1].startswith('@media') else ''
            buf = []; i += 1; continue
        buf.append(c); i += 1
    return rules, order

if __name__ == '__main__':
    live = open('/workspace/port/main/index.html', encoding='utf-8').read()
    livecss = re.search(r'<style rel="stylesheet" crossorigin>(.*?)</style>', live, re.S).group(1)
    built = open('/workspace/port/work/dist/app.html', encoding='utf-8').read()
    mine = re.search(r'<style rel="stylesheet" crossorigin>(.*?)</style>', built, re.S).group(1)
    L, Lord = parse(livecss)
    M, _ = parse(mine)
    missing = [k for k in Lord if k not in M]
    differ = [k for k in Lord if k in M and M[k] != L[k]]
    print('live rules', len(L), 'mine', len(M), 'missing', len(missing), 'differing', len(differ))
    print('missing bytes', sum(len(L[k]) + len(k[1]) + 4 for k in missing))
    print('differ bytes', sum(len(L[k]) + len(k[1]) + 4 for k in differ))
    print('--- sample missing:')
    for k in missing[:8]: print('  ', k[0][:40], '|', k[1][:80])
    print('--- sample differing:')
    for k in differ[:8]: print('  ', k[0][:40], '|', k[1][:80])
    json.dump({'missing': [list(k) for k in missing], 'differ': [list(k) for k in differ]}, open('/workspace/port/cssdiff.json','w'))
