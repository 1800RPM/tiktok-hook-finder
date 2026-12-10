// Fetches Pinterest background images for the aesthetic slideshow format via
// scrapecreators.com, filters for portrait non-promoted pins, converts to JPG.
// Run: bun scripts/fetch_pinterest_images.ts [maxPerQuery]

import sharp from "sharp";
import { mkdirSync, writeFileSync, existsSync } from "fs";
import path from "path";

const API_KEY = process.env.SCRAPECREATORS_KEY || "";
const OUT_ROOT = "G:\\Projects\\DBT-Mind Tiktok\\New Slideshow Format\\Assets\\Images";
const MAX_PER_QUERY = parseInt(process.argv[2] || "15", 10);
const PAGES_PER_QUERY = 3;

const QUERIES: Record<string, string[]> = {
    "01-hook": [
        "disposable camera selfie flash mirror girl",
        "film photo girl candid night flash friends",
        "35mm portrait woman direct flash"
    ],
    "02-skill": [
        "grainy film photo golden hour girl back turned",
        "dim warm evening film photography candid girl",
        "35mm film everyday moment girl walking street",
        "film photo sunset silhouette girl moody",
        "candid 35mm girl laughing motion blur",
        "film photography girl window light grainy",
        "film photo girl city evening 35mm",
        "candid film photography girls night out flash",
        "35mm girl sitting floor bedroom film",
        "film photo rain window girl moody",
        "disposable camera girl sunset beach back"
    ],
    "03-cta": [
        "grainy film photo bedroom golden hour light",
        "dim warm bed sheets film photography moody",
        "35mm morning light window film grain room",
        "film photo rumpled sheets dark room",
        "disposable camera photo blurry warm indoor"
    ],
    "04-closer": [
        "film grain horizon dusk field moody",
        "35mm ocean dusk film photography grainy",
        "grainy film sunset sky clouds warm",
        "film photo golden hour landscape quiet"
    ],
    "05-dusk": [
        "sunset horizon trees silhouette film photo",
        "dusk sky orange clouds 35mm photography",
        "evening ocean sunset film grain",
        "city skyline dusk film photography",
        "field golden hour dark moody film",
        "sunset rooftop silhouette film photo",
        "dusk street lights evening 35mm",
        "beach sunset dark sand film photography",
        "purple orange dusk sky film grain",
        "sunset through window evening light"
    ]
};

if (!API_KEY) {
    console.error("Set SCRAPECREATORS_KEY env var");
    process.exit(1);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function searchPins(query: string): Promise<any[]> {
    const pins: any[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < PAGES_PER_QUERY; page++) {
        const url = new URL("https://api.scrapecreators.com/v1/pinterest/search");
        url.searchParams.set("query", query);
        url.searchParams.set("trim", "true");
        if (cursor) url.searchParams.set("cursor", cursor);
        const res = await fetch(url, { headers: { "x-api-key": API_KEY } });
        if (!res.ok) {
            console.error(`  search failed (${res.status}) for "${query}" page ${page + 1}`);
            break;
        }
        const data = await res.json() as any;
        const batch = Array.isArray(data.pins) ? data.pins : [];
        pins.push(...batch);
        cursor = typeof data.cursor === "string" && data.cursor ? data.cursor : null;
        console.log(`  "${query}" page ${page + 1}: ${batch.length} pins (credits left: ${data.credits_remaining ?? "?"})`);
        if (!cursor || batch.length === 0) break;
        await sleep(400);
    }
    return pins;
}

function pickImage(pin: any): { url: string; width: number; height: number } | null {
    if (pin?.is_promoted) return null;
    if (pin?.videos) return null;
    const orig = pin?.images?.orig;
    if (!orig?.url) return null;
    const w = Number(orig.width) || 0;
    const h = Number(orig.height) || 0;
    // portrait only (TikTok 9:16 canvas), decent resolution
    if (w < 600 || h <= w) return null;
    return { url: orig.url, width: w, height: h };
}

async function downloadAndConvert(imgUrl: string, outPath: string): Promise<boolean> {
    try {
        const res = await fetch(imgUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
        if (!res.ok) return false;
        const buf = Buffer.from(await res.arrayBuffer());
        const jpg = await sharp(buf).jpeg({ quality: 90 }).toBuffer();
        writeFileSync(outPath, jpg);
        return true;
    } catch {
        return false;
    }
}

async function main() {
    let totalSaved = 0;
    for (const [folder, queries] of Object.entries(QUERIES)) {
        const dir = path.join(OUT_ROOT, folder);
        mkdirSync(dir, { recursive: true });
        const sources: Record<string, string> = existsSync(path.join(dir, "sources.json"))
            ? JSON.parse(require("fs").readFileSync(path.join(dir, "sources.json"), "utf8"))
            : {};

        console.log(`\n=== ${folder} ===`);
        for (const query of queries) {
            const pins = await searchPins(query);
            const slug = query.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
            let saved = 0;
            for (const pin of pins) {
                if (saved >= MAX_PER_QUERY) break;
                const img = pickImage(pin);
                if (!img) continue;
                const name = `${slug}-${pin.id}.jpg`;
                const outPath = path.join(dir, name);
                if (existsSync(outPath)) { saved++; continue; }
                const ok = await downloadAndConvert(img.url, outPath);
                if (ok) {
                    sources[name] = pin.url || `https://www.pinterest.com/pin/${pin.id}/`;
                    saved++;
                    totalSaved++;
                    await sleep(250);
                }
            }
            console.log(`  -> saved ${saved} from "${query}"`);
        }
        writeFileSync(path.join(dir, "sources.json"), JSON.stringify(sources, null, 2));
    }
    console.log(`\nDone. ${totalSaved} new images saved to ${OUT_ROOT}`);
}

main();
