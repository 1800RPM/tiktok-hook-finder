// Vision pass over downloaded slideshow backgrounds: rejects any image that
// visibly contains a man/boy (BPD niche skews heavily female, the narrator
// voice reads female). Moves rejects into an _rejected subfolder per category.
// Run: bun scripts/filter_images_gender.ts

import { readFileSync, readdirSync, mkdirSync, renameSync, existsSync } from "fs";
import path from "path";

const OUT_ROOT = "G:\\Projects\\DBT-Mind Tiktok\\New Slideshow Format\\Assets\\Images";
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

async function classify(filePath: string): Promise<{ male: boolean; female: boolean } | null> {
    const b64 = readFileSync(filePath).toString("base64");
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: { "Authorization": `Bearer ${OPENAI_KEY}`, "Content-Type": "application/json" },
                body: JSON.stringify({
                    model: "gpt-4o-mini",
                    max_tokens: 30,
                    messages: [{
                        role: "user",
                        content: [
                            { type: "text", text: "Does this photo visibly contain a man or boy? Does it visibly contain a woman or girl? Count anyone whose gender is reasonably apparent, including in groups. Answer JSON only: {\"male\": true/false, \"female\": true/false}" },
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
            const parsed = JSON.parse(m[0]);
            return { male: !!parsed.male, female: !!parsed.female };
        } catch {
            await sleep(1500 * (attempt + 1));
        }
    }
    return null;
}

async function main() {
    const categories = readdirSync(OUT_ROOT, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name !== "_rejected")
        .map((d) => d.name);

    let kept = 0, rejected = 0, unsure = 0;
    for (const cat of categories) {
        const dir = path.join(OUT_ROOT, cat);
        const rejectDir = path.join(dir, "_rejected");
        const files = readdirSync(dir).filter((f) => f.endsWith(".jpg"));
        console.log(`\n=== ${cat}: ${files.length} images ===`);

        let i = 0;
        const workers = Array.from({ length: CONCURRENCY }, async () => {
            while (i < files.length) {
                const f = files[i++];
                const verdict = await classify(path.join(dir, f));
                if (!verdict) { unsure++; continue; }
                if (verdict.male) {
                    mkdirSync(rejectDir, { recursive: true });
                    renameSync(path.join(dir, f), path.join(rejectDir, f));
                    rejected++;
                    console.log(`  REJECT ${f}`);
                } else {
                    kept++;
                }
            }
        });
        await Promise.all(workers);
    }
    console.log(`\nDone. kept: ${kept}, rejected (contains men): ${rejected}, unsure/skipped: ${unsure}`);
}

main();
