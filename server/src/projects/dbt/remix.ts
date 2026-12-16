// Remix: turn a winning TikTok photo carousel into our own DBT-Mind Studio recipe, gated by the pre-post scorer.
// 1. ScrapeCreators (1 credit) fetches the post: caption, stats, slide images (up to 6, HEIC skipped).
// 2. Sonnet 5.5 reads the slides, names the structure (format, slide roles, hook shape) and writes our version as a
//    recipe in the top5_slideshows.json item shape, following the voice rules and studio/APP_FACTS.md.
// 3. Gate: the 3 hooks go through compareDrafts (relative model + Claude pick). If the goal comes out "below" or a
//    red flag stays, Sonnet rewrites once more with that feedback (max 2 rewrite rounds).
// 4. The recipe is saved to studio/remixes.json and shows under "Your remixes" in Studio -> Top 5 slideshows.
// Routes:
//   POST   /studio/remix          { url, goal: shares|saves|views }   ~1 credit + ~$0.05-0.15
//   DELETE /studio/remix/<id>
// Remixes are merged into GET /studio/top5?kind=slideshow by ugc_studio.ts (loadRemixes).
import path from 'path';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { logClaudeUsage } from '../../claude_usage';
import { compareDrafts } from './post_scorer';

type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; ANTHROPIC_API_KEY?: string; SCRAPE_CREATORS_API_KEY?: string };

const MODEL = 'claude-sonnet-5-5';
const MAX_REWRITES = 2;
// Content audit 2026-12-13 (studio_content_audit/REPORT.md): these words made our notebook clone abstract ("loud" 3x).
const VAGUE = ['loud', 'too much', 'big feelings', 'feel everything', 'a lot going on', 'heavy', 'intense', 'overwhelming', 'messy'];
// Printed prompts copied from the original (ALL-CAPS lines, "say out loud") are not our words, so they are skipped.
const ownWords = (t: string) => String(t || '').split('\n').filter((l) => l.trim() && l !== l.toUpperCase()).join('\n').replace(/out loud/gi, '');
const vagueHits = (texts: string[]) => VAGUE.filter((w) => texts.some((t) => new RegExp(`\\b${w}\\b`, 'i').test(ownWords(t))));
const studioDir = (d: Deps) => path.join(d.OUTLIER_DIR, 'studio');
const remixFile = (d: Deps) => path.join(studioDir(d), 'remixes.json');

export async function loadRemixes(outlierDir: string): Promise<any[]> {
    try { const j = JSON.parse(await readFile(path.join(outlierDir, 'studio', 'remixes.json'), 'utf8')); return Array.isArray(j.items) ? j.items : []; } catch { return []; }
}
async function saveRemixes(d: Deps, items: any[]) {
    await mkdir(studioDir(d), { recursive: true });
    await writeFile(remixFile(d), JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 1));
}

// --- 1. fetch the post ---
const sniff = (b: Buffer) => (b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : null);
export async function fetchPost(d: Deps, url: string) {
    if (!d.SCRAPE_CREATORS_API_KEY) throw Object.assign(new Error('SCRAPE_CREATORS_API_KEY is not set'), { status: 500 });
    const r = await fetch(`https://api.scrapecreators.com/v2/tiktok/video?url=${encodeURIComponent(url)}`, { headers: { 'x-api-key': d.SCRAPE_CREATORS_API_KEY }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw Object.assign(new Error(`ScrapeCreators error ${r.status}`), { status: 502 });
    const a: any = (await r.json() as any)?.aweme_detail;
    if (!a) throw Object.assign(new Error('No post found at this URL'), { status: 404 });
    const imgs: any[] = a.image_post_info?.images || [];
    if (!imgs.length) throw Object.assign(new Error('This is a video, not a photo carousel. Remix works on slideshows.'), { status: 400 });
    const slides: { mime: string; buf: Buffer }[] = [];
    for (const img of imgs.slice(0, 8)) {
        for (const u of (img.display_image?.url_list || []) as string[]) {
            try {
                const res = await fetch(u, { signal: AbortSignal.timeout(20000) });
                if (!res.ok) continue;
                const buf = Buffer.from(await res.arrayBuffer());
                const mime = sniff(buf);
                if (mime && buf.length < 4_500_000) { slides.push({ mime, buf }); break; }
            } catch { /* try the next url */ }
        }
    }
    const s = a.statistics || {};
    return {
        id: String(a.aweme_id), handle: String(a.author?.unique_id || ''), followers: Number(a.author?.follower_count) || null, desc: String(a.desc || ''),
        url: `https://www.tiktok.com/@${a.author?.unique_id}/photo/${a.aweme_id}`, slideCount: imgs.length,
        plays: Number(s.play_count) || 0, shares: Number(s.share_count) || 0, saves: Number(s.collect_count) || 0, comments: Number(s.comment_count) || 0, slides,
    };
}

// --- 2. write our version ---
const VOICE = `Voice rules (hard):
- lowercase TikTok voice, short lines, slide 1 hook under 12 words; no app name, no emojis in the hook
- never a BPD behaviour as a punchline ("texting panic", "rage", "i ruin everything"); the BPD feeling sits with the person, not as stigma. That includes checking replies or read receipts, counting how fast someone texted back, being sure someone is leaving, testing people (review 2026-12-16: "they texted back last time too" slipped through): the fear may be said plainly, the anxious checking behaviour never shows
- vulnerability is wanted: a quiet, honest confession of a universal fear (being left, being "a lot", not being the favourite) is not stigma; winners say the scary sentence plainly
- concrete beats abstract: every slide carries one thing a reader can picture or keep (2am, the heater in the car, a named skill, a real step); never the vague words ${VAGUE.join(', ')}; no therapy-speak ("hold space", "validate", "journey", "healing")
- no fake discovery ("i found this app", "my friend showed me"): the founder built dbt-mind, say "i built this one" if the app is named
- the app appears at most once, as one slide that looks like the others (or a native mention), never on slide 1, never in the hook
- no promises to cure or fix; only claims that match the app facts below
- the caption is part of the post's voice: no "free to download", "link in bio" or other call to action; if the founder line is used, once, plainly, e.g. "(i made dbt-mind for nights like that)"
- performance rules from our data: aimed at one specific person ("for the friend who…", "send this to your person") shares ~3x more than plain "you"; love/relationship notes are the top share format; tips lists earn saves, not shares; ad feel kills shares; 1-6 slides for share posts`;

// Faithful clone (user 2026-12-12: the first clones "look completely different than the original"): one of our slides
// per original slide, same order, same look; only the words and the content change. Images are made from the original
// slide as reference (studio_system.ts), text is styled like the original's.
const FAITHFUL = (a: RemixAccount) => `FAITHFUL CLONE: our post must look like the original at first glance. Make exactly one slide per original slide, in the same order (same count), and for each one add:
 "src": the original slide number it copies,
 "kind": "person_photo" | "object_photo" | "graphic" (designed/illustrated slide, e.g. Canva layout, cartoon, collage) | "screenshot" | "app",
 "change": what to change in that slide's picture so it is ours while EVERYTHING else stays (layout, framing, pose, colours, style, light). Name the replaced things concretely (e.g. "the deodorant cans become a cold-water glass, an ice pack and a stress ball, same arrangement"; "the two Minion cut-outs become a calm cartoon cloud before and after"). ${a.character ? 'In person photos the person becomes Tess (our persona); keep the pose, framing and vibe; her outfit may be similar in style, not identical.' : 'This account never shows a person: in person photos the person is removed and the same scene/objects stay, or a hand or object takes the place.'} Never keep the original's brand names, app icons, logos, @handles or watermarks.
 "origText": REQUIRED: the original's text of that slide, verbatim, including handwriting and printed prompts (prompt / answer); "" only if the slide has no text at all,
 "text": our text: same length, line breaks and shape as origText (a rating line stays a rating line, a title stays a title),
 "textInImage": true whenever the original's text is PART OF THE PICTURE: handwriting on a note, page or book, printed text on paper or an object, a sign, a whiteboard, or the lettering of a designed graphic. Then the image model rewrites that writing in the picture itself with our text, in the same handwriting or lettering, and we add nothing on top. For handwriting our text reads like a real person's private note about big feelings (BPD/DBT, never a BPD-behaviour punchline), fits the same space and keeps the same line breaks; a printed prompt plus a handwritten answer stay two parts (prompt line, empty line, answer). false only when the original's text is a TikTok-style overlay sitting on top of the photo.
 "textStyle": {"y": vertical centre of the text block, 0 top to 1 bottom, "color": "#hex", "outline": "none"|"shadow"|"black", "box": null or "#hex" (TikTok text background), "size": "s"|"m"|"l", "align": "center"|"left"|"right", "sub": true if the lines after the first are a much smaller subtitle (a title plus a small description line)} as in the original (if the slide has several text blocks, describe the main one and put the others into "text" on new lines only if they sit together). For an overlay ("textInImage" false) our text has at most the original overlay's word count plus 30%: never add the in-picture writing to the overlay (review 2026-12-16: a 4-word title became a 20-word block over the journal).
The original's app slide (a screenshot or mention of their app) becomes our "app" slide with "app": true. If the original's slide is a product shot (a book cover, a journal, a product lying in the scene, its only text the product's name), our app slide is a phone lying in that same scene and its "text" is "" (empty): the screen speaks, never a question, a feature line or a pitch on it. If the original has no app slide, turn the second-to-last slide into the app slide in the same look. Hook on slide 1 keeps the original hook's shape. Never "series", "part 1" or "pt 1".`;

const recipeSchema = `Return ONLY one JSON object:
{"analysis": {"format": "...", "structure": "slide roles in order, e.g. hook / 5 tips / question", "hookShape": "the pattern of the original hook", "whyItWorks": "one sentence"},
 "item": {"name": "short name of our version", "why": "one sentence: what the original proves and why our version should work",
   "recipe": {"filmMinutes": number, "lengthSec": number of slides,
     "youNeed": ["..."], "steps": [{"text": "..."}],
     "textOnScreen": {"options": ["hook A", "hook B", "hook C"], "when": "Slide 1 only; ...", "style": "how the text looks, matching the original's look"},
     "slides": [{"n": 1, "text": "slide 1 text = hook A", "image": "what the photo/graphic shows", "shot": "shot id if asked"}, {"n": 2, "text": "...", "image": "...", "app": true only for the one app slide}],
     "sound": {"search": ["...", "..."], "why": "..."},
     "caption": "...", "hashtags": ["#..."], "pinnedComment": "...", "sounds": [{"title": "...", "artist": "..."}],
     "beforePosting": ["check 1", "check 2", "More options > Content disclosure > Your brand is switched on"]}}}
Keep the original's structure, slide count (max 8), pacing and look, but every line is new and about DBT skills / big emotions. The 3 hook options must differ in shape, not just wording. If a hook names a number ("5 skills", "top 3"), our slides must deliver exactly that many items.`;

async function claude(d: Deps, content: any[], attempt = 1): Promise<any> {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': d.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, max_tokens: 16000, messages: [{ role: 'user', content }] }),
        signal: AbortSignal.timeout(180000),
    });
    const j: any = await r.json();
    if (!r.ok) throw Object.assign(new Error(j?.error?.message || `Claude error ${r.status}`), { status: 502 });
    logClaudeUsage('studio-remix', j);
    const txt = String(j.content?.find((c: any) => c.type === 'text')?.text || '');
    let out: any;
    try { out = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch {
        console.warn('[remix] unreadable recipe, stop', j.stop_reason, 'attempt', attempt);
        if (attempt < 2) return claude(d, content, attempt + 1);
        throw Object.assign(new Error('Remix returned no readable recipe. Try again.'), { status: 502 });
    }
    return { out, usd: ((Number(j.usage?.input_tokens) || 0) * 3 + (Number(j.usage?.output_tokens) || 0) * 15) / 1e6 };
}

const KINDS = new Set(['person_photo', 'object_photo', 'graphic', 'screenshot', 'app']);
const cleanItem = (it: any, faithful = false) => {
    const r = it?.recipe || {};
    const slides = (Array.isArray(r.slides) ? r.slides : []).slice(0, 8).map((s: any, i: number) => ({ n: i + 1, text: String(s?.text || ''), image: String(s?.image || ''), ...(s?.app ? { app: true } : {}), ...(s?.shot && !s?.app ? { shot: String(s.shot).toUpperCase().slice(0, 1) } : {}),
        ...(faithful ? { src: Math.max(1, Math.round(Number(s?.src) || i + 1)), kind: KINDS.has(s?.kind) ? s.kind : 'object_photo', change: String(s?.change || s?.image || ''), origText: String(s?.origText || ''), textInImage: s?.textInImage === true && s?.kind !== 'app' && !s?.app, textStyle: s?.textStyle && typeof s.textStyle === 'object' ? s.textStyle : null } : {}) }));
    const options = (r.textOnScreen?.options || []).map(String).filter(Boolean).slice(0, 3);
    if (slides.length < 2 || options.length < 2) throw Object.assign(new Error('Remix returned an incomplete recipe. Try again.'), { status: 502 });
    if (slides[0].app) delete slides[0].app; // the app is never slide 1
    // Test 2026-12-12: an app slide at slide 2 reads as an ad. Move it to the second-to-last place (before the closer).
    const ai = slides.findIndex((x: any) => x.app);
    if (!faithful && ai > 0 && ai < Math.ceil(slides.length / 2) && slides.length >= 4) {
        const [app] = slides.splice(ai, 1);
        slides.splice(slides.length - 1, 0, app);
        slides.forEach((x: any, i: number) => { x.n = i + 1; });
    }
    slides[0].text = options[0];
    return { name: String(it.name || 'Remix'), why: String(it.why || ''), recipe: { ...r, slides, textOnScreen: { ...(r.textOnScreen || {}), options } } };
};
// 2026-12-14: a rewrite round sometimes returns only the slides, so the caption, hashtags and sounds were lost (notebook clone had no caption).
// Fields the rewrite leaves out are carried over from the version it rewrote.
const CARRY = ['caption', 'hashtags', 'pinnedComment', 'sounds', 'sound', 'beforePosting', 'youNeed', 'steps', 'filmMinutes', 'lengthSec'];
const carryOver = (prev: any, next: any) => {
    for (const k of CARRY) {
        const v = next.recipe[k];
        if ((v == null || v === '' || (Array.isArray(v) && !v.length)) && prev?.recipe?.[k] != null) next.recipe[k] = prev.recipe[k];
    }
    return next;
};

// --- 3. gate ---
async function gate(d: Deps, id: string, item: any, goal: string) {
    const opts: string[] = item.recipe.textOnScreen.options;
    const base = item.recipe.slides;
    const variants = opts.map((h, i) => ({ label: String.fromCharCode(65 + i), slides: base.map((s: any, k: number) => (k === 0 ? { ...s, text: h } : s)) }));
    const c = await compareDrafts(d as any, { itemId: id, goal, variants, caption: item.recipe.caption || '' });
    const best = c.variants.find((v: any) => v.label === (c.agree ? c.modelPick : c.judgePick || c.modelPick)) || c.variants[0];
    const band = best.relative?.[goal]?.band || 'usual';
    const bad = (best.flags || []).filter((f: any) => f.level === 'bad');
    // Audit 2026-12-13: "usual" passed 86% of the time, so only "above" passes now.
    return { pass: band === 'above' && !bad.length, bestIndex: c.variants.indexOf(best), band, flags: best.flags || [], reason: c.reason, agree: c.agree, relative: best.relative, costUsd: c.costUsd };
}

// --- 3b. content check (audit 2026-12-13: the notebook clone passed every check with copy rated 0.5-1/10) ---
// Judges OUR words against the ORIGINAL's slides before any image is made. Anchors (P15, 2026-12-13): four engines from
// real niche winners, each with a weak version, plus a keepable-value rule for list posts (the fonts clone).
// Regression set: server/test/studio_checks (run.ts). ~$0.03-0.05 per call.
const CONTENT_DIMS = ['mechanism', 'specific', 'truth', 'payoff', 'voice', 'appFit'];
export const CONTENT_MIN = 7, CONTENT_DIM_MIN = 5;
export async function contentCheck(d: Deps, post: { slides: { buf: Buffer; mime: string }[]; desc?: string }, recipe: any) {
    const slides = (recipe.slides || []) as any[];
    const vague = vagueHits(slides.map((s) => s.text || ''));
    const content: any[] = post.slides.flatMap((s, i) => [{ type: 'text', text: `ORIGINAL slide ${i + 1}:` }, { type: 'image', source: { type: 'base64', media_type: s.mime, data: s.buf.toString('base64') } }]);
    content.push({ type: 'text', text: `The ORIGINAL above is a winning TikTok photo slideshow (caption: """${String(post.desc || '').slice(0, 300)}"""). We cloned it 1:1 for DBT-Mind (a DBT skills app for people with BPD and big emotions); pictures copy the original, only the words change. OUR words, slide by slide:
${slides.map((s) => `${s.n}.${s.app || s.kind === 'app' ? ` [app slide: a phone showing our app, in place of original slide ${s.src || s.n}]` : ''}${s.textInImage ? ' [written in the picture]' : ''} "${String(s.text || '').replace(/\n/g, ' / ')}"`).join('\n')}
Caption: "${String(recipe.caption || '').slice(0, 300)}"
${vague.length ? `Vague words found by our lint: ${vague.join(', ')}.` : ''}

Judge OUR words like a strict TikTok editor who has seen thousands of winners. Judge only whether these words would get sent or saved like the original's: do not mark them down for staying close to the original's wording, or for not naming DBT or the app (most winners never name their product). Score 0-10 each:
- mechanism: does ours keep the original's emotional engine (why people send/save it: a love test, a scary confession with an exception, a keepable list, a reveal)? Same structure with the engine gone = 2.
- specific: does every slide with words hand the reader one thing to picture, keep or say (a time, an object, a named skill, a real step, an exact sentence)? In a note or confession, one plain, big sentence a person would say to someone's face IS the concrete thing: "i don't think i've ever felt as comfortable with another human as i have with you" scores 8+ with no object in it. Metaphors ("loud", "storm"), therapy-speak and greeting-card filler = low. A slide with no words (an envelope, a reveal, the product in the scene) is part of the engine, not a gap.
- truth: does it sound like a real person said the scary sentence plainly? Universal fears (being left, being too much) said honestly are good; a BPD behaviour as a punchline (texting panic, rage, "i ruin everything") = 0; so is any slide about checking replies, how fast someone texted back, or being sure someone is leaving.
- payoff: does the last slide pay off exactly what slide 1 and any printed prompt promise?
- voice: native lowercase TikTok voice, no ad tone, no therapy-speak, no greeting-card filler.
- appFit: does the app slide feel like part of the post (an item in the list, the tool that makes the content, or the phone in the scene) rather than an ad wedged into it? If the original slide it replaces is itself a product or app slide (e.g. the product lying in the scene with no text), an app slide with no text or a short line is exactly as natural: score it like the original's (7+), and it does not break the flow between hook and payoff, just as the original's product slide does not. A short honest "i built this" line is allowed by our rules; judge the rest. If there is no app slide, score appFit on the caption alone (no ad tone = 8+).
Keepable value rule: if the original is a list whose value is named things a viewer keeps (font names, product or app names, titles, exact phrases, steps), every list slide of ours must hand over an equally keepable thing of our own in the same role (a named skill with its exact step, an exact sentence to say). Invented stand-ins for real named things (made-up movie titles, fake brands, labels that look like the original's but name nothing) mean the value is gone: mechanism and specific at most 3.
Anchors from real winners (share rate = shares/plays), one per engine, each with a weak version:
- Love test + scary confession with an exception (notebook journal, printed prompt "WRITE DOWN THE THOUGHTS YOU'RE TOO SCARED TO LOOK AT"): 9/10 "if you love your best friend, send this to her." + "i don't care who leaves me, just please not you." · 9/10 our rewrite "send this to the friend / who picks up at 2am." + "my head says everyone / leaves eventually. / you're the only one / it's been wrong about." (a hook that picks the friend by something flattering and concrete is as good as an unconditional one; it only fails when sending it makes the sender confess being a burden) · 1/10 "send this to the friend who stayed when it got loud" + "you stayed when my feelings got too loud. thank you. i noticed." (sender confesses being a burden, abstract "loud", past-tense thank-you, the scary prompt never paid off)
- Forever promise revealed in a note (5.2%): 9/10 "as long as i'm alive, you'll always have someone who's proud of you in everything." · 3/10 "thank you for staying when i couldn't explain what i felt. you never made it smaller." (a report about the past, gives the receiver nothing)
- Receiver-framed message (6.0%): 8/10 "the person who, / sent you this, / wants you to know," then the gift on the last slide (the post becomes the sender's message) · 5/10 "before 2023 ends" + a paragraph of listed generic thank-yous (0.7%: nothing only this friend would get)
- Thank-you note (5.0%): 8/10 "thank you for being exactly who you are and for offering me a friendship i've wanted and needed my whole life." (names the gift) · 1/10 "thank you. i noticed." (names nothing). Each engine stands on its own: a thank-you that names the gift, a forever promise or a reveal needs no fear or exception.
- Keepable self-help list (6% saves): 9/10 "take a shower and change all of your clothes, even your socks and underwear." / "pour yourself a big, cold glass of water and drink it. all of it." (one physical step per slide, care voice) · 3/10 a font list cloned as skill cards on invented movie titles ("the frozen face bowl"): the font names, the reason it was saved, are gone
overall = your honest 0-10 for "would this get sent/saved like the original", not an average. For every slide below 7, write one concrete rewrite instruction (what to say instead, not "make it better").
Return ONLY JSON: {"scores":{${CONTENT_DIMS.map((k) => `"${k}":0`).join(',')}},"overall":0,"why":"one sentence","slides":[{"n":1,"score":0,"fix":"..."}]}` });
    const r = await claude(d, content);
    const o = r.out || {};
    const scores: Record<string, number> = {};
    for (const k of CONTENT_DIMS) scores[k] = Math.max(0, Math.min(10, Number(o.scores?.[k]) || 0));
    if (vague.length) scores.specific = Math.min(scores.specific, 6);
    const overall = Math.max(0, Math.min(10, Number(o.overall) || 0));
    const fixes = (Array.isArray(o.slides) ? o.slides : []).map((x: any) => ({ n: Number(x.n), score: Number(x.score) || 0, fix: String(x.fix || '').slice(0, 300) })).filter((x: any) => x.n && x.score < 7 && x.fix);
    const pass = overall >= CONTENT_MIN && Object.values(scores).every((v) => v >= CONTENT_DIM_MIN) && !vague.length;
    return { pass, overall, scores, why: String(o.why || '').slice(0, 300), fixes, vague, usd: r.usd, at: new Date().toISOString() };
}

// --- 3c. line polish (owner 2026-12-16: clone slide text "super casual and boring") ---
// The writer drafts each slide once from rule lists. Here every text slide after the hook gets 5 new drafts written
// against the owner's gold/cringe ratings (research/tiktok/hook_lab/gold_cringe.json, lines from top carousels in
// LINE_BANK.md), then a separate judge call picks per slide between the current line and the 5 drafts (shuffled
// labels, current line included so a polish can never make it worse). 2 Claude calls, ~$0.04-0.07 per clone.
const LINE_CRAFT = `Line craft (every line must earn its slide):
- each line carries ONE of: a weird specific detail (a time, an object, a named skill, a number), a twist or reframe that turns the sentence over, or an exact sentence a person would say out loud
- generic labels and noun lists are banned ("informational diet", "self care", "boundaries" alone); orders with no detail are banned ("go run."); so are greeting-card comfort promises ("i will always be by your side no matter what")
- say the scary or tender sentence plainly, in the reader's own words, not a therapist's
GOLD (owner rated: "our slides should sound like this"), with the reason:
- "me? leave you??." / "you think i'm not serious?" (teasing, talks straight to one person)
- "the person who sent you this wants you to know," (the post becomes the sender's message)
- "what men don't understand about women but SHOULD" (a twist at the end)
- "The Feelings Wheel" (a named tool you can look up, not a label)
- "Struggling to answer the question "where do you want to be when you grow up?" because you can't see a life beyond your struggle" (an exact quoted question plus the real feeling behind it)
- "behind all the crying, behind all the anger, is just a kid who is trying to make everyone proud." (reframe: what it looks like vs what it is)
- "awareness is what turns anxious love into secure love" (one line that turns a state into another)
- "never stop flirting. ... women don't want to be chased once, they want to feel chosen over and over again." (rule + a reason with a twist)
MID (owner: flat, not ours): "this is for you" · "go run. even if your unmotivated." · "informational diet" · "i just want to tell you, thank you for coming into my life ... i really appreciate you so much." · "I wanna know your struggles so I can help and love you the right way."
CRINGE (owner: never): "example: he takes longer than usual to text back" (BPD stigma) · "When you feel sad, always remember you have me. I will always be by your side no matter what or where." (empty promise)`;

export async function polishLines(d: Deps, recipe: any): Promise<{ usd: number; changed: { n: number; from: string; to: string }[] }> {
    const slides = (recipe.slides || []) as any[];
    const targets = slides.filter((s) => s.n > 1 && !s.app && s.kind !== 'app' && String(s.text || '').trim());
    if (!targets.length) return { usd: 0, changed: [] };
    const words = (t: string) => String(t || '').split(/\s+/).filter(Boolean).length;
    const ctx = slides.map((s) => `${s.n}.${s.app || s.kind === 'app' ? ' [app slide]' : ''} "${String(s.text || '').replace(/\n/g, ' / ')}"`).join('\n');
    const spec = targets.map((s) => `slide ${s.n}: original "${String(s.origText || '').replace(/\n/g, ' / ')}" · ours now "${String(s.text).replace(/\n/g, ' / ')}" · ${s.textInImage ? 'written in the picture: same space and line breaks as the original' : `overlay: at most ${Math.max(words(s.origText || s.text) + Math.ceil(words(s.origText || s.text) * 0.3), 3)} words`}`).join('\n');
    const w = await claude(d, [{ type: 'text', text: `We cloned a winning TikTok carousel for DBT-Mind (a DBT skills app for people with BPD and big emotions). Our post now, slide by slide:
${ctx}
${VOICE}

${LINE_CRAFT}

For each slide below write 5 NEW drafts of our line. Same role and shape as the original line (a list item stays a list item, a confession stays a confession), same topic thread as the post, lowercase unless the original is caps. The 5 drafts must differ in approach (detail / twist / exact sentence / reframe), not just wording. Use " / " for line breaks.
${spec}
Return ONLY JSON: {"slides":[{"n":2,"drafts":["...","...","...","...","..."]}]}` }]);
    const drafts = new Map<number, string[]>();
    for (const x of (Array.isArray(w.out?.slides) ? w.out.slides : [])) drafts.set(Number(x.n), (Array.isArray(x.drafts) ? x.drafts : []).map(String).filter(Boolean).slice(0, 5));
    // Judge: current line + drafts, shuffled, labelled A-F, so position and "the original wording" carry no weight.
    const sets = targets.map((s) => {
        const pool = [String(s.text).replace(/\n/g, ' / '), ...(drafts.get(s.n) || [])];
        const order = pool.map((t, i) => ({ t, cur: i === 0, r: Math.random() })).sort((a, b) => a.r - b.r);
        return { s, order };
    });
    const j = await claude(d, [{ type: 'text', text: `You are a strict TikTok editor. For each slide of this DBT-Mind carousel pick the ONE line that a reader is most likely to screenshot, save or send, judged by the owner's taste below. The whole post for context:
${ctx}

${LINE_CRAFT}

Disqualify any line that breaks a voice rule (BPD behaviour as a punchline, checking replies, therapy-speak, cure promises, fake app discovery) or does not fit the slide's role in the post.
${sets.map(({ s, order }) => `slide ${s.n} (original: "${String(s.origText || '').replace(/\n/g, ' / ')}"):\n${order.map((o, i) => `  ${String.fromCharCode(65 + i)}. ${o.t}`).join('\n')}`).join('\n')}
Return ONLY JSON: {"slides":[{"n":2,"pick":"C","why":"one short reason"}]}` }]);
    const picks = new Map<number, string>((Array.isArray(j.out?.slides) ? j.out.slides : []).map((x: any) => [Number(x.n), String(x.pick || '').trim().toUpperCase().slice(0, 1)]));
    const changed: { n: number; from: string; to: string }[] = [];
    for (const { s, order } of sets) {
        const k = (picks.get(s.n) || 'A').charCodeAt(0) - 65;
        const win = order[k];
        if (!win || win.cur) continue;
        const to = win.t.split(' / ').join('\n');
        changed.push({ n: s.n, from: s.text, to });
        s.text = to;
    }
    return { usd: w.usd + j.usd, changed };
}

export type RemixAccount = { id: string; name: string; character: string | null; rules: string; shots: string[] };
export type FetchedPost = Awaited<ReturnType<typeof fetchPost>>;

// opts (Studio system): account = who posts it (character + allowed shot types), post = already fetched
// (scout cache, no extra credit), avoid = recent hooks of that account, sounds = pool to pick 3 from.
export async function remixPost(d: Deps, body: any, opts: { account?: RemixAccount; post?: FetchedPost; avoid?: string[]; sounds?: { title: string; artist: string }[]; faithful?: boolean } = {}) {
    if (!d.ANTHROPIC_API_KEY) throw Object.assign(new Error('ANTHROPIC_API_KEY is missing'), { status: 500 });
    const url = String(body?.url || '').trim();
    if (!opts.post && !/^https?:\/\/(www\.|vm\.|vt\.|m\.)?tiktok\.com\//i.test(url)) throw Object.assign(new Error('A TikTok post URL is required'), { status: 400 });
    const goal = ['shares', 'saves', 'views'].includes(body?.goal) ? body.goal : 'shares';
    const post = opts.post || await fetchPost(d, url);
    const existing = await loadRemixes(d.OUTLIER_DIR);
    // A second clone of the same post for the same account ("make more like this") gets its own id.
    const base = opts.account ? `clone-${opts.account.id}-${post.id}` : `remix-${post.id}`;
    const id = opts.account && existing.some((x) => x.id === base) ? `${base}-${Date.now().toString(36)}` : base;
    if (!opts.account && existing.some((x) => x.id === id && x.goal === goal)) throw Object.assign(new Error('This post is already remixed for this goal. Delete the old remix to redo it.'), { status: 409 });
    let appFacts = '';
    try { appFacts = await readFile(path.join(studioDir(d), 'APP_FACTS.md'), 'utf8'); } catch { /* optional */ }

    const imgContent = post.slides.flatMap((s, i) => [{ type: 'text', text: `Original slide ${i + 1}:` }, { type: 'image', source: { type: 'base64', media_type: s.mime, data: s.buf.toString('base64') } }]);
    const intro = `This TikTok photo carousel by @${post.handle} got ${post.plays} plays, ${post.shares} shares and ${post.saves} saves (${post.slideCount} slides; ${post.slides.length} shown). Caption: """${post.desc.slice(0, 500)}"""
Write OUR version for DBT-Mind (a DBT skills app for people with BPD and big emotions), made by a male German founder. Goal of the post: ${goal}.
${opts.account ? `It is posted on our account "${opts.account.name}". ${opts.account.rules}
${opts.faithful ? FAITHFUL(opts.account) : `Every non-app slide gets a "shot": one of ${opts.account.shots.join(', ')} (S arm selfie, B mirror selfie, A friend took it, F partner photo, C room wide, D object close-up, E flat lay from above, G outdoor scene, H POV hands). The "image" line describes a real phone photo for that shot${opts.account.character ? '' : ' with NO person, face or body in it'}. Never copy the original's person, outfit, pose, room or objects: new clothes, new place. No writing anywhere in the photo (no notes, signs, labels, screens with text, handwriting): all text sits in "text". Never "series", "part 1" or "pt 1": every post stands alone. The app slide sits in the second half, never slide 1 or 2.`}` : 'It is posted on a faceless/UGC-style account.'}
${opts.avoid?.length ? `This account already posted these hooks; do not repeat their topic or hook shape:\n- ${opts.avoid.slice(0, 20).join('\n- ')}` : ''}
${opts.sounds?.length ? `Pick 3 sounds for it from this list (copy title and artist exactly) into "sounds": [{"title","artist"}]:\n${opts.sounds.map((x) => `${x.title} – ${x.artist}`).join('\n')}` : ''}
${VOICE}

App facts (only claim what is here):
${appFacts.slice(0, 3000)}

${recipeSchema}`;
    let usd = 0;
    const first = await claude(d, [...imgContent, { type: 'text', text: intro }]);
    usd += first.usd;
    const analysis = first.out.analysis || {};
    let item = cleanItem(first.out.item, opts.faithful);
    const rounds: any[] = [];
    let g = await gate(d, id, item, goal);
    usd += g.costUsd;
    rounds.push({ hooks: item.recipe.textOnScreen.options, band: g.band, flags: g.flags.map((f: any) => f.text), pass: g.pass });
    for (let i = 0; i < MAX_REWRITES && !g.pass; i++) {
        const fb = `Your recipe was checked by our pre-post scorer for the goal ${goal}. The best hook came out "${g.band}" versus an account's usual post${g.flags.length ? `, with these problems:\n- ${g.flags.map((f: any) => f.text).join('\n- ')}` : ''}.
Rewrite the recipe so it fixes this, keeping the original's structure${opts.faithful ? ' and every faithful-clone field (src, kind, change, origText, textInImage, textStyle) for every slide' : ''}. Here is your last version:
${JSON.stringify(item)}
${VOICE}
${recipeSchema}`;
        const next = await claude(d, [...imgContent, { type: 'text', text: intro }, { type: 'text', text: fb }]);
        usd += next.usd;
        item = carryOver(item, cleanItem(next.out.item, opts.faithful));
        g = await gate(d, id, item, goal);
        usd += g.costUsd;
        rounds.push({ hooks: item.recipe.textOnScreen.options, band: g.band, flags: g.flags.map((f: any) => f.text), pass: g.pass });
    }
    // Put the winning hook first, so slide 1 and the picked option match.
    const putBest = () => { const hooks = item.recipe.textOnScreen.options; if (g.bestIndex > 0) { const [w] = hooks.splice(g.bestIndex, 1); hooks.unshift(w); item.recipe.slides[0].text = hooks[0]; g.bestIndex = 0; } };
    putBest();
    // Content check on faithful clones: judged against the original's slides; one rewrite with its notes if it fails.
    let content: any = null;
    const polish: any[] = [];
    const runPolish = async () => { try { const p = await polishLines(d, item.recipe); usd += p.usd; polish.push(...p.changed); } catch (e: any) { console.warn('[remix] line polish failed', e.message); } };
    if (opts.faithful) {
        await runPolish();
        content = await contentCheck(d, post, item.recipe);
        usd += content.usd;
        if (!content.pass) {
            const fb = `An editor compared your words with the ORIGINAL slides above and scored them ${content.overall}/10 (${Object.entries(content.scores).map(([k, v]) => `${k} ${v}`).join(', ')}): ${content.why}
${content.vague.length ? `Remove these vague words: ${content.vague.join(', ')}.\n` : ''}Fix per slide:
- ${content.fixes.map((f: any) => `slide ${f.n}: ${f.fix}`).join('\n- ') || 'see the scores'}
Rewrite the recipe: keep the original's emotional engine, one concrete picture per slide, the scary sentence said plainly, and a last slide that pays off slide 1. Keep every faithful-clone field (src, kind, change, origText, textInImage, textStyle) for every slide. Your last version:
${JSON.stringify(item)}
${VOICE}
${recipeSchema}`;
            const next = await claude(d, [...imgContent, { type: 'text', text: intro }, { type: 'text', text: fb }]);
            usd += next.usd;
            const prev = content;
            item = carryOver(item, cleanItem(next.out.item, opts.faithful));
            g = await gate(d, id, item, goal);
            usd += g.costUsd;
            rounds.push({ hooks: item.recipe.textOnScreen.options, band: g.band, flags: g.flags.map((f: any) => f.text), pass: g.pass, content: true });
            putBest();
            await runPolish();
            content = await contentCheck(d, post, item.recipe);
            usd += content.usd;
            content.before = { overall: prev.overall, scores: prev.scores, why: prev.why };
        }
    }

    let cover: string | null = null;
    if (post.slides[0]) {
        const ext = post.slides[0].mime === 'image/png' ? 'png' : post.slides[0].mime === 'image/webp' ? 'webp' : 'jpg';
        cover = `media/${id}-1.${ext}`;
        await mkdir(path.join(studioDir(d), 'media'), { recursive: true });
        await writeFile(path.join(studioDir(d), cover), post.slides[0].buf);
    }
    const out = {
        id, kind: 'slideshow', remix: true, goal, ...(opts.account ? { account: opts.account.id, clone: true } : {}), ...(opts.faithful ? { faithful: true } : {}), rank: 100 + existing.length, createdAt: new Date().toISOString(),
        name: item.name, why: item.why,
        original: { handle: `@${post.handle}`, url: post.url, plays: post.plays, sharePct: post.plays ? Math.round((post.shares / post.plays) * 10000) / 100 : null, savePct: post.plays ? Math.round((post.saves / post.plays) * 10000) / 100 : null, followers: post.followers, cover, whatHappens: `${analysis.structure || ''}${analysis.whyItWorks ? ` · ${analysis.whyItWorks}` : ''}` },
        analysis, recipe: item.recipe,
        gate: { pass: g.pass, band: g.band, relative: g.relative, flags: g.flags, reason: g.reason, agree: g.agree, rounds },
        ...(content ? { content } : {}),
        ...(polish.length ? { polish } : {}),
        costUsd: Math.round(usd * 10000) / 10000,
    };
    await saveRemixes(d, [...existing.filter((x) => x.id !== id), out]);
    return { item: out };
}

export async function handleRemixRoute(req: Request, cleanPath: string, method: string, d: Deps): Promise<Response | null> {
    if (!cleanPath.startsWith('/studio/remix')) return null;
    try {
        if (cleanPath === '/studio/remix' && method === 'POST') return d.sendJSON(await remixPost(d, await req.json().catch(() => ({}))));
        const m = cleanPath.match(/^\/studio\/remix\/([\w-]+)$/);
        if (m && method === 'DELETE') {
            const items = await loadRemixes(d.OUTLIER_DIR);
            if (!items.some((x) => x.id === m[1])) return d.sendJSON({ error: 'Remix not found' }, 404);
            await saveRemixes(d, items.filter((x) => x.id !== m[1]));
            return d.sendJSON({ ok: true });
        }
        return null;
    } catch (e: any) {
        return d.sendJSON({ error: e.message || 'Remix failed' }, e.status || 500);
    }
}
