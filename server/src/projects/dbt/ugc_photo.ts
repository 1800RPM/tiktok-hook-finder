// UGC photo mode for Studio slideshow images (research/tiktok/ugc_image_framework/FRAMEWORK.md).
// Every image = 1 real ugcformats photo (framing, light, colour) + up to 2 persona kit images (identity)
// + a prompt built from the framework rules: intent "the photo she chose to post", 3:4, iPhone processing,
// a different edit per slide, face posed or unaware. Routes:
//   GET  /studio/ugc/refs              shot types, reference library (with hidden flag + use counts), persona kit
//   POST /studio/ugc/refs/hide         { id, hidden }  curate the library (studio/ugc_ref_curation.json)
//   GET  /studio/ugc/meta?itemId=      which reference / shot / edit each slide image used
//   POST /studio/ugc/generate          { itemId, slide, shot, scene, refId?, edit? }
//   GET  /studio/fw-media?path=        serve a reference or kit image from ugc_image_framework/
import path from 'path';
import { mkdir, readFile, writeFile, rename } from 'fs/promises';
import { generateNanoBanana } from './nano_banana';

type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; GEMINI_API_KEY?: string };

export const SHOTS: { id: string; name: string; person: boolean; kit: string[] }[] = [
    { id: 'S', name: 'Arm selfie', person: true, kit: ['selfie', 'close'] },
    { id: 'B', name: 'Mirror selfie', person: true, kit: ['mirror', 'selfie'] },
    { id: 'A', name: 'Friend took it', person: true, kit: ['candid', 'close'] },
    { id: 'F', name: 'Partner photo', person: true, kit: ['candid', 'close'] },
    { id: 'C', name: 'Room, wide', person: false, kit: ['pov'] },
    { id: 'D', name: 'Object close-up', person: false, kit: ['pov'] },
    { id: 'E', name: 'Flat lay from above', person: false, kit: ['pov'] },
    { id: 'G', name: 'Outdoor scene', person: false, kit: ['pov'] },
    { id: 'H', name: 'POV hands', person: false, kit: ['pov'] },
];
// A different edit per slide (FRAMEWORK.md "Vibe rules"): slide 1 plain, then rotate.
export const EDITS: Record<string, string> = {
    plain: 'Edit: none, a plain iPhone photo.',
    film: 'Edit: she put a strong warm film filter on it (like the Dazz cam app): faded blacks, clearly visible grain, a warm slightly green tint.',
    vibrant: 'Edit: the iPhone "Vibrant" photographic style: a little warmer, more contrast and saturation.',
};
const EDIT_ORDER = ['plain', 'film', 'vibrant'];

const fwDir = (d: Deps) => path.resolve(d.OUTLIER_DIR, '..', 'ugc_image_framework');
const studio = (d: Deps) => path.join(d.OUTLIER_DIR, 'studio');
const curationFile = (d: Deps) => path.join(studio(d), 'ugc_ref_curation.json');
const usesFile = (d: Deps) => path.join(studio(d), 'ugc_ref_uses.json');
const safeId = (s: any) => String(s || 'misc').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 60) || 'misc';
const metaFile = (d: Deps, itemId: string) => path.join(studio(d), 'images', safeId(itemId), 'ugc_meta.json');

const readJSON = async (p: string, fallback: any) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; } };
async function writeJSON(p: string, data: any) {
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p + '.tmp', JSON.stringify(data, null, 2) + '\n', 'utf8');
    await rename(p + '.tmp', p);
}
let lock: Promise<any> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> { const run = lock.then(fn); lock = run.catch(() => undefined); return run; }

async function loadRefs(d: Deps) {
    const refs: any[] = await readJSON(path.join(fwDir(d), 'ref_library', 'refs.json'), []);
    const hidden = new Set<string>((await readJSON(curationFile(d), { hidden: [] })).hidden || []);
    const uses: Record<string, number> = await readJSON(usesFile(d), {});
    return refs.map((r) => ({ ...r, hidden: hidden.has(r.id), uses: uses[r.id] || 0 }));
}
async function loadKit(d: Deps) {
    const kit = await readJSON(path.join(fwDir(d), 'persona_tess', 'kit.json'), null);
    if (!kit) throw Object.assign(new Error('Persona kit missing: ugc_image_framework/persona_tess/kit.json'), { status: 500 });
    return kit;
}

// Least-used visible reference of this shot type that no other slide of the post uses (the model copies poses).
export function pickRef(refs: any[], shot: string, taken: Set<string>) {
    const pool = refs.filter((r) => r.type === shot && !r.hidden);
    return pool.filter((r) => !taken.has(r.id)).sort((a, b) => a.uses - b.uses)[0] || pool.sort((a, b) => a.uses - b.uses)[0] || null;
}

export function buildPrompt(kit: any, shot: (typeof SHOTS)[number], ref: any, scene: string, edit: string, faceless = false) {
    if (faceless) return buildFacelessPrompt(shot, ref, scene, edit);
    const name = kit.name || 'Tess';
    const intent = shot.person
        ? `This is the photo ${name} chose to post out of twenty, because she looks good in it and it shows her style.`
        : `This is a photo from ${name}'s camera roll that she chose to post because it looks pretty and shows her day.`;
    const refs = shot.person
        ? `Image 1 is a real photo from a TikTok slideshow. Copy only how it was taken: camera angle and distance, crop, how flattering it is, brightness, colour and phone quality. Do not copy its person, pose, clothes, room, objects or text. Images 2 and 3 are ${name}: she must clearly be the same woman. Do not copy their places, clothes or props.`
        : `Image 1 is a real photo from a TikTok slideshow. Copy only how it was taken: camera angle and distance, crop, brightness, colour and phone quality. Do not copy its objects, room or text. Image 2 shows ${name}'s hands, nails, tattoo and phone: if her hands are in frame, they look like that. Do not copy its place or props.`;
    const how = [ref?.recipe?.camera, ref?.recipe?.framing].filter(Boolean).join(' ');
    const who = `${name}, ${kit.age || 25}: ${kit.identity}. Her look: shoulder-length ${kit.look}. Her marks, when in frame: ${kit.marks}.`;
    // Test 2026-12-11: without these two lines she wore the kit outfit and the reference's round mirror and dresser came back.
    const fresh = [
        shot.person ? 'Her clothes are new for this photo and fit the scene: never the leather jacket, red hoodie, puffer or striped top from images 2 and 3.' : '',
        `The place is new too: none of image 1's furniture, mirror shape, wall colour or objects appear.`,
    ].filter(Boolean).join(' ');
    const face = shot.person ? 'Her face either poses for the lens (a calm, confident stare, a soft pout, chin slightly down) or she does not notice the camera at all. Never acting out an emotion.' : '';
    const rules = 'One small real imperfection: a soft corner, a hazy lens or a slightly blurred hand. At most one detail faces the camera; everything else is half hidden, at an angle or out of focus. Any sign or label not named here is out of focus. No thin white tops. No fairy lights, no monstera, no iced coffee with lip gloss.';
    const phone = 'It looks exactly like a photo straight from an iPhone: the phone smoothed her skin a little, edges slightly over-sharpened, the brightest areas (lamps, windows, sky) blown out to white, the darkest areas a bit muddy. No studio light, no bokeh. No text, captions, stickers or watermark.';
    return [
        `Create a real photo from a young woman's camera roll, used as a TikTok slideshow photo.`,
        intent, refs, how ? `How image 1 was taken (camera only, ignore any objects it mentions): ${how}` : '', who,
        `The photo: ${scene}`, fresh, face, EDITS[edit] || EDITS.plain, rules, phone,
    ].filter(Boolean).join('\n');
}

// Faceless account (Studio system): no persona, no kit image, and no person in the photo at all.
function buildFacelessPrompt(shot: (typeof SHOTS)[number], ref: any, scene: string, edit: string) {
    const how = [ref?.recipe?.camera, ref?.recipe?.framing].filter(Boolean).join(' ');
    return [
        `Create a real photo from a young woman's camera roll, used as a TikTok slideshow photo. She chose to post it because it looks pretty and shows her day.`,
        `Image 1 is a real photo from a TikTok slideshow. Copy only how it was taken: camera angle and distance, crop, brightness, colour and phone quality. Do not copy its objects, room, people or text.`,
        how ? `How image 1 was taken (camera only, ignore any objects it mentions): ${how}` : '',
        `The photo: ${scene}`,
        `No person, face, body or hands anywhere in the photo.`,
        `The place is new: none of image 1's furniture, wall colour or objects appear.`,
        EDITS[edit] || EDITS.plain,
        'One small real imperfection: a soft corner, a hazy lens or a slightly tilted horizon. At most one detail faces the camera. Any sign or label not named here is out of focus. No fairy lights, no monstera, no iced coffee with lip gloss.',
        'It looks exactly like a photo straight from an iPhone: edges slightly over-sharpened, the brightest areas blown out to white, the darkest areas a bit muddy. No studio light, no bokeh. No text, captions, stickers or watermark.',
    ].filter(Boolean).join('\n');
}

const jpg = async (p: string) => ({ mimeType: 'image/jpeg', data: (await readFile(p)).toString('base64') });

export async function generateUgcPhoto(d: Deps, body: any) {
    const itemId = safeId(body?.itemId);
    const slide = Number(body?.slide);
    if (!Number.isFinite(slide)) throw Object.assign(new Error('slide is required'), { status: 400 });
    const faceless = body?.faceless === true;
    let shot = SHOTS.find((s) => s.id === body?.shot) || SHOTS[0];
    if (faceless && shot.person) shot = SHOTS.find((s) => s.id === 'D')!; // the faceless account never shows a person
    const scene = String(body?.scene || '').trim().slice(0, 1500);
    if (!scene) throw Object.assign(new Error('scene is required: what the photo shows'), { status: 400 });
    const edit = EDITS[body?.edit] ? body.edit : EDIT_ORDER[(slide - 1) % EDIT_ORDER.length];

    const [refs, kit, meta] = await Promise.all([loadRefs(d), loadKit(d), readJSON(metaFile(d, itemId), { slides: {} })]);
    const taken = new Set<string>(Object.entries(meta.slides || {}).filter(([n]) => Number(n) !== slide).map(([, m]: any) => m.refId));
    const ref = refs.find((r) => r.id === body?.refId && r.type === shot.id) || pickRef(refs, shot.id, taken);
    if (!ref) throw Object.assign(new Error(`No visible reference photo for shot type ${shot.id}`), { status: 400 });

    const kitFiles = faceless ? [] : shot.kit.map((k) => kit.refs?.[k]).filter(Boolean).slice(0, shot.person ? 2 : 1);
    const refImages = [await jpg(path.join(fwDir(d), ref.file)), ...(await Promise.all(kitFiles.map((f: string) => jpg(path.join(fwDir(d), 'persona_tess', f)))))];
    const prompt = buildPrompt(kit, shot, ref, scene, edit, faceless);
    const out = await generateNanoBanana(d, { itemId, slide, aspectRatio: '3:4', prompt, refImages });

    const info = { refId: ref.id, refFile: ref.file, refUrl: ref.url || null, shot: shot.id, edit, scene, file: out.file, at: new Date().toISOString() };
    await serial(async () => {
        const m = await readJSON(metaFile(d, itemId), { slides: {} });
        (m.slides ||= {})[slide] = info;
        await writeJSON(metaFile(d, itemId), m);
        const uses = await readJSON(usesFile(d), {});
        uses[ref.id] = (uses[ref.id] || 0) + 1;
        await writeJSON(usesFile(d), uses);
    });
    return { ...out, ...info, prompt };
}

const MIME: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

export async function handleUgcPhotoRoute(req: Request, cleanPath: string, method: string, url: URL, d: Deps & { corsHeaders?: Record<string, string> }): Promise<Response | null> {
    if (!cleanPath.startsWith('/studio/ugc/') && cleanPath !== '/studio/fw-media') return null;
    try {
        if (cleanPath === '/studio/ugc/refs' && method === 'GET') {
            const [refs, kit] = await Promise.all([loadRefs(d), loadKit(d)]);
            return d.sendJSON({
                shots: SHOTS.map(({ id, name, person }) => ({ id, name, person })), edits: EDIT_ORDER,
                refs: refs.map(({ id, type, file, source, url: u, author, saveRate, setting, light, overlay, hidden, uses, recipe }) => ({ id, type, file, source, url: u, author, saveRate, setting, light, overlay, hidden, uses, recipe })),
                kit: { name: kit.name, files: Object.values(kit.refs || {}).map((f) => `persona_tess/${f}`) },
            });
        }
        if (cleanPath === '/studio/ugc/refs/hide' && method === 'POST') {
            const b: any = await req.json().catch(() => ({}));
            const id = String(b?.id || '');
            if (!id) return d.sendJSON({ error: 'id is required' }, 400);
            const out = await serial(async () => {
                const c = await readJSON(curationFile(d), { hidden: [] });
                const set = new Set<string>(c.hidden || []);
                if (b.hidden === false) set.delete(id); else set.add(id);
                await writeJSON(curationFile(d), { hidden: [...set].sort() });
                return { id, hidden: set.has(id) };
            });
            return d.sendJSON(out);
        }
        if (cleanPath === '/studio/ugc/meta' && method === 'GET') {
            return d.sendJSON(await readJSON(metaFile(d, url.searchParams.get('itemId') || ''), { slides: {} }));
        }
        if (cleanPath === '/studio/ugc/generate' && method === 'POST') {
            return d.sendJSON(await generateUgcPhoto(d, await req.json().catch(() => ({}))));
        }
        if (cleanPath === '/studio/fw-media' && (method === 'GET' || method === 'HEAD')) {
            const root = fwDir(d);
            const abs = path.resolve(root, String(url.searchParams.get('path') || '').replace(/^[\\/]+/, ''));
            const rel = path.relative(root, abs);
            const type = MIME[path.extname(abs).toLowerCase()];
            if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || !type) return d.sendJSON({ error: 'not an image in ugc_image_framework' }, 403);
            const file = Bun.file(abs);
            if (!(await file.exists())) return d.sendJSON({ error: 'not found' }, 404);
            return new Response(file, { headers: { ...(d.corsHeaders || {}), 'Content-Type': type, 'Cache-Control': 'max-age=3600' } });
        }
        return null;
    } catch (e: any) {
        return d.sendJSON({ error: e?.message || String(e) }, e?.status || 500);
    }
}
