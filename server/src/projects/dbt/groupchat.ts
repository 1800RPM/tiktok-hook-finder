// Group chat tab: silent "BPD group chat" videos. Brain parts (meme cats) chat about an ordinary
// moment until a DBT skill, or for BPD topics a strength, joins and turns it; a DBT-Mind App Store
// card closes the video. Claude writes one topic (the user's share-safe topic prompt, random BPD or
// DBT) and then the chat; the HyperFrames template in output/explainers/bpd-chat renders it.
import path from "path";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync, symlinkSync, rmSync } from "fs";
import { logClaudeUsage } from "../../claude_usage";
import { storeZip } from "./shorts";

const SERVER_ROOT = path.resolve(import.meta.dir, "..", "..", "..");
const TEMPLATE = process.env.GROUPCHAT_TEMPLATE || path.resolve(SERVER_ROOT, "..", "output", "explainers", "bpd-chat");
export const GROUPCHAT_OUT = path.resolve(SERVER_ROOT, "..", "output", "groupchat", "app");
const TOPIC_LOG = path.join(GROUPCHAT_OUT, "topics.json");
const HYPERFRAMES = "hyperframes@0.9.2";

const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"];
const pickModel = (m?: string) => (MODELS.includes(m || "") ? m! : "claude-sonnet-5-5");

// Cat reaction clips in the template (cropped webm with alpha). The bubble size keeps each clip's shape.
export const CHAT_CLIPS: Record<string, { w: number; h: number; shows: string }> = {
    phone_scream: { w: 430, h: 620, shows: "cat screaming at a phone it holds; panic, outrage" },
    baffled: { w: 340, h: 570, shows: "cat staring wide-eyed, mouth open; shock, cringe, disbelief" },
    bed: { w: 520, h: 450, shows: "cat asleep on a pillow; tired, wants bed, rest" },
    chill: { w: 400, h: 520, shows: "cat lounging, totally relaxed; calm again, relief" },
    content: { w: 320, h: 550, shows: "orange cat sitting, soft little smile; present, content" },
    kitten: { w: 400, h: 470, shows: "tiny kitten standing, paws up; small win, cute joy" },
    dancing: { w: 400, h: 520, shows: "cat dancing; celebration, it worked" },
    outside: { w: 420, h: 450, shows: "kitten bouncing on the spot; excited, out and about" },
    typing: { w: 440, h: 362, shows: "cat typing at an old computer; googling, working, writing" },
    knife: { w: 320, h: 512, shows: "black cat calmly holding a knife; deadpan, cooking, focused" },
};
const BASE_AVATARS = ["loading.png", "ginger.png", "chill.png", "sadcat.png"];
const JOIN_AVATARS = ["glasses.png", "sunglasses.png"];

export type ChatMessage =
    | { from: string; text: string; react?: "haha" | "heart" | "bang" }
    | { from: string; media: string; w: number; h: number; caption?: string }
    | { from: string; card: { title: string; line: string } }
    | { from: string; unsent: number }
    | { system: string; join?: string };
export type ChatScript = {
    topic: string; kind: "bpd" | "dbt"; clock: string;
    members: Record<string, { name: string; avatar: string; joins?: boolean }>;
    messages: ChatMessage[]; caption: string; hashtags: string[];
};

export async function callClaude(label: string, model: string, system: string, messages: Array<{ role: "user" | "assistant"; content: string }>, key: string, attempt: number) {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", signal: AbortSignal.timeout(150000),
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: 16000, system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages }),
    });
    if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
    const data = await response.json() as any;
    logClaudeUsage(label, data, attempt);
    return (data.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
}

export const parseJson = (raw: string) => {
    try { return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")); }
    catch { throw new Error("The response was not valid JSON. Return only the JSON object."); }
};

// ---- Topic ----

// The user's topic prompt, cut down from a list of 20 to one topic of a given kind.
const TOPIC_PROMPT = `Generate one TikTok video topic about BPD or DBT. The topic is also the on-screen hook.
Format rules:

* The topic must include "BPD" or "DBT"
* Written the way a friend would say it out loud, not the way a therapist would write it
* No call to action, no "tag someone", no "nobody warns you about", no "things nobody talks about"
* No em dashes

Topic scope:
The topic must be about ordinary daily life, not symptoms, diagnoses, or crises. Think mornings, texting, cooking, leaving the house, going to bed, being at work, being with friends, weekends, errands, hobbies. Placing a symptom in a daily setting does not count as a daily life topic. The moment itself must be the topic, not a symptom wearing a daily life costume.
Stigma guardrails, these override everything else:

* The person with BPD is never the punchline. No humor that depends on the viewer seeing their reaction as excessive, irrational, or dramatic.
* No exaggeration or hyperbole about emotional reactions ("the whole friendship is over", "like they moved abroad"). Exaggeration reads as mockery to outsiders.
* Never make BPD the subject of the sentence ("your BPD brain does X", "BPD when..."). The person is the subject. BPD is context.
* Do not build topics around the classic stereotypes: fear of being left, clinginess, identity shifting, impulsive spending, idealizing or devaluing people, reading too much into texts. Even framed as relatable, these confirm what outsiders already believe.
* Partners, friends, coworkers, and family must never be shown as the ones burdened, managing, or putting up with the person with BPD.
* Feelings are shown as real and understandable, not as malfunctions.
* Lean into what's true and rarely shown: depth of care, noticing small details, strong loyalty, big joy over small good things, creativity, sensitivity to atmosphere, the effort that goes into ordinary days, and quiet competence.

DBT topics:

* Skills are shown as something the person chooses and is good at, not as damage control for being "too much".
* Situations that call for a skill should come from life itself (a long day, a loud supermarket, a hard Monday), not from other people's normal behavior.
* Skills should feel genuinely useful, not like gimmicky life hacks.
* Name one real DBT skill (for example TIPP, PLEASE, opposite action, self-soothe, radical acceptance, cope ahead, accumulate positives, build mastery, wise mind, check the facts, STOP, mindfulness, ACCEPTS, half smile, willing hands).

Share test, apply before answering:

1. Would someone with BPD feel proud, not embarrassed, to send this to their partner, friend, or family?
2. If a person without BPD sent it to someone with BPD, would it land as understanding, not as a jab?
3. Would a stranger without BPD come away with more respect, not less?
If any answer is no, pick another topic.

Optimize for shares:
The share message should feel like "this is how I'd like you to see me" or "you get it", never "sorry, this is me".

Output: only JSON, {"topic": "..."}. Nothing else.`;

function readTopicLog(): string[] {
    try { return JSON.parse(readFileSync(TOPIC_LOG, "utf8")); } catch { return []; }
}

export async function generateChatTopic(params: { kind?: string; model?: string; ANTHROPIC_API_KEY: string }): Promise<{ topic: string; kind: "bpd" | "dbt" }> {
    const kind = params.kind === "bpd" || params.kind === "dbt" ? params.kind : (Math.random() < 0.5 ? "bpd" : "dbt");
    const recent = readTopicLog().slice(-40);
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [{ role: "user", content: [
        kind === "dbt" ? "Write one topic framed around a DBT skill in a daily situation." : "Write one topic framed around BPD daily life (no DBT skill).",
        recent.length ? `Do not repeat or closely echo these earlier topics:\n${recent.map((t) => `- ${t}`).join("\n")}` : "",
    ].filter(Boolean).join("\n\n") }];
    for (let attempt = 0; attempt < 3; attempt++) {
        const raw = await callClaude("Group chat · topic", pickModel(params.model), TOPIC_PROMPT, messages, params.ANTHROPIC_API_KEY, attempt);
        try {
            const topic = String(parseJson(raw)?.topic || "").replace(/\s+/g, " ").trim();
            if (!topic) throw new Error("Return {\"topic\": \"...\"} with one topic.");
            if (/[—–]/.test(topic)) throw new Error("The topic uses a dash; rewrite it without one.");
            if (!new RegExp(kind === "dbt" ? "\\bDBT\\b" : "\\bBPD\\b").test(topic)) throw new Error(`The topic must contain "${kind.toUpperCase()}".`);
            mkdirSync(GROUPCHAT_OUT, { recursive: true });
            writeFileSync(TOPIC_LOG, JSON.stringify([...readTopicLog(), topic].slice(-200), null, 1));
            return { topic, kind };
        } catch (error) {
            if (attempt === 2) throw new Error(`Topic failed three times. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: "assistant", content: raw }, { role: "user", content: `Fix this and return the JSON again: ${error instanceof Error ? error.message : String(error)}` });
        }
    }
    throw new Error("Topic failed.");
}

// ---- Script ----

// Same reading-speed schedule as the template (src/chat.mjs), so the length check matches the render.
function chatSeconds(messages: ChatMessage[]): number {
    let t = 0.35;
    messages.forEach((m: any, i) => {
        const len = (m.text || m.card?.line || m.caption || "").length;
        if (m.system) t += 1.0;
        else if (m.unsent) t += m.unsent + 1.1;
        else if (m.from === "me" && i === 0) t = 0.9 + len * 0.03;
        else if (m.from === "me") { const d = Math.min(1.5, Math.max(0.45, len / 26)); t += d + 0.38 + len * 0.027; }
        else t += (m.media || m.appcard ? 0.5 : Math.min(0.85, 0.45 + len * 0.008)) + (m.appcard ? 3.4 : m.media ? 1.7 : m.card ? 2.4 : 0.34 + len * 0.034);
    });
    return t + 1.6;
}

// The closing four messages are fixed: DBT-Mind joins and shows its App Store card.
const CTA_SECONDS = 1.0 + (0.45 + 39 * 0.008 + 0.34 + 39 * 0.034) + (0.5 + 3.4) + 1.0;
function withCta(script: ChatScript) {
    const members = { ...script.members, app: { name: "DBT-Mind", avatar: "dbtmind.png", joins: true } };
    const line = script.kind === "dbt" ? "find more skills like this on DBT-Mind" : "more for days like this on DBT-Mind";
    const messages = [...script.messages, { system: "DBT-Mind joined the chat", join: "app" }, { from: "app", text: line }, { from: "app", appcard: true }, { system: "free on the app store" }];
    return { topic: script.topic, group: "BPD group chat", clock: script.clock, members, messages };
}

function example(file: string) {
    const t = JSON.parse(readFileSync(path.join(TEMPLATE, "src", "topics", file), "utf8"));
    const members = Object.fromEntries(Object.entries(t.members).filter(([k]) => k !== "app"));
    const cut = t.messages.findIndex((m: any) => m.join === "app");
    const messages = t.messages.slice(0, cut).map((m: any) => (m.media ? { from: m.from, media: m.media, ...(m.caption ? { caption: m.caption } : {}) } : m));
    return JSON.stringify({ topic: t.topic, kind: "dbt", clock: t.clock, members, messages });
}

const SCRIPT_PROMPT = () => `You write the messages for a silent 55-70 second TikTok video called "BPD group chat": an iPhone group chat where the parts of one person's mind are cats texting each other about an ordinary moment of their day. The viewer reads along; the sound is added in the TikTok app.

CAST
- "me": the person, writes in blue bubbles, lowercase. The first message is from "me" and is the hook: a plain, specific moment from the topic that reads on its own in 2 seconds (it is already on screen in frame 0).
- Base members (pick 3): logic brain (loading.png, dry and practical), alarm (ginger.png, writes in CAPS, loud but caring), body (chill.png, reports tiredness, tension, warmth, hunger), mood (sadcat.png, low and honest). Keys: logic, alarm, body, mood.
- One member joins halfway ("joins": true, avatar glasses.png or sunglasses.png):
  - DBT topic: the DBT skill itself, named as the skill ("opposite action", "PLEASE", "self-soothe").
  - BPD topic: the strength the topic is about, as a part of her ("noticing", "big heart", "the loyal part", "creative brain"). It shows what this strength does and why it is worth having. Never a skill fixing a flaw.
- Do not add DBT-Mind; the app's closing card is appended after your messages.

STORY
1. Hook from "me", then the parts react to the moment (4-8 messages). Humor comes from the situation and the parts' banter: logic brain's dry facts, body's literal reports, a deadpan reply. One "unsent" from a base member right before the join is a good beat.
2. {"system": "<name> joined the chat", "join": "<key>"}, then the joiner says hi and gets to it.
3. One card: {"from": "<joiner>", "card": {"title": "the <name> skill" (or "<name>" for a strength), "line": "<cause> → <effect>"}}, 3-8 words a side.
4. The skill or strength in concrete steps, as texts, 2-5 messages. DBT content must be accurate to the real skill (its letters or steps, what you actually do). One message says why it works in plain words.
5. A payoff: something small and real changes (the parts calm down, the moment gets nicer, a small win). Optional time jump as a system line ("two days later"). End on a short funny or warm line from a base member.

GUARDRAILS (they override any joke)
- The person is never the punchline. Alarm can be loud, but the joke never asks the viewer to find her reaction excessive or dramatic. No hyperbole about feelings (no "it's so over", "move to another country", "the whole day is ruined").
- No classic BPD stereotypes: fear of being left, clinginess, identity shifting, impulsive spending, idealizing or devaluing people, reading too much into texts.
- Other people are never burdened by her or putting up with her. Feelings are real and understandable, not malfunctions.
- She chooses the skill and is good at it. Lean into depth of care, noticing small details, loyalty, big joy over small good things, creativity, quiet competence.
- Share test: someone with BPD would proudly send this to their partner or family, and a stranger would leave with more respect.

VOICE
- Real gen-z group chat: lowercase, short, specific nouns, no punctuation pile-ups. At most 3 slang words in the whole chat. No therapy-speak (validate, triggered, nervous system, healing journey, self-care, regulate), no uplift clichés, no em dashes, no emoji.
- Every text is at most 80 characters. Most are 15-50.

MESSAGE TYPES (only these)
- {"from": key, "text": "..."} optionally with "react": "haha" | "heart" | "bang" (a tapback; 2-4 in the whole chat, never two in a row)
- {"from": key, "media": clip, "caption": "1-3 words, optional"}: a cat reaction clip, 1-3 in the chat, never two in a row. Clips: ${Object.entries(CHAT_CLIPS).map(([k, c]) => `${k} (${c.shows})`).join("; ")}.
- {"from": key, "card": {...}}: exactly one, from the joiner.
- {"from": base key, "unsent": 1.8}: shows "<name> unsent a message"; at most one.
- {"system": "..."} for the join and an optional time jump.

LENGTH
18-26 messages before the app card. The video runs on reading speed; aim for 50-62 seconds of your messages.

ALSO
- clock: the phone's time that fits the moment, like "8:41".
- caption: the TikTok caption, lowercase, at most 120 characters, no hashtags, sounds like her.
- hashtags: 5, without spaces: bpd, dbt and three that fit.

EXAMPLE (DBT topic, format only, do not copy its jokes)
${example("radical-acceptance-train.json")}

Return only JSON: {"topic": "...", "kind": "bpd" | "dbt", "clock": "...", "members": {...}, "messages": [...], "caption": "...", "hashtags": [...]}`;

export function validateChatScript(value: any): ChatScript {
    if (!value || typeof value !== "object") throw new Error("Return a JSON object.");
    const topic = String(value.topic || "").trim().slice(0, 200);
    const kind = value.kind === "bpd" ? "bpd" : "dbt";
    const clock = /^\d{1,2}:\d{2}$/.test(String(value.clock || "")) ? String(value.clock) : "9:41";
    const rawMembers = value.members && typeof value.members === "object" ? value.members : {};
    const members: ChatScript["members"] = {};
    for (const [key, m] of Object.entries<any>(rawMembers)) {
        if (key === "app" || key === "me") continue;
        if (!/^[a-z][a-z0-9_]{0,15}$/.test(key)) throw new Error(`Member key "${key}" must be short lowercase letters.`);
        // lowercase like the rest of the chat, but skill acronyms (PLEASE, TIPP, STOP) keep their caps
        const name = String(m?.name || "").trim().slice(0, 28).split(/\s+/).map((w) => (/^[A-Z]{3,}$/.test(w) ? w : w.toLowerCase())).join(" ");
        const avatar = String(m?.avatar || "");
        if (!name) throw new Error(`Member "${key}" needs a name.`);
        const joins = !!m?.joins;
        if (!(joins ? JOIN_AVATARS : BASE_AVATARS).includes(avatar)) throw new Error(`Member "${key}" uses avatar "${avatar}"; ${joins ? "the joiner uses glasses.png or sunglasses.png" : `base members use ${BASE_AVATARS.join(", ")}`}.`);
        members[key] = { name, avatar, ...(joins ? { joins: true } : {}) };
    }
    const joiners = Object.keys(members).filter((k) => members[k].joins);
    if (joiners.length !== 1) throw new Error(`Exactly one member joins halfway (got ${joiners.length}).`);
    const base = Object.keys(members).filter((k) => !members[k].joins);
    if (base.length < 2 || base.length > 4) throw new Error("Use 3 base members.");
    const joiner = joiners[0];

    const list = Array.isArray(value.messages) ? value.messages : [];
    if (list.length < 14 || list.length > 30) throw new Error(`Write 18 to 26 messages (got ${list.length}).`);
    const messages: ChatMessage[] = [];
    let cards = 0, media = 0, unsent = 0, reacts = 0, joined = false, lastMedia = false, lastReact = false;
    list.forEach((m: any, i: number) => {
        const at = `Message ${i + 1}`;
        if (m?.system !== undefined) {
            const system = String(m.system).trim().slice(0, 60);
            if (m.join !== undefined) {
                if (m.join !== joiner || joined) throw new Error(`${at}: only "${joiner}" joins, once.`);
                joined = true;
                messages.push({ system: `${members[joiner].name} joined the chat`, join: joiner });
            } else messages.push({ system });
            lastMedia = lastReact = false;
            return;
        }
        const from = String(m?.from || "");
        if (from !== "me" && !members[from]) throw new Error(`${at} is from "${from}", who is not a member.`);
        if (i === 0 && (from !== "me" || typeof m.text !== "string")) throw new Error("Message 1 must be a text from \"me\" (the hook).");
        if (from === joiner && !joined) throw new Error(`${at}: "${joiner}" writes before joining; add the join system line first.`);
        if (m.unsent !== undefined) {
            if (from === "me" || from === joiner || ++unsent > 1) throw new Error(`${at}: at most one unsent, from a base member.`);
            messages.push({ from, unsent: 1.8 });
        } else if (m.card) {
            if (from !== joiner || ++cards > 1) throw new Error(`${at}: exactly one card, from "${joiner}".`);
            const title = String(m.card.title || "").trim().slice(0, 40), line = String(m.card.line || "").trim();
            if (!line.includes("→")) throw new Error(`${at}: the card line reads "<cause> → <effect>".`);
            if (line.length > 60) throw new Error(`${at}: the card line is too long (${line.length} characters, max 60).`);
            messages.push({ from, card: { title, line } });
        } else if (m.media !== undefined) {
            const clip = CHAT_CLIPS[String(m.media)];
            if (!clip) throw new Error(`${at}: "${m.media}" is not a clip. Use one of ${Object.keys(CHAT_CLIPS).join(", ")}.`);
            if (from === "me") throw new Error(`${at}: clips come from the cats, not "me".`);
            if (lastMedia) throw new Error(`${at}: never two clips in a row.`);
            if (++media > 3) throw new Error("Use at most 3 clips.");
            const caption = String(m.caption || "").trim().slice(0, 24);
            messages.push({ from, media: String(m.media), w: clip.w, h: clip.h, ...(caption ? { caption } : {}) });
            lastMedia = true; lastReact = false;
            return;
        } else {
            const text = String(m.text || "").replace(/\s+/g, " ").trim();
            if (!text) throw new Error(`${at} is empty.`);
            if (text.length > 90) throw new Error(`${at} has ${text.length} characters; keep every text at most 80.`);
            if (/[—–]/.test(text)) throw new Error(`${at} uses a dash; use a full stop or a comma.`);
            const react = ["haha", "heart", "bang"].includes(m.react) ? m.react : undefined;
            if (react && lastReact) throw new Error(`${at}: never two tapbacks in a row.`);
            if (react) reacts++;
            messages.push({ from, text, ...(react ? { react } : {}) });
            lastReact = !!react; lastMedia = false;
            return;
        }
        lastMedia = lastReact = false;
    });
    if (!joined) throw new Error(`Add {"system": "${members[joiner].name} joined the chat", "join": "${joiner}"}.`);
    if (cards !== 1) throw new Error(`Add one card from "${joiner}".`);
    if (reacts > 5) throw new Error(`Use 2 to 4 tapbacks (got ${reacts}).`);
    const seconds = chatSeconds(messages) + CTA_SECONDS;
    if (seconds > 76) throw new Error(`The chat runs about ${Math.round(seconds)} seconds; cut messages so it ends by 70.`);
    if (seconds < 48) throw new Error(`The chat runs only about ${Math.round(seconds)} seconds; add a few messages so it reaches 55.`);
    const caption = String(value.caption || "").trim().slice(0, 150);
    const hashtags = (Array.isArray(value.hashtags) ? value.hashtags : [])
        .map((h: any) => String(h).replace(/^#/, "").replace(/\s+/g, "").toLowerCase()).filter(Boolean).slice(0, 6);
    return { topic, kind, clock, members, messages, caption, hashtags };
}

export const chatScriptSeconds = (script: ChatScript) => Math.round(chatSeconds(script.messages) + CTA_SECONDS);

export async function generateChatScript(params: { topic?: string; kind?: string; notes?: string; model?: string; ANTHROPIC_API_KEY: string }): Promise<ChatScript & { seconds: number }> {
    const topic = String(params.topic || "").trim().slice(0, 300);
    if (!topic) throw new Error("Generate or type a topic first.");
    const kind = params.kind === "bpd" || params.kind === "dbt" ? params.kind : /\bDBT\b/.test(topic) ? "dbt" : "bpd";
    const notes = String(params.notes || "").trim().slice(0, 1000);
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [{ role: "user", content: JSON.stringify({
        task: "Write one group chat.", topic, kind, ...(notes ? { direction: notes } : {}),
    }) }];
    const system = SCRIPT_PROMPT();
    for (let attempt = 0; attempt < 3; attempt++) {
        const raw = await callClaude("Group chat · script", pickModel(params.model), system, messages, params.ANTHROPIC_API_KEY, attempt);
        try {
            const script = validateChatScript({ ...parseJson(raw), topic, kind });
            return { ...script, seconds: chatScriptSeconds(script) };
        } catch (error) {
            if (attempt === 2) throw new Error(`Script failed three times. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: "assistant", content: raw }, { role: "user", content: `Fix this and return the whole JSON again: ${error instanceof Error ? error.message : String(error)}` });
        }
    }
    throw new Error("Script failed.");
}

// ---- Rendering ----

type ChatJob = { id: string; title: string; dir: string; createdAt: string; status: "queued" | "rendering" | "done" | "failed"; progress: string; file?: string; seconds?: number; error?: string; caption: string; hashtags: string[] };
const jobs = new Map<string, ChatJob>();
// One render at a time: HyperFrames already uses several Chrome workers per render.
let queue: Promise<void> = Promise.resolve();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "chat";

export async function run(cmd: string[], cwd: string, onLine?: (text: string) => void) {
    const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
    let log = "";
    const decoder = new TextDecoder();
    for await (const chunk of proc.stdout as any) {
        const text = decoder.decode(chunk);
        log += text;
        onLine?.(text);
    }
    const code = await proc.exited;
    const err = await new Response(proc.stderr).text();
    return { code, log, err };
}

async function renderJob(job: ChatJob) {
    job.status = "rendering";
    job.progress = "Building the chat…";
    // The job folder is a small HyperFrames project; its assets folder links to the template's.
    for (const f of ["hyperframes.json", "meta.json", "package.json"]) copyFileSync(path.join(TEMPLATE, f), path.join(job.dir, f));
    if (!existsSync(path.join(job.dir, "assets"))) symlinkSync(path.join(TEMPLATE, "assets"), path.join(job.dir, "assets"), "junction");
    const build = await run(["node", path.join(TEMPLATE, "src", "chat.mjs"), path.join(job.dir, "topic.json"), job.dir], TEMPLATE);
    if (build.code !== 0) throw new Error((build.err || build.log).trim().split("\n").slice(-3).join(" ").slice(0, 400));
    const secs = build.log.match(/([\d.]+)s/);
    job.seconds = secs ? Number(secs[1]) : undefined;
    job.progress = "Rendering frames…";
    const npx = process.platform === "win32" ? ["cmd", "/c", "npx"] : ["npx"];
    const render = await run([...npx, "--yes", HYPERFRAMES, "render", "-f", "30", "-q", "delivery", "--video-frame-format", "png", "-o", "chat.mp4"], job.dir, (text) => {
        const pct = [...text.matchAll(/(\d{1,3})%/g)].pop();
        if (pct) job.progress = `Rendering frames… ${pct[1]}%`;
        else if (/encod/i.test(text)) job.progress = "Encoding the video…";
    });
    const file = path.join(job.dir, "chat.mp4");
    if (render.code !== 0 || !existsSync(file)) throw new Error((render.err || render.log).trim().split("\n").slice(-4).join(" ").slice(0, 400) || `Renderer exited with ${render.code}.`);
    job.file = file;
    job.status = "done";
    job.progress = "Done";
}

export function startChatRender(input: { script: unknown }): { id: string } {
    const script = validateChatScript(input.script);
    if (!existsSync(path.join(TEMPLATE, "src", "chat.mjs"))) throw new Error(`Group chat template not found at ${TEMPLATE}. Set GROUPCHAT_TEMPLATE.`);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const id = `${stamp}-${slug(script.topic)}`;
    const job: ChatJob = { id, title: script.topic, dir: path.join(GROUPCHAT_OUT, id), createdAt: new Date().toISOString(), status: "queued", progress: "Waiting for the renderer…", caption: script.caption, hashtags: script.hashtags };
    mkdirSync(job.dir, { recursive: true });
    writeFileSync(path.join(job.dir, "script.json"), JSON.stringify(script, null, 2));
    writeFileSync(path.join(job.dir, "topic.json"), JSON.stringify(withCta(script), null, 2));
    jobs.set(id, job);
    queue = queue.then(() => renderJob(job)).catch((e) => {
        job.status = "failed";
        job.error = e instanceof Error ? e.message : String(e);
    });
    return { id };
}

// Renders a saved chat again under the same id, e.g. after a server restart dropped the in-memory
// render queue. The chat comes from its folder (topic.json).
export function rerenderChat(id: string): { id: string } | null {
    const running = jobs.get(id);
    if (running && (running.status === "queued" || running.status === "rendering")) return { id };
    const disk = jobFromDisk(id);
    if (!disk || !existsSync(path.join(disk.dir, "topic.json"))) return null;
    if (disk.status === "done") { jobs.set(disk.id, disk); return { id: disk.id }; }
    const job: ChatJob = { ...disk, status: "queued", progress: "Waiting for the renderer…", error: undefined, file: undefined };
    jobs.set(job.id, job);
    queue = queue.then(() => renderJob(job)).catch((e) => {
        job.status = "failed";
        job.error = e instanceof Error ? e.message : String(e);
    });
    return { id: job.id };
}

const hiddenMarker = (id: string) => path.join(GROUPCHAT_OUT, path.basename(id), "hidden");

function jobFromDisk(id: string): ChatJob | null {
    const dir = path.join(GROUPCHAT_OUT, path.basename(id));
    const scriptFile = path.join(dir, "script.json");
    if (!existsSync(scriptFile)) return null;
    const script = JSON.parse(readFileSync(scriptFile, "utf8"));
    const file = path.join(dir, "chat.mp4");
    const done = existsSync(file);
    return {
        id: path.basename(id), title: script.topic, dir, createdAt: statSync(scriptFile).mtime.toISOString(),
        status: done ? "done" : "failed", progress: done ? "Done" : "", error: done ? undefined : "No video was rendered (the server restarted?).",
        file: done ? file : undefined, caption: script.caption || "", hashtags: script.hashtags || [],
    };
}

const publicJob = (job: ChatJob) => ({
    id: job.id, title: job.title, createdAt: job.createdAt, caption: job.caption, hashtags: job.hashtags,
    status: job.status, progress: job.progress, seconds: job.seconds, error: job.error, ready: !!job.file,
    hidden: existsSync(hiddenMarker(job.id)),
});

export function getChatJob(id: string) {
    const job = jobs.get(id) || jobFromDisk(id);
    return job ? publicJob(job) : null;
}

export function chatVideoFile(id: string): string | null {
    const file = (jobs.get(id) || jobFromDisk(id))?.file;
    return file && existsSync(file) ? file : null;
}

export function setChatHidden(id: string, hidden: boolean) {
    if (!getChatJob(id)) return null;
    if (hidden) writeFileSync(hiddenMarker(id), "");
    else rmSync(hiddenMarker(id), { force: true });
    return getChatJob(id);
}

export function chatExport(id: string): { name: string; data: Uint8Array } | null {
    const job = jobs.get(id) || jobFromDisk(id);
    if (!job?.file || !existsSync(job.file)) return null;
    const base = slug(job.title);
    const caption = [job.caption, (job.hashtags || []).map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
    return { name: `${base}.zip`, data: storeZip([{ name: `${base}.mp4`, data: readFileSync(job.file) }, { name: "caption.txt", data: new TextEncoder().encode(caption + "\n") }]) };
}

export function listChatJobs(limit = 40) {
    if (!existsSync(GROUPCHAT_OUT)) return [];
    return readdirSync(GROUPCHAT_OUT)
        .filter((d) => existsSync(path.join(GROUPCHAT_OUT, d, "script.json")))
        .sort().reverse().slice(0, limit)
        .map((d) => getChatJob(d)).filter(Boolean);
}
