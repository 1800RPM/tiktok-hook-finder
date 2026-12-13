# Follow-up to signals.py: after an in-account hit, does gap or repeating the format change the next post?
import json, collections, numpy as np
from scipy import stats
R='G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/timelines/'
posts=json.load(open(R+'posts.json',encoding='utf8'))
F={}
for l in open(R+'feats.jsonl',encoding='utf8'):
    if l.strip(): o=json.loads(l); F[o['postId']]=(o.get('feats') or {}).get('format')
def pct(a,v): a=np.asarray(a); return ((a<v).sum()+0.5*((a==v).sum()-1))/max(len(a)-1,1)
res=collections.defaultdict(list); runs=[]
for acc,l in posts.items():
    l=[p for p in l if p['plays']>0 and not p.get('pinned')]
    if len(l)<8: continue
    l.sort(key=lambda p:p['created']); pl=[p['plays'] for p in l]
    pc=[pct(pl,v) for v in pl]
    for j in range(1,len(l)):
        gap=(l[j]['created']-l[j-1]['created'])/86400; same=F.get(l[j]['postId'])==F.get(l[j-1]['postId'])
        if pc[j-1]>=.75:
            res['hit_gap<1.5' if gap<1.5 else 'hit_gap>=1.5'].append(pc[j])
            res['hit_same_fmt' if same else 'hit_other_fmt'].append(pc[j])
        if pc[j-1]<=.25:
            res['flop_same_fmt' if same else 'flop_other_fmt'].append(pc[j])
    # run lengths of top-half posts vs shuffled
    hi=[x>=.5 for x in pc]; runs.append(sum(1 for a,b in zip(hi,hi[1:]) if a==b)/(len(hi)-1))
for k in sorted(res): print(k,len(res[k]),round(np.mean(res[k]),3))
for a,b in [('hit_gap<1.5','hit_gap>=1.5'),('hit_same_fmt','hit_other_fmt'),('flop_same_fmt','flop_other_fmt')]:
    print(a,'vs',b,'MWU p',round(stats.mannwhitneyu(res[a],res[b]).pvalue,3))
print('share of consecutive pairs on same side of median',round(np.mean(runs),3),'(0.5 = no streaks)')
