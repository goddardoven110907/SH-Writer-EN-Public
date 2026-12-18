# -*- coding: utf-8 -*-
"""构建 dist/sh-writer-en.html：内联 CSS/JS/数据/音频(base64)，输出验证报告。"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
def read(p): return open(p, 'r', encoding='utf-8').read()
def b64(p): return 'data:audio/mpeg;base64,' + base64.b64encode(open(p, 'rb').read()).decode()

html = read(ROOT + r'\src\index.html')
css  = read(ROOT + r'\src\style.css')
js   = read(ROOT + r'\src\app.js')

data = {}
for name in ('factory', 'police', 'sight', 'daily', 'pipeline', 'vault', 'expand', 'connect', 'oreo', 'review', 'branch'):
    data[name] = json.load(open(os.path.join(ROOT, 'assets', 'data', name + '.json'), encoding='utf-8'))

AUDIO = {}
ad = os.path.join(ROOT, 'assets', 'audio')
for f in sorted(os.listdir(ad)):
    if not f.lower().endswith('.mp3'):
        continue
    if f.startswith('w_'):
        AUDIO['w:' + f[2:-4]] = b64(os.path.join(ad, f))
    elif re.match(r'^p\d{2}\.mp3$', f):
        AUDIO[f[:-4]] = b64(os.path.join(ad, f))

data_js = 'const DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
data_js += 'const AUDIO=' + json.dumps(AUDIO, separators=(',', ':')) + ';'

out = (html.replace('/*__CSS__*/', css)
           .replace('const DATA=/*__DATA__*/;', data_js)
           .replace('/*__JS__*/', js))
dst = ROOT + r'\dist\sh-writer-en.html'
os.makedirs(os.path.dirname(dst), exist_ok=True)
open(dst, 'w', encoding='utf-8').write(out)

# ---- 验证报告 ----
def norm(s):
    s = re.sub(r"[^A-Za-z0-9 ]+", ' ', s.lower())
    return '_'.join(s.split())

need = set()

fac = data['factory']
lens = {1: [], 2: [], 3: []}
for sc in fac['scenes']:
    lens[sc['lv']].append(sc['id'])
    need.add(norm(sc['sent']))
    for b in sc['blocks']:
        need.add(norm(b['t']))
    # 块顺序必须 who->do->what->where
    order = ['who', 'do', 'what', 'where']
    seq = [order.index(b['r']) for b in sc['blocks']]
    if seq != sorted(seq):
        print('!! 场景块顺序错误:', sc['id'], seq); sys.exit(1)

pol = data['police']
for q in pol['q']:
    if q['type'] == 'judge':
        need.add(norm(q['text']))
    elif q['type'] == 'fix':
        ws = list(q['words']); ws[q['err']] = q['fix']
        need.add(norm(' '.join(ws) + '.'))
    else:
        need.add(norm(q['text'] + q['a']))
n_type = {t: len([q for q in pol['q'] if q['type'] == t]) for t in ('judge', 'fix', 'punct')}

sight = data['sight']
gcount = {}
for g, ws in sight['words'].items():
    gcount[g] = len(ws)
    for it in ws:
        need.add(norm(it['w'])); need.add(norm(it['s']))

for f in data['daily']['frames']:
    for h in f['hints']:
        need.add(norm(h)); need.add(norm(f['start'] + h + '.'))

vault = data['vault']
vw = {w['w'] for w in vault['words']}
for w in vault['words']:
    need.add(w['w'])
    if w['s']:
        need.add(norm(w['s']))
for p in vault.get('phrases', []):
    need.add(norm(p['w'])); need.add(norm(p['s']))
g2pw_n = len(vault.get('g2pWords', {}))

exp = data['expand']
for sc in exp['scenes']:
    for key in ('look', 'when', 'where'):
        if not sc.get(key) or len(sc[key]) < 3:
            print('!! 扩句场景 %s 的 %s 选项不足' % (sc['id'], key)); sys.exit(1)
        for o in sc[key]:
            need.add(norm(o))
    need.add(norm(sc['art'])); need.add(norm(sc['noun'])); need.add(norm(sc['verb']))

con = data['connect']
for st in con['stories']:
    for ln in st['lines']:
        need.add(norm(ln))
    need.add(norm(st['q']['pre'])); need.add(norm(st['q']['post']))
    for o in st['q']['opts']:
        need.add(norm(o))
    if st['q']['a'] not in st['q']['opts']:
        print('!! 接龙答案不在选项里:', st['id']); sys.exit(1)
    need.add(norm(st['q']['pre'] + ' ' + st['q']['a'] + ' ' + st['q']['post']))

oreo = data['oreo']
for t in oreo['topics']:
    for x in t['things']:
        need.add(norm(x))
    for r in t['reasons']:
        need.add(norm(r))
for e in oreo['examples']:
    need.add(norm(e))
if len(oreo['cards']) != 4:
    print('!! OREO 必须四层卡'); sys.exit(1)

for o in data['review'].get('recAudio', []):
    need.add(norm(o))

for op in data['branch']['openings']:
    need.add(norm(op['start'])); need.add(norm(op['fork']))

have = {k[2:] for k in AUDIO if k.startswith('w:')}
missing = sorted(need - have)
ph_missing = ['p%02d' % i for i in range(1, 49) if 'p%02d' % i not in AUDIO]

# G2P 覆盖校验
units = set()
for w in vault['words']:
    for u in w['bd'].split('|'):
        if u:
            units.add(u)
g2p_missing = sorted(units - set(vault['g2p']))

# 场景 SVG 完整性
for sc in data['pipeline']['scenes']:
    if '<svg' not in sc['svg']:
        print('!! 场景缺 SVG:', sc['id']); sys.exit(1)

size_mb = os.path.getsize(dst) / 1048576
ext = re.findall(r'(?:src|href)\s*=\s*["\'](http[^"\']+)', out)

print('=== sh-writer-en.html 构建报告 ===')
print('总大小: %.2f MB | 音频 %d 条(w: %d + 音标 %d%s) | 缺 %d %s'
      % (size_mb, len(AUDIO), len(have), 48 - len(ph_missing),
         (' 缺音标!' + str(ph_missing)) if ph_missing else '', len(missing), missing[:8] if missing else ''))
print('句子工厂 %d 情境(L1 %d / L2 %d / L3 %d) | 警察 %d 题(judge %d fix %d punct %d) | 高频词 %d 词(%s)'
      % (len(fac['scenes']), len(lens[1]), len(lens[2]), len(lens[3]), len(pol['q']),
         n_type['judge'], n_type['fix'], n_type['punct'],
         sum(gcount.values()), ', '.join('%s:%d' % kv for kv in sorted(gcount.items()))))
print('今日一句 %d 框 | 流水线 %d 场景 %d 卡 | 保险箱 %d 词(例句 %d)+短语 %d, G2P %d 单元缺 %d, 逐词精拼 %d/%d'
      % (len(data['daily']['frames']), len(data['pipeline']['scenes']), len(data['pipeline']['cards']),
         len(vw), sum(1 for w in vault['words'] if w['s']), len(vault.get('phrases', [])),
         len(units), len(g2p_missing), g2pw_n, len(vw)))
print('v2: 骰子扩句 %d 场景 | 接龙 %d 站 | OREO %d 话题 | 书评 %d 格 | 双结局 %d 开头'
      % (len(exp['scenes']), len(con['stories']), len(oreo['topics']),
         len(data['review']['fields']), len(data['branch']['openings'])))
print('外部资源引用:', ext or '无(完全离线)')
if g2pw_n < 400:
    print('!! 逐词精拼 g2pWords 只有 %d 词（应≥400）：请按顺序重跑 tools/make_vault.py → tools/make_g2p.py' % g2pw_n)
sys.exit(0 if not missing and not ext and not ph_missing and not g2p_missing and g2pw_n >= 400 else 1)
