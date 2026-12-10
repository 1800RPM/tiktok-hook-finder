// Re-sorts slideshow backgrounds by face visibility: slides 2-X must be
// unidentifiable (hands, back of head, walking away) so the viewer believes
// it's the same person from the hook. Any image with a clearly visible face
// in 02-skill / 03-cta / 04-closer is moved into 01-hook (face pool).
// Run: bun scripts/filter_images_faces.ts

import { readFileSync, readdirSync, mkdirSync, renameSync, existsSync } from "fs";
import path from "path";

const OUT_ROOT = "G:\\Projects\\DBT-Mind Tiktok\\New Slideshow Format\\Assets\\Images";
const FACE_POOL = "01-hook";
const CHECK_FOLDERS = ["02-skill", "03-cta", "04-closer", "05-dusk"];
const CONCURRENCY = 5;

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

async function hasVisibleFace(filePath: string): Promise<boolean | null> {
    const b64 = readFileSync(filePath).toString("base64");
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: { "Authorization": `Bearer ${OPENAI_KEY}`, "Content-Type": "application/json" },
                body: JSON.stringify({
                    model: "gpt-4o-mini",
                    max_tokens: 20,
                    messages: [{
                        role: "user",
                        content: [
                            { type: "text", text: "Is any person's FACE clearly visible and recognizable in this photo? (Back of head, silhouette, blurred motion, hands-only, or far-away unrecognizable people do NOT count.) Answer JSON only: {\"face\": true/false}" },
                            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${b64}`, detail: "low" } }
                        ]
                    }]
                })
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
            return !!JSON.parse(m[0]).face;
        } catch {
            await sleep(1500 * (attempt + 1));
        }
    }
    return null;
}

async function main() {
    const hookDir = path.join(OUT_ROOT, FACE_POOL);
    mkdirSync(hookDir, { recursive: true });

    let moved = 0, kept = 0, unsure = 0;
    for (const cat of CHECK_FOLDERS) {
        const dir = path.join(OUT_ROOT, cat);
        if (!existsSync(dir)) continue;
        const files = readdirSync(dir).filter((f) => f.endsWith(".jpg"));
        console.log(`\n=== ${cat}: ${files.length} images ===`);

        let i = 0;
        const workers = Array.from({ length: CONCURRENCY }, async () => {
            while (i < files.length) {
                const f = files[i++];
                const face = await hasVisibleFace(path.join(dir, f));
                if (face === null) { unsure++; continue; }
                if (face) {
                    renameSync(path.join(dir, f), path.join(hookDir, f));
                    moved++;
                    console.log(`  FACE -> hook pool: ${f}`);
                } else {
                    kept++;
                }
            }
        });
        await Promise.all(workers);
    }
    console.log(`\nDone. anonymous (kept): ${kept}, faces moved to ${FACE_POOL}: ${moved}, unsure/skipped: ${unsure}`);
}

main();
