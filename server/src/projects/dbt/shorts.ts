// Shorts tab: painted, narrated BPD "feel seen" shorts made with the shorts-animator skill.
// Claude writes the script and picks one or more shots per line from the scene library
// (server/data/shorts/scenes.js); the skill's CLI narrates, paints and renders the MP4 locally.
// Every render makes up to two cuts of the same script: "voiced" (Kokoro voice, tender music)
// and "silent" (no voice, no music) so a TikTok sound can be added in the app for the A/B test.
import path from "path";
import os from "os";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync, rmSync } from "fs";
import { logClaudeUsage } from "../../claude_usage";

const SERVER_ROOT = path.resolve(import.meta.dir, "..", "..", "..");
const LIBRARY = path.join(SERVER_ROOT, "data", "shorts", "scenes.js");
export const SHORTS_THUMBS = path.join(SERVER_ROOT, "data", "shorts", "thumbs");
export const SHORTS_OUT = path.resolve(SERVER_ROOT, "..", "output", "shorts", "app");
const ANIMATOR = process.env.SHORTS_ANIMATOR || path.join(os.homedir(), ".claude", "skills", "shorts-animator", "scripts", "animate.mjs");

export const SHORTS_VOICES = ["af_bella", "af_heart", "af_nova", "af_sky", "bf_emma", "bf_isabella"];

// The look settled on for the first two shorts: soft watercolour, cream lowercase captions.
const LOOK = { base: "watercolor", bleed: 1, saturation: 1.05 };
const CAPTIONS = { style: "plain", case: "lower", size: 62, weight: 600, color: "#fff4e6", font: "\"Segoe UI\", \"Helvetica Neue\", Arial, sans-serif", y: 0.8, width: 0.72 };

// Topics from the share-ranked BPD research (tender narration out-shares skill tips).
export const SHORTS_TOPICS = [
    { id: "born-feeling", title: "Born feeling everything", angle: "a child who felt the whole world at full volume, in a house that couldn't hold it; not broken, born feeling everything" },
    { id: "tiny-frown", title: "The 10% frown in a 90% smile", angle: "noticing every tiny shift in someone's face; not paranoia, it's how she learned to stay safe" },
    { id: "just-tell-me", title: "\"Just tell me how you feel\"", angle: "feelings arrive faster than words; why she can't answer that question in the moment" },
    { id: "silence-goodbye", title: "Silence sounds like goodbye", angle: "a late reply feels like being left; then the message comes and everything was fine" },
    { id: "surround-sound", title: "I love in surround sound", angle: "not every big feeling is a problem; some hearts are just turned up loud" },
    { id: "person-stayed", title: "The person who stayed", angle: "the night she pushed them away and they stayed; a thank-you to send to your person" },
    { id: "first-pause", title: "The first time I paused", angle: "the moment before splitting where she breathed instead of reacting; a quiet win told as a story" },
    { id: "younger-self", title: "A letter to my younger self", angle: "you weren't too much, you were too much alone" },
    { id: "see-us-struggle", title: "The people we love see us struggle most", angle: "an apology and a thank-you in one, to the people who see the worst days" },
    { id: "getting-better", title: "Proof I'm getting better", angle: "small proofs: a fight that didn't end everything, a bad day that stayed one day" },
];

type SceneInfo = { mood: string; who: string; shows: string };
export type ShortLine = { say: string; scenes: string[] };
export type ShortScript = { title: string; lines: ShortLine[]; caption: string; hashtags: string[] };

let catalog: Record<string, SceneInfo> | null = null;
let catalogMtime = 0;
// The library is browser code (window.SCENES / window.SCENE_INFO). Running it with a stub
// window only defines functions, so the catalogue can be read without a browser.
export function sceneCatalog(): Record<string, SceneInfo> {
    const mtime = statSync(LIBRARY).mtimeMs;
    if (!catalog || mtime !== catalogMtime) {
        const w: any = {};
        new Function("window", readFileSync(LIBRARY, "utf8"))(w);
        catalog = w.SCENE_INFO;
        catalogMtime = mtime;
    }
    return catalog!;
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const AI_POETRY = /\b(tapestry|symphony|whispers?|whispered|echo(?:es|ed)?|embrace[sd]?|shattered|soul|ethereal|abyss|void|cosmos|galaxy|ocean of|in a world where|and that'?s okay)\b/i;

const SYSTEM_PROMPT = `You write the narration for a 30-40 second painted, narrated TikTok short for people with BPD. The video is soft watercolour, faceless figures, a storm that turns into sunrise. People should feel seen and send it to someone.

VOICE
You are 22, diagnosed with BPD a year ago, eight months into DBT. You say it like you'd say it to a friend at 1am, but every line has been rewritten until it is a picture. Poetic in what it shows, plain in the words it uses: a 12-year-old understands every word on first hearing. True before clever. End seen, not end funny.
- Banned: therapy-speak (validate, triggered, nervous system, healing journey, trauma response, boundaries, self-care, regulate), uplift clichés (you are enough, it gets better, your feelings are valid, you are not alone), rhetorical set-ups ("sound familiar?", "here's the thing"), explaining a line after it lands, em-dashes, emoji, hashtags in the script, naming DBT skills, any app or product.
- Banned AI-poetry words: tapestry, symphony, whisper(s), echo(es), dance, embrace, shattered, soul, ethereal, abyss, void, cosmos, galaxy, "ocean of", "in a world where", "and that's okay".
- Say "BPD" once or twice where it fits naturally, the way people with it talk about it (for example "my BPD brain heard goodbye"; find your own words, never reuse this one). Hook or turn are good spots. Never as a lecture or a definition. Other insider words (FP, splitting, quiet BPD) at most once.
- Never invent a quote from a real person.

CRAFT (from the most-shared narrated BPD videos and poems on TikTok)
0. Receipts come first. At least 3 lines are receipts: a specific, slightly embarrassing thing people with BPD actually do, so exact that viewers comment "why is this me" (reading the last message 40 times, checking if they're online, asking "are we okay?" twice in an hour, seeing the 10% frown in a 90% smile, saying "I'm fine" and meaning the opposite, rehearsing the goodbye before it happens). Literal and filmable, not a metaphor. The poetry carries the video; the receipts make people share it.
1. One central picture ties it together: an everyday thing or place (a porch light left on, a phone face down, a radio stuck on loud). Introduce it early and bring it back changed in the last line. At most 2 lines are figurative; every other line is plain, literal life. A viewer scrolling must get every line in 2 seconds without decoding it.
2. A refrain: one short opener repeated on 2 to 4 lines ("You didn't know...", "Every time...", "I was the kid who..."), each time with a new concrete detail. Break the pattern at the turn.
3. Show feelings as the body or a thing, never name them. Not "I felt anxious" but "my chest went quiet like a house before a storm". At most two feeling words (sad, scared, angry, lonely) in the whole script.
4. Small words, short beats. Contrast pairs work ("I loved hard. I feared harder."). Every line can be said in one breath. No rhyme scheme; one inner rhyme is fine.
5. Ordinary nouns over big ones: kitchen, car seat, unread text, hoodie, stairs, lamp. No moons, oceans, stars or flames unless the scene shows them.
6. The last line turns the picture: short, plain, no explanation, the line people screenshot.
Example of the register (do not copy): "I was the kid who heard the door before it slammed. / I was the kid who said sorry to the cat. / ... / Now I leave the hall light on. / For her. For me."

SHAPE
- 9 to 12 lines, 4 to 12 words each, 70 to 110 words in total. One idea per line. Each line reads aloud as a sentence or a clear part of one.
- Line 1 is a hook that makes line 2 necessary. A turn about two thirds in ("But...", "Now I know...", "And then..."). The last line is short (3-7 words) and lands without explanation.
- Before you answer, read it aloud in your head. Replace any word a 12-year-old would stop at, and any line that explains instead of shows.

SHOTS
Each line gets 1 to 3 shots from the scene catalogue, by name. A new picture every 2 seconds: lines over 7 words get 2 shots, lines over 11 words may get 3.
- The shot must match the words and the cast: "child" shots for childhood lines, "her+them" for a partner or friend, "her" alone for adult her, "nobody" for mood.
- Moods run in order: storm/night shots before the turn, dawn (or day) shots from the turn on. The last line uses a dawn shot.
- Use at least 12 different shots. Never the same shot on two lines in a row; any shot at most twice in the whole script.

ALSO
- title: 2 to 5 words, Title Case, the short's name.
- caption: the TikTok caption, lowercase, at most 120 characters, no hashtags, sounds like her (not a summary of the video).
- hashtags: 5, without spaces, e.g. bpd, borderlinepersonalitydisorder, bpdtiktok plus two that fit.

Return only JSON: {"title": "...", "lines": [{"say": "...", "scenes": ["shot-name"]}], "caption": "...", "hashtags": ["..."]}`;

export function validateShortScript(value: any): ShortScript {
    const cat = sceneCatalog();
    if (!value || typeof value !== "object") throw new Error("Return a JSON object.");
    const title = String(value.title || "").trim();
    if (!title || words(title) > 6) throw new Error("The title must be 1 to 6 words.");
    const lines = Array.isArray(value.lines) ? value.lines : [];
    if (lines.length < 6 || lines.length > 14) throw new Error(`Write 9 to 12 lines (got ${lines.length}).`);
    const out: ShortLine[] = [];
    const uses = new Map<string, number>();
    let total = 0;
    lines.forEach((ln: any, i: number) => {
        const say = String(ln?.say || "").replace(/\s+/g, " ").trim();
        const n = words(say);
        if (n < 2 || n > 16) throw new Error(`Line ${i + 1} has ${n} words; keep every line between 4 and 12 words.`);
        if (/[—–]/.test(say)) throw new Error(`Line ${i + 1} uses a dash; use a comma or a full stop.`);
        const cliche = say.match(AI_POETRY);
        if (cliche) throw new Error(`Line ${i + 1} uses "${cliche[0]}", a banned AI-poetry word; show a plain, concrete thing instead.`);
        total += n;
        const scenes = (Array.isArray(ln?.scenes) ? ln.scenes : [ln?.scenes]).map((s: any) => String(s || "").trim()).filter(Boolean);
        if (!scenes.length || scenes.length > 3) throw new Error(`Line ${i + 1} needs 1 to 3 shots.`);
        const unknown = scenes.filter((s: string) => !cat[s]);
        if (unknown.length) throw new Error(`Line ${i + 1} uses shots that are not in the catalogue: ${unknown.join(", ")}.`);
        const prev = out[i - 1]?.scenes || [];
        if (scenes.some((s: string) => prev.includes(s))) throw new Error(`Line ${i + 1} repeats a shot from line ${i}.`);
        scenes.forEach((s: string) => uses.set(s, (uses.get(s) || 0) + 1));
        out.push({ say, scenes });
    });
    if (total > 130) throw new Error(`The script has ${total} words; cut it to at most 110.`);
    // Plain words: long words are the first sign a line is reaching for "poetic" instead of showing something.
    const long = out.flatMap((ln) => ln.say.match(/[a-z]{11,}/gi) || []);
    if (long.length > 2) throw new Error(`Too many long words (${long.join(", ")}); keep at most 2 and say the rest in small words.`);
    const twice = [...uses].filter(([, c]) => c > 2).map(([s]) => s);
    if (twice.length) throw new Error(`Use each shot at most twice: ${twice.join(", ")}.`);
    if (uses.size < 8) throw new Error(`Use at least 8 different shots (got ${uses.size}).`);
    const caption = String(value.caption || "").trim().slice(0, 150);
    const hashtags = (Array.isArray(value.hashtags) ? value.hashtags : [])
        .map((h: any) => String(h).replace(/^#/, "").replace(/\s+/g, "").toLowerCase()).filter(Boolean).slice(0, 6);
    return { title, lines: out, caption, hashtags };
}

export async function generateShortScript(params: { topic?: string; notes?: string; model?: string; ANTHROPIC_API_KEY: string }): Promise<ShortScript> {
    const topic = SHORTS_TOPICS.find((t) => t.id === params.topic);
    const notes = String(params.notes || "").trim().slice(0, 1500);
    if (!topic && !notes) throw new Error("Pick a topic or describe one.");
    const model = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"].includes(params.model || "") ? params.model! : "claude-sonnet-5-5";
    const cat = sceneCatalog();
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [{ role: "user", content: JSON.stringify({
        task: "Write one short.",
        topic: topic ? `${topic.title}: ${topic.angle}` : notes,
        ...(topic && notes ? { direction: notes } : {}),
        sceneCatalogue: Object.entries(cat).map(([name, s]) => `${name} [${s.mood}, ${s.who}]: ${s.shows}`),
    }) }];
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST", signal: AbortSignal.timeout(150000),
            headers: { "x-api-key": params.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
            body: JSON.stringify({ model, max_tokens: 16000, system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }], messages }),
        });
        if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
        const data = await response.json() as any;
        logClaudeUsage("Shorts · script", data, attempt);
        const raw = (data.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
        try {
            let parsed: any;
            try { parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")); }
            catch { throw new Error("The response was not valid JSON. Return only the JSON object."); }
            return validateShortScript(parsed);
        } catch (error) {
            if (attempt === 2) throw new Error(`Script failed three times. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: "assistant", content: raw }, { role: "user", content: `Fix this and return the whole JSON again: ${error instanceof Error ? error.message : String(error)}` });
        }
    }
    throw new Error("Script failed.");
}

// ---- Rendering ----

type CutName = "voiced" | "silent";
type CutState = { status: "queued" | "rendering" | "done" | "failed"; progress: string; file?: string; seconds?: number; error?: string };
type ShortJob = { id: string; title: string; dir: string; createdAt: string; cuts: Partial<Record<CutName, CutState>>; caption: string; hashtags: string[] };

const jobs = new Map<string, ShortJob>();
// One render at a time: painting uses the whole GPU and two in parallel are slower than in a row.
let queue: Promise<void> = Promise.resolve();

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "short";
const MOVES = ["push", "drift", "pull", "push", "pan-left", "push", "rise", "pan-right"];

// short.json for one cut. Moves rotate; the turn (first dawn/day line) and the last line fade in.
function shortJson(script: ShortScript, cut: CutName, voice: string) {
    const cat = sceneCatalog();
    const turn = script.lines.findIndex((ln) => ["dawn", "day"].includes(cat[ln.scenes[0]]?.mood));
    const last = script.lines.length - 1;
    return {
        title: script.title,
        format: "9:16",
        look: LOOK,
        voice: cut === "voiced" ? { id: voice, speed: 0.88 } : "none",
        music: { mood: cut === "voiced" ? "tender" : "none" },
        captions: CAPTIONS,
        pause: 0.35,
        lines: script.lines.map((ln, i) => ({
            say: ln.say,
            scene: ln.scenes.length === 1 ? ln.scenes[0] : ln.scenes,
            move: i === last ? "pull" : MOVES[i % MOVES.length],
            ...(i === turn || i === last ? { transition: "fade" } : {}),
            ...(i === last ? { hold: 1.4 } : {}),
        })),
    };
}

async function renderCut(job: ShortJob, cut: CutName, voice: string, script: ShortScript) {
    const state = job.cuts[cut]!;
    const dir = path.join(job.dir, cut);
    mkdirSync(path.join(dir, "assets"), { recursive: true });
    writeFileSync(path.join(dir, "short.json"), JSON.stringify(shortJson(script, cut, voice), null, 2));
    copyFileSync(LIBRARY, path.join(dir, "scenes.js"));
    state.status = "rendering";
    state.progress = cut === "voiced" ? "Narrating…" : "Starting…";
    const proc = Bun.spawn(["node", ANIMATOR, "render", dir], { stdout: "pipe", stderr: "pipe" });
    let log = "";
    const decoder = new TextDecoder();
    for await (const chunk of proc.stdout as any) {
        const text = decoder.decode(chunk);
        log += text;
        const painting = [...text.matchAll(/painting (\d+)\/(\d+)/g)].pop();
        if (painting) state.progress = `Painting ${painting[1]} of ${painting[2]} drawings`;
        else if (/narrat/i.test(text)) state.progress = "Narrating…";
        else if (/painted/i.test(text)) state.progress = "Encoding the video…";
    }
    const code = await proc.exited;
    const err = await new Response(proc.stderr).text();
    const mp4 = readdirSync(dir).find((f) => f.endsWith(".mp4"));
    if (code !== 0 || !mp4) {
        state.status = "failed";
        state.error = (err || log).trim().split("\n").slice(-4).join(" ").slice(0, 400) || `Renderer exited with ${code}.`;
        return;
    }
    state.file = path.join(dir, mp4);
    const secs = log.match(/([\d.]+)s · \d+×\d+/);
    state.seconds = secs ? Number(secs[1]) : undefined;
    state.status = "done";
    state.progress = "Done";
}

export function startShortRender(input: { script: unknown; cuts?: unknown; voice?: unknown }): { id: string } {
    const script = validateShortScript(input.script);
    const cuts = (Array.isArray(input.cuts) ? input.cuts : ["voiced", "silent"]).filter((c): c is CutName => c === "voiced" || c === "silent");
    if (!cuts.length) throw new Error("Pick at least one cut.");
    const voice = SHORTS_VOICES.includes(String(input.voice)) ? String(input.voice) : "af_bella";
    if (!existsSync(ANIMATOR)) throw new Error(`shorts-animator not found at ${ANIMATOR}. Install the skill or set SHORTS_ANIMATOR.`);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const id = `${stamp}-${slug(script.title)}`;
    const job: ShortJob = { id, title: script.title, dir: path.join(SHORTS_OUT, id), createdAt: new Date().toISOString(), cuts: {}, caption: script.caption, hashtags: script.hashtags };
    mkdirSync(job.dir, { recursive: true });
    writeFileSync(path.join(job.dir, "script.json"), JSON.stringify({ ...script, voice, cuts }, null, 2));
    cuts.forEach((c) => (job.cuts[c] = { status: "queued", progress: "Waiting for the renderer…" }));
    jobs.set(id, job);
    for (const cut of cuts) {
        queue = queue.then(() => renderCut(job, cut, voice, script)).catch((e) => {
            const s = job.cuts[cut]!;
            s.status = "failed";
            s.error = e instanceof Error ? e.message : String(e);
        });
    }
    return { id };
}

// Hidden shorts keep their files; a "hidden" marker in the folder only takes them off the list.
const hiddenMarker = (id: string) => path.join(SHORTS_OUT, path.basename(id), "hidden");

const publicJob = (job: ShortJob) => ({
    id: job.id, title: job.title, createdAt: job.createdAt, caption: job.caption, hashtags: job.hashtags,
    hidden: existsSync(hiddenMarker(job.id)),
    cuts: Object.fromEntries(Object.entries(job.cuts).map(([name, c]) => [name, { status: c!.status, progress: c!.progress, seconds: c!.seconds, error: c!.error, ready: !!c!.file }])),
});

// Jobs from earlier server runs are read back from disk, so finished shorts survive a restart.
function jobFromDisk(id: string): ShortJob | null {
    const dir = path.join(SHORTS_OUT, path.basename(id));
    const scriptFile = path.join(dir, "script.json");
    if (!existsSync(scriptFile)) return null;
    const script = JSON.parse(readFileSync(scriptFile, "utf8"));
    const job: ShortJob = { id: path.basename(id), title: script.title, dir, createdAt: statSync(scriptFile).mtime.toISOString(), cuts: {}, caption: script.caption || "", hashtags: script.hashtags || [] };
    for (const cut of ["voiced", "silent"] as CutName[]) {
        const cdir = path.join(dir, cut);
        if (!existsSync(cdir)) continue;
        const mp4 = readdirSync(cdir).find((f) => f.endsWith(".mp4"));
        job.cuts[cut] = mp4 ? { status: "done", progress: "Done", file: path.join(cdir, mp4) } : { status: "failed", progress: "", error: "No video was rendered (the server restarted?)." };
    }
    return job;
}

export function getShortJob(id: string) {
    const job = jobs.get(id) || jobFromDisk(id);
    return job ? publicJob(job) : null;
}

export function shortVideoFile(id: string, cut: string): string | null {
    const job = jobs.get(id) || jobFromDisk(id);
    const file = job?.cuts[cut as CutName]?.file;
    return file && existsSync(file) ? file : null;
}

export function setShortHidden(id: string, hidden: boolean) {
    if (!getShortJob(id)) return null;
    if (hidden) writeFileSync(hiddenMarker(id), "");
    else rmSync(hiddenMarker(id), { force: true });
    return getShortJob(id);
}

// Export: a zip with the MP4(s) and caption.txt (caption, a blank line, then the hashtags),
// ready to post. Stored without compression: MP4s don't shrink and the writer stays tiny.
export function shortExport(id: string, cut?: string): { name: string; data: Uint8Array } | null {
    const job = jobs.get(id) || jobFromDisk(id);
    if (!job) return null;
    const base = slug(job.title);
    const files: Array<{ name: string; data: Uint8Array }> = [];
    for (const name of (cut ? [cut] : ["voiced", "silent"]) as CutName[]) {
        const file = job.cuts[name]?.file;
        if (file && existsSync(file)) files.push({ name: `${base}-${name}.mp4`, data: readFileSync(file) });
    }
    if (!files.length) return null;
    const caption = [job.caption, (job.hashtags || []).map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
    files.push({ name: "caption.txt", data: new TextEncoder().encode(caption + "\n") });
    return { name: `${base}${cut ? `-${cut}` : ""}.zip`, data: storeZip(files) };
}

export function storeZip(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
    const parts: Uint8Array[] = [], central: Uint8Array[] = [];
    let offset = 0;
    for (const f of files) {
        const name = new TextEncoder().encode(f.name), crc = Bun.hash.crc32(f.data) >>> 0, size = f.data.length;
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
        local.setUint16(12, 0x5821, true); // a fixed date (2024-01-01); the zip doesn't need real times
        local.setUint32(14, crc, true); local.setUint32(18, size, true); local.setUint32(22, size, true); local.setUint16(26, name.length, true);
        const entry = new DataView(new ArrayBuffer(46));
        entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(8, 0x0800, true);
        entry.setUint16(14, 0x5821, true);
        entry.setUint32(16, crc, true); entry.setUint32(20, size, true); entry.setUint32(24, size, true); entry.setUint16(28, name.length, true);
        entry.setUint32(42, offset, true);
        parts.push(new Uint8Array(local.buffer), name, f.data);
        central.push(new Uint8Array(entry.buffer), name);
        offset += 30 + name.length + size;
    }
    const centralSize = central.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
    const out = new Uint8Array(offset + centralSize + 22);
    let at = 0;
    for (const p of [...parts, ...central, new Uint8Array(end.buffer)]) { out.set(p, at); at += p.length; }
    return out;
}

export function listShortJobs(limit = 40) {
    if (!existsSync(SHORTS_OUT)) return [];
    return readdirSync(SHORTS_OUT)
        .filter((d) => existsSync(path.join(SHORTS_OUT, d, "script.json")))
        .sort().reverse().slice(0, limit)
        .map((d) => getShortJob(d)).filter(Boolean);
}
