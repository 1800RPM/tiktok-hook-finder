// Kittie explainers for the German Endumi account, built on the KITTIE_HYPERFRAMES_WORKFLOW framework
// (the DBT-Mind Kittie series, translated to endo): a small real trigger becomes a huge inner alarm,
// a Kittie metaphor makes it understandable, a soft reframe, one natural Endumi beat, the gatekeep
// spike and the calm CTA. Voiceover first: the template speaks the approved script, aligns every
// word and builds scenes, word-by-word captions, cuts and sound from that cue sheet.
//
// Template: output/explainers/endo-kitty (src/build.mjs, voice.py, qa.mjs, cats.json, manifest.json).
// Jobs: output/endo-kitty/app/<id>/ with approved_script.*, voiceover, cue sheet, beat plan,
// audio manifest, job.md, final.mp4 and qa/ frames (framework part 25).
//
// Voice: edge-tts (de-DE-KatjaNeural) for tests; with ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID set
// the jobs use ElevenLabs. CTA modes: "native" has one Endumi beat, "none" has none.
import path from "path";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from "fs";
import { callClaude, parseJson, run } from "../dbt/groupchat";
import { storeZip } from "../dbt/shorts";
import { drawBag } from "../../common/draw_bag";
import { logClaudeUsage } from "../../claude_usage";

const SERVER_ROOT = path.resolve(import.meta.dir, "..", "..", "..");
const TEMPLATE = process.env.KITTY_TEMPLATE || path.resolve(SERVER_ROOT, "..", "output", "explainers", "endo-kitty");
export const KITTY_OUT = path.resolve(SERVER_ROOT, "..", "output", "endo-kitty", "app");
const HYPERFRAMES = "hyperframes@0.9.2";
const MODELS = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"];
const pickModel = (m?: string) => (MODELS.includes(m || "") ? m! : "claude-sonnet-5-5");


// The script is long (30-46 planned beats); the shared callClaude caps output at 16k, which Sonnet's
// thinking plus the JSON can overrun, so the script call gets its own budget.
async function callScript(model: string, system: string, messages: Array<{ role: "user" | "assistant"; content: string }>, key: string, attempt: number) {
    const sonnet55 = model === "claude-sonnet-5-5";
    const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", signal: AbortSignal.timeout(300000),
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json", ...(sonnet55 ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}) },
        body: JSON.stringify({ model, max_tokens: 40000, system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages, ...(sonnet55 ? { fallbacks: "default", output_config: { effort: "medium" } } : {}) }),
    });
    if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
    const data = await response.json() as any;
    logClaudeUsage("Endo kittie · script", data, attempt);
    if (data.stop_reason === "max_tokens") throw new Error("The script ran out of tokens.");
    return (data.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
}

const readJson = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {});
const CATALOG: Record<string, { mood: string; audio?: string; mute?: boolean }> = Object.fromEntries(Object.entries(readJson(path.join(TEMPLATE, "src/cats.json"))).filter(([k]) => !k.startsWith("_"))) as any;
const MANIFEST = readJson(path.join(TEMPLATE, "src/manifest.json")) as { cats?: Record<string, { audio?: string }>; bg?: Record<string, string>; sfx?: Record<string, number> };
// "kittie" is the recurring main character (the chubby white cat with her bow), added by the build
const CAT_IDS = [...Object.keys(MANIFEST.cats || {}), "kittie"];
const AUDIO_CATS = CAT_IDS.filter((id) => MANIFEST.cats![id]?.audio);
const BG_IDS = Object.keys(MANIFEST.bg || {});
const SFX_USE: Record<string, string> = {
    pop_sound: "a short visual pop", funny_boing_sound: "a playful overreaction", notification_sound_boing: "a message or alert moment",
    soft_bell_ding: "a small insight or reset", bell_ding: "a clear insight", keyboard_typing: "chat, typing, notes",
    aww_cute_reaction: "only when the picture is truly cute", oh_no_whispered_funny_voice: "only a real comedy 'oh no' beat",
    // thud_sound_effect left out on purpose: it sounds like thunder (user, 2026-11-06)
    cat_meow_cute: "a cute cat moment, rare", cat_meow_annoyed: "an annoyed cat moment, rare",
};
const SFX_IDS = Object.keys(SFX_USE).filter((id) => MANIFEST.sfx?.[id]);

// v3 (2026-11-06): the script follows the user's own explainer prompt (the Mindi prompt, written for
// endo): 140-160 spoken words, line 2 "Kittie erklärt's dir.", the Endumi App in exactly ONE line at
// 50-60% as the turning point of the story, and a real punch at the end (no gatekeep, no CTA line).
// Three Claude steps: topic -> script (plain lines) -> visual plan (cat, background, UI, sound per line).
export const SIGNAL = "Kittie erklärt's dir.";
const ROLES = ["hook", "signal", "setup", "escalation", "turn", "payoff", "punch"] as const;
// ElevenLabs v3/v4 audio tags that change how a line is spoken (documented ones only)
const DELIVERIES = ["sarcastic", "excited", "whispers", "sighs", "laughs", "curious", "mischievously", "exhales", "snorts"];
const UI_TYPES = ["say", "think", "number", "arrow", "chat", "clock", "meter", "split", "bubbles", "impact", "note", "list", "emoji", "umi", "app"] as const;
// every 3D sticker in the template (Fluent emoji, MIT): prep.py lists them in the manifest
const EMOJI: string[] = Object.keys((MANIFEST as any).emoji || {});

// ---- Facts ----
// The only medical statements the videos may make (v5, 2026-11-06, for the user's approval). Sources:
// TK "Endometriose: Hintergründe, Symptome und Diagnose" (tk.de), Endometriose-Vereinigung Deutschland
// (endometriose-vereinigung.de, Zi-Studie 2024), S2k-Leitlinie Endometriose (AWMF 015-045, Überblick in
// "Der Schmerz" 2021). Numbers are spoken as words.
export const FACTS = [
    "Endometriose ist eine chronische, entzündliche Erkrankung: Gewebe, das der Gebärmutterschleimhaut ähnelt, wächst außerhalb der Gebärmutter, meist im Bauch- und Beckenraum.",
    "Betroffen ist etwa jede zehnte Frau im gebärfähigen Alter, in Deutschland schätzungsweise rund zwei Millionen.",
    "Die Herde reagieren auf die Zyklushormone: Sie bauen sich auf und bluten mit der Periode, aber das Blut kann nicht abfließen. Das kann Entzündungen, Schmerzen und später Verklebungen auslösen.",
    "Typisch sind starke, oft krampfartige Unterbauchschmerzen bei der Periode.",
    "Typisch sind auch Schmerzen beim Sex.",
    "Typisch sind auch Schmerzen auf dem Klo, also beim Stuhlgang, dazu Durchfall oder Verstopfung.",
    "Beschwerden kommen auch außerhalb der Periode: Unterbauchschmerzen, Rückenschmerzen.",
    "Auch Übelkeit und starke Erschöpfung gehören für viele dazu.",
    "Wie stark die Schmerzen sind, sagt nichts darüber aus, wie viel Endometriose da ist: Kleine Herde können sehr wehtun, große manchmal kaum.",
    "Endometriose kann auch ganz ohne Beschwerden verlaufen.",
    "Weil die Beschwerden so verschieden sind und oft mit normalen Regelschmerzen verwechselt werden, heißt Endometriose auch das Chamäleon der Gynäkologie.",
    "Bis zur Diagnose vergehen oft viele Jahre, je nach Quelle im Schnitt etwa sechs bis zehn.",
    "Zur Diagnose gehören ein ausführliches Gespräch über die Beschwerden, eine Tastuntersuchung und Ultraschall; sicher bestätigt wird sie oft erst durch eine Bauchspiegelung mit Gewebeprobe.",
    "Wenn Regelschmerzen den Alltag lahmlegen, lohnt es sich, das ärztlich abklären zu lassen.",
];
const FACTS_BLOCK = `FACTS (the ONLY medical statements allowed, phrase them simply, numbers as words):\n${FACTS.map((f) => `- ${f}`).join("\n")}`;

// ---- Topics ----
// v6 (2026-11-06): everyday endo moments every woman with endo recognises ("das bin ich"), each with three
// concrete, practical points she can use and pass on (the user: everyday topics people see themselves in,
// with value worth sharing). Kittie and the jokes wrap the points; they never replace them. Lanes rotate
// through a no-repeat bag; "share" is who would get it sent (internal, never said).
// v9 (2026-11-09): basics lanes ("kind: basics") answer the plain questions people search for ("Wie erkennt
// man Endometriose?", "Was sind Symptome?"); the user: those get good clicks. Their three points come from
// FACTS only, and Kittie's scene is where the question comes up.
type Lane = { id: string; moment: string; value: string; share: string; kind?: "basics" };
export const KITTY_LANES: Lane[] = [
    { id: "buero_tag_eins", moment: "day one of the period and a full day at the office", value: "three things that get her through the workday", share: "the work bestie" },
    { id: "jeans", moment: "the jeans fit in the morning and do not close by the evening (endobelly)", value: "three things that help on endobelly days", share: "the friend who knows that feeling" },
    { id: "absage", moment: "cancelling plans with friends again, last minute", value: "three ways to cancel without guilt or drama", share: "the friends who get cancelled on" },
    { id: "drei_uhr", moment: "three in the morning, awake because of the pain", value: "three things that make the night easier", share: "the partner lying next to her" },
    { id: "klo", moment: "the toilet days nobody talks about", value: "three things that make those days easier (planning, clothes, saying it)", share: "the endo friend who knows exactly this" },
    { id: "gut_aussehen", moment: "someone says 'du siehst doch gut aus'", value: "three sentences that explain invisible pain", share: "the people who say it" },
    { id: "nur_periode", moment: "someone says 'ist doch nur Periode'", value: "three calm answers that land, with a fact from the list", share: "the person who said it" },
    { id: "partner_badday", moment: "a bad endo day and the partner does not know what to do", value: "three things a partner can do", share: "the partner" },
    { id: "familienessen", moment: "a family dinner on an endo day and the well-meant advice", value: "three sentences for the family table", share: "mum or sister" },
    { id: "muede", moment: "ten hours of sleep and still empty", value: "three planning moves for fatigue days", share: "the people who think she is lazy" },
    { id: "tag_eins_tasche", moment: "the period starts while she is out", value: "the three things that belong in the bag", share: "the friend whose day one is today" },
    { id: "urlaub", moment: "the period lands exactly on the holiday or a long train ride", value: "three things that save the trip", share: "the friend she travels with" },
    { id: "date", moment: "a date on a bad endo day", value: "three ways to handle it without the date getting weird", share: "the best friend who hears every date story" },
    { id: "arzt_vergessen", moment: "sitting at the gyn and forgetting everything she wanted to say", value: "three things to note before the appointment", share: "the friend still waiting for answers" },
    { id: "kalender", moment: "the fun plan lands exactly on her bad days", value: "three ways to plan around endo days", share: "the friend who plans with her" },
    { kind: "basics", id: "erkennen", moment: "Wie erkennt man Endometriose?", value: "three signs worth taking seriously (pain that stops the day, pain at sex or on the toilet, pain outside the period)", share: "the friend who calls her cramps normal" },
    { kind: "basics", id: "symptome", moment: "Was sind Symptome bei Endometriose?", value: "three symptoms many do not link to endo (toilet pain and gut trouble, back pain outside the period, exhaustion and nausea)", share: "the friend with 'just a sensitive stomach'" },
    { kind: "basics", id: "was_ist", moment: "Was ist Endometriose eigentlich?", value: "three facts that explain it simply (tissue outside the uterus, it bleeds with the cycle but cannot drain, about one in ten women)", share: "the mum, partner or friend who never understood it" },
    { kind: "basics", id: "regel_oder_endo", moment: "Normale Regelschmerzen oder Endo?", value: "three differences (it stops the day, it also hurts outside the period, sex or the toilet hurt too) and when to get it checked", share: "the friend who lies on the bathroom floor every month" },
    { kind: "basics", id: "diagnose", moment: "Wie wird Endometriose festgestellt?", value: "the three steps (a long talk about the symptoms, a palpation and ultrasound, often a laparoscopy to be sure)", share: "the friend who is scared of the appointment" },
    { kind: "basics", id: "warum_so_lange", moment: "Warum dauert die Endo-Diagnose so lange?", value: "three reasons (mixed up with normal period pain, the symptoms differ so much, pain strength says nothing about how much endo there is)", share: "the friend still waiting for a diagnosis" },
    { kind: "basics", id: "mythen", moment: "Drei Endo-Mythen, die nicht stimmen", value: "three myths and the truth (just period pain, strong pain means a lot of endo, no pain means no endo)", share: "the person who said 'ist doch nur Periode'" },
];
const nextLane = drawBag(KITTY_LANES);

export type KittyTopic = { lane: string; hook: string; promise: string; points: string[]; story: string; turn: string; punch: string };

function topicPrompt(lane: Lane, avoid: string[]) {
    if (lane.kind === "basics") return basicsPrompt(lane, avoid);
    return `You plan ONE topic for a German TikTok video on Endumi's account (an endometriosis app). The character is
Kittie, a cat with endo. The video starts from an everyday endo moment that every woman with endo instantly
recognises as her own life, and then gives three concrete, practical things she can use today and pass on.
It must be entertaining AND useful: she feels seen, and she learns something worth sending to someone.

EVERYDAY MOMENT: ${lane.moment}
VALUE: ${lane.value}
WHO GETS IT SENT (internal, never said): ${lane.share}

Write:
- "hook": line 1, German, 4 to 10 words, contains "Endo". It names the everyday moment so she thinks "das
  bin ich", and promises the help. Shapes: "Endo-Tag eins im Büro? Drei Dinge, die wirklich helfen",
  "Wenn die Jeans abends wegen Endo nicht mehr zugeht", "Endo um drei Uhr nachts: drei Dinge, die helfen".
  No vague or poetic hooks, no yes/no question, no clickbait.
- "promise": what she has after the video, one plain sentence.
- "points": exactly 3 concrete, practical points, each one short sentence she could repeat or do today
  (a thing to do, to pack, to plan, to say, or a fact from the list that helps). Everyday comfort,
  organisation and communication only. Specific beats generic ("Leggings mit weichem Bund" beats "bequeme
  Kleidung").
- "story": the small, funny Kittie scene from that moment that carries the points (one or two sentences),
  full of details women with endo know.
- "turn": how Kittie using the Endumi App fits one of the points (diary entries in three taps, appointment
  preparation with her questions sorted, "Mein Muster" with her cycles, the Relief audios like the heat
  timer or calm breathing), one sentence.
- "punch": the idea for the last line: funny, lands the value, and loops back into the hook.

${FACTS_BLOCK}

Never medication, hormones, the pill, supplements, diets, surgery or treatment. Doctors are never villains.
${avoid.length ? `\nHOOKS ALREADY USED (write something clearly different):\n${avoid.map((h) => `- ${h}`).join("\n")}\n` : ""}
Return ONLY JSON: { "hook": "...", "promise": "...", "points": ["...", "...", "..."], "story": "...", "turn": "...", "punch": "..." }`;
}

// a plain question people search for, answered with three facts from the list
function basicsPrompt(lane: Lane, avoid: string[]) {
    return `You plan ONE topic for a German TikTok video on Endumi's account (an endometriosis app). The character is
Kittie, a cat with endo. This is a BASICS video: it answers a plain question many women type into Google or
TikTok, simply and correctly, so she understands it in one watch and sends it to someone who needs it.

THE QUESTION: ${lane.moment}
THE ANSWER IN THREE POINTS: ${lane.value}
WHO GETS IT SENT (internal, never said): ${lane.share}

Write:
- "hook": line 1, German, 4 to 10 words. It is the plain question or its answer promise, in the words people
  search with, and contains "Endo" or "Endometriose". Shapes: "Wie erkennt man Endometriose? Drei Zeichen",
  "Endo-Symptome, die kaum jemand kennt", "Regelschmerzen oder Endo? Drei Unterschiede". Clear beats clever.
  No poetic hooks, no clickbait, no fear.
- "promise": what she knows after the video, one plain sentence.
- "points": exactly 3 points, each one short, simple sentence that says a fact from the FACTS list in
  everyday German (no new medical claims, no numbers that are not in the list).
- "story": the small, funny Kittie scene where the question comes up (one or two sentences): Kittie on the
  bathroom floor, a friend says "das ist doch normal", Kittie googling at night, Kittie in the waiting room.
- "turn": how Kittie using the Endumi App fits one of the points (writing her pain days down so the doctor
  sees the pattern, preparing the appointment with her questions sorted, "Mein Muster" with her cycles),
  one sentence.
- "punch": the idea for the last line: funny, lands the answer, and loops back into the hook. If it fits,
  it carries "Wenn Regelschmerzen den Alltag lahmlegen, lohnt es sich, das ärztlich abklären zu lassen."

${FACTS_BLOCK}

Never self-diagnosis ("du hast Endo, wenn..."): say "kann ein Zeichen sein" and "ärztlich abklären lassen".
Never medication, hormones, the pill, supplements, diets, surgery or treatment. Doctors are never villains.
${avoid.length ? `\nHOOKS ALREADY USED (write something clearly different):\n${avoid.map((h) => `- ${h}`).join("\n")}\n` : ""}
Return ONLY JSON: { "hook": "...", "promise": "...", "points": ["...", "...", "..."], "story": "...", "turn": "...", "punch": "..." }`;
}

function validateTopic(v: any, avoid: string[]): Omit<KittyTopic, "lane"> {
    const f: string[] = [];
    const hook = String(v?.hook || "").trim();
    if (!/endo/i.test(hook)) f.push('The hook must contain "Endo".');
    if (words(hook) < 3 || words(hook) > 11) f.push(`The hook has ${words(hook)} words. Write 4 to 10.`);
    if (avoid.some((h) => norm(h) === norm(hook))) f.push("This hook was already used.");
    if (/[–—]|--/.test(hook)) f.push("No dashes in the hook.");
    const points = Array.isArray(v?.points) ? v.points.map((p: unknown) => String(p).trim()).filter(Boolean) : [];
    if (points.length !== 3) f.push(`Give exactly 3 points (you gave ${points.length}).`);
    for (const k of ["promise", "story", "turn", "punch"]) if (!String(v?.[k] || "").trim()) f.push(`"${k}" is missing.`);
    if (f.length) throw new Error(f.join(" "));
    return { hook, promise: String(v.promise).trim(), points, story: String(v.story).trim(), turn: String(v.turn).trim(), punch: String(v.punch).trim() };
}

// hooks of videos already rendered here, so new topics never repeat them
function usedHooks(): string[] {
    if (!existsSync(KITTY_OUT)) return [];
    return readdirSync(KITTY_OUT).map((d) => path.join(KITTY_OUT, d, "approved_script.json")).filter(existsSync)
        .map((f) => { try { return JSON.parse(readFileSync(f, "utf8")).beats?.[0]?.text || ""; } catch { return ""; } }).filter(Boolean).slice(-60);
}

async function askJson<T>(label: string, model: string, system: string, user: string | Array<{ role: "user" | "assistant"; content: string }>, key: string, check: (v: any) => T, big = false): Promise<T> {
    const messages: Array<{ role: "user" | "assistant"; content: string }> = typeof user === "string" ? [{ role: "user", content: user }] : [...user];
    for (let attempt = 0; attempt < 3; attempt++) {
        const raw = big ? await callScript(model, system, messages, key, attempt) : await callClaude(label, model, system, messages, key, attempt);
        try { return check(parseJson(raw)); }
        catch (e) {
            const reason = e instanceof Error ? e.message : String(e);
            console.warn(`[Kittie] ${label} check failed (attempt ${attempt + 1}): ${reason}`);
            if (attempt === 2) throw new Error(`${label} failed three times. Last reasons: ${reason}`);
            messages.push({ role: "assistant", content: raw }, { role: "user", content: `Fix this and return the whole JSON again: ${reason}` });
        }
    }
    throw new Error(`${label} failed.`);
}

export async function generateKittyTopic(params: { lane?: string; recentLanes?: string[]; avoid?: string[]; model?: string; ANTHROPIC_API_KEY: string }): Promise<KittyTopic> {
    const recent = new Set(params.recentLanes || []);
    const allowed = KITTY_LANES.map((l, i) => (recent.has(l.id) ? -1 : i)).filter((i) => i >= 0);
    const lane = KITTY_LANES.find((l) => l.id === params.lane) || nextLane(allowed.length ? allowed : undefined);
    const avoid = [...usedHooks(), ...(params.avoid || [])].slice(-80);
    const t = await askJson("Endo kittie · topic", pickModel(params.model), topicPrompt(lane, avoid), "Plan the topic now.", params.ANTHROPIC_API_KEY, (v) => validateTopic(v, avoid));
    return { lane: lane.id, ...t };
}

// ---- Script: the user's prompt, written for endo, with the three points as the backbone ----
const BANNED = ["ibuprofen", "paracetamol", "schmerzmittel", "tablette", "medikament", "hormontherap", "hormonspirale", "hormonpräparat", "hormone nehmen", "pille", "dosis", " mg ", "operation", "heilt", "heilung", "heilbar", "garantiert", "nahrungsergänzung", "magnesium", "diät", "kriegerin", "warrior", "depression", "borderline"];
// the video earns its shares; it never asks for them (nor for likes, follows or saves)
const ASKS = /\b(teil(e|t|en)? (das|es|dieses)|schick(e|t|en)? (das|es|dieses|ihr|ihm|ihnen|deiner|deinem)|markier\w*|tagg\w*|verlink\w*|speicher(e|t)? (das|es|dir)|folg(e|t)? (mir|uns|kittie)|like\w*|abonnier\w*|share\w*|kommentier\w*|lade? (dir )?(die app )?runter|download\w*)\b/i;
// after the app line the story is about Kittie, not the app
const APP_WORDS = /\b(app|endumi|eintrag\w*|eintragen|trag\w* .*ein|tracke?n?|tracking|taps?|verlauf|tagebuch)\b/i;

const SCRIPT_PROMPT = `I create animated explainer videos with a character called Kittie, a cat with endometriosis. These are
explainer videos about endo topics for the German TikTok account of our app Endumi. People are on TikTok to
get entertained, not for lectures. Write the script in German.

# SCRIPT STRUCTURE
* Line 1 (Hook): The topic is also used as the hook, and it always contains the word "Endo".
* Line 2: Always "${SIGNAL}"
* The THREE POINTS of the brief are the backbone. Every point is said clearly and concretely in 1 to 3 short
  lines and announced so nobody misses it ("Erstens:", "Zweitens:", "Drittens:" or "Unterschied eins:" ...).
  A viewer must be able to repeat all three after one watch. Kittie's story and the jokes wrap the points
  and make them memorable; a point is never hidden behind a metaphor.
* At 50-60% into the script: Kittie's use of the Endumi app gets exactly ONE line, mentioned as "Endumi App".
  It comes right AFTER the point it belongs to (usually the practical one), as Kittie's own way of doing that
  point, never in the middle of explaining a point. The line says concretely what Kittie does in the app and why that matters
  (shape: "Ab jetzt schreibt Kittie jeden schlechten Tag in der Endumi App auf."), never a vague "nutzt die
  Endumi App". After it the script never names the app, its features, entries, tracking or "Tagebuch" again.
  It must sound natural, never like an ad. No CTA.
* After the app line: at most 8 more lines including the punch. They show the points working in Kittie's
  day (or finish the last point), never a gag that adds nothing.
* Ending: The script always ends with a real punch: funny, it lands the value, and it leads back into line 1
  so the video loops seamlessly.
* Start from the everyday moment with concrete details women with endo know (the jeans button, the hot
  water bottle under the desk, the fifth cancel message), so she thinks "das bin ich" within two seconds.

# CHARACTER
* Kittie is female ("sie"), a cat who lives with endo and is the hero of every story, never the joke.

# TONE & PACING
* The videos are fast paced with punchy slides, and so should be the script.
* No long sentences. Viral and entertaining short and punchy phrases keeping the viewer hooked.
* Entertaining, never a lecture, but the value is real and clear.

# HOOK & AUDIENCE (most important)
* The script needs to hook a user from the first till the last second.
* A person with endo needs to feel seen, and leaves with something useful.
* At the same time they need to want to download the app after the video.
* Optimize the script for shares, without saying "share this video" or asking for anything.

# FACTS
${FACTS_BLOCK}

# SAFETY
* Never mention medication, painkillers, hormones, the pill, supplements, diets, surgery or any treatment.
* No self-diagnosis, no cure, no promises. Doctors are never villains.

# FORMAT RULES
* Length: 55-60 seconds spoken, 140-160 words.
* One spoken line per line, each line 1 to 12 words.
* Numbers as words. Don't use em dashes or en dashes.
* Return ONLY JSON: { "lines": ["...", "..."], "title": "max 7 words", "caption": "1-2 short lowercase German sentences in her voice that add a small extra thought, no asks", "hashtags": ["4-6 without #"] }`;

type ScriptDraft = { lines: string[]; title: string; caption: string; hashtags: string[]; appLine: number };

function validateScript(v: any, topic: KittyTopic): ScriptDraft {
    const f: string[] = [];
    const lines: string[] = (Array.isArray(v?.lines) ? v.lines : []).map((l: unknown) => String(l).trim()).filter(Boolean);
    const total = lines.reduce((n, l) => n + words(l), 0);
    if (total < 136 || total > 164) f.push(`The script has ${total} words. Write 140 to 160.`);
    if (norm(lines[0] || "") !== norm(topic.hook)) f.push(`Line 1 is exactly the hook: "${topic.hook}".`);
    if (lines[1] !== SIGNAL) f.push(`Line 2 is exactly "${SIGNAL}".`);
    const app = lines.map((l, i) => (/endumi app/i.test(l) ? i : -1)).filter((i) => i >= 0);
    const anyEndumi = lines.filter((l) => /endumi/i.test(l)).length;
    let appLine = -1;
    if (app.length !== 1 || anyEndumi !== 1) f.push(`Exactly one line mentions the "Endumi App" (now ${app.length}, Endumi named ${anyEndumi} times).`);
    else {
        appLine = app[0];
        const before = lines.slice(0, appLine).reduce((n, l) => n + words(l), 0);
        const at = before / Math.max(1, total);
        if (/\b(nutzt|benutzt|verwendet|hat)\b[^.]*endumi app/i.test(lines[appLine])) f.push(`The app line is vague ("${lines[appLine]}"). Say concretely what Kittie does in the app and why it matters.`);
        if (at < 0.47 || at > 0.63) f.push(`The app line starts at ${Math.round(at * 100)}% of the words. Move it to 50-60%.`);
        if (lines.length - 1 - appLine > 8) f.push(`${lines.length - 1 - appLine} lines after the app line. At most 8, including the punch.`);
        const after = lines.slice(appLine + 1).filter((l) => APP_WORDS.test(l));
        if (after.length) f.push(`After the app line the story must not talk about the app again: ${after.map((l) => `"${l}"`).join(", ")}.`);
    }
    lines.forEach((l, i) => {
        if (words(l) > 13) f.push(`Line ${i + 1} has ${words(l)} words. At most 12.`);
        if (ASKS.test(l)) f.push(`Line ${i + 1} asks the viewer for something ("${l}").`);
    });
    if (ASKS.test(v?.caption || "") || /schick es|für alle, die/i.test(v?.caption || "")) f.push("The caption asks for something. No asks.");
    const text = ` ${lines.join(" ")} ${v?.caption || ""} ${v?.title || ""} `.toLowerCase();
    const banned = BANNED.filter((b) => text.includes(b));
    if (banned.length) f.push(`Banned words: ${banned.join(", ")}.`);
    if (/[–—]|--/.test(text)) f.push("Remove every dash.");
    if (/\d/.test(lines.join(" "))) f.push("Write numbers as words.");
    if (f.length) throw new Error(f.join(" "));
    lines[0] = topic.hook;
    return {
        lines, appLine,
        title: String(v.title || topic.hook).replace(/[–—]/g, ",").trim().slice(0, 80),
        caption: String(v.caption || "").replace(/[–—]/g, ",").trim(),
        hashtags: (Array.isArray(v?.hashtags) ? v.hashtags : []).map((h: unknown) => String(h).replace(/^#/, "").toLowerCase()).filter((h: string) => h && !/warrior/.test(h)).slice(0, 6),
    };
}

// ---- The learned test: a cold reader checks that the value lands ----
// A separate Claude call reads ONLY the script (not the brief), like a viewer watching once, and says what
// she learned. The script passes when the topic is clear from the first lines, all three points come
// across concretely and every medical statement is covered by the facts list.
export type KittyReview = { topic: string; learned: string; points: string[]; seen: number; clarity: number; value: number; facts_ok: boolean; problems: string[] };
const REVIEW_PROMPT = `You are a woman with endometriosis scrolling TikTok. You watch a short German video ONCE. You only get
the spoken script. Be honest and strict, you are the quality gate before the video is made.

Answer:
- "topic": what is this video about, in a few words, as you understood it after the first two lines.
- "learned": what you learned, in ONE plain sentence. If you learned nothing concrete, say so.
- "points": the concrete points you could repeat to a friend after one watch (only the ones you really got).
- "seen": 1-10, how much you recognise your own everyday life with endo in it (10 = "das bin ich").
- "clarity": 1-10, how clear the topic and the points are (10 = instantly clear, nothing vague or hidden in
  metaphors).
- "value": 1-10, how useful it is for someone with endo (10 = I will use or say this).
- "facts_ok": true if every MEDICAL statement (what endo is, what it does in the body, symptoms, numbers,
  diagnosis) is covered by the facts list below. Everyday comfort and organisation tips (heat, rest, comfy
  clothes, notes, what to say, planning) and Kittie's lived experience are not medical statements and do
  not need to be on the list. False also if the script hints at a self-diagnosis or a treatment.
- "problems": the concrete things that make it vague, confusing, lecture-like or wrong (empty if none).

${FACTS_BLOCK}

Return ONLY JSON: { "topic": "...", "learned": "...", "points": ["..."], "seen": 0, "clarity": 0, "value": 0, "facts_ok": true, "problems": ["..."] }`;

function validateReview(v: any): KittyReview {
    const r = {
        topic: String(v?.topic || ""), learned: String(v?.learned || ""), points: Array.isArray(v?.points) ? v.points.map(String) : [],
        seen: Number(v?.seen) || 0, clarity: Number(v?.clarity) || 0, value: Number(v?.value) || 0, facts_ok: v?.facts_ok !== false,
        problems: Array.isArray(v?.problems) ? v.problems.map(String) : [],
    };
    if (!r.learned) throw new Error('"learned" is missing.');
    return r;
}
// basics videos answer a plain question: value is whether she could now explain it, not whether the list is complete
const BASICS_REVIEW = `This is a BASICS video that answers the plain question in line 1. Rate "value" by how well it answers
that question so you could explain it to a friend (10 = clear, correct, three things you will remember). Three
clear points are enough: do not mark it down because other symptoms or facts are missing. "seen" is how much
you recognise yourself in the signs or the scene.

`;
const reviewPasses = (r: KittyReview) => r.seen >= 8 && r.clarity >= 8 && r.value >= 8 && r.points.length >= 3 && r.facts_ok;

// topic -> script -> cold review; a script that fails the review is rewritten with the reviewer's notes (2 rounds)
export async function writeKittyScript(topic: KittyTopic, params: { model?: string; ANTHROPIC_API_KEY: string }): Promise<ScriptDraft & { review: KittyReview }> {
    const model = pickModel(params.model), key = params.ANTHROPIC_API_KEY;
    const basics = KITTY_LANES.find((l) => l.id === topic.lane)?.kind === "basics";
    const brief = `TOPIC (the hook, line 1): ${topic.hook}\nWhat the viewer learns: ${topic.promise}\nTHE THREE POINTS (say each one clearly):\n${topic.points.map((p, i) => `${i + 1}. ${p}`).join("\n")}\nKittie's story around them: ${topic.story}\nThe Endumi App line: ${topic.turn}\nIdea for the punch: ${topic.punch}\n${basics ?"\nThis is a BASICS video: it answers a plain question. The three points are facts from the FACTS list, said simply and announced clearly; the everyday scene only frames them. Signs and symptoms are \"kann ein Zeichen sein\", never a diagnosis.\n" : ""}\nWrite the script now.`;
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [{ role: "user", content: brief }];
    let draft: ScriptDraft | null = null, review: KittyReview | null = null;
    for (let round = 0; round < 3; round++) {
        draft = await askJson("Endo kittie · script", model, SCRIPT_PROMPT, messages, key, (v) => validateScript(v, topic), true);
        review = await askJson("Endo kittie · review", model, REVIEW_PROMPT, `${basics ? BASICS_REVIEW : ""}SCRIPT:\n${draft.lines.join("\n")}`, key, validateReview);
        console.log(`[Kittie] review round ${round + 1}: seen ${review.seen}, clarity ${review.clarity}, value ${review.value}, points ${review.points.length}, facts ${review.facts_ok ? "ok" : "NOT ok"}`);
        if (reviewPasses(review)) break;
        if (round === 2) throw new Error(`The script did not pass the learned test: ${review.problems.join(" ") || review.learned}`);
        messages.push({ role: "assistant", content: JSON.stringify({ lines: draft.lines, title: draft.title, caption: draft.caption, hashtags: draft.hashtags }) },
            { role: "user", content: `A viewer watched it once and said: recognised herself ${review.seen}/10, learned "${review.learned}", could repeat ${review.points.length} points (${review.points.join(" | ")}), clarity ${review.clarity}/10, value ${review.value}/10${review.facts_ok ? "" : ", and a medical statement is not covered by the facts list"}. Problems: ${review.problems.join(" ") || "none named"}. Rewrite the FULL script so she instantly recognises her everyday moment, the topic is clear and all three points land concretely. Same rules. Return only the JSON.` });
    }
    return { ...draft!, review: review! };
}

// ---- Visual plan: one picture per line ----
// v10 (2026-11-09): the plans kept picking the same few cats (glasses, confident, curious, smile, typing on
// most videos; the user wants far more variety). Each video now gets its own pool: the cats least used in
// the last renders first, shuffled, so the model only sees ~24 of them and every video looks different.
// Inside a video a meme cat appears at most twice.
const POOL_SIZE = 24;
function recentCatUse(jobs = 6): Map<string, number> {
    const use = new Map<string, number>();
    if (!existsSync(KITTY_OUT)) return use;
    for (const d of readdirSync(KITTY_OUT).sort().slice(-jobs)) {
        const f = path.join(KITTY_OUT, d, "approved_script.json");
        if (!existsSync(f)) continue;
        try {
            for (const b of JSON.parse(readFileSync(f, "utf8")).beats || []) for (const c of [b.cat, b.insert]) if (c) use.set(c, (use.get(c) || 0) + 1);
        } catch { /* a broken job file only skips its counts */ }
    }
    return use;
}
function catPool(): string[] {
    const use = recentCatUse();
    const memes = CAT_IDS.filter((id) => id !== "kittie").map((id) => ({ id, w: (use.get(id) || 0) + Math.random() * 1.5 }));
    return ["kittie", ...memes.sort((a, b) => a.w - b.w).slice(0, POOL_SIZE).map((c) => c.id)];
}

function planPrompt(lines: string[], appLine: number, pool: string[] = CAT_IDS) {
    return `You plan the pictures and sounds for a German Kittie explainer video (TikTok, vertical fastcut). The script
is final: plan ONE entry per line, in order. Kittie (a cat with endo) is the emotional actor, played by meme
cat reactions; backgrounds, UI elements and sounds make each spoken thought visible. Hard cuts are the
backbone; motion only with a reason.

SCRIPT (line number: text):
${lines.map((l, i) => `${i + 1}: ${l}`).join("\n")}

PER LINE:
- "role": "hook" (line 1), "signal" (line 2), "setup", "escalation" (the alarm, fastest cuts), "turn" (line
  ${appLine + 1}, the Endumi App line), "payoff" (after the turn, calmer, longer holds) or "punch" (the last line).
- "cat": "kittie" is the MAIN CHARACTER (a chubby white cat with a pink bow) and is on 30-45% of the lines,
  always on line 1, on the lines that state the points and on the last line; meme cats are her reactions and
  the other people in the story. Otherwise a reaction whose mood carries the line (hook: surprised or alarmed; setup: freeze, side-eye;
  escalation: big eyes, overwhelmed; turn: confident; payoff: calmer, relieved; punch: warm, strong). Never
  the same cat on two neighbouring lines. Cats (id: mood):
  Use many DIFFERENT cats: each meme cat at most twice in the whole video, and spread them across the list
  below instead of going back to the same favourites.
${pool.map((id) => `  - ${id}: ${CATALOG[id]?.mood || ""}${MANIFEST.cats![id]?.audio ? " [has own sound]" : ""}`).join("\n")}
- "bg": keep one background for a few lines as a scene, change it with the scene. Ids: ${BG_IDS.join(", ")}.
- "pos": "center" (default), "high" or "low".
- "move": "cut", "slide" (messages, new facts, side reactions), "lift" (calm info), "zoom" (punchline),
  "whip" (fast scene change, at most 3). Every moving transition gets a whoosh, so use them generously:
  25-40% of the lines slide, plus lifts and zooms where they fit; cuts stay the backbone.
- "key": the ONE word of the line that is coloured red in the caption (the word that carries the line), on
  60-90% of the lines; must be a word of the line, never "Kittie".
- "ui" (30-55% of lines, at least 5 different types, only when it shows the spoken thought; line ${appLine + 1}
  MUST be {"type":"app"}, which shows the Endumi app on a phone with the App Store sticker):
  {"type":"say","text":"max 10 words"} (a hand-drawn speech bubble from the line's cat: what she says),
  {"type":"think","text":"max 8 words"} (a thought bubble: what the cat thinks),
  {"type":"number","n":1,"text":"the point in max 8 words"} (a big red point number; use it on the line that
    announces each of the three points, n = 1, 2, 3),
  {"type":"arrow","text":"1-2 words"} (a red hand-drawn arrow onto the cat with a short red note, e.g. "abends"),
  {"type":"chat","out":"her message","in":"reply"} (omit "in" for typing dots),
  {"type":"clock","label":"2-3 words"}, {"type":"meter","label":"1-2 words","from":0-100,"to":0-100},
  {"type":"split","left":"1-2 words","right":"1-2 words"}, {"type":"bubbles","words":["2-4 short phrases"]},
  {"type":"impact","word":"1-3 words"}, {"type":"note","text":"max 6 words"},
  {"type":"list","title":"2-3 words","items":["2-4 items"],"done":N}, {"type":"emoji","items":["1-2 ids"]} (rarely, only when the sticker means something, never as decoration
  and never on line 1)
  (ids: ${EMOJI.join(", ")}), {"type":"umi","pose":"halten|ruhe|schlafen|weiter|zuhoeren|bezeugen"} (Umi,
  Endumi's hot water bottle mascot), {"type":"app"} (only on line ${appLine + 1}).
  Never more than two plain lines in a row (plain = no ui and no insert).
- "insert": optional second cat id as a short reaction cutaway inside a longer line (2-4 per video).
- "sfx": a sound that marks the moment, on 30-40% of the lines (never lines 1 and the last), each one fitting
  the picture and the spoken thought; vary them, never the same sfx on two neighbouring lines:
  ${SFX_IDS.map((id) => `${id} (${SFX_USE[id]})`).join(", ")}.
- "native": true to play a [has own sound] cat's sound quietly (at most 3, not with sfx).
- "punch": optional, one word of the line to punch (at most 5).
- The last line (the punch) shows one big warm cat and no ui (an "impact" word at most).
- "red": only on line 1, the one hook word to highlight.
- "delivery": how the voice says the line, an audio tag for the voice only (never shown). Use it on 35-50% of
  the lines so the voice is anything but flat: ${DELIVERIES.join(", ")}. Pick what the line really needs
  (sarcastic for a quoted "Du siehst doch gut aus", whispers for a secret or the true number, sighs for being
  tired, excited for the turn, mischievously for a cheeky line, laughs for a funny beat); null otherwise.

Return ONLY JSON: { "beats": [ { "role": "...", "cat": "...", "bg": "...", "pos": "center", "move": "cut", "ui": null, "insert": null, "sfx": null, "native": false, "punch": null, "red": null, "key": null, "delivery": null } ] }`;
}

type Beat = { text: string; role: typeof ROLES[number]; cat: string; bg: string; pos?: string; move?: string; ui?: any; insert?: string | null; sfx?: string | null; native?: boolean; punch?: string | null; red?: string | null; delivery?: string | null };
export type KittyScript = { topic: KittyTopic; title: string; cta: "native"; beats: Beat[]; caption: string; hashtags: string[] };
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const norm = (s: string) => s.toLowerCase().replace(/[^\wäöüß]/g, "");

function validatePlan(v: any, lines: string[], appLine: number, pool: string[] = CAT_IDS): Beat[] {
    const f: string[] = [];
    const plan: any[] = Array.isArray(v?.beats) ? v.beats : [];
    if (plan.length !== lines.length) f.push(`Plan exactly ${lines.length} entries, one per line (you planned ${plan.length}).`);
    let plain = 0, maxPlain = 0, sfx = 0, natives = 0, punches = 0, uiBeats = 0, whips = 0, slides = 0, deliveries = 0, kitties = 0;
    const uiTypes = new Set<string>();
    plan.forEach((b, i) => {
        const n = i + 1;
        if (!ROLES.includes(b.role)) f.push(`Line ${n}: unknown role "${b.role}".`);
        if (!pool.includes(b.cat)) f.push(`Line ${n}: "${b.cat}" is not in this video's cat list.`);
        if (i && b.cat === plan[i - 1].cat) f.push(`Line ${n}: the cat "${b.cat}" repeats the neighbouring line.`);
        if (!BG_IDS.includes(b.bg)) f.push(`Line ${n}: unknown bg "${b.bg}".`);
        if (b.move && !["cut", "slide", "lift", "zoom", "whip"].includes(b.move)) f.push(`Line ${n}: unknown move "${b.move}".`);
        if (b.move === "whip") whips++;
        if (b.ui) {
            if (!UI_TYPES.includes(b.ui.type)) f.push(`Line ${n}: unknown ui "${b.ui.type}".`);
            if (b.ui.type === "app" && i !== appLine) f.push(`Line ${n}: the app ui only goes on line ${appLine + 1}.`);
            if (b.ui.type === "emoji" && (!Array.isArray(b.ui.items) || b.ui.items.some((e: string) => !EMOJI.includes(e)))) f.push(`Line ${n}: emoji ids must come from the list.`);
            if (b.ui.type === "list" && (!Array.isArray(b.ui.items) || b.ui.items.length < 2 || b.ui.items.length > 4)) f.push(`Line ${n}: a list has 2 to 4 items.`);
            uiBeats++; uiTypes.add(b.ui.type);
        }
        if (b.insert && !pool.includes(b.insert)) f.push(`Line ${n}: insert "${b.insert}" is not in this video's cat list.`);
        plain = !b.ui && !b.insert ? plain + 1 : 0; maxPlain = Math.max(maxPlain, plain);
        if (b.sfx) { sfx++; if (!SFX_IDS.includes(b.sfx)) f.push(`Line ${n}: unknown sfx "${b.sfx}".`); if (i === 0 || i === lines.length - 1) f.push(`Line ${n}: no sfx here.`); if (i && plan[i - 1].sfx === b.sfx) f.push(`Line ${n}: the sfx "${b.sfx}" repeats the neighbouring line.`); }
        if (b.move === "slide") slides++;
        if (b.key && !(lines[i] || "").split(/\s+/).some((w) => norm(w) === norm(b.key))) f.push(`Line ${n}: key word "${b.key}" is not in the line.`);
        if (b.cat === "kittie") kitties++;
        if (b.ui && ["say", "think"].includes(b.ui.type) && (!b.ui.text || words(String(b.ui.text)) > 12)) f.push(`Line ${n}: a bubble needs a text of at most 10 words.`);
        if (b.ui?.type === "number" && (![1, 2, 3].includes(Number(b.ui.n)) || !b.ui.text)) f.push(`Line ${n}: a number needs n 1-3 and a text.`);
        if (b.ui?.type === "emoji" && i === 0) f.push("No emoji on line 1.");
        if (b.delivery) { deliveries++; if (!DELIVERIES.includes(b.delivery)) f.push(`Line ${n}: unknown delivery "${b.delivery}".`); }
        if (b.native) { natives++; if (!AUDIO_CATS.includes(b.cat)) f.push(`Line ${n}: "${b.cat}" has no own sound.`); if (b.sfx) f.push(`Line ${n}: native and sfx together.`); }
        if (b.punch) { punches++; if (!(lines[i] || "").split(/\s+/).some((w) => norm(w) === norm(b.punch))) f.push(`Line ${n}: punch word "${b.punch}" is not in the line.`); }
    });
    const catUse = new Map<string, number>();
    for (const b of plan) for (const c of [b.cat, b.insert]) if (c && c !== "kittie") catUse.set(c, (catUse.get(c) || 0) + 1);
    const overused = [...catUse].filter(([, k]) => k > 2).map(([c, k]) => `${c} (${k}x)`);
    if (overused.length) f.push(`Too many repeats: ${overused.join(", ")}. Each meme cat at most twice; pick other cats from the list.`);
    if (plan[appLine]?.ui?.type !== "app") f.push(`Line ${appLine + 1} must have ui {"type":"app"}.`);
    const last = plan[lines.length - 1];
    if (last?.ui && last.ui.type !== "impact") f.push("The punch line (the last line) has no ui except an optional impact: Kittie is big and warm there.");
    if (!plan[0]?.red || !lines[0].split(/\s+/).some((w) => norm(w) === norm(plan[0].red))) f.push("Line 1 needs a red word that appears in the hook.");
    if (maxPlain > 2) f.push(`${maxPlain} plain lines in a row. At most two.`);
    if (uiBeats < lines.length * 0.28 || uiBeats > lines.length * 0.6) f.push(`${uiBeats} of ${lines.length} lines have ui. Aim for 30 to 55%.`);
    if (uiTypes.size < 5) f.push(`Only ${uiTypes.size} ui types. Use at least 5 different ones.`);
    if (whips > 3) f.push(`${whips} whips. At most 3.`);
    if (sfx < lines.length * 0.27 || sfx > lines.length * 0.45) f.push(`${sfx} sfx lines of ${lines.length}. Put a fitting sfx on 30 to 40%.`);
    if (kitties < lines.length * 0.25) f.push(`Kittie is on ${kitties} lines. Put her on 30-45% (line 1, the point lines, the last line).`);
    if (deliveries < lines.length * 0.3) f.push(`Only ${deliveries} lines have a delivery. Give 35 to 50% a delivery so the voice is not flat.`);
    if (slides < lines.length * 0.22) f.push(`Only ${slides} slides. Slide 25 to 40% of the lines.`);
    if (natives > 3) f.push(`${natives} native lines. At most 3.`);
    if (punches > 5) f.push(`${punches} punch words. At most 5.`);
    if (f.length) throw new Error(f.join(" "));
    return plan.map((b, i) => ({
        text: lines[i], role: i === 0 ? "hook" : i === 1 ? "signal" : i === appLine ? "turn" : i === lines.length - 1 ? "punch" : b.role,
        cat: b.cat, bg: b.bg, pos: ["high", "low"].includes(b.pos || "") ? b.pos : "center",
        move: ["slide", "lift", "zoom", "whip"].includes(b.move || "") ? b.move : "cut",
        ui: b.ui || null, insert: b.insert || null, sfx: b.sfx || null, native: !!b.native, punch: b.punch || null, red: i === 0 ? b.red : null,
        delivery: DELIVERIES.includes(b.delivery) ? b.delivery : null,
        key: b.key && (lines[i] || "").split(/\s+/).some((w) => norm(w) === norm(b.key)) ? b.key : null,
    }));
}

export async function generateKitty(params: { topic?: KittyTopic; lane?: string; recentTopics?: string[]; avoid?: string[]; cta?: string; model?: string; ANTHROPIC_API_KEY: string }): Promise<KittyScript> {
    if (!CAT_IDS.length) throw new Error(`Kittie template not prepared at ${TEMPLATE} (run python src/prep.py there).`);
    const model = pickModel(params.model), key = params.ANTHROPIC_API_KEY;
    const topic = params.topic?.hook ? params.topic : await generateKittyTopic({ lane: params.lane, recentLanes: params.recentTopics, avoid: params.avoid, model, ANTHROPIC_API_KEY: key });
    console.log(`[Kittie] lane: ${topic.lane} · hook: ${topic.hook}`);
    // topic -> script -> cold "what did you learn" review (rewrites until the value lands)
    const draft = await writeKittyScript(topic, { model, ANTHROPIC_API_KEY: key });
    const pool = catPool();
    const beats = await askJson("Endo kittie · plan", model, planPrompt(draft.lines, draft.appLine, pool), "Plan the video now.", key, (v) => validatePlan(v, draft.lines, draft.appLine, pool), true);
    return { topic, title: draft.title, cta: "native", beats, caption: draft.caption, hashtags: draft.hashtags };
}

// a fresh picture-and-sound plan for a finished script (its lines and voice stay as they are)
export async function replanKitty(script: KittyScript, params: { model?: string; ANTHROPIC_API_KEY: string }): Promise<KittyScript> {
    const lines = script.beats.map((b) => b.text);
    const appLine = script.beats.findIndex((b) => /endumi app/i.test(b.text));
    const pool = catPool();
    const beats = await askJson("Endo kittie · plan", pickModel(params.model), planPrompt(lines, appLine, pool), "Plan the video now.", params.ANTHROPIC_API_KEY, (v) => validatePlan(v, lines, appLine, pool), true);
    return { ...script, beats };
}

// re-check a script handed back by the client before it renders
export function validateKitty(s: any): KittyScript {
    const lines = (s?.beats || []).map((b: any) => String(b.text || ""));
    const draft = validateScript({ lines, title: s?.title, caption: s?.caption, hashtags: s?.hashtags }, s.topic);
    const beats = validatePlan({ beats: s.beats }, draft.lines, draft.appLine);
    return { topic: s.topic, title: draft.title, cta: "native", beats, caption: draft.caption, hashtags: draft.hashtags };
}

// ---- Rendering: build (voice, cue sheet, composition) -> check -> render -> QA ----

function voiceSettings() {
    // ElevenLabs when configured (server/.env); the user's settings for Berta Berlin: speed 1.0,
    // stability 0.3, similarity 0.5, style exaggeration 1.0
    if (process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID) {
        const num = (v: string | undefined, d: number) => (v !== undefined && v !== "" && !isNaN(Number(v)) ? Number(v) : d);
        return {
            provider: "elevenlabs", voice: process.env.ELEVENLABS_VOICE_ID, model: process.env.ELEVENLABS_MODEL || "eleven_v4",
            voice_settings: {
                speed: num(process.env.ELEVENLABS_SPEED, 1.0), stability: num(process.env.ELEVENLABS_STABILITY, 0.3),
                similarity_boost: num(process.env.ELEVENLABS_SIMILARITY, 0.5), style: num(process.env.ELEVENLABS_STYLE, 1.0), use_speaker_boost: true,
            },
        };
    }
    return { provider: "edge", voice: "de-DE-KatjaNeural", rate: "+6%" };
}

type KittyJob = { id: string; title: string; dir: string; createdAt: string; status: "queued" | "rendering" | "done" | "failed"; progress: string; file?: string; seconds?: number; error?: string; caption: string; hashtags: string[] };
const jobs = new Map<string, KittyJob>();
let queue: Promise<void> = Promise.resolve();
const slug = (s: string) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "kittie";
const tail = (r: { err: string; log: string }, n = 4) => (r.err || r.log).trim().split("\n").slice(-n).join(" ").slice(0, 500);

async function renderJob(job: KittyJob) {
    job.status = "rendering";
    job.progress = "Recording the voice and aligning words…";
    const build = await run(["node", path.join(TEMPLATE, "src", "build.mjs"), job.dir], TEMPLATE);
    if (build.code !== 0) throw new Error(tail(build));
    const secs = build.log.match(/beats, ([\d.]+)s/);
    job.seconds = secs ? Number(secs[1]) : undefined;
    const npx = process.platform === "win32" ? ["cmd", "/c", "npx"] : ["npx"];
    job.progress = "Checking the composition…";
    const check = await run([...npx, "--yes", HYPERFRAMES, "check", "--json"], job.dir);
    const errors = (check.log.match(/"errorCount":\s*(\d+)/g) || []).map((m) => Number(m.split(":")[1])).reduce((a, b) => a + b, 0);
    if (errors) throw new Error(`HyperFrames check found ${errors} error(s). See ${job.dir}.`);
    job.progress = "Rendering frames…";
    const render = await run([...npx, "--yes", HYPERFRAMES, "render", "-f", "30", "-q", "delivery", "--video-frame-format", "png", "-o", "final.mp4"], job.dir, (text) => {
        const pct = [...text.matchAll(/(\d{1,3})%/g)].pop();
        if (pct) job.progress = `Rendering frames… ${pct[1]}%`;
        else if (/encod/i.test(text)) job.progress = "Encoding the video…";
    });
    const file = path.join(job.dir, "final.mp4");
    if (render.code !== 0 || !existsSync(file)) throw new Error(tail(render) || `Renderer exited with ${render.code}.`);
    job.progress = "QA: probing and pulling frames…";
    const qa = await run(["node", path.join(TEMPLATE, "src", "qa.mjs"), job.dir], TEMPLATE);
    if (qa.code !== 0) throw new Error(`QA failed: ${tail(qa)}`);
    job.file = file;
    job.status = "done";
    job.progress = "Done";
}

export function startKittyRender(input: { script: any }): { id: string } {
    const s = input.script || {};
    if (!s.topic?.hook) throw new Error("The script has no topic.");
    const script = validateKitty(s);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const id = `${stamp}-${slug(script.title)}-${Math.random().toString(36).slice(2, 6)}`;
    const job: KittyJob = { id, title: script.title, dir: path.join(KITTY_OUT, id), createdAt: new Date().toISOString(), status: "queued", progress: "Waiting for the renderer…", caption: script.caption, hashtags: script.hashtags };
    mkdirSync(job.dir, { recursive: true });
    writeFileSync(path.join(job.dir, "approved_script.json"), JSON.stringify({ ...script, ...voiceSettings(), theme: process.env.KITTY_THEME || "clean" }, null, 2));
    jobs.set(id, job);
    queue = queue.then(() => renderJob(job)).catch((e) => {
        job.status = "failed";
        job.error = e instanceof Error ? e.message : String(e);
    });
    return { id };
}

function jobFromDisk(id: string): KittyJob | null {
    const dir = path.join(KITTY_OUT, path.basename(id));
    const scriptFile = path.join(dir, "approved_script.json");
    if (!existsSync(scriptFile)) return null;
    const s = JSON.parse(readFileSync(scriptFile, "utf8"));
    const file = path.join(dir, "final.mp4");
    const done = existsSync(file) && existsSync(path.join(dir, "qa", "qa.json"));
    return {
        id: path.basename(id), title: s.title || "Kittie", dir, createdAt: statSync(scriptFile).mtime.toISOString(),
        status: done ? "done" : "failed", progress: done ? "Done" : "", error: done ? undefined : "No video was rendered (the server restarted?).",
        file: done ? file : undefined, caption: s.caption || "", hashtags: s.hashtags || [],
    };
}
const publicJob = (job: KittyJob) => ({
    id: job.id, title: job.title, createdAt: job.createdAt, caption: job.caption, hashtags: job.hashtags,
    status: job.status, progress: job.progress, seconds: job.seconds, error: job.error, ready: !!job.file,
});
export function getKittyJob(id: string) {
    const job = jobs.get(id) || jobFromDisk(id);
    return job ? publicJob(job) : null;
}
export function kittyVideoFile(id: string): string | null {
    const file = (jobs.get(id) || jobFromDisk(id))?.file;
    return file && existsSync(file) ? file : null;
}
export function kittyExport(id: string): { name: string; data: Uint8Array } | null {
    const job = jobs.get(id) || jobFromDisk(id);
    if (!job?.file || !existsSync(job.file)) return null;
    const base = slug(job.title);
    const caption = [job.caption, (job.hashtags || []).map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
    return { name: `${base}.zip`, data: storeZip([{ name: `${base}.mp4`, data: readFileSync(job.file) }, { name: "caption.txt", data: new TextEncoder().encode(caption + "\n") }]) };
}
export function listKittyJobs(limit = 40) {
    if (!existsSync(KITTY_OUT)) return [];
    return readdirSync(KITTY_OUT)
        .filter((d) => existsSync(path.join(KITTY_OUT, d, "approved_script.json")))
        .sort().reverse().slice(0, limit)
        .map((d) => getKittyJob(d)).filter(Boolean);
}
