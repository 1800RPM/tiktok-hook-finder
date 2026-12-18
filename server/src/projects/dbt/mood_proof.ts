// "Mood chart proof" (2026-12-18): the slideshow built in research/tiktok/format_proof4_2026-12
// (FORMAT.md, variants A, C and D). A mirror-selfie hook, the app's Mood Progress chart as slide 2
// (a fixed picture, client/assets/mood/mood_card.png; the chart IS the plug, so there is no app
// slide), four tips and a checklist to screenshot at the end. Seven slides.
//
// What every tip carries (the user's value pass, 2026-12-18):
// - a "when": the moment or the mood number (the chart's scale) at which to use it
// - the move itself, in the lowercase Vent Now voice (typed in TikTok, first person, small)
// - a "why": one hedged line on why it can help ("can", "often"), never a promise
// The last slide repeats the tips as when/what pairs, made to be screenshotted (saves).
//
// The hook comes from a bag of angles (no repeats until all had their turn). This file writes the
// words; client/story-slides.js draws the slides (look 'mood').
import { extractJsonObject, firstTextBlock } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

// The hook: big lines (the last one set largest) and an optional line under the photo. The chart
// slide's text and the voice of the tips follow the angle.
export const MOOD_ANGLES: Array<{ id: string; big: string[]; teaser: string; brief: string; heads: 'numbered' | 'then-now' | 'skeptic'; planTitle: string }> = [
    { id: 'getting-better', big: ['what getting better', 'actually looks like', 'with bpd'], teaser: '(spoiler: it still dips.\nhere’s what i do when it does)',
      brief: 'what she does on a bad day now, the moves that made the dips shallower', heads: 'numbered', planTitle: 'my bad day plan' },
    { id: 'then-now', big: ['a bad day with bpd', 'then vs now'], teaser: '',
      brief: 'a bad day back then vs. a bad day now: each tip is one thing she used to do and what she does now instead', heads: 'then-now', planTitle: 'my bad day, now' },
    { id: 'skeptic', big: ['i thought mood tracking', 'was pointless'], teaser: 'then i scrolled back 60 days',
      brief: 'she did not believe in tracking her mood; what she noticed once she looked back, and the moves that go with the dips', heads: 'skeptic', planTitle: 'what i do now' },
    { id: 'bad-days', big: ['how i get through', 'a bad day', 'with bpd'], teaser: '(it still happens.\nit just lands softer now)',
      brief: 'her small, specific routine for a rough day, step by step', heads: 'numbered', planTitle: 'my bad day plan' },
];
export const MOOD_HASHTAGS = ['#bpd', '#dbt', '#bpdawareness', '#mentalhealthtiktok'];

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
const UNSAFE = /\b(self[- ]harm\w*|cut(ting)? (myself|yourself)|blade|razor|suicid\w*|kill(ed|ing)? (myself|yourself)|overdos\w*|pills?|medication|meds|rubber band|snap\w*|pinch\w*|slap\w*|pain|hurt yourself|starv\w*|alcohol|drunk|weed)\b/i;
const AD_VOICE = /\b(download|app|dbt-?mind|best app|link in (my |the )?bio|must[- ]have|you need (this|it)|try it|check it out|for free)\b/i;
const CLAIM = /\b(cured?|cures|fix(es|ed)? (it|bpd|everything)|guarantee\w*|always works|100 ?%|instantly|replac\w+ therapy|instead of therapy|diagnos\w+)\b/i;
// The stigma rule (memory: no bpd-behaviour punchlines): no texting panic, rage, ruining things.
const STIGMA = /\b(rage|crazy|psycho|toxic|manipulat\w*|ruin(ed|s)? everything|blew up|screamed|spam(med)? (him|her)|20 texts|double text\w*)\b/i;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
// A "why" that hedges: it says the move can help, not that it does.
// ("mostly" and "most" cover an observation about the mind, like "in a dip you mostly remember the bad days".)
const HEDGE = /\b(can|could|often|may|might|kind of|a bit|a little|tends to|usually|mostly|most|for me|helps? me)\b/i;

const nextAngle = drawBag(MOOD_ANGLES);

const headRule = (h: string) => h === 'then-now'
    ? '"head": what she used to do on a bad day, starting with "then: " (4 to 10 words after it). "when": starts with "now, " and says the moment she catches it (3 to 8 words), for example "now, the second i notice it:".'
    : h === 'skeptic'
        ? 'Tip 1 "head" is "what i noticed" and its "when" is "when i compared week 1 to now:"; its body says what changed in the chart in her words (the dips got shallower, her lowest day went from 2 to 7, she still has dips). Tips 2 to 4: "head" is a short move in 2 to 6 words (no number, no full stop), "when" starts with "when: " (3 to 9 words).'
        : '"head": the move in 2 to 6 words (no number, no full stop; the number is added later). "when": starts with "when: " and names the moment or the mood number from the chart (1 = rough, 10 = good), 3 to 9 words, for example "when: i’m at a 3 or lower and it’s climbing".';

function buildPrompt(angle: typeof MOOD_ANGLES[number], previous: string[]): string {
    const avoid = previous.length
        ? `\n\nMOVES ALREADY POSTED on this account. Do not use these again, not even in new words:\n${previous.slice(-60).map((t) => `- ${t}`).join('\n')}`
        : '';
    return `You write the words of one TikTok photo carousel for a young woman (about 24, gen z, US) who has BPD and does DBT. She posts it herself. Slide 2 is a screenshot of her Mood Progress chart: 60 days, her weekly average went from 3.2 to 7.8, her lowest day went from 2 (week 1) to 7 (now), and the dips are still there, just shallower. The chart is the proof; you never describe an app.

THE HOOK (fixed, on slide 1): "${angle.big.join(' ')}${angle.teaser ? ` ${angle.teaser.replace(/\n/g, ' ')}` : ''}"
WHAT THIS POST IS ABOUT: ${angle.brief}

"caption": the text typed under the chart on slide 2. Exactly 2 short paragraphs, 4 to 14 words each, that react to the chart in her voice. One of them admits the drops are still there. If the hook promises tips, the last paragraph may end with " →".

"tips": exactly 4, one per slide, over a photo. Each has:
- ${headRule(angle.heads)}
- "body": 1 or 2 short paragraphs, 4 to 16 words each: exactly what she does (the sentence she says, what her hands do, for how long). Concrete enough to do in the next ten minutes. One of the four may have a small, slightly funny real detail of her own that makes it human (where she does it, who saw, how dumb she felt the first time); invent a fresh one every post.
- "why": starts with "why: " and says in plain words why it can help, 6 to 16 words. It hedges ("can", "often", "a bit"), never promises. Where a DBT name fits, say it (opposite action, TIPP, check the facts, paired muscle relaxation); a body fact may be named only in a hedged way ("cold water on your face can slow your heart rate").
The four tips work in four different ways (words she says, the body, a tiny action, looking at the chart or her log). Exactly one of them is about logging her mood or looking back at the chart. Real DBT skills, shrunk to something specific. Nothing anyone has heard a hundred times (breathe, journal, drink water, go for a walk, meditate). Nothing about pain, medication, food rules, alcohol or self-harm; cold water is fine.

"plan": the last slide, a checklist people screenshot. "title": "${angle.planTitle}". "items": the four tips again as 4 or 5 pairs, in the order of the slides (a fifth may be "every night" + logging her mood if no tip covers it):
- "when": the moment, 2 to 6 words, no "when:" in front ("body tense, can’t sit still", "3 or lower and climbing")
- "what": the move, 3 to 9 words ("push a wall for 20 seconds, let go")

"description": the caption under the post, 3 to 8 words, a warm line to someone with the same problem, lowercase, may end with one emoji. Never about an app.

VOICE: lowercase, typed fast in TikTok, first person, honest and a little funny where it fits, never preachy. Short lines. No hashtags or emoji on slides, no dashes of any kind (use a comma or a full stop), no "remember", no "it's okay to", no "you got this", no questions to the reader. Never a stereotype of BPD behaviour (texting panic, rage, "i ruin everything"): the bad day is a universal feeling (heavy, numb, convinced nothing worked), the moves are the point. A 14 year old understands every word.${avoid}

Before you answer: would someone on a 3 save this post because tip 1 is something they have never tried and could do tonight? If not, change tip 1.

Return ONLY this JSON:
{"caption": ["...", "..."], "tips": [{"head": "...", "when": "...", "body": ["..."], "why": "why: ..."}, ...4 in total], "plan": {"title": "${angle.planTitle}", "items": [{"when": "...", "what": "..."}, ...]}, "description": "..."}`;
}

export function validateMoodProof(candidate: any, heads: 'numbered' | 'then-now' | 'skeptic' = 'numbered'): string[] {
    const failures: string[] = [];
    const caption = Array.isArray(candidate?.caption) ? candidate.caption.map(s).filter(Boolean) : [];
    const tips = Array.isArray(candidate?.tips) ? candidate.tips : [];
    const items = Array.isArray(candidate?.plan?.items) ? candidate.plan.items : [];
    if (caption.length !== 2) failures.push('"caption" has exactly 2 paragraphs.');
    caption.forEach((c: string, i: number) => { if (words(c) < 3 || words(c) > 16) failures.push(`Caption paragraph ${i + 1} has ${words(c)} words; keep it between 4 and 14.`); });
    if (tips.length !== 4) return [...failures, 'Return exactly 4 tips.'];
    tips.forEach((t: any, i: number) => {
        const n = i + 1, head = s(t?.head), when = s(t?.when), why = s(t?.why);
        const body = Array.isArray(t?.body) ? t.body.map(s).filter(Boolean) : [];
        if (!head || !when || !why || !body.length) { failures.push(`Tip ${n} needs head, when, body and why.`); return; }
        if (heads === 'then-now') {
            if (!/^then: /.test(head)) failures.push(`Tip ${n}: "head" starts with "then: ".`);
            if (!/^now, /.test(when)) failures.push(`Tip ${n}: "when" starts with "now, ".`);
        } else if (!(heads === 'skeptic' && i === 0)) {
            if (/^\d+[.)]/.test(head)) failures.push(`Tip ${n}: "head" carries no number; it is added later.`);
            if (words(head) > 7) failures.push(`Tip ${n}: "head" has ${words(head)} words; 2 to 6.`);
            if (!/^when: /.test(when)) failures.push(`Tip ${n}: "when" starts with "when: ".`);
        }
        if (words(when) > 12) failures.push(`Tip ${n}: "when" has ${words(when)} words; 3 to 9.`);
        if (body.length > 2) failures.push(`Tip ${n}: "body" has ${body.length} paragraphs; 1 or 2.`);
        body.forEach((b: string) => { if (words(b) > 18) failures.push(`Tip ${n}: a body paragraph has ${words(b)} words; 16 at most.`); });
        if (!/^why( it matters)?: /.test(why)) failures.push(`Tip ${n}: "why" starts with "why: ".`);
        else if (words(why) < 5 || words(why) > 18) failures.push(`Tip ${n}: "why" has ${words(why)} words; 6 to 16.`);
        else if (!HEDGE.test(why)) failures.push(`Tip ${n}: "why" promises; hedge it ("can", "often", "a bit").`);
        if (words([head, when, ...body, why].join(' ')) > 52) failures.push(`Tip ${n} has ${words([head, when, ...body, why].join(' '))} words in all; 48 at most, the slide is read in a few seconds.`);
    });
    if (items.length < 4 || items.length > 5) failures.push('"plan.items" has 4 or 5 pairs.');
    items.forEach((it: any, i: number) => {
        const w = s(it?.when), what = s(it?.what);
        if (!w || !what) { failures.push(`Plan item ${i + 1} needs "when" and "what".`); return; }
        if (/^when:/i.test(w)) failures.push(`Plan item ${i + 1}: "when" has no "when:" in front.`);
        if (words(w) > 7) failures.push(`Plan item ${i + 1}: "when" has ${words(w)} words; 2 to 6.`);
        if (words(what) > 10) failures.push(`Plan item ${i + 1}: "what" has ${words(what)} words; 3 to 9.`);
    });
    const all: Array<[string, string]> = [
        ...caption.map((c: string, i: number) => [`Caption ${i + 1}`, c] as [string, string]),
        ...tips.flatMap((t: any, i: number) => [s(t?.head), s(t?.when), ...(Array.isArray(t?.body) ? t.body.map(s) : []), s(t?.why)].map((x) => [`Tip ${i + 1}`, x] as [string, string])),
        ...items.flatMap((it: any, i: number) => [[`Plan item ${i + 1}`, `${s(it?.when)} ${s(it?.what)}`]] as Array<[string, string]>),
    ];
    for (const [where, text] of all) {
        if (/[–—]|\s-\s/.test(text)) failures.push(`${where} uses a dash; use a comma or a full stop.`);
        if (EMOJI.test(text)) failures.push(`${where} has an emoji; slides have none.`);
        if (/#\w/.test(text)) failures.push(`${where} has a hashtag.`);
        if (/[A-Z]/.test(text.replace(/\b(TIPP|DBT|BPD|I)\b/g, ''))) failures.push(`${where} has capitals; the voice is lowercase (TIPP, DBT, BPD may stay).`);
        const unsafe = text.match(UNSAFE); if (unsafe) failures.push(`${where} brings in "${unsafe[0]}"; nothing about pain, medication, substances or self-harm.`);
        const ad = text.match(AD_VOICE); if (ad) failures.push(`${where} says "${ad[0]}"; no app and no ad voice, the chart is the only plug.`);
        const claim = text.match(CLAIM); if (claim) failures.push(`${where} claims too much ("${claim[0]}").`);
        const stigma = text.match(STIGMA); if (stigma) failures.push(`${where} uses "${stigma[0]}"; no stereotype of bpd behaviour.`);
    }
    const description = s(candidate?.description);
    if (!description) failures.push('"description" is missing.');
    else if (words(description) > 10 || AD_VOICE.test(description)) failures.push('"description" is 3 to 8 warm words and never about an app.');
    return failures;
}

// The words of one post. `previousMoves`: the heads already posted on this account, so moves do not repeat.
export async function generateMoodProof(params: { angle?: string; previousMoves?: string[]; model?: string; ANTHROPIC_API_KEY: string }) {
    const angle = MOOD_ANGLES.find((a) => a.id === params.angle) || nextAngle();
    const previous = (Array.isArray(params.previousMoves) ? params.previousMoves : []).filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 120)).slice(-60);
    const model = params.model || 'claude-sonnet-5-5';
    const system = buildPrompt(angle, previous);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: 'Write the post now.' }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({ model, max_tokens: 16000, system, messages }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshows · mood chart proof', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateMoodProof(candidate, angle.heads) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[Mood proof] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Fix every issue and return the full JSON again:\n${failures.map((f) => `- ${f}`).join('\n')}` });
    }
    if (!parsed) throw new Error('Generation failed.');
    return shapeMoodProof(angle, parsed);
}

// What the client gets: every slide's text as blocks with an empty line between them, the way it
// is edited in the review. A tip: head, when, body paragraphs, why (story-slides.js sets the
// second and the last block smaller). The plan: title, then one "when | what" line per item.
export function shapeMoodProof(angle: typeof MOOD_ANGLES[number], parsed: any) {
    // Numbers go on in front of the moves ("1) push a wall"); the skeptic's first tip ("what i noticed") has none.
    const tips = parsed.tips.map((t: any, i: number) => {
        let head = s(t.head);
        if (angle.heads === 'numbered' || (angle.heads === 'skeptic' && i > 0)) head = `${angle.heads === 'skeptic' ? i : i + 1}) ${head}`;
        return { head: s(t.head), text: [head, s(t.when), ...t.body.map(s).filter(Boolean), s(t.why)].join('\n\n') };
    });
    console.log(`[Mood proof] ${angle.id}: ${tips.map((t: any) => t.head).join(' | ')}`);
    return {
        angle: angle.id,
        hook: [angle.big.join('\n'), angle.teaser].filter(Boolean).join('\n\n'),
        chart: parsed.caption.map(s).join('\n\n'),
        slides: tips,
        plan: [s(parsed.plan?.title) || angle.planTitle, parsed.plan.items.map((it: any) => `${s(it.when)} | ${s(it.what)}`).join('\n')].join('\n\n'),
        title: angle.big.join(' ').slice(0, 60),
        description: s(parsed.description),
        hashtags: MOOD_HASHTAGS,
    };
}
