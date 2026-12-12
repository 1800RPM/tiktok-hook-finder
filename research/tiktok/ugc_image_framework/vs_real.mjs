// Usage: bun vs_real.mjs <out.jpg> ourPath|realPath|label ...
import sharp from 'sharp';
const [out,...pairs]=process.argv.slice(2);
const W=Number(process.env.W||300),H=Number(process.env.H||533),L=34;
const tile=async(p,label,real)=>{const img=await sharp(p).resize(W,H,{fit:'cover'}).toBuffer();
const svg=Buffer.from(`<svg width="${W}" height="${L}"><rect width="100%" height="100%" fill="${real?'#1f6f3f':'#111'}"/><text x="8" y="23" font-size="18" fill="#fff" font-family="Arial">${label}</text></svg>`);
return sharp({create:{width:W,height:H+L,channels:3,background:'#fff'}}).composite([{input:svg,top:0,left:0},{input:img,top:L,left:0}]).png().toBuffer();};
const comps=[];
for(let i=0;i<pairs.length;i++){const [o,r,l]=pairs[i].split('|');
comps.push({input:await tile(o,'OURS '+l,false),left:i*W,top:0});
comps.push({input:await tile(r,'REAL '+l,true),left:i*W,top:H+L});}
await sharp({create:{width:pairs.length*W,height:2*(H+L),channels:3,background:'#fff'}}).composite(comps).jpeg({quality:85}).toFile(out);
console.log('ok',out);
