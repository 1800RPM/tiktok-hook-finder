// Photos for the "old look" of Weird hacks from my therapist (2026-12-16).
//
// The 580k and 297k posts of the old account @lifewithbpd479 had one photo per hack that showed the
// hack being done: a hand writing "AND" in a notebook, a phone next to a closed notebook, a hand
// scrolling screenshots (research/tiktok/weird_hack_2026-11/sheet_p01.jpg). The format as rebuilt on
// 2026-11-11 takes a mood photo from a folder and puts a dark layer over it. Measured 2026-12-16
// (research/tiktok/studio_content_audit/SLIDESHOW_AUDIT_2026-12-16.md): saves per view 0.7 percent
// on the new posts, 6.1 percent on the old ones. Whether the photos are the reason is what the
// test format "old look" is there to find out.
//
// One Nano Banana image per hack from the "scene" weird_hacks.ts writes. The result is copied into
// the image library, so the Batch tab treats it like any folder photo.
//   POST /generate-hack-photos { itemId, scenes: [{ scene, shot, slide }] } -> { photos: [{ set, name } | { error }], costUsd }
//
// No reference photo from the ugc_photo.ts library (first test, 2026-12-16): those are bright
// "aesthetic" photos taken from 60 cm to 1 m (shops, cafes, shelves), and with one as image 1 every
// hack photo came out as a view of a room (a whole sofa, a kitchen counter with a window). The old
// posts are dim close-ups from about 30 cm, so the camera is described in words instead.
import path from 'path';
import { mkdir, copyFile } from 'fs/promises';
import { generateNanoBanana } from './nano_banana';

type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; GEMINI_API_KEY?: string; IMAGE_LIBRARY_ROOT: string };

// Next to the hand-filled folders, not inside "Images" (whose subfolders are photo kinds a hack can ask for).
export const HACK_GEN_SET = 'Posts/Weird Hacks Slideshows/Images/Generated';
const SHOTS = ['hands', 'object', 'above'];

export function buildHackPhotoPrompt(scene: string, shot: string) {
    return [
        `Create a real photo from a young woman's camera roll, used as the background of one slide of a TikTok slideshow. She took it herself at home with her phone, in passing, while doing what it shows.`,
        `The photo: ${scene}`,
        shot === 'above'
            ? `A close-up from straight above, the phone about 30 cm over it.`
            : `A close-up, taken from about 30 cm with the phone's main camera, from where her own eyes are.`,
        `The one thing the scene is about fills most of the frame. Around it is only the surface it lies on. No view of the room: no furniture, no window, no walls, even where the scene names a room.`,
        // The text block of the slide sits a little above the middle (client/story-slides.js, old look).
        `White caption text is laid across the middle of the photo afterwards, from about a third to two thirds of its height. So the detail the photo is about (the handwriting, the dial, the screen, what her hand does) sits in the lower third of the frame, under that band. The band itself shows only calm surface or the empty part of the page: nothing small, nothing busy, no writing.`,
        shot === 'hands'
            ? `Her hands are a young woman's hands, caught in the middle of the movement. They are not posed and not turned toward the lens.`
            : `No hands are needed; if one is in the frame it rests at the edge.`,
        `No face anywhere in the photo.`,
        // CLAUDE.md of this project: text that belongs to the picture is written in the picture, never laid over it.
        `Writing in the photo: only the words the scene gives in quotation marks, written once, spelled exactly, large enough to read at a glance, in her own slightly uneven handwriting with a normal pen (printed only where the scene says so). Any other writing in the frame, such as book pages, labels or a phone screen, is too small, too blurred or too far off to read.`,
        `Light: only the one source the scene names, and it is weak. It is evening or a grey day, and the photo is a little underexposed, the way a phone photo taken indoors without flash is: muted colours, no pure white anywhere, the corners darker than the middle. The side away from the light falls into shadow. No second light and no glow without a source. Everything the scene names is still easy to make out.`,
        `A normal, tidy, lived-in home. Nothing dirty, nothing broken, no clutter.`,
        `One small real imperfection: a soft corner, a slightly tilted frame or a thing cut off by the edge. No fairy lights, no monstera, no candles arranged for the photo.`,
        `It looks exactly like a photo straight from an iPhone: edges slightly over-sharpened, the darkest areas a bit muddy, a little noise. No studio light, no bokeh. No captions, stickers, watermark or interface elements laid over the photo.`,
    ].join('\n');
}

export async function generateHackPhotos(d: Deps, body: any) {
    const itemId = String(body?.itemId || 'hack').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 60) || 'hack';
    const scenes = (Array.isArray(body?.scenes) ? body.scenes : []).slice(0, 6)
        .map((x: any, i: number) => ({ scene: String(x?.scene || '').trim().slice(0, 600), shot: SHOTS.includes(x?.shot) ? String(x.shot) : 'object', slide: Number.isFinite(Number(x?.slide)) ? Number(x.slide) : i + 2 }));
    if (!scenes.length || scenes.some((x: any) => !x.scene)) throw Object.assign(new Error('scenes is required: what each photo shows'), { status: 400 });

    const dir = path.join(d.IMAGE_LIBRARY_ROOT, HACK_GEN_SET);
    await mkdir(dir, { recursive: true });
    const stamp = Date.now();
    const photos = await Promise.all(scenes.map(async (job: any) => {
        try {
            const out = await generateNanoBanana(d, { itemId, slide: job.slide, aspectRatio: '2:3', prompt: buildHackPhotoPrompt(job.scene, job.shot) });
            const name = `${itemId}_${stamp}_s${job.slide}${path.extname(out.file)}`;
            await copyFile(path.join(d.OUTLIER_DIR, out.file), path.join(dir, name));
            return { set: HACK_GEN_SET, name, costUsd: out.costUsd };
        } catch (e: any) {
            return { error: String(e?.message || e).slice(0, 200) };
        }
    }));
    const costUsd = Math.round(photos.reduce((sum: number, p: any) => sum + (p.costUsd || 0), 0) * 10000) / 10000;
    console.log(`[Hack photos] ${itemId}: ${photos.filter((p: any) => p.name).length} of ${photos.length} made, $${costUsd}`);
    return { photos, costUsd };
}
