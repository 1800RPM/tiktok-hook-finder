// Quiz tab: silent "bpd edition" quiz videos on a spiral notebook page with two ballpoint doodles
// (the notebook look replaced the deadpan bunnies on 2026-11-06).
// One angle per video (a partner or bestie quiz, or two truths and a lie); the server fixes the hook,
// the part number and the card labels, Claude writes the five questions, their answers, the doodles'
// faces and an end line that calls back to the quiz. The template output/explainers/bpd-chat/src/quiz.mjs
// renders it with HyperFrames, one render at a time, the same way as the group chat.
import path from "path";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync, symlinkSync, rmSync } from "fs";
import { callClaude, parseJson, run } from "./groupchat";
import { storeZip } from "./shorts";
import { drawBag } from "../../common/draw_bag";

const SERVER_ROOT = path.resolve(import.meta.dir, "..", "..", "..");
const TEMPLATE = process.env.GROUPCHAT_TEMPLATE || path.resolve(SERVER_ROOT, "..", "output", "explainers", "bpd-chat");
export const QUIZ_OUT = path.resolve(SERVER_ROOT, "..", "output", "quiz", "app");
const QUIZ_LOG = path.join(QUIZ_OUT, "log.json");
const HYPERFRAMES = "hyperframes@0.9.2";

const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"];
const pickModel = (m?: string) => (MODELS.includes(m || "") ? m! : "claude-sonnet-5-5");

export const QUIZ_FACES = ["happy", "hearts", "side", "shock", "sleepy", "smug", "teary"] as const;
type Face = typeof QUIZ_FACES[number];

// What the server fixes per angle: hook, sub line (with the part number), card label and how many
// answers a card has. The formats are the ones that carry @lovelee_app's reach, rewritten as a bpd
// edition. The audience is mostly women, so every quiz is hers: she sends it to someone in her life
// (send) or answers it herself in the comments (comment). No girlfriend quiz.
type Angle = {
    label: string; hook: string; sub: (pt: number) => string; chip: (i: number) => string;
    n: 2 | 3 | 4; mode: "send" | "comment"; who: string; brief: string; caption: string;
    max: number; lie?: boolean; fixed?: string[];
};

// The 5 moments of a video come from these areas, one moment per area, each drawn from a no-repeat
// bag. A short list in the prompt alone made Claude pick "crying at an ad", "reread it 40 times" and
// "new hair" in almost every part (user feedback 2026-11-06: "always the same answers").
const MOMENTS: Record<string, string[]> = {
    "feelings at full volume": [
        "happy-crying at a friend's good news", "tearing up because a cashier was kind", "a dog video ruining her for 10 minutes",
        "one sunny morning fixing the whole week", "laughing so hard it turns into crying", "a song in a shop changing her whole mood",
        "crying at the end of a kids' movie", "a compliment from a stranger carrying her all day",
    ],
    "reading tone": [
        "a one-letter \"k\" in the group chat", "checking a voice note for its tone", "a short email from her boss",
        "replaying how she said bye at a party", "rereading her own sent text for an hour", "a friend's reply without an emoji",
        "\"can you call me later?\" with no context",
    ],
    "a favourite person": [
        "saving their voice notes for bad days", "knowing their coffee order by heart", "a playlist made only for them",
        "telling them every tiny thing that happened today", "their good morning text setting the day", "screenshotting their funny texts",
    ],
    "changing self": [
        "a new nail colour meaning a new personality", "rearranging the whole room at midnight", "deciding overnight to be a running girl",
        "a new signature scent after a hard week", "changing every app icon to a new aesthetic", "a whole new wardrobe colour after one sad day",
    ],
    "big impulses": [
        "signing up for pottery at 1am", "a train ticket for tomorrow morning", "dyeing her hair in the bathroom at night",
        "buying three journals for one new hobby", "adopting five plants in one shop visit", "planning a whole trip in one evening",
    ],
    "after big feelings": [
        "needing a dark room after a birthday party", "a silent car ride after a big day", "a nap after one phone call",
        "a weighted blanket after socialising", "a whole reset day after a hard talk", "lying on the floor after a long week",
    ],
    "DBT tools that help": [
        "holding an ice cube when it gets too much", "the 5-4-3-2-1 senses check", "naming the emotion out loud",
        "a walk outside when she wants to hide (opposite action)", "slow paced breathing", "checking the facts before she replies",
        "a pros and cons list for a big urge", "her self-soothe box", "fast stairs or jumping jacks to bring a feeling down",
    ],
    "love done big": [
        "remembering a friend's allergy at every dinner", "a four-page birthday letter", "a scrapbook of every ticket",
        "celebrating their small wins like a holiday", "a surprise care package when they're sick", "remembering the date they met",
    ],
};
const AREAS = Object.keys(MOMENTS);
const areaBag = drawBag(AREAS);
const momentBags = Object.fromEntries(AREAS.map((k) => [k, drawBag(MOMENTS[k]!)]));
// five different areas, each with its next unused moment
export function drawMoments(): string[] {
    const picked: string[] = [];
    while (picked.length < 5) picked.push(areaBag(AREAS.map((_, i) => i).filter((i) => !picked.includes(AREAS[i]!))));
    return picked.map((k) => `${momentBags[k]!()} (${k})`);
}
export const QUIZ_ANGLES: Record<string, Angle> = {
    pick: {
        label: "Boyfriend has to pick", hook: "your boyfriend has to pick: bpd edition", sub: (pt) => `pt ${pt} · no skipping`, chip: (i) => `he picks · ${i}/5`,
        n: 2, mode: "send", who: "her boyfriend", max: 30,
        brief: `5 cards, each a choice he has to make between two things that would both be lovely for her, written as "x or y?" (shape: "<the moment>: <option> or <option>?"). The question is at most 50 characters; the two answers repeat its two options in 1-4 words each. Both options are kind; the fun is that he has to pick.`,
        caption: `tells her to send it to him, e.g. "send it to him and make him pick. no skipping"`,
    },
    bf: {
        label: "Boyfriend quiz", hook: "can your boyfriend pass this bpd quiz?", sub: (pt) => `pt ${pt} · he needs 4/5`, chip: (i) => `bf quiz · ${i}/5`,
        n: 4, mode: "send", who: "her boyfriend", max: 36,
        brief: `5 questions she writes to her boyfriend, first person (shapes: "i say...", "when i..."). Each has 4 answers (A-D): one sweet right one, one deadpan funny one, two plausible. Do not mark a right answer.`,
        caption: `tells her to send it to him, e.g. "send it to him and make him answer like 1C 2B"`,
    },
    one: {
        label: "Only 1 person can answer", hook: "only 1 person in your life can answer this", sub: (pt) => `pt ${pt} · bpd edition`, chip: (i) => `only you · ${i}/5`,
        n: 4, mode: "send", who: "the one person who knows her best (partner, bestie, sister or mum)", max: 36,
        brief: `5 soft, specific questions only the person closest to her could answer ("what's the one thing that always calms me down?", "what song do i play when i need to feel like me again?"). Each has 4 answers (A-D), all believable and warm, one a little funny. Tender, not a test.`,
        caption: `tells her to send it to that one person, e.g. "send it to the one person who knows. answer like 1A 2C"`,
    },
    bestie: {
        label: "Bestie quiz", hook: "how well does your bestie know your bpd brain?", sub: (pt) => `pt ${pt} · she needs 4/5`, chip: (i) => `bestie quiz · ${i}/5`,
        n: 4, mode: "send", who: "her best friend", max: 36,
        brief: `5 questions she writes to her best friend about her day-to-day brain, friend-group funny (shape: "what do i do when <the moment>?"). Each has 4 answers (A-D): one right-feeling, one deadpan funny, two plausible.`,
        caption: `tells her to send it to her bestie, e.g. "send it to your bestie. she needs 4/5"`,
    },
    thisorthat: {
        label: "This or that", hook: "this or that: bpd edition", sub: (pt) => `pt ${pt} · no "both" allowed`, chip: (i) => `this or that · ${i}/5`,
        n: 2, mode: "comment", who: "", max: 30,
        brief: `5 cards, each "x or y?" between two real, relatable ways she handles a bpd moment from the BPD LIFE list (shape: "<option> or <option>?"). The question is at most 56 characters; the two answers repeat its options in 1-4 words each. Self-aware and funny, never self-mocking.`,
        caption: `asks for answers in the comments, e.g. "no 'both' allowed. comment yours like 1 this 2 that"`,
    },
    likely: {
        label: "Who's more likely", hook: "who's more likely: me or my bestie?", sub: (pt) => `pt ${pt} · bpd edition`, chip: (i) => `who's more likely · ${i}/5`,
        n: 2, mode: "comment", who: "", max: 30, fixed: ["me", "my bestie"],
        brief: `5 cards, each a question that starts "who's more likely to" and ends with a small, real, funny bpd moment from the BPD LIFE list (shape: "who's more likely to <the moment>?"). At most 60 characters. The answers are always "me" and "my bestie" (the server adds them; send them anyway).`,
        caption: `asks for answers in the comments, e.g. "comment yours like 1 me 2 her"`,
    },
    truths: {
        label: "Two truths and a lie", hook: "two truths and a lie: bpd edition", sub: (pt) => `pt ${pt} · spot the lie`, chip: (i) => `round ${i}/5`,
        n: 3, mode: "comment", who: "", max: 48, lie: true,
        brief: `5 rounds. Each round asks "which one is the lie?" with exactly 3 statements about BPD: two are true, one is a lie. The lie is a common stereotype or myth (manipulative, attention seeking, can't love, dangerous, can't get better, it's a choice). The truths are accurate, plain and kind (feeling things fast and strong, noticing small details, loyalty, DBT was made for BPD, many people get better). Never state anything as true that is not supported by research; keep truths soft ("often", "many", "can"). Vary where the lie sits (index 0, 1 or 2), never the same index three times.`,
        caption: `asks for their score, e.g. "how many did you get before the reveal?"`,
    },
};

export type QuizQuestion = { q: string; a: string[]; faces: [Face, Face]; lie?: number; hl?: string };
export type QuizScript = {
    angle: string; part: number; hook: string; sub: string; hookFaces: [Face, Face];
    questions: QuizQuestion[]; end: { line: string; faces: [Face, Face] }; caption: string; hashtags: string[];
};

type QuizLog = Record<string, { parts: number; questions: string[]; answers?: string[] }>;
function readLog(): QuizLog {
    try { return JSON.parse(readFileSync(QUIZ_LOG, "utf8")); } catch { return {}; }
}

const PROMPT = (angle: string) => {
    const a = QUIZ_ANGLES[angle];
    const truths = !!a.lie;
    const shape = truths ? '{"a": ["...", "...", "..."], "lie": 0|1|2, "faces": [her, them]}' : `{"q": "...", "hl": "...", "a": [${Array(a.n).fill('"..."').join(", ")}], "faces": [her, them]}`;
    const them = a.who.includes("boyfriend") ? "her boyfriend (a boy with a fringe)" : "her person (a girl with long hair and bangs)";
    return `You write a silent 25-35 second TikTok quiz video in the "bpd edition" series, for an audience of mostly women. The quiz is drawn on a spiral notebook page in blue ballpoint. Two doodles stand under each card and react with a face: her (a girl with a messy bun, the one posting) and ${them}. The viewer pauses and ${a.mode === "send" ? `sends it to ${a.who} to answer like "1A 2B"` : "answers in the comments"}. The sound is added in the TikTok app.

THE VIDEO (the hook card and card labels are fixed, you write the rest)
- Hook card: "${a.hook}"
- ${a.brief}
- BPD TEST: every question (and every answer set) is about living with bpd, so someone with bpd reads it and thinks "this is so me" in two seconds. A question that would fit any generic friend or couple quiz (humming to store music, buying gifts early, sunsets, falling asleep in movies) fails. 
- THE 5 MOMENTS: the user message gives the 5 moments for this video, one per card, in order. Build each card on its moment, in your own words. Do not swap in a moment from the BPD LIFE list or an earlier part.
- FRESH ANSWERS: the answers fit their exact moment and name concrete things (a place, an object, an action), not stock reactions. No answer repeats across the 5 cards, "hug" at most once in the whole quiz, and none of the answers listed as used before.
- She is self-aware and warm, never the punchline. A quiz someone else answers tests how well they know and care for her, never how much they "put up with" her.
- End card: one line of at most 46 characters that calls back to a moment from THIS quiz and ends with DBT-Mind (for example "for the 0 to 100 days, there's DBT-Mind", "for the 3-hour replays: DBT-Mind"). Never "more skills", the quiz does not teach skills.

BPD LIFE (background on the kind of moments, never copy these examples)
- feelings at full volume: crying at ads, songs or kind strangers, going from fine to sobbing and back in an hour, one good moment making the whole day
- reading tone: rereading a text 40 times, finding 3 hidden meanings in "ok.", replaying one conversation for days
- a favourite person: one person whose reply can make or break the day, planning the day around a text
- changing self: new hair, new aesthetic, new hobby or a whole new playlist personality after one hard day
- big impulses: 2am online carts, booking something on a whim, quitting a hobby the week after buying the gear
- after big feelings: needing a nap or a dark room after one social plan, a full reset after a hard talk
- DBT tools that help: ice water on the face, naming the emotion, checking the facts before replying, a "wise mind" pause, a coping playlist
- love done big: remembering tiny details about people, loving hard, over-the-top gifts and notes

GUARDRAILS (they override any joke)
- No "bpd gf" trope jokes: no jealousy, phone checking, threats, tests of loyalty, "crazy", splitting on the partner, fear of being left. No hyperbole about feelings.
- Other people are never burdened by her. Feelings are real and understandable.
- Share test: someone with BPD would proudly send this to the person in it, and a stranger would leave with more respect.

VOICE
- Gen-z, lowercase, plain and specific, deadpan. No therapy-speak (validate, triggered, nervous system, healing, self-care, regulate), no em dashes, no emoji, at most 2 slang words in the whole quiz.
- Questions at most 60 characters. ${truths ? "Statements" : "Answers"} at most ${a.max - 4} characters.

FACES
Each card gives [her, them] one face each from: ${QUIZ_FACES.join(", ")} (happy = soft smile, hearts = closed happy eyes and blush, side = side-eye, shock = blank stare with a sweat drop, sleepy = half-lidded, smug = smirk, teary = moved to tears, holding a tissue). Faces react to the card: ${truths ? "side-eye or shock at the lie, hearts at the warm truths" : "her smug or side-eye at a tricky one, them shock when put on the spot, teary when the card is about crying or being moved, both hearts at the warm ones"}. Vary them from card to card; end on hearts or happy.

ALSO
${truths ? "" : `- hl: one word copied exactly from the question that carries the joke (it gets a yellow highlighter stroke), e.g. "cry", "replay", "sunset".
`}- caption: lowercase, at most 110 characters, no hashtags, ${a.caption}.
- hashtags: 5, without spaces: bpd, dbt and three that fit.

Return only JSON: {"hookFaces": [her, him], "questions": [${shape}, x5], "end": {"line": "...", "faces": [her, him]}, "caption": "...", "hashtags": [...]}`;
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
        const answers = a.fixed ? [...a.fixed] : (Array.isArray(x?.a) ? x.a : []).map(clean).filter(Boolean);
        const need = a.n, max = a.max;
        if (answers.length !== need) throw new Error(`${at} needs exactly ${need} ${a.lie ? "statements" : "answers"}.`);
        answers.forEach((s: string, k: number) => {
            noDash(s, `${at} answer ${k + 1}`);
            if (s.length > max) throw new Error(`${at} answer ${k + 1} has ${s.length} characters; keep it under ${max - 3}.`);
        });
        const q = a.lie ? "which one is the lie?" : noDash(clean(x?.q), at);
        if (!q) throw new Error(`${at} has no question.`);
        if (q.length > 66) throw new Error(`${at} has ${q.length} characters; keep questions at most 60.`);
        if (a.fixed && !/^who'?s more likely to /i.test(q)) throw new Error(`${at} must start with "who's more likely to".`);
        const out: QuizQuestion = { q, a: answers, faces: faces(x?.faces, ["side", "shock"]) };
        // the highlighted word has to be in the question, otherwise there is just no highlight
        const hl = a.lie ? "lie" : clean(x?.hl).replace(/[^a-z0-9' -]/gi, "").slice(0, 24);
        if (hl && q.toLowerCase().includes(hl.toLowerCase())) out.hl = hl;
        if (a.lie) {
            const lie = Number(x?.lie);
            if (![0, 1, 2].includes(lie)) throw new Error(`${at} needs "lie": 0, 1 or 2.`);
            out.lie = lie;
        }
        return out;
    });
    if (!a.lie && !a.fixed) {
        const all = questions.flatMap((x: QuizQuestion) => x.a.map((s) => s.toLowerCase()));
        const dup = all.find((s: string, i: number) => all.indexOf(s) !== i);
        if (dup) throw new Error(`The answer "${dup}" appears twice; every card needs its own answers.`);
        if (all.filter((s: string) => /\bhug/.test(s)).length > 1) throw new Error('"hug" is in more than one answer; keep it to one card and make the others concrete.');
    }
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
    const angle = QUIZ_ANGLES[params.angle || ""] ? params.angle! : Object.keys(QUIZ_ANGLES)[Math.floor(Math.random() * Object.keys(QUIZ_ANGLES).length)];
    const log = readLog();
    const part = (log[angle]?.parts || 0) + 1;
    // this angle's last parts plus the newest of the others, so a batch of quizzes doesn't echo itself
    const recent = [...new Set([...(log[angle]?.questions || []).slice(-40), ...Object.entries(log).filter(([k]) => k !== angle).flatMap(([, v]) => v.questions.slice(-6))])];
    const usedAnswers = [...new Set(Object.values(log).flatMap((v) => (v.answers || []).slice(-40)))];
    const moments = drawMoments();
    const notes = clean(params.notes).slice(0, 1000);
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [{ role: "user", content: [
        `Write ${QUIZ_ANGLES[angle].label.toLowerCase()} part ${part}.`,
        `The 5 moments, one per card in this order:\n${moments.map((m, i) => `${i + 1}. ${m}`).join("\n")}`,
        notes ? `Direction: ${notes}` : "",
        usedAnswers.length && !QUIZ_ANGLES[angle].lie && !QUIZ_ANGLES[angle].fixed ? `Answers used before, do not reuse them: ${usedAnswers.join(", ")}` : "",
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

// The template's quiz file: the notebook look, the server's labels on every card. Her person on the
// right is a boy in the boyfriend angles and a girl otherwise.
function templateQuiz(s: QuizScript) {
    const a = QUIZ_ANGLES[s.angle];
    return {
        hook: s.hook, sub: s.sub, chip: a.chip(1), style: "notebook", partner: a.who.includes("boyfriend") ? "him" : "her", hookFaces: s.hookFaces,
        questions: s.questions.map((q, i) => ({ chip: a.chip(i + 1), q: q.q, a: q.a, faces: q.faces, ...(q.hl ? { hl: q.hl } : {}), ...(q.lie != null ? { lie: q.lie } : {}) })),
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
    const entry = log[angle] || { parts: 0, questions: [], answers: [] };
    entry.parts = Math.max(entry.parts, quiz.part);
    entry.questions = [...entry.questions, ...quiz.questions.map((x) => (QUIZ_ANGLES[angle].lie ? x.a.join(" / ") : x.q))].slice(-200);
    if (!QUIZ_ANGLES[angle].lie && !QUIZ_ANGLES[angle].fixed) entry.answers = [...(entry.answers || []), ...quiz.questions.flatMap((x) => x.a.map((s) => s.toLowerCase()))].slice(-120);
    writeFileSync(QUIZ_LOG, JSON.stringify({ ...log, [angle]: entry }, null, 1));
    jobs.set(id, job);
    queue = queue.then(() => renderJob(job)).catch((e) => {
        job.status = "failed";
        job.error = e instanceof Error ? e.message : String(e);
    });
    return { id };
}

// Renders a saved quiz again under the same id, e.g. after a server restart dropped the in-memory
// render queue. The quiz text comes from its folder, so nothing is written or counted again.
export function rerenderQuiz(id: string): { id: string } | null {
    const running = jobs.get(id);
    if (running && (running.status === "queued" || running.status === "rendering")) return { id };
    const disk = jobFromDisk(id);
    if (!disk || !existsSync(path.join(disk.dir, "quiz.json"))) return null;
    if (disk.status === "done") { jobs.set(disk.id, disk); return { id: disk.id }; }
    // rebuild the template file from the saved script, so a re-render gets the current look
    try {
        const script = JSON.parse(readFileSync(path.join(disk.dir, "script.json"), "utf8"));
        if (QUIZ_ANGLES[script.angle]) writeFileSync(path.join(disk.dir, "quiz.json"), JSON.stringify(templateQuiz(script), null, 2));
    } catch { /* keep the quiz.json that is there */ }
    const job: QuizJob = { ...disk, status: "queued", progress: "Waiting for the renderer…", error: undefined, file: undefined };
    jobs.set(job.id, job);
    queue = queue.then(() => renderJob(job)).catch((e) => {
        job.status = "failed";
        job.error = e instanceof Error ? e.message : String(e);
    });
    return { id: job.id };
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
