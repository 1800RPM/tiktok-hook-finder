// Contact sheet: one row per cluster (top N by size), 4 example images each -> clusters_sheet.jpg
import fs from 'fs'; import sharp from 'sharp';
const R='G:/Projects/Tiktok_Hook_Finder/'; const OUT=R+'research/tiktok/ugc_image_framework/';
const pick=(process.argv[2]||'0,1,2,3,4,5,6,7,8,9,12,13').split(',').map(Number);
const cl=JSON.parse(fs.readFileSync(OUT+'clusters.json','utf8')).clusters;
const W=220,H=390,L=260; const rows=[];
for(const [r,k] of pick.entries()){const c=cl[k]; const label=Buffer.from(`<svg width="${L}" height="${H}"><text x="8" y="30" font-size="17" font-family="Arial" font-weight="bold">#${k} ${c.images} imgs, ${c.authors} accts</text>${c.key.split(' | ').map((t,i)=>`<text x="8" y="${60+i*24}" font-size="16" font-family="Arial">${t}</text>`).join('')}<text x="8" y="160" font-size="15" font-family="Arial">share ${(c.medShareRate*100).toFixed(2)}% save ${(c.medSaveRate*100).toFixed(2)}%</text><text x="8" y="185" font-size="14" font-family="Arial">${c.light[0]}</text><text x="8" y="207" font-size="14" font-family="Arial">tidy ${c.tidiness[0]}</text><text x="8" y="229" font-size="14" font-family="Arial">${c.mood[0]}</text></svg>`);
 const comps=[{input:label,left:0,top:r*H}];
 for(const [i,f] of c.examples.slice(0,4).entries()){try{comps.push({input:await sharp(R+f).resize(W,H,{fit:'cover'}).jpeg().toBuffer(),left:L+i*W,top:r*H})}catch{}}
 rows.push(...comps);}
await sharp({create:{width:L+4*W,height:pick.length*H,channels:3,background:'#fff'}}).composite(rows).jpeg({quality:75}).toFile(OUT+'clusters_sheet.jpg');
console.log('ok');
