// Quiz tab: silent "bpd edition" quiz videos in the deadpan night look with our bunny pair.
// One angle per video (a partner or bestie quiz, or two truths and a lie); the server fixes the hook,
// the part number and the card labels, Claude writes the five questions, their answers, the bunnies'
// faces and an end line that calls back to the quiz. The template output/explainers/bpd-chat/src/quiz.mjs
// renders it with HyperFrames, one render at a time, the same way as the group chat.
import path from "path";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync, symlinkSync, rmSync } from "fs";
import { callClaude, parseJson, run } from "./groupchat";
import { storeZip } from "./shorts";

const SERVER_ROOT = path.resolve(import.meta.dir, "..", "..", "..");
const TEMPLATE = process.env.GROUPCHAT_TEMPLATE || path.resolve(SERVER_ROOT, "..", "output", "explainers", "bpd-chat");
export const QUIZ_OUT = path.resolve(SERVER_ROOT, "..", "output", "quiz", "app");
const QUIZ_LOG = path.join(QUIZ_OUT, "log.json");
const HYPERFRAMES = "hyperframes@0.9.2";

const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"];
const pickModel = (m?: string) => (MODELS.includes(m || "") ? m! : "claude-sonnet-5-5");

export const QUIZ_FACES = ["happy", "hearts", "side", "shock", "sleepy", "smug"] as const;
type Face = typeof QUIZ_FACES[number];

// What the server fixes per angle: hook, sub line (with the part number) and the card label.
export const QUIZ_ANGLES: Record<string, { label: string; hook: string; sub: (pt: number) => string; chip: (i: number) => string; lie?: boolean; who: string }> = {
    bf: { label: "Boyfriend quiz", hook: "can your boyfriend pass this bpd quiz?", sub: (pt) => `pt ${pt} · he needs 4/5`, chip: (i) => `bf quiz · ${i}/5`, who: "her boyfriend" },
    gf: { label: "Girlfriend quiz", hook: "can your girlfriend pass this bpd quiz?", sub: (pt) => `pt ${pt} · she needs 4/5`, chip: (i) => `gf quiz · ${i}/5`, who: "his or her girlfriend" },
    bestie: { label: "Bestie quiz", hook: "can your bestie pass this bpd quiz?", sub: (pt) => `pt ${pt} · they need 4/5`, chip: (i) => `bestie quiz · ${i}/5`, who: "her best friend" },
    truths: { label: "Two truths and a lie", hook: "two truths and a lie: bpd edition", sub: (pt) => `pt ${pt} · spot the lie`, chip: (i) => `round ${i}/5`, lie: true, who: "" },
};

export type QuizQuestion = { q: string; a: string[]; faces: [Face, Face]; lie?: number };
export type QuizScript = {
    angle: string; part: number; hook: string; sub: string; hookFaces: [Face, Face];
    questions: QuizQuestion[]; end: { line: string; faces: [Face, Face] }; caption: string; hashtags: string[];
};

type QuizLog = Record<string, { parts: number; questions: string[] }>;
function readLog(): QuizLog {
    try { return JSON.parse(readFileSync(QUIZ_LOG, "utf8")); } catch { return {}; }
}

const PROMPT = (angle: string) => {
    const a = QUIZ_ANGLES[angle];
    const truths = !!a.lie;
    return `You write a silent 25-35 second TikTok quiz video in the "bpd edition" series. Two deadpan bunnies (her with a coral ear clip, him with a slate beanie) stand under each card and react with a face. The viewer pauses, answers, and ${truths ? "comments their score" : `sends it to ${a.who} to answer like "1C 2B"`}. The sound is added in the TikTok app.

THE VIDEO (the hook card and card labels are fixed, you write the rest)
- Hook card: "${a.hook}"
${truths
    ? `- 5 rounds. Each round asks "which one is the lie?" with exactly 3 statements about BPD: two are true, one is a lie. The lie is a common stereotype or myth (manipulative, attention seeking, can't love, dangerous, can't get better, it's a choice). The truths are accurate, plain and kind (feeling things fast and strong, noticing small details, loyalty, DBT was made for BPD, many people get better). Never state anything as true that is not supported by research; keep truths soft ("often", "many", "can").
- Vary where the lie sits (index 0, 1 or 2), never the same index three times.`
    : `- 5 questions written by the person with BPD to ${a.who}, first person ("i say...", "when i go quiet..."). Each has 4 answers (A-D). One answer is the sweet right one, one is the deadpan funny one, the others are plausible. Do not mark a right answer.
- The person with BPD is self-aware and warm, never the punchline. The quiz tests how well ${a.who} knows and cares for her, never how much they "put up with" her.
- Good ground: what helps when emotions go 0 to 100, what "i'm fine" means, replaying a conversation, going quiet, what makes her feel safe, small rituals, comfort after a long day, how she shows love.`}
- End card: one line of at most 46 characters that calls back to a moment from THIS quiz and ends with DBT-Mind (for example "for the 0 to 100 days, there's DBT-Mind", "for the 3-hour replays: DBT-Mind"). Never "more skills", the quiz does not teach skills.

GUARDRAILS (they override any joke)
- No "bpd gf" trope jokes: no jealousy, phone checking, threats, tests of loyalty, "crazy", splitting on the partner, fear of being left. No hyperbole about feelings.
- Other people are never burdened by her. Feelings are real and understandable.
- Share test: someone with BPD would proudly send this to the person in it, and a stranger would leave with more respect.

VOICE
- Gen-z, lowercase, plain and specific, deadpan. No therapy-speak (validate, triggered, nervous system, healing, self-care, regulate), no em dashes, no emoji, at most 2 slang words in the whole quiz.
- Questions at most 60 characters. ${truths ? "Statements" : "Answers"} at most ${truths ? 44 : 32} characters.

FACES
Each card gives [her, him] one face each from: ${QUIZ_FACES.join(", ")} (happy = soft smile, hearts = closed eyes and blush, side = side-eye, shock = blank stare with a sweat drop, sleepy = half-lidded, smug = smirk). Faces react to the question: ${truths ? "side-eye or shock at the lie, hearts at the warm truths" : "her smug or side-eye at a test question, him shock when he is put on the spot, both hearts at the warm ones"}. Vary them from card to card; end on hearts or happy.

ALSO
- caption: lowercase, at most 110 characters, no hashtags, ${truths ? 'asks for their score, e.g. "how many did you get before the reveal?"' : `tells her to send it to ${a.who}, e.g. "send it to him and make him answer like 1C 2B"`}.
- hashtags: 5, without spaces: bpd, dbt and three that fit.

Return only JSON: {"hookFaces": [her, him], "questions": [${truths ? '{"a": ["...", "...", "..."], "lie": 0|1|2, "faces": [her, him]}' : '{"q": "...", "a": ["...", "...", "...", "..."], "faces": [her, him]}'}, x5], "end": {"line": "...", "faces": [her, him]}, "caption": "...", "hashtags": [...]}`;
};

const face = (v: any, fallback: Face): Face => (QUIZ_FACES.includes(v) ? v : fallback);
const faces = (v: any, f: [Face, Face]): [Face, Face] => (Array.isArray(v) ? [face(v[0], f[0]), face(v[1], f[1])] : f);
const clean = (v: any) => String(v ?? "").replace(/\s+/g, " ").trim();
const noDash = (s: string, at: string) => { if (/[—–]/.test(s)) throw new Error(`${at} uses a dash; use a full stop or a comma.`); return s; };

export function validateQuiz(value: any, angle: string, part: number): QuizScript {
    const a = QUIZ_ANGLES[angle];
    if (!a) throw new Error(`Unknown quiz angle "${angle}".`);
    if (!value || typeof value !== "object") throw new Error("Return a JSON object.");
    const list = Array.isArray(value.questions) ? value.questions : [];
    if (list.length !== 5) throw new Error(`Write exactly 5 ${a.lie ? "rounds" : "questions"} (got ${list.length}).`);
    const questions = list.map((x: any, i: number): QuizQuestion => {
        const at = `${a.lie ? "Round" : "Question"} ${i + 1}`;
        const answers = (Array.isArray(x?.a) ? x.a : []).map(clean).filter(Boolean);
        const need = a.lie ? 3 : 4, max = a.lie ? 48 : 36;
        if (answers.length !== need) throw new Error(`${at} needs exactly ${need} ${a.lie ? "statements" : "answers"}.`);
        answers.forEach((s: string, k: number) => {
            noDash(s, `${at} answer ${k + 1}`);
            if (s.length > max) throw new Error(`${at} answer ${k + 1} has ${s.length} characters; keep it under ${max - 3}.`);
        });
        const q = a.lie ? "which one is the lie?" : noDash(clean(x?.q), at);
        if (!q) throw new Error(`${at} has no question.`);
        if (q.length > 66) throw new Error(`${at} has ${q.length} characters; keep questions at most 60.`);
        const out: QuizQuestion = { q, a: answers, faces: faces(x?.faces, ["side", "shock"]) };
        if (a.lie) {
            const lie = Number(x?.lie);
            if (![0, 1, 2].includes(lie)) throw new Error(`${at} needs "lie": 0, 1 or 2.`);
            out.lie = lie;
        }
        return out;
    });
    const line = noDash(clean(value.end?.line), "The end line");
    if (!/DBT-Mind/.test(line)) throw new Error('The end line must name "DBT-Mind".');
    if (line.length > 52) throw new Error(`The end line has ${line.length} characters; keep it at most 46.`);
    if (/more skills/i.test(line)) throw new Error('The end line must call back to the quiz, not say "more skills".');
    const caption = clean(value.caption).slice(0, 140);
    const hashtags = (Array.isArray(value.hashtags) ? value.hashtags : [])
        .map((h: any) => String(h).replace(/^#/, "").replace(/\s+/g, "").toLowerCase()).filter(Boolean).slice(0, 6);
    return {
        angle, part, hook: a.hook, sub: a.sub(part), hookFaces: faces(value.hookFaces, ["side", "shock"]),
        questions, end: { line, faces: faces(value.end?.faces, ["hearts", "hearts"]) }, caption, hashtags,
    };
}

// Same schedule as src/quiz.mjs, so the length shown in the tab matches the render.
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const quizSeconds = (s: QuizScript) => Math.round(2.6 + 3.8 + s.questions.reduce((t, q) => t + Math.max(3.2, 0.6 + 0.25 * words(q.q) + 0.08 * words(q.a.join(" "))) + (q.lie != null ? 1.8 : 0), 0));

export async function generateQuiz(params: { angle?: string; notes?: string; model?: string; ANTHROPIC_API_KEY: string }): Promise<QuizScript & { seconds: number }> {
    const angle = QUIZ_ANGLES[params.angle || ""] ? params.angle! : ["bf", "gf", "bestie", "truths"][Math.floor(Math.random() * 4)];
    const log = readLog();
    const part = (log[angle]?.parts || 0) + 1;
    const recent = (log[angle]?.questions || []).slice(-40);
    const notes = clean(params.notes).slice(0, 1000);
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [{ role: "user", content: [
        `Write ${QUIZ_ANGLES[angle].label.toLowerCase()} part ${part}.`,
        notes ? `Direction: ${notes}` : "",
        recent.length ? `Earlier parts already used these, do not repeat or closely echo them:\n${recent.map((q) => `- ${q}`).join("\n")}` : "",
    ].filter(Boolean).join("\n\n") }];
    const system = PROMPT(angle);
    for (let attempt = 0; attempt < 3; attempt++) {
        const raw = await callClaude("Quiz · script", pickModel(params.model), system, messages, params.ANTHROPIC_API_KEY, attempt);
        try {
            const quiz = validateQuiz(parseJson(raw), angle, part);
            return { ...quiz, seconds: quizSeconds(quiz) };
        } catch (error) {
            if (attempt === 2) throw new Error(`Quiz failed three times. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: "assistant", content: raw }, { role: "user", content: `Fix this and return the whole JSON again: ${error instanceof Error ? error.message : String(error)}` });
        }
    }
    throw new Error("Quiz failed.");
}

// The template's quiz file: deadpan bunnies, the server's labels on every card.
function templateQuiz(s: QuizScript) {
    const a = QUIZ_ANGLES[s.angle];
    return {
        hook: s.hook, sub: s.sub, chip: a.chip(1), style: "deadpan", mascot: "bunny", hookFaces: s.hookFaces,
        questions: s.questions.map((q, i) => ({ chip: a.chip(i + 1), q: q.q, a: q.a, faces: q.faces, ...(q.lie != null ? { lie: q.lie } : {}) })),
        end: s.end, caption: s.caption, hashtags: s.hashtags,
    };
}

// ---- Rendering ----

type QuizJob = { id: string; title: string; dir: string; createdAt: string; status: "queued" | "rendering" | "done" | "failed"; progress: string; file?: string; seconds?: number; error?: string; caption: string; hashtags: string[] };
const jobs = new Map<string, QuizJob>();
let queue: Promise<void> = Promise.resolve();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "quiz";

async function renderJob(job: QuizJob) {
    job.status = "rendering";
    job.progress = "Building the quiz…";
    for (const f of ["hyperframes.json", "meta.json", "package.json"]) copyFileSync(path.join(TEMPLATE, f), path.join(job.dir, f));
    if (!existsSync(path.join(job.dir, "assets"))) symlinkSync(path.join(TEMPLATE, "assets"), path.join(job.dir, "assets"), "junction");
    const build = await run(["node", path.join(TEMPLATE, "src", "quiz.mjs"), path.join(job.dir, "quiz.json"), job.dir], TEMPLATE);
    if (build.code !== 0) throw new Error((build.err || build.log).trim().split("\n").slice(-3).join(" ").slice(0, 400));
    const secs = build.log.match(/([\d.]+)s/);
    job.seconds = secs ? Number(secs[1]) : undefined;
    job.progress = "Rendering frames…";
    const npx = process.platform === "win32" ? ["cmd", "/c", "npx"] : ["npx"];
    const render = await run([...npx, "--yes", HYPERFRAMES, "render", "-f", "30", "-q", "delivery", "--video-frame-format", "png", "-o", "quiz.mp4"], job.dir, (text) => {
        const pct = [...text.matchAll(/(\d{1,3})%/g)].pop();
        if (pct) job.progress = `Rendering frames… ${pct[1]}%`;
        else if (/encod/i.test(text)) job.progress = "Encoding the video…";
    });
    const file = path.join(job.dir, "quiz.mp4");
    if (render.code !== 0 || !existsSync(file)) throw new Error((render.err || render.log).trim().split("\n").slice(-4).join(" ").slice(0, 400) || `Renderer exited with ${render.code}.`);
    job.file = file;
    job.status = "done";
    job.progress = "Done";
}

export function startQuizRender(input: { quiz: any }): { id: string } {
    const q = input.quiz || {};
    const angle = String(q.angle || "");
    const quiz = validateQuiz(q, angle, Math.max(1, Math.floor(Number(q.part) || 1)));
    if (!existsSync(path.join(TEMPLATE, "src", "quiz.mjs"))) throw new Error(`Quiz template not found at ${TEMPLATE}. Set GROUPCHAT_TEMPLATE.`);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const title = `${QUIZ_ANGLES[angle].label} pt ${quiz.part}`;
    const id = `${stamp}-${slug(title)}`;
    const job: QuizJob = { id, title, dir: path.join(QUIZ_OUT, id), createdAt: new Date().toISOString(), status: "queued", progress: "Waiting for the renderer…", caption: quiz.caption, hashtags: quiz.hashtags };
    mkdirSync(job.dir, { recursive: true });
    writeFileSync(path.join(job.dir, "script.json"), JSON.stringify(quiz, null, 2));
    writeFileSync(path.join(job.dir, "quiz.json"), JSON.stringify(templateQuiz(quiz), null, 2));
    // a rendered part counts: the next quiz of this angle is the next part and avoids these questions
    const log = readLog();
    const entry = log[angle] || { parts: 0, questions: [] };
    entry.parts = Math.max(entry.parts, quiz.part);
    entry.questions = [...entry.questions, ...quiz.questions.map((x) => (QUIZ_ANGLES[angle].lie ? x.a.join(" / ") : x.q))].slice(-200);
    writeFileSync(QUIZ_LOG, JSON.stringify({ ...log, [angle]: entry }, null, 1));
    jobs.set(id, job);
    queue = queue.then(() => renderJob(job)).catch((e) => {
        job.status = "failed";
        job.error = e instanceof Error ? e.message : String(e);
    });
    return { id };
}

const hiddenMarker = (id: string) => path.join(QUIZ_OUT, path.basename(id), "hidden");

function jobFromDisk(id: string): QuizJob | null {
    const dir = path.join(QUIZ_OUT, path.basename(id));
    const scriptFile = path.join(dir, "script.json");
    if (!existsSync(scriptFile)) return null;
    const s = JSON.parse(readFileSync(scriptFile, "utf8"));
    const file = path.join(dir, "quiz.mp4");
    const done = existsSync(file);
    return {
        id: path.basename(id), title: `${QUIZ_ANGLES[s.angle]?.label || "Quiz"} pt ${s.part || 1}`, dir, createdAt: statSync(scriptFile).mtime.toISOString(),
        status: done ? "done" : "failed", progress: done ? "Done" : "", error: done ? undefined : "No video was rendered (the server restarted?).",
        file: done ? file : undefined, caption: s.caption || "", hashtags: s.hashtags || [],
    };
}

const publicJob = (job: QuizJob) => ({
    id: job.id, title: job.title, createdAt: job.createdAt, caption: job.caption, hashtags: job.hashtags,
    status: job.status, progress: job.progress, seconds: job.seconds, error: job.error, ready: !!job.file,
    hidden: existsSync(hiddenMarker(job.id)),
});

export function getQuizJob(id: string) {
    const job = jobs.get(id) || jobFromDisk(id);
    return job ? publicJob(job) : null;
}

export function quizVideoFile(id: string): string | null {
    const file = (jobs.get(id) || jobFromDisk(id))?.file;
    return file && existsSync(file) ? file : null;
}

export function setQuizHidden(id: string, hidden: boolean) {
    if (!getQuizJob(id)) return null;
    if (hidden) writeFileSync(hiddenMarker(id), "");
    else rmSync(hiddenMarker(id), { force: true });
    return getQuizJob(id);
}

export function quizExport(id: string): { name: string; data: Uint8Array } | null {
    const job = jobs.get(id) || jobFromDisk(id);
    if (!job?.file || !existsSync(job.file)) return null;
    const base = slug(job.title);
    const caption = [job.caption, (job.hashtags || []).map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
    return { name: `${base}.zip`, data: storeZip([{ name: `${base}.mp4`, data: readFileSync(job.file) }, { name: "caption.txt", data: new TextEncoder().encode(caption + "\n") }]) };
}

export function listQuizJobs(limit = 40) {
    if (!existsSync(QUIZ_OUT)) return [];
    return readdirSync(QUIZ_OUT)
        .filter((d) => existsSync(path.join(QUIZ_OUT, d, "script.json")))
        .sort().reverse().slice(0, limit)
        .map((d) => getQuizJob(d)).filter(Boolean);
}
