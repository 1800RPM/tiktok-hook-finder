// Usage: bun overlay.mjs in.jpg out.jpg "text" [yFrac]
import sharp from 'sharp';
const [inp,out,text,yf='0.62']=process.argv.slice(2);
const FONT='G:/Projects/Tiktok_Hook_Finder/client/assets/font/TikTok_Sans/static/TikTokSans-Medium.ttf';
const base=sharp(inp).resize(1080,1440,{fit:'cover'});
const esc=text.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const t=await sharp({text:{text:`<span foreground="white">${esc}</span>`,font:'TikTok Sans Medium 46',fontfile:FONT,width:880,align:'centre',rgba:true,spacing:6}}).png().toBuffer();
const m=await sharp(t).metadata();
const sh=await sharp({text:{text:`<span foreground="black">${esc}</span>`,font:'TikTok Sans Medium 46',fontfile:FONT,width:880,align:'centre',rgba:true,spacing:6}}).blur(4).png().toBuffer();
const left=Math.round((1080-m.width)/2), top=Math.round(1440*Number(yf)-m.height/2);
await base.composite([{input:sh,left:left+1,top:top+2,blend:'over'},{input:sh,left,top,blend:'over'},{input:t,left,top}]).jpeg({quality:88}).toFile(out);
console.log('ok',out,m.width,m.height);
