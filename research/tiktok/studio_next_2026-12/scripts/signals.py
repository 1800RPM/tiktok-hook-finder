# Untested-signal scan on the 35-account timeline dataset. Free: local files only.
# Run: python signals.py  -> prints tables, writes signals_out.json next to this script.
import json, re, random, os, collections
import numpy as np
from scipy import stats

ROOT = 'G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/timelines/'
posts = json.load(open(ROOT + 'posts.json', encoding='utf8'))
feats = {}
for l in open(ROOT + 'feats.jsonl', encoding='utf8'):
    if l.strip():
        o = json.loads(l); feats[o['postId']] = o.get('feats') or {}
probe = json.load(open(ROOT + 'probe.json', encoding='utf8'))
music = {}
for acc, v in probe.items():
    for a in (v.get('first') or []):
        m = a.get('music') or {}
        music[a['aweme_id']] = dict(
            title=m.get('title', ''), owner=(m.get('owner_handle') or ''), orig=bool(m.get('is_original_sound')),
            pgc=bool(m.get('is_pgc')), mid=m.get('id_str'), sel=a.get('music_selected_from') or '', acc=acc,
            voice=bool(m.get('has_human_voice')), user_count=m.get('user_count') or 0)
    # also: does the account post videos in the probe window?
vid_share = {acc: (sum(1 for a in (v.get('first') or []) if not a.get('image_post_info')), len(v.get('first') or [])) for acc, v in probe.items()}

EMOJI = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F000-\U0001F2FF]')
CTA = re.compile(r'\b(save|share|send (this|it)|tag|follow|comment|link in (my )?bio|download|try it|check out)\b', re.I)
SERIES = re.compile(r'\b(part|pt\.?)\s*\d+|\bp\d\b|\b\d+/\d+\b', re.I)
APP = re.compile(r'\bapps?\b|app store|download|link in (my )?bio|\bkozy\b|\bfinch\b|\bhow we feel\b|\bbearable\b|\bdaylio\b|\brosebud\b', re.I)

rows = []
for acc, lst in posts.items():
    lst = sorted(lst, key=lambda p: p['created'])
    prev_t = None
    for i, p in enumerate(lst):
        f = feats.get(p['postId'], {})
        desc = p.get('desc') or ''
        tags = re.findall(r'#\w+', desc)
        cap = re.sub(r'#\w+', '', desc).strip()
        hook = f.get('hook') or ''
        gap = (p['created'] - prev_t) / 86400 if prev_t else None
        prev_t = p['created']
        mu = music.get(p['postId'])
        import datetime as dt
        t = dt.datetime.utcfromtimestamp(p['created'])
        rows.append(dict(acc=acc, id=p['postId'], i=i, n_acc=len(lst), pinned=p.get('pinned'), plays=p['plays'],
            shr=p['shares'] / p['plays'] if p['plays'] else 0, sav=p['saves'] / p['plays'] if p['plays'] else 0,
            com=p['comments'] / p['plays'] if p['plays'] else 0,
            slides=p.get('imageCount') or 1, cap_len=len(cap), cap_q=int('?' in cap), cap_cta=int(bool(CTA.search(cap))),
            n_tags=len(tags), cap_emoji=int(bool(EMOJI.search(cap))), hook_emoji=int(bool(EMOJI.search(hook))),
            hook_chars=len(hook), hook_words=len(hook.split()), hook_q=int('?' in hook),
            hour=t.hour, wday=t.weekday(), gap=gap, series=int(bool(SERIES.search(desc + ' ' + hook))),
            app=int(bool(APP.search(desc + ' ' + hook))), fmt=f.get('format'), created=p['created'],
            m_orig=None if not mu else int(mu['orig']), m_own=None if not mu else int(mu['owner'].lower() == acc.lower()),
            m_pgc=None if not mu else int(mu['pgc']), m_rec=None if not mu else int('rec' in mu['sel']),
            m_voice=None if not mu else int(mu['voice']), m_id=None if not mu else mu['mid']))

rows = [r for r in rows if r['plays'] > 0 and not r['pinned']]
by = collections.defaultdict(list)
for r in rows: by[r['acc']].append(r)
by = {a: l for a, l in by.items() if len(l) >= 8}
rows = [r for l in by.values() for r in l]

def pct_in(arr, v):
    arr = np.asarray(arr); return ((arr < v).sum() + 0.5 * ((arr == v).sum() - 1)) / max(len(arr) - 1, 1)
for a, l in by.items():
    for m in ['plays', 'shr', 'sav', 'com']:
        vals = [r[m] for r in l]
        for r in l: r['p_' + m] = pct_in(vals, r[m])
    # streak: previous post's percentile (chronological), and mean of previous 3
    l.sort(key=lambda r: r['created'])
    for j, r in enumerate(l):
        r['order'] = j / max(len(l) - 1, 1)
        for m in ['plays', 'shr']:
            r['prev1_' + m] = l[j - 1]['p_' + m] if j >= 1 else None
            r['prev3_' + m] = np.mean([x['p_' + m] for x in l[j - 3:j]]) if j >= 3 else None
    # same sound reused within account
    cnt = collections.Counter(r['m_id'] for r in l if r['m_id'])
    for r in l: r['m_reused'] = None if not r['m_id'] else int(cnt[r['m_id']] > 1)

METRICS = [('p_plays', 'views'), ('p_shr', 'share rate'), ('p_sav', 'save rate')]
random.seed(1)
def boot(fn, accs, B=600):
    out = []
    for _ in range(B):
        s = [random.choice(accs) for _ in accs]
        v = fn(s)
        if v is not None and not np.isnan(v): out.append(v)
    return np.percentile(out, [2.5, 97.5]) if out else (np.nan, np.nan)

def cont(x, label, transform_in_acc=True):
    res = {}
    for m, ml in METRICS:
        def stat(accs):
            xs, ys = [], []
            for a in accs:
                l = [r for r in by[a] if r.get(x) is not None]
                if len(l) < 5: continue
                xv = [r[x] for r in l]
                if len(set(xv)) < 2: continue
                for r in l:
                    xs.append(pct_in(xv, r[x]) if transform_in_acc else r[x]); ys.append(r[m])
            if len(xs) < 20: return None
            return stats.spearmanr(xs, ys)[0]
        accs = list(by)
        rho = stat(accs)
        n = sum(1 for a in accs for r in by[a] if r.get(x) is not None)
        lo, hi = boot(stat, accs)
        res[ml] = dict(rho=round(rho, 3) if rho is not None else None, ci=[round(lo, 3), round(hi, 3)], n=n)
    print(f'{label:34s}', '  '.join(f"{k}: {v['rho']} [{v['ci'][0]},{v['ci'][1]}]" for k, v in res.items()), 'n', res['views']['n'])
    return res

def binary(x, label):
    res = {}
    for m, ml in METRICS:
        def stat(accs):
            d = []
            for a in accs:
                l = [r for r in by[a] if r.get(x) is not None]
                on = [r[m] for r in l if r[x] == 1]; off = [r[m] for r in l if r[x] == 0]
                if on and off: d += [(v, 1) for v in on] + [(v, 0) for v in off]
            if not d: return None
            on = [v for v, k in d if k]; off = [v for v, k in d if not k]
            if len(on) < 3: return None
            return np.mean(on) - np.mean(off)
        accs = list(by)
        delta = stat(accs)
        lo, hi = boot(stat, accs)
        n_on = sum(1 for a in accs for r in by[a] if r.get(x) == 1)
        n_acc = sum(1 for a in accs if any(r.get(x) == 1 for r in by[a]) and any(r.get(x) == 0 for r in by[a]))
        res[ml] = dict(delta=None if delta is None else round(delta, 3), ci=[round(lo, 3), round(hi, 3)], n_on=n_on, n_acc=n_acc)
    print(f'{label:34s}', '  '.join(f"{k}: {v['delta']} [{v['ci'][0]},{v['ci'][1]}]" for k, v in res.items()), 'n_on', res['views']['n_on'], 'accs', res['views']['n_acc'])
    return res

def groups(x, label, bins):
    print(label)
    out = {}
    for name, fn in bins:
        sel = [r for r in rows if r.get(x) is not None and fn(r[x])]
        if not sel: continue
        out[name] = {ml: round(float(np.mean([r[m] for r in sel])), 3) for m, ml in METRICS}
        out[name]['n'] = len(sel); out[name]['accs'] = len({r['acc'] for r in sel})
        print(f'   {name:14s} n {len(sel):4d} accs {out[name]["accs"]:2d}  ', '  '.join(f'{ml} {out[name][ml]}' for _, ml in METRICS))
    return out

print('posts', len(rows), 'accounts', len(by), 'music-joined', sum(1 for r in rows if r['m_id']))
O = {'n_posts': len(rows), 'n_accounts': len(by)}
O['cont'] = {}
for x, lab in [('slides', 'slide count'), ('cap_len', 'caption length (no tags)'), ('n_tags', 'hashtag count'),
               ('hook_chars', 'slide-1 text chars'), ('hook_words', 'slide-1 words'), ('gap', 'days since prev post'),
               ('hour', 'UTC hour (linear)'), ('order', 'position in timeline (newer=1)'),
               ('prev1_plays', 'prev post views pct'), ('prev3_plays', 'prev 3 posts views pct'),
               ('prev1_shr', 'prev post share pct'), ('prev3_shr', 'prev 3 posts share pct')]:
    O['cont'][x] = cont(x, lab, transform_in_acc=x not in ('prev1_plays', 'prev3_plays', 'prev1_shr', 'prev3_shr', 'order'))
O['bin'] = {}
for x, lab in [('cap_q', 'caption has ?'), ('cap_cta', 'caption has CTA'), ('cap_emoji', 'caption emoji'), ('hook_emoji', 'slide-1 emoji'),
               ('hook_q', 'slide-1 is a question'), ('series', 'series part'), ('app', 'app/download mentioned'),
               ('m_orig', 'original sound'), ('m_own', 'own original sound'), ('m_pgc', 'licensed label track'),
               ('m_rec', 'sound from slideshow rec list'), ('m_voice', 'sound has vocals'), ('m_reused', 'sound reused in account')]:
    O['bin'][x] = binary(x, lab)
O['groups'] = {}
O['groups']['slides'] = groups('slides', 'slides', [('1', lambda v: v == 1), ('2-3', lambda v: 2 <= v <= 3), ('4-6', lambda v: 4 <= v <= 6), ('7-9', lambda v: 7 <= v <= 9), ('10+', lambda v: v >= 10)])
O['groups']['gap'] = groups('gap', 'gap days', [('<0.5', lambda v: v < .5), ('0.5-1.5', lambda v: .5 <= v < 1.5), ('1.5-3.5', lambda v: 1.5 <= v < 3.5), ('3.5-10', lambda v: 3.5 <= v < 10), ('10+', lambda v: v >= 10)])
O['groups']['hour'] = groups('hour', 'UTC hour', [(f'{h:02d}-{h+3:02d}', (lambda h: lambda v: h <= v < h + 4)(h)) for h in range(0, 24, 4)])
O['groups']['wday'] = groups('wday', 'weekday (0=Mon, UTC)', [(str(d), (lambda d: lambda v: v == d)(d)) for d in range(7)])
O['groups']['hook_words'] = groups('hook_words', 'slide-1 words', [('1-4', lambda v: v <= 4), ('5-8', lambda v: 5 <= v <= 8), ('9-14', lambda v: 9 <= v <= 14), ('15+', lambda v: v >= 15)])
O['groups']['n_tags'] = groups('n_tags', 'hashtags', [('0', lambda v: v == 0), ('1-3', lambda v: 1 <= v <= 3), ('4-6', lambda v: 4 <= v <= 6), ('7+', lambda v: v >= 7)])
O['groups']['cap_len'] = groups('cap_len', 'caption chars', [('0', lambda v: v == 0), ('1-40', lambda v: 1 <= v <= 40), ('41-120', lambda v: 41 <= v <= 120), ('121+', lambda v: v > 120)])

# Kruskal on hour/weekday percentiles (pooled)
for x in ['hour', 'wday']:
    for m, ml in METRICS:
        g = collections.defaultdict(list)
        for r in rows: g[r[x] // 4 if x == 'hour' else r[x]].append(r[m])
        print('kruskal', x, ml, round(stats.kruskal(*g.values()).pvalue, 3))

# streak detrended: partial correlation of prev1 with current after removing timeline position
for m in ['plays', 'shr']:
    sel = [r for r in rows if r['prev1_' + m] is not None]
    y = np.array([r['p_' + m] for r in sel]); x1 = np.array([r['prev1_' + m] for r in sel]); o = np.array([r['order'] for r in sel])
    ry = y - np.polyval(np.polyfit(o, y, 1), o); rx = x1 - np.polyval(np.polyfit(o, x1, 1), o)
    print('streak detrended', m, round(stats.spearmanr(rx, ry)[0], 3), 'n', len(sel))
    O['streak_detrended_' + m] = round(stats.spearmanr(rx, ry)[0], 3)
    # after a top-quartile post vs bottom quartile
    hi = [r['p_' + m] for r in sel if r['prev1_' + m] >= .75]; lo = [r['p_' + m] for r in sel if r['prev1_' + m] <= .25]
    print('   after top-25% post', round(np.mean(hi), 3), len(hi), ' after bottom-25%', round(np.mean(lo), 3), len(lo))
    O['after_hit_' + m] = [round(np.mean(hi), 3), len(hi), round(np.mean(lo), 3), len(lo)]

# slide count with format control: within-format spearman
for fmt in ['tips_list', 'relatable_meme', 'quote_or_affirmation', 'personal_story', 'love_or_relationship_note']:
    sel = [r for r in rows if r['fmt'] == fmt]
    if len(sel) > 30:
        print('slides within', fmt, len(sel), {ml: round(stats.spearmanr([r['slides'] for r in sel], [r[m] for r in sel])[0], 3) for m, ml in METRICS})
print('video share in probe window (videos, total):', {a: v for a, v in vid_share.items() if a in by})
json.dump(O, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'signals_out.json'), 'w'), indent=1, default=float)
