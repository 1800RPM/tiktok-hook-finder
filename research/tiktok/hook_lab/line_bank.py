# Line bank, step 3 (2026-12-16): slide_lines_clean.jsonl (relevant posts, joined sentences) -> line_bank.json (every line with role and post stats) and
# LINE_BANK.md (best lines per role) + RATE_LINES.md (30 lines for the owner's gold/cringe pass).
# Post strength = (shares + saves) / plays, so small and big accounts compare; posts under 20k plays are left out.
import json, re, random
rows = [r for r in (json.loads(l) for l in open('slide_lines_clean.jsonl', encoding='utf8')) if r.get('relevant')]
lines = []
for r in rows:
    if not r.get('plays') or r['plays'] < 20000: continue
    rate = ((r.get('shares') or 0) + (r.get('saves') or 0)) / r['plays']
    allt = ' '.join(str(x.get('text') or '') for x in r['lines'])
    if len(re.findall(r'\b(yang|dan|untuk|kalau|boleh|buat|lagi|sebab|pada|banyak|kenapa|waktu|setiap|hari|bagus|seminggu)\b', allt, re.I)) >= 2: continue
    for s in r['lines']:
        t = re.sub(r'\s+', ' ', str(s.get('text') or '')).strip()
        role = s.get('role')
        if role in (None, 'none', 'cta') or len(t) < 6: continue
        if re.search(r'[äöüß]|\b(und|nicht|ich|der|die|das)\b', t, re.I): continue
        if re.search(r'\b(yang|dan|untuk|bawah|jam|bantu|saraf|biar|sikit|pagi|terutama|dengan|ini|itu|aku|kamu)\b', t, re.I): continue
        if role in ('list_item', 'body') and len(t) < 18: continue
        lines.append(dict(text=t, role=role, n=None, id=r['id'], format=r.get('format'), account=r.get('account'), plays=r['plays'], rate=round(rate, 4), src=r['src']))
json.dump(lines, open('line_bank.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
def top(role, k):
    seen, out = {}, []
    for x in sorted([l for l in lines if l['role'] == role], key=lambda l: -l['rate'] * (1 + min(l['plays'], 5e6) / 5e6)):
        if seen.get(x['id'], 0) >= (1 if role == 'hook' else 3): continue
        seen[x['id']] = seen.get(x['id'], 0) + 1; out.append(x)
        if len(out) >= k: break
    return out
fmt = lambda x: f"- {x['text']}  \n  _@{x['account']} · {x['plays']:,} plays · {x['rate']*100:.1f}% shares+saves per play_"
names = [('hook', 'Hooks (slide 1)', 30), ('list_item', 'List items / tips', 60), ('body', 'Body / story slides', 25), ('payoff', 'Payoff (last line)', 25), ('app', 'App / product slides', 15)]
md = ['# Line bank: on-screen text from top carousels', '', f'Built 2026-12-16 from {len(rows)} relevant carousels (feelings, relationships, healing) we had downloaded (refs, refs_apps, heather.xoxo, mentalapp, studio scout cache); slide text read by Gemini Flash. {len(lines)} lines in line_bank.json. Ranked by (shares + saves) / plays, a little extra for big reach; max 3 lines per post (1 for hooks). Source script: line_bank.py.', '']
for role, title, k in names: md += [f'## {title}', ''] + [fmt(x) for x in top(role, k)] + ['']
open('LINE_BANK.md', 'w', encoding='utf8').write('\n'.join(md))
random.seed(7)
pick = []
for role, k in [('hook', 8), ('list_item', 12), ('body', 5), ('payoff', 5)]:
    pool = top(role, 40); accs = set()
    for x in pool:
        if x['account'] in accs or len(x['text']) > 260: continue
        accs.add(x['account']); pick.append(x)
        if sum(1 for p in pick if p['role'] == role) >= k: break
rate = ['# Rate these lines: gold or cringe', '', 'Reply like: `gold 1 4 9, cringe 2 7`. Leave the rest out. Gold = "I want our slides to sound like this", cringe = "never like this". Role in brackets.', '']
rate += [f"{i}. [{x['role'].replace('_', ' ')}] {x['text']}" for i, x in enumerate(pick, 1)]
open('RATE_LINES.md', 'w', encoding='utf8').write('\n'.join(rate) + '\n')
json.dump(pick, open('rate_30.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(lines), Counter(l['role'] for l in lines), len(pick))
