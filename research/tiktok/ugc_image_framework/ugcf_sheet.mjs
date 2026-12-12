// Grid of ugcformats carousels: top 12 by share rate (min 200k views), slides 1-4 per row -> ugcf_saves_sheet.jpg
import fs from 'fs'; import sharp from 'sharp';
const OUT='G:/Projects/Tiktok_Hook_Finder/research/tiktok/ugc_image_framework/';
const rows=fs.readFileSync(OUT+'tags.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l)).filter(r=>r.source==='ugcf'&&r.plays>=100000).map(r=>({...r,saveRate:r.saves/r.plays})).sort((a,b)=>b.saveRate-a.saveRate).slice(0,12);
const W=200,H=356,L=230,comps=[];
for(const [r,p] of rows.entries()){
 const t=(s)=>String(s||'').replace(/[<>&"]/g,'').slice(0,28);
 comps.push({input:Buffer.from(`<svg width="${L}" height="${H}"><text x="6" y="26" font-size="17" font-weight="bold" font-family="Arial">${t(p.brand)}</text><text x="6" y="50" font-size="14" font-family="Arial">${(p.plays/1e6).toFixed(1)}M views</text><text x="6" y="72" font-size="14" font-family="Arial">save ${(p.saveRate*100).toFixed(1)}%</text><text x="6" y="94" font-size="13" font-family="Arial">${t(p.hookType)}</text>${(p.tags||[]).slice(0,4).map((g,i)=>`<text x="6" y="${124+i*20}" font-size="12" font-family="Arial">${i+1}: ${t(g.kind+' '+g.shot)}</text>`).join('')}</svg>`),left:0,top:r*H});
 for(const [i,f] of p.files.slice(0,4).entries()){try{comps.push({input:await sharp('G:/Projects/Tiktok_Hook_Finder/'+f).resize(W,H,{fit:'cover'}).jpeg().toBuffer(),left:L+i*W,top:r*H})}catch{}}
}
await sharp({create:{width:L+4*W,height:rows.length*H,channels:3,background:'#fff'}}).composite(comps).jpeg({quality:72}).toFile(OUT+'ugcf_saves_sheet.jpg');console.log('ok',rows.length);
