// Reference-based vibe curation: uses user-approved "good" images as style
// anchors and checks every candidate in 02-skill / 03-cta / 04-closer against
// them. Anything that doesn't look like it came from the same camera roll
// (styled flat-lays, stock look, studio light, graphics, paintings, prop
// photography) is moved to a _review subfolder. 01-hook is untouched.
// Run: bun scripts/filter_images_vibe.ts

import { readFileSync, readdirSync, mkdirSync, renameSync, existsSync } from "fs";
import path from "path";

const OUT_ROOT = "G:\\Projects\\DBT-Mind Tiktok\\New Slideshow Format\\Assets\\Images";
const CHECK_FOLDERS = ["02-skill", "03-cta", "04-closer", "05-dusk"];
const CONCURRENCY = 4;

const REFERENCES = [
    path.join(OUT_ROOT, "03-cta", "film-photo-bed-sheets-morning-light-3377768467771962.jpg"),
    path.join(OUT_ROOT, "03-cta", "35mm-minimal-sky-film-grain-102668066512719881.jpg"),
    path.join(OUT_ROOT, "03-cta", "35mm-minimal-sky-film-grain-252834966578085148.jpg"),
    // anonymous-person anchor (back turned / walking away) so candid people shots
    // aren't falsely rejected just because the other references contain no people
    path.join(OUT_ROOT, "02-skill", "disposable-camera-girl-sunset-beach-back-151785449937969792.jpg")
];

function loadOpenAiKey(): string {
    if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
    for (const p of ["G:\\Projects\\Tiktok_Hook_Finder\\.env", "G:\\Projects\\Tiktok_Hook_Finder\\server\\.env"]) {
        if (!existsSync(p)) continue;
        const m = readFileSync(p, "utf8").match(/^OPENAI_API_KEY=["']?([^"'\r\n]+)/m);
        if (m) return m[1].trim();
    }
    throw new Error("OPENAI_API_KEY not found");
}

const OPENAI_KEY = loadOpenAiKey();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const REF_B64 = REFERENCES.map((p) => readFileSync(p).toString("base64"));

async function fitsVibe(filePath: string): Promise<boolean | null> {
    const b64 = readFileSync(filePath).toString("base64");
    const content: any[] = [
        { type: "text", text: "The first 3 images are REFERENCE photos from one person's real camera roll: grainy candid film photography, warm/dim natural light, quiet intimate everyday moments, big calm areas of negative space.\n\nThe LAST image is a CANDIDATE. Would it plausibly belong in the SAME camera roll / same aesthetic slideshow?\nREJECT if it is: a styled flat-lay with arranged props (coffee cups, notebooks, flowers, cameras as decoration), studio/stock photography, bright polished influencer content, interior-design photography, a painting/illustration/graphic, contains text or typography, or looks produced rather than taken.\nACCEPT if it looks candid, film-grain, naturally lit, and personal (people from behind/side, hands, rooms, skies, streets, horizons).\nAnswer JSON only: {\"fit\": true/false}" }
    ];
    for (const r of REF_B64) content.push({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${r}`, detail: "low" } });
    content.push({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${b64}`, detail: "low" } });

    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: { "Authorization": `Bearer ${OPENAI_KEY}`, "Content-Type": "application/json" },
                body: JSON.stringify({ model: "gpt-4o-mini", max_tokens: 20, messages: [{ role: "user", content }] })
            });
            if (!res.ok) {
                if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
                console.error(`  vision error ${res.status} for ${path.basename(filePath)}`);
                return null;
            }
            const data = await res.json() as any;
            const text = data.choices?.[0]?.message?.content || "";
            const m = text.match(/\{[^}]+\}/);
            if (!m) return null;
            return !!JSON.parse(m[0]).fit;
        } catch {
            await sleep(1500 * (attempt + 1));
        }
    }
    return null;
}

async function main() {
    const refNames = new Set(REFERENCES.map((p) => path.basename(p)));
    let kept = 0, review = 0, unsure = 0;

    for (const cat of CHECK_FOLDERS) {
        const dir = path.join(OUT_ROOT, cat);
        if (!existsSync(dir)) continue;
        const reviewDir = path.join(dir, "_review");
        const files = readdirSync(dir).filter((f) => f.endsWith(".jpg") && !refNames.has(f));
        console.log(`\n=== ${cat}: ${files.length} candidates ===`);

        let i = 0;
        const workers = Array.from({ length: CONCURRENCY }, async () => {
            while (i < files.length) {
                const f = files[i++];
                const fit = await fitsVibe(path.join(dir, f));
                if (fit === null) { unsure++; continue; }
                if (!fit) {
                    mkdirSync(reviewDir, { recursive: true });
                    renameSync(path.join(dir, f), path.join(reviewDir, f));
                    review++;
                    console.log(`  REVIEW ${f}`);
                } else {
                    kept++;
                }
            }
        });
        await Promise.all(workers);
    }
    console.log(`\nDone. on-vibe (kept): ${kept}, moved to _review: ${review}, unsure/skipped: ${unsure}`);

    // Rescue pass: re-evaluate _review folders with the current reference set
    // (anchors improve over time, so old rejects get a second chance).
    let rescued = 0;
    for (const cat of CHECK_FOLDERS) {
        const reviewDir = path.join(OUT_ROOT, cat, "_review");
        if (!existsSync(reviewDir)) continue;
        const files = readdirSync(reviewDir).filter((f) => f.endsWith(".jpg"));
        if (!files.length) continue;
        console.log(`\n=== rescue ${cat}/_review: ${files.length} candidates ===`);
        let i = 0;
        const workers = Array.from({ length: CONCURRENCY }, async () => {
            while (i < files.length) {
                const f = files[i++];
                const fit = await fitsVibe(path.join(reviewDir, f));
                if (fit) {
                    renameSync(path.join(reviewDir, f), path.join(OUT_ROOT, cat, f));
                    rescued++;
                    console.log(`  RESCUED ${f}`);
                }
            }
        });
        await Promise.all(workers);
    }
    console.log(`\nRescue done. rescued back into rotation: ${rescued}`);
}

main();
