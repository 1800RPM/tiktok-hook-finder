// Fills the shared pool of funny animal photos ("Meme Animals" in the image library) from Pinterest.
// 1. fetch:  bun scripts/fetch_meme_animals.ts fetch   -> candidates into <pool>/.raw (ScrapeCreators, 1 credit per query)
// 2. label:  bun scripts/fetch_meme_animals.ts label   -> Sonnet looks at every candidate: keep or not, what it shows, where text fits
//    (then look at the kept ones yourself and set "drop" in .raw/index.json on the bad ones)
// 3. faces:  bun scripts/fetch_meme_animals.ts faces   -> where the part nobody may cover sits in each kept photo
// 4. build:  bun scripts/fetch_meme_animals.ts build   -> the kept ones go into the pool, named after what they show
// A photo's file name is its description, then __f<top>-<bottom>-<centre x> of the face in percent of the photo, then
// the pin id: "orange-cat-driving-a-car__f12-48-55__12345678.jpg". client/congrats-slides.js crops and places the text
// by the f part. A photo added by hand only needs a telling name; without the f part the text goes to the bottom. sources.json says which pin each photo is from. The pool lives outside the repo and is never committed.
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'fs';
import path from 'path';

const POOL = path.join(process.env.IMAGE_LIBRARY_ROOT || 'G:/Projects/DBT-Mind Tiktok', 'Meme Animals');
const RAW = path.join(POOL, '.raw');
const INDEX = path.join(RAW, 'index.json');
const PER_QUERY = Number(process.env.PER_QUERY || 12);
const QUERIES = (process.env.QUERIES ? process.env.QUERIES.split('|') : `
cat wearing chef hat funny photo|cat wearing headphones funny|cat wearing sunglasses funny photo|cat wearing a tie office funny|cat on phone call funny photo|cat holding flowers funny|cat with bread on head|cat in blanket burrito|cat wrapped in towel after bath|cat in cardboard box funny photo|cat reading newspaper glasses|cat laptop working funny|cat stealing food caught|cat with crown birthday|cat hugging stuffed animal|cat side eye funny photo|cat screaming funny photo|cat sleeping weird position|cat in shopping cart|cat in backpack travel|cat looking out window rain|cat mirror selfie funny|cat wearing hoodie|two cats hugging photo|cats cuddling sleeping together|cat and dog best friends hugging
|dog wearing glasses reading funny|dog driving car funny photo|dog holding leash in mouth waiting|dog wrapped in blanket on couch|dog with flower in mouth|dog smiling funny close up photo|dog in rain coat funny|dog side eye funny|dog birthday hat cake|dog carrying big stick|golden retriever holding letter mail|dog wearing tie office|muddy dog funny|dog in bathtub towel on head
|raccoon eating grapes funny|raccoon holding snack hands|raccoon peeking window|two raccoons hugging|raccoon washing hands funny
|possum funny photo smiling|possum holding strawberry|baby possums on back
|duck wearing hat funny photo|duck with flower on head|ducklings walking in line|duck walking down street funny
|frog sitting on tiny chair|frog wearing hat funny photo|frog with tiny umbrella|frogs hugging stacked
|pigeon wearing hat funny|two pigeons sitting together window|pigeon with bread around neck
|capybara with orange on head|capybaras in bath|capybara with bird on head
|otters holding hands|otter holding toy|seal laughing funny photo|horse laughing teeth funny|goat smiling funny|goat standing on something funny|sheep staring at camera funny|cow close up funny face|alpaca funny hair photo|hamster eating big snack|hamster in tiny bed|guinea pig wearing hat|hedgehog in cup|bunny wrapped in towel|chicken wearing sweater|hen with chicks under wing|owl funny face staring|penguins huddle funny|penguin walking alone funny|squirrel eating nut funny close|parrot side eye funny|turtle with strawberry on head|snail on tiny mushroom photo|ferret in pocket
|rock with googly eyes|vegetable with googly eyes funny|toaster with googly eyes|stuffed animal seat belt car|teddy bear at table with food|plush toy sitting alone bench|potted plant with face googly eyes|two mugs with faces photo`).split('|').map((q) => q.trim()).filter(Boolean);

const readIndex = (): Record<string, any> => (existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {});
const saveIndex = (x: any) => writeFileSync(INDEX, JSON.stringify(x, null, 1));
const pool = async <T>(items: T[], n: number, run: (x: T, i: number) => Promise<void>) => { let next = 0; await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; await run(items[i]!, i); } })); };
// 8x8 average hash: the same photo pinned twice is kept once.
async function hash(buf: Buffer) { const px = await sharp(buf).greyscale().resize(8, 8, { fit: 'fill' }).raw().toBuffer(); const avg = px.reduce((a, b) => a + b, 0) / 64; return [...px].map((v) => (v > avg ? '1' : '0')).join(''); }
const distance = (a: string, b: string) => [...a].filter((c, i) => c !== b[i]).length;

async function fetchAll() {
    const key = process.env.SCRAPE_CREATORS_API_KEY; if (!key) throw new Error('SCRAPE_CREATORS_API_KEY is missing.');
    mkdirSync(RAW, { recursive: true });
    const index = readIndex(), hashes = Object.values(index).map((x: any) => x.hash);
    let credits: any = '?';
    await pool(QUERIES, 5, async (query) => {
        const url = new URL('https://api.scrapecreators.com/v1/pinterest/search'); url.searchParams.set('query', query); url.searchParams.set('trim', 'true');
        const res = await fetch(url, { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(60000) }).catch(() => null);
        if (!res?.ok) { console.error('search failed', res?.status, query); return; }
        const data = await res.json() as any; credits = data.credits_remaining ?? credits;
        let got = 0;
        for (const pin of data.pins || []) {
            if (got >= PER_QUERY) break;
            const o = pin?.images?.orig, w = Number(o?.width), h = Number(o?.height);
            if (!o?.url || pin.is_promoted || pin.videos || index[pin.id] || w < 640 || h / w < 0.95 || h / w > 1.9) continue;
            try {
                const img = await fetch(o.url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) }); if (!img.ok) continue;
                const buf = await sharp(Buffer.from(await img.arrayBuffer())).rotate().resize({ width: 1440, withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
                const hsh = await hash(buf); if (hashes.some((x) => distance(x, hsh) <= 4)) continue;
                hashes.push(hsh); writeFileSync(path.join(RAW, `${pin.id}.jpg`), buf);
                index[pin.id] = { query, hash: hsh, w, h, url: pin.url || `https://www.pinterest.com/pin/${pin.id}/` }; got++;
            } catch { /* next pin */ }
        }
        console.log(`${String(got).padStart(3)} ${query}`);
    });
    saveIndex(index); console.log(`${Object.keys(index).length} candidates, credits left ${credits}`);
}

const LABEL_PROMPT = `These are candidate photos for funny TikTok slides: one animal photo (or object with a face) fills the slide, white text goes on top. For EACH image, in order, return one object.
keep = true only if ALL hold: a real photo that looks like a phone snapshot or found meme photo (no drawing, no 3D render, no obvious AI image, no polished studio or stock shoot, no collage, no screenshot); no text, caption, watermark or logo in it; no person's face; one clear funny or sweet subject; sharp enough to fill a phone screen; nothing sad, sick, hurt, scared, caged, dead, and no weapons, alcohol, cigarettes or drugs.
shows: 4 to 9 lowercase words, what a viewer sees, naming the animal, what it does and the object it has ("orange cat driving a car", "raccoon holding a slice of pizza"). No opinions.
animal: one word (cat, dog, raccoon, object ...).
subject: how many animals: "one", "two", "group", "object".
fun: 1 to 10, how much a 19-year-old would laugh or go aww at the photo alone.
Return ONLY a JSON array, one object per image: [{"keep":true,"shows":"...","animal":"...","subject":"one","fun":7,"why":"only when keep is false, 3 words"}]`;

// Sonnet on batches of 8 photos; `take` stores one answer per photo.
async function ask(prompt: string, wanted: (x: any) => boolean, take: (x: any, answer: any) => void) {
    const key = process.env.ANTHROPIC_API_KEY; if (!key) throw new Error('ANTHROPIC_API_KEY is missing.');
    const index = readIndex(), todo = Object.keys(index).filter((id) => wanted(index[id])), chunks: string[][] = [];
    for (let i = 0; i < todo.length; i += 8) chunks.push(todo.slice(i, i + 8));
    let inTok = 0, outTok = 0;
    await pool(chunks, 5, async (ids, n) => {
        const content: any[] = [];
        for (const [i, id] of ids.entries()) content.push({ type: 'text', text: `Image ${i + 1}` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await sharp(path.join(RAW, `${id}.jpg`)).resize(512, 640, { fit: 'inside' }).jpeg({ quality: 80 }).toBuffer()).toString('base64') } });
        content.push({ type: 'text', text: prompt });
        for (let attempt = 0; attempt < 3; attempt++) {
            const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: AbortSignal.timeout(170000), headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
                body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 8000, output_config: { effort: 'low' }, messages: [{ role: 'user', content }] }) }).catch(() => null);
            if (!res?.ok) { console.error('batch', n, res?.status, (await res?.text())?.slice(0, 200)); await Bun.sleep(3000 * (attempt + 1)); continue; }
            const data = await res.json() as any; inTok += data.usage?.input_tokens || 0; outTok += data.usage?.output_tokens || 0;
            const text = (data.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
            try { const list = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1)); if (list.length !== ids.length) throw new Error('count'); ids.forEach((id, i) => take(index[id], list[i])); break; } catch { console.error('batch', n, 'bad answer'); }
        }
        saveIndex(index);
    });
    console.log(`${todo.length} photos asked; tokens in ${inTok}, out ${outTok}`);
}
const kept = (x: any) => Boolean(x.label?.keep) && !x.drop && x.label.fun >= Number(process.env.MIN_FUN || 6);
const FACE_PROMPT = `Text will be put on each of these photos. For EACH image, in order, give the box that must stay free: the face of the animal together with the funny thing that makes the photo (the hat, the flower in its mouth, the food in its hands). With several animals: the box around all their faces. When the animal is small in the photo: the whole animal.
Numbers are percent of the image height (top, bottom) or width (left, right), 0 at the top and left. Be tight and exact.
Return ONLY a JSON array: [{"top":12,"bottom":48,"left":30,"right":70}]`;

// When that box is most of the photo there is nowhere left for text, so these get a second, smaller box: the face alone.
const TIGHT_PROMPT = `For EACH image, in order, give the box from the top of the eyes to the bottom of the mouth or beak of the animal (or of the object's googly eyes and mouth). Without ears, hat, chin fur, body, paws or anything it holds. With several animals: the one in front. A face seen from behind or hidden: the head.
Numbers are percent of the image height (top, bottom) or width (left, right), 0 at the top and left. Be tight and exact.
Return ONLY a JSON array: [{"top":22,"bottom":41,"left":35,"right":62}]`;
const big = (x: any) => Boolean(x.face) && x.face.bottom - x.face.top > 56;
const isBox = (a: any) => [a?.top, a?.bottom, a?.left, a?.right].every(Number.isFinite) && a.bottom > a.top;

async function build() {
    const index = readIndex(), sourcesFile = path.join(POOL, 'sources.json');
    const sources = existsSync(sourcesFile) ? JSON.parse(readFileSync(sourcesFile, 'utf8')) : {};
    let n = 0;
    for (const [id, x] of Object.entries(index) as any) {
        if (!kept(x)) continue;
        const slug = String(x.label.shows).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
        // __f = what the text must never cover, __w = the wider box it should leave free when it can.
        const part = (key: string, a: any) => (a ? `__${key}${Math.round(a.top)}-${Math.round(a.bottom)}-${Math.round((a.left + a.right) / 2)}` : '');
        const tag = x.tight ? part('f', x.tight) + part('w', x.face) : part('f', x.face), end = `__${String(id).slice(-8)}.jpg`, name = `${slug}${tag}${end}`;
        for (const old of readdirSync(POOL)) if (old !== name && old.endsWith(end)) { rmSync(path.join(POOL, old)); delete sources[old]; }
        if (!existsSync(path.join(POOL, name))) { writeFileSync(path.join(POOL, name), readFileSync(path.join(RAW, `${id}.jpg`))); }
        sources[name] = { pin: x.url, animal: x.label.animal, subject: x.label.subject, face: x.face, fun: x.label.fun }; n++;
    }
    writeFileSync(sourcesFile, JSON.stringify(sources, null, 1)); console.log(`${n} photos in ${POOL}`);
}

const step = process.argv[2];
if (step === 'fetch') await fetchAll(); else if (step === 'label') await ask(LABEL_PROMPT, (x) => !x.label, (x, a) => { x.label = a; }); else if (step === 'faces') (await ask(FACE_PROMPT, (x) => kept(x) && !x.face, (x, a) => { if (isBox(a)) x.face = a; }), await ask(TIGHT_PROMPT, (x) => kept(x) && big(x) && !x.tight, (x, a) => { if (isBox(a)) x.tight = a; })); else if (step === 'build') await build(); else console.log('fetch | label | faces | build');
