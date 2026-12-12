// Leave-one-out test of the pre-post scorer (kNN on 9 Sonnet features) + learning curve + author effect.
// Run: bun scorer_eval.mjs   (from this folder)
import { readFileSync } from 'fs';
const FEATS = ['send_to_someone','relatable','useful','funny','wholesome','emotional_intensity','surprise','ad_feel','text_amount'];
const rows = readFileSync(new URL('./share_feats.jsonl', import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l))
  .filter(p => p.plays > 0 && p.feats).map(p => ({ id: p.postId, author: p.author, src: p.source, f: p.feats, format: String(p.feats.format||'other'),
    sr: p.shares/p.plays, svr: p.saves/p.plays, cr: p.comments/p.plays, plays: p.plays }));
const median = a => { const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)]; };
const rank = a => { const idx=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]); const r=new Array(a.length); for(let i=0;i<idx.length;){let j=i; while(j+1<idx.length&&idx[j+1][0]===idx[i][0]) j++; for(let k=i;k<=j;k++) r[idx[k][1]]=(i+j)/2; i=j+1;} return r; };
const pearson = (x,y) => { const n=x.length, mx=x.reduce((a,b)=>a+b)/n, my=y.reduce((a,b)=>a+b)/n; let sxy=0,sx=0,sy=0; for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my); sx+=(x[i]-mx)**2; sy+=(y[i]-my)**2;} return sxy/Math.sqrt(sx*sy); };
const spearman = (x,y) => pearson(rank(x),rank(y));
const dist = (a,b) => Math.sqrt(FEATS.reduce((s,k)=>s+((+a.f[k]||0)-(+b.f[k]||0))**2,0)) + (a.format===b.format?0:1.5);
function knn(train, q, K=25, excludeAuthor=false){ return median([...train].filter(r=>r.id!==q.id && (!excludeAuthor || r.author!==q.author)).sort((a,b)=>dist(a,q)-dist(b,q)).slice(0,K).map(r=>r[METRIC])); }
let METRIC='sr';
const tercile = (all,v)=>{ const s=[...all].sort((a,b)=>a-b); return v < s[Math.floor(s.length/3)] ? 0 : v < s[Math.floor(2*s.length/3)] ? 1 : 2; };
const out = {};
for (const m of ['sr','svr','cr','plays']) {
  METRIC=m; const act=rows.map(r=>r[m]);
  const res = {};
  for (const [name, ex] of [['loo',false],['loo_new_author',true]]) {
    const pred = rows.map(r=>knn(rows,r,25,ex));
    const hit = rows.filter((r,i)=>tercile(act,pred[i])===tercile(act,act[i])).length/rows.length;
    // top-vs-bottom: does a predicted-top-third post really beat a predicted-bottom-third one?
    const pt = rows.map((r,i)=>tercile(pred,pred[i]));
    const medTop = median(act.filter((_,i)=>pt[i]===2)), medBot = median(act.filter((_,i)=>pt[i]===0));
    res[name] = { rho: +spearman(pred,act).toFixed(3), tercileHit: +hit.toFixed(3), actualMedian_predTop: medTop, actualMedian_predBottom: medBot };
  }
  // format-only baseline
  const fpred = rows.map(r=>median(rows.filter(x=>x.id!==r.id && x.format===r.format).map(x=>x[m])) ?? median(act));
  res.formatOnly = { rho: +spearman(fpred,act).toFixed(3) };
  out[m]=res;
}
// learning curve on shares (sr): train size n, test on the rest, 30 repeats
METRIC='sr';
const curve = {};
for (const n of [50,100,150,200,300,400]) {
  const rhos=[];
  for (let rep=0; rep<30; rep++){ const sh=[...rows].sort(()=>Math.random()-0.5); const tr=sh.slice(0,n), te=sh.slice(n); if(te.length<20) continue;
    const k=Math.min(25,Math.max(5,Math.round(n/16))); rhos.push(spearman(te.map(q=>knn(tr,q,k)), te.map(q=>q.sr))); }
  rhos.sort((a,b)=>a-b); curve[n] = { meanRho: +(rhos.reduce((a,b)=>a+b,0)/rhos.length).toFixed(3), p10: +rhos[Math.floor(rhos.length*0.1)].toFixed(3), p90: +rhos[Math.floor(rhos.length*0.9)].toFixed(3) };
}
// author effect: how much of log share rate is explained by who posted it (authors with >=2 posts)
const by = {}; rows.forEach(r=>(by[r.author]??=[]).push(r));
const multi = rows.filter(r=>by[r.author].length>=2);
const authorEffect = {};
for (const m of ['sr','plays']) {
  const lg = multi.map(r=>Math.log(r[m]+1e-6)); const mu=lg.reduce((a,b)=>a+b)/lg.length;
  const tot = lg.reduce((s,v)=>s+(v-mu)**2,0);
  let within=0; for (const a in by){ const g=by[a].filter(r=>by[a].length>=2).map(r=>Math.log(r[m]+1e-6)); if(g.length<2) continue; const ga=g.reduce((x,y)=>x+y)/g.length; within+=g.reduce((s,v)=>s+(v-ga)**2,0); }
  authorEffect[m] = { postsFromRepeatAuthors: multi.length, authors: Object.values(by).filter(g=>g.length>=2).length, shareOfVarianceByAuthor: +(1-within/tot).toFixed(3) };
}
const counts = { n: rows.length, authors: Object.keys(by).length, perFormat: Object.fromEntries(Object.entries(rows.reduce((a,r)=>(a[r.format]=(a[r.format]||0)+1,a),{})).sort((a,b)=>b[1]-a[1])), bySource: rows.reduce((a,r)=>(a[r.src]=(a[r.src]||0)+1,a),{}) };
console.log(JSON.stringify({ counts, out, curve, authorEffect }, null, 1));
// Same-account pairs: does the scorer order two posts of one account correctly? (account effect removed)
const pairAcc = {};
for (const m of ['sr','svr','plays']) { METRIC=m; const pred=Object.fromEntries(rows.map(r=>[r.id,knn(rows,r,25,true)])); let ok=0,n=0;
  for (const a in by){ const g=by[a]; for(let i=0;i<g.length;i++) for(let j=i+1;j<g.length;j++){ const d1=pred[g[i].id]-pred[g[j].id], d2=g[i][m]-g[j][m]; if(d1===0||d2===0) continue; n++; if(Math.sign(d1)===Math.sign(d2)) ok++; } }
  pairAcc[m]={pairs:n, correct:+(ok/n).toFixed(3)}; }
console.log('PAIRS', JSON.stringify(pairAcc));
