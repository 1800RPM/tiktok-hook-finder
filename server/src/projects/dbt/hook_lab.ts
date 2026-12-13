// Hook Lab (Studio → Tools → Hooks): take a winning slideshow hook, break it into its template, and write BPD versions
// that keep the template, ranked by our scorer and by how that template does inside real accounts.
//
// Learns from research/tiktok/hook_lab/ (built by build_bank.mjs, taxonomy.mjs, tag.mjs, templates.mjs):
//   bank.jsonl      one row per real post: hook, bracket, source, in-account percentiles (pctShares/pctSaves/pctViews), template tag
//   templates.json  hook templates with median in-account percentile, best real examples, flops and our own hooks
// Results (gitignored, per server): research/tiktok/outlier_finder/studio/hooks/history.json
//
//   GET  /studio/hooks/state              templates summary + running/finished jobs + recent results
//   POST /studio/hooks/adapt  {hook, bracket?, url?, goal, account?}   background job (3 Sonnet calls, ~$0.05, ~60 s)
//   POST /studio/hooks/results/<id>/star  {star: boolean}
import path from 'path';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { logClaudeUsage } from '../../claude_usage';
import { relativeFor, FEATS } from './post_scorer';
import { fetchPost } from './remix';

type Deps = { sendJSON: (data: any, status?: number) => Response; OUTLIER_DIR: string; ANTHROPIC_API_KEY?: string; SCRAPE_CREATORS_API_KEY?: string };
const MODEL = 'claude-sonnet-5-5';
const labDir = (d: Deps) => path.resolve(d.OUTLIER_DIR, '..', 'hook_lab');
const histFile = (d: Deps) => path.join(d.OUTLIER_DIR, 'studio', 'hooks', 'history.json');

async function readJSON<T>(f: string, fb: T): Promise<T> { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return fb; } }
let bankCache: { at: number; rows: any[] } | null = null;
async function loadBank(d: Deps): Promise<any[]> {
    if (bankCache && Date.now() - bankCache.at < 10 * 60 * 1000) return bankCache.rows;
    let rows: any[] = [];
    try { rows = (await readFile(path.join(labDir(d), 'bank.jsonl'), 'utf8')).split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)); } catch { /* not built yet */ }
    bankCache = { at: Date.now(), rows };
    return rows;
}
const loadTemplates = (d: Deps) => readJSON<any[]>(path.join(labDir(d), 'templates.json'), []);

async function claude(d: Deps, content: any[], tag: string, maxTokens = 6000, retry = true): Promise<{ out: any; usd: number }> {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': d.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }] }),
        signal: AbortSignal.timeout(150000),
    });
    const j: any = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || `Claude error ${r.status}`);
    logClaudeUsage(tag, j);
    const txt = String(j.content?.find((c: any) => c.type === 'text')?.text || '');
    const usd = ((Number(j.usage?.input_tokens) || 0) * 3 + (Number(j.usage?.output_tokens) || 0) * 15) / 1e6;
    try { return { out: JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)), usd }; } catch {
        if (retry) { const again = await claude(d, content, tag, maxTokens, false); return { out: again.out, usd: usd + again.usd }; }
        console.warn('[hooks] bad JSON', tag, j.stop_reason, txt.slice(0, 200).replace(/\s+/g, ' '), '…', txt.slice(-200).replace(/\s+/g, ' '));
        throw new Error('Claude returned no readable JSON. Try again.');
    }
}

// ---------------------------------------------------------------- rules (collected from every format we built)
const RULES = `Hook rules for DBT-Mind (hard):
- makes sense in 2 seconds: everyday words, one idea, about 5-12 words in the main line; lowercase TikTok voice
- share test: would she send it to a friend, her partner or the group chat?
- "bpd" sits inside the grammar ("from a girl with bpd", "my bpd brain", "as a girl with bpd") or in the bracket line, never tacked on at the end; or name a DBT skill/therapist when the template has an authority slot
- a hook word like weird / bizarre / tiny / physical must be something the slides can keep for every point
- never a BPD behaviour as the topic or punchline: texting panic, "ok." texts, rage, "i ruin everything", splitting on people, "didn't text back"; the feeling sits with the person, not as stigma
- no stock clichés as the whole topic: dry texts, favorite person, 0 to 100, "i'm fine"
- never a question as the hook: a statement, list title or pov (a question on slide 1 costs shares, -0.15 percentile across 85 posts in 17 accounts); turn "do you ever…?" into "things i do when…"
- no clinical labels in the hook (splitting, FP, dysregulation, emotional dysregulation), no persona labels (lover girl, overthinker), no 2am/3am framing
- no clickbait words (insane, unthinkable, shocking), no "bestie", no therapy-speak, no emojis, no app name
- never "part 2", "pt 1", "series": every post stands alone
- the bracket line stays short: 3-8 words, one idea (not "a girl with bpd and her fiancé, these saved us")
- variety: at most ONE version about a fight or argument, and never imply the person with BPD starts fights; no "saved my life" literally (suicide-adjacent for this audience): use "actually helped", "got me through"
- no cure promises; a bracket may state a result in plain words ("these actually helped", "from a girl with bpd")
What 2,699 real slideshow posts showed (percentile inside each account, 50 = the account's usual post):
- hooks aimed at or about a specific person (partner, friend, "someone who…") beat hooks that talk to "you": shares 67 vs 42
- near-loss stories ("rules we made after we almost…") lead on shares; scripts to say/ask lead on saves (89); self-recognition shapes (signs, pov, quiz, "thought it was my personality") flop on shares
- a "(from a girl who…)" credential bracket lifts saves, a bracket alone changes nothing; 7-9 words in the main line is the best length
- hooks that name BPD do well (shares 62, saves 69) when the BPD sits with the person, not as a joke`;

const LINT: [RegExp, string][] = [
    [/\b(insane|unthinkable|shocking|bestie|lover ?girl|overthinker)\b/i, 'clickbait or persona word'],
    [/\b([23] ?am)\b/i, 'late-night framing'],
    [/\b(splitting|dysregulation|dysregulated|\bfp\b|favou?rite person)\b/i, 'clinical label or cliché'],
    [/\b(part|pt)\.? ?\d|\bseries\b/i, 'series framing'],
    [/\b(rage|raging|i ruin|texting panic|dry text|didn'?t text back|lash(ed)? out|crazy|psycho|toxic)\b/i, 'BPD behaviour as punchline'],
    [/dbt[- ]?mind/i, 'app name'],
    [/saved my life/i, '"saved my life" (suicide-adjacent)'],
    [/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'emoji'],
];
// SIGNALS.md 2026-12-12: a question on slide 1 costs shares (in-account percentile -0.15, n 85 posts / 17 accounts). Only the main line counts.
const AUX = 'do|does|did|is|are|am|can|could|would|should|have|has|will';
export const isQuestion = (h: string) => /\?/.test(h) || new RegExp(`^((${AUX}|ever)\\s|(why|what|how|who|where|when)\\s+(${AUX})\\b)`, 'i').test(h.trim());
const lint = (h: string, b?: string | null) => [...LINT.filter(([re]) => re.test(`${h} ${b || ''}`)).map(([, why]) => why), ...(words(h).length > 14 ? ['main line too long'] : []), ...(isQuestion(h) ? ['question hook (costs shares)'] : [])];

// Share of the original's template words (everything that is not a slot) our version keeps.
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
function keptRatio(skeletonWords: string[], version: string) {
    if (!skeletonWords.length) return null;
    const v = new Set(words(version));
    return Math.round((skeletonWords.filter((w) => v.has(w)).length / skeletonWords.length) * 100) / 100;
}

const ACCOUNT_VOICE: Record<string, string> = {
    tess: 'Posted by Tess (25, a woman with BPD who uses DBT skills; first person "i", "a girl with bpd" fits her).',
    faceless: 'Posted on a faceless account (no person shown). Never "i", "me", "my": use "you" or neutral. The voice must not claim to be a girl with BPD; use neutral or second-person framing, a "from a dbt therapist"-style bracket only if true to the template, or the founder\'s voice ("i built this one") only if the app is named.',
};

// ---------------------------------------------------------------- the job
async function adapt(d: Deps, body: any) {
    if (!d.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is missing');
    const goal = ['shares', 'saves', 'views'].includes(body?.goal) ? body.goal : 'shares';
    const account = ['tess', 'faceless'].includes(body?.account) ? body.account : null;
    let hook = String(body?.hook || '').trim().slice(0, 300);
    let bracket = String(body?.bracket || '').trim().slice(0, 200);
    const url = String(body?.url || '').trim();
    let source: any = null;
    const img: any[] = [];
    if (url) {
        const post = await fetchPost(d as any, url); // 1 ScrapeCreators credit
        source = { url: post.url, handle: post.handle, plays: post.plays, shares: post.shares, saves: post.saves };
        if (post.slides[0]) img.push({ type: 'text', text: 'Slide 1 of the original:' }, { type: 'image', source: { type: 'base64', media_type: post.slides[0].mime, data: post.slides[0].buf.toString('base64') } });
    }
    // From a clone: slide 1 of the copied post is passed in, no extra credit.
    if (!img.length && body?.image?.buf) img.push({ type: 'text', text: 'Slide 1 of the original:' }, { type: 'image', source: { type: 'base64', media_type: body.image.mime || 'image/jpeg', data: Buffer.from(body.image.buf).toString('base64') } });
    if (!source && body?.source) source = body.source;
    if (!hook && !img.length) throw new Error('Paste a hook or a TikTok link');
    const [templates, bank, hist] = await Promise.all([loadTemplates(d), loadBank(d), readJSON<any[]>(histFile(d), [])]);
    const recentAngles: string[] = [...new Set(hist.slice(0, 15).flatMap((h: any) => (h.versions || []).slice(0, 4).map((v: any) => String(v.angle || '').toLowerCase()).filter(Boolean)))].slice(0, 40);
    let usd = 0;

    // 1. Break the hook down and match it to a template.
    const list = templates.map((t: any) => `${t.slug}: ${t.skeleton} (${t.mechanism})`).join('\n');
    const a = await claude(d, [...img, { type: 'text', text: `${hook ? `A TikTok slideshow hook (slide 1 text): """${hook}"""${bracket ? `\nIts bracket/sub line: """${bracket}"""` : ''}` : 'Read the hook (main line) and its bracket/sub line from the slide 1 image above.'}
Break it down. Known hook templates:
${list || '(none yet)'}
Return ONLY JSON: {"hook": "main line verbatim", "bracket": "sub line verbatim or null", "template": "best matching slug or other", "skeleton": "the hook with its swappable parts as [slots], fixed words kept verbatim", "slots": {"slot": "words used"}, "fixedWords": ["the words that make the template recognisable"], "mechanism": "why people share/save it, one phrase", "trigger": "what the viewer feels in second 1", "goalFit": "shares|saves|views", "wordCount": n}` }], 'studio-hooks-analyze', 8000);
    usd += a.usd;
    const an = a.out;
    hook = String(an.hook || hook);
    bracket = an.bracket && an.bracket !== 'null' ? String(an.bracket) : bracket;
    const tpl = templates.find((t: any) => t.slug === an.template) || null;

    // Evidence: real winners and flops of this template, our own hooks of it, and the best BPD-niche hooks overall.
    const fmt = (r: any) => `"${r.hook}${r.bracket ? ` (${String(r.bracket).replace(/^\(|\)$/g, '')})` : ''}"${r.pctShares != null ? ` · share pct ${Math.round(r.pctShares * 100)} / save pct ${Math.round((r.pctSaves ?? 0) * 100)} in @${r.account}` : ''}`;
    const same = bank.filter((r) => r.template === an.template && r.source !== 'ours' && r.pctShares != null);
    const winners = [...same].sort((x, y) => (y[goal === 'saves' ? 'pctSaves' : 'pctShares'] ?? 0) - (x[goal === 'saves' ? 'pctSaves' : 'pctShares'] ?? 0)).slice(0, 8);
    const flops = [...same].sort((x, y) => (x.pctShares ?? 1) - (y.pctShares ?? 1)).slice(0, 4);
    const ours = bank.filter((r) => r.source === 'ours' && r.template === an.template).slice(0, 8);
    const niche = bank.filter((r) => r.source === 'niche' && (r.pctShares ?? 0) >= 0.9 && r.template !== an.template).sort(() => Math.random() - 0.5).slice(0, 8);

    // 2. Write BPD versions that keep the template. From a clone the slides already exist, so every version must title them.
    const slidesCtx: string[] = Array.isArray(body?.slides) ? body.slides.map((x: any) => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 9) : [];
    const fit = slidesCtx.length ? `\nOur slideshow is already made. Its other slides say, in order:\n${slidesCtx.map((t, i) => `${i + 2}. ${t}`).join('\n')}\nEvery version is a hook for exactly THESE slides: a viewer who swipes on must get what the hook promised. The topic is set by the slides: first say to yourself in 3-6 words what the slides are about, then put that subject in every version. Never add a life situation, event or person the slides do not mention (no "moving in", "wedding season", "job hunting" if the slides do not say so). Versions differ only in wording, template fidelity and bracket.` : '';
    const g = await claude(d, [{ type: 'text', text: `You adapt a proven TikTok slideshow hook for DBT-Mind (a DBT skills app for people with BPD and big emotions). The goal is ${goal}.
Original hook: "${hook}"${bracket ? `\nOriginal bracket line: "${bracket}"` : ''}
Its template: ${an.skeleton} · mechanism: ${an.mechanism} · fixed words: ${(an.fixedWords || []).join(', ')}${fit}
${account ? ACCOUNT_VOICE[account] : 'Account not set: write for a woman with BPD posting in first person.'}
${recentAngles.length && !slidesCtx.length ? `Moments and angles used in our recent runs, do not reuse them: ${recentAngles.join(' · ')}` : ''}
${winners.length ? `Real posts of this template that beat their own account's usual (percentile inside the account):\n${winners.map(fmt).join('\n')}` : ''}
${flops.length ? `Same template, flopped inside their account (avoid what they do):\n${flops.map(fmt).join('\n')}` : ''}
${ours.length ? `Our own hooks of this template (do not repeat their topic):\n${ours.map((r) => `"${r.hook}${r.bracket ? ` (${String(r.bracket).replace(/^\(|\)$/g, '')})` : ''}"`).join('\n')}` : ''}
${niche.length ? `Voice reference, top hooks from BPD/mental-health accounts (other templates, for tone only, never copy):\n${niche.map(fmt).join('\n')}` : ''}
${RULES}

Write 8 versions${slidesCtx.length ? '' : ', each a different topic'}:
- 4 FAITHFUL versions (placement "faithful"): keep the original's charged adjective (bizarre, uncomfortable, harsh, hidden, weird…), its relationship/authority slot (mom, boyfriend, therapist, men…) and its other fixed words VERBATIM; change only the topic slot. A viewer who saw the original must recognise it instantly.
- 4 FREER versions (placement "free"): same template, may also swap the relationship slot or the bracket.
Hard rules for this list (from a review of our last outputs):
- At most ONE of the 8 may mention a fight, argument or breakup. Never "without starting a fight", "stopped fighting", "without scaring them off". Default to calm, loving or everyday moments.
- Every version must be unmistakably about life with BPD or big emotions and what helps (DBT skills, a therapist, how someone can love/support her): at least 5 of 8 say "bpd", "dbt" or "therapist" in the main line or bracket. A generic lifestyle hook (routines, apps, dating) without that is a fail.
${slidesCtx.length ? '' : `- Prefer one specific emotional moment from her own life over vague filler like "big emotions", "feel everything", "feelings get loud" (max 1 version may use such a phrase). Invent the moments yourself; every version a different one.
`}- "from a girl with bpd" in max 3 versions, "actually" in max 2. A bracket is optional; vary it or drop it. Never "send this to him!".
- No DBT skill names (dear man, opposite action, distress tolerance, wise mind, tipp) in the main line unless the template has a therapist/authority slot; a stranger must get it in 2 seconds.
${slidesCtx.length ? '' : `- Moments must differ, also from our recent runs (list below if any): crying, sunday, dinner, birthday, bathroom, car together max 1 of 8. Every version a different area of her life; never the same time of day twice.\n`}- Bracket = a credential or a result in 3-6 words, never a scene ("for the bus ride after therapy" is wrong): 5 different tips must all fit under it, else drop it.
- Keep a fixed word only if it keeps its meaning; if it turns meaningless ("ask the same person for a hug"), swap it for the closest phrase that does.
- Never frame her as a problem to calm, fix or manage ("bpd girlfriend hacks", "calm your girlfriend"). Crying or reacting is never the punchline; the helpful move is the star.
- Main line at most ${(an.wordCount ? Number(an.wordCount) : words(hook).length) + 3} words. Bracket = one idea, no comma, no "!", never gives away the slides.
- Clean grammar: read it aloud; if the template's grammar ("…that will…") breaks with the new topic, rephrase minimally.
Return ONLY JSON: {"versions": [{"hook": "main line", "bracket": "sub line or null", "placement": "faithful|free", "angle": "the topic in 3-5 words", "why": "one short phrase"}]}` }], 'studio-hooks-write', 16000);
    usd += g.usd;
    const maxWords = (an.wordCount ? Number(an.wordCount) : words(hook).length) + 3;
    const versions = (Array.isArray(g.out.versions) ? g.out.versions : []).slice(0, 10)
        .map((v: any) => ({ hook: String(v.hook || '').trim(), bracket: v.bracket && v.bracket !== 'null' ? String(v.bracket).replace(/[()]/g, '').trim() || null : null, placement: String(v.placement || 'free'), angle: String(v.angle || ''), why: String(v.why || '') }))
        .filter((v: any) => v.hook);
    if (versions.length < 2) throw new Error('No versions came back. Try again.');

    // 3. Rate the original + every version as slide 1 for our scorer, plus a direct pick.
    const all = [{ hook, bracket: bracket || null, original: true }, ...versions];
    const r = await claude(d, [{ type: 'text', text: `Rate each TikTok slideshow hook (slide 1 text of a 6-slide photo carousel) as a viewer scrolling would feel it. Goal: ${goal}.
${all.map((v, i) => `${i}. "${v.hook}"${v.bracket ? ` (${String(v.bracket).replace(/^\(|\)$/g, '')})` : ''}`).join('\n')}
Return ONLY JSON: {"rated": [{"i": n, "format": "tips_list|personal_story|relatable_meme|pov|quote_or_affirmation|love_or_relationship_note|question_or_quiz|other", "addressee": "none|viewer_you|a_specific_person|group", ${FEATS.map((k) => `"${k}": 1-5`).join(', ')}, "clear2s": 1-5, "note": "main strength or weakness, short"}], "ranking": [indices from best to worst for ${goal}, original included], "reason": "one sentence on the winner"}
(send_to_someone = "I need to send this to X"; ad_feel 5 = obvious promo; text_amount 1 = few words; clear2s = understood in 2 seconds)
Rank like a sharp creator from this niche: a version that keeps the original's charged words and only swaps the topic usually wins; concrete everyday moments beat vague feelings; fight angles, jargon, long brackets and anything implying the person with BPD causes trouble lose.` }], 'studio-hooks-rate', 16000);
    usd += r.usd;
    const rated: any[] = Array.isArray(r.out.rated) ? r.out.rated : [];
    const ranking: number[] = (Array.isArray(r.out.ranking) ? r.out.ranking : []).map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n < all.length);
    const STOP = new Set(['the', 'a', 'an', 'and', 'of', 'for', 'in', 'on', 'that', 'this', 'with', 'is', 'it']);
    let skel = words([...(an.fixedWords || []), String(an.skeleton || '').replace(/\[[^\]]*\]/g, ' ')].join(' ')).filter((w) => !STOP.has(w));
    if (skel.length < 2) skel = words(hook).filter((w) => !STOP.has(w));
    skel = [...new Set(skel)];
    let fightSeen = 0, stockSeen = 0;
    const tplStat = tpl ? { slug: tpl.slug, skeleton: tpl.skeleton, n: tpl.n, accounts: tpl.accounts, medPctShares: tpl.medPctShares, medPctSaves: tpl.medPctSaves, medPctViews: tpl.medPctViews, lowEvidence: !!tpl.lowEvidence } : null;
    const out: any[] = [];
    for (const [i, v] of all.entries()) {
        const f = { ...(rated.find((x) => Number(x.i) === i) || rated[i] || {}) };
        const rel = await relativeFor(d as any, f, 6);
        const flagsV = lint(v.hook, v.bracket);
        const txt = `${v.hook} ${v.bracket || ''}`;
        if (!(v as any).original) {
            if (/\b(fight|fights|fighting|argument|argue|breakup|broke up)\b/i.test(txt) && ++fightSeen > 1) flagsV.push('another fight angle');
            if (/without (starting a fight|scaring|pushing)|stopped fighting/i.test(txt)) flagsV.push('implies she causes trouble');
            if (/\b(dear man|opposite action|distress tolerance|wise mind|tipp|radical acceptance)\b/i.test(v.hook) && !/therapist|counsel|psychiatrist|dbt/i.test(String(an.skeleton))) flagsV.push('skill jargon in hook');
            if (/i'?m fine/i.test(txt)) flagsV.push('"i\'m fine" cliché');
            if (words(v.hook).length > maxWords) flagsV.push('longer than the original');
            if (v.bracket && /[,!]/.test(v.bracket)) flagsV.push('bracket has two ideas');
            if (!/\b(bpd|dbt|therap\w*|counsel\w*|psychiatr\w*|anxi\w*|emotion\w*|feel\w*|overwhelm\w*|spiral\w*|panic\w*|shame|lonely|cry\w*|sad\w*|hard day|bad day|reassur\w*|safe|calm\w*|heal\w*|trigger\w*|sensitive|abandon\w*|attachment)\b/i.test(txt)) flagsV.push('lost the BPD angle');
            if (account === 'faceless' && /from (a|an|the) (girl|woman)|as a girl|\b(i|me|my|i'm|i've)\b/i.test(txt)) flagsV.push('faceless account speaks as "i"');
            if (/\b(calm|fix|manage|handle) (your|her|a) (bpd )?(girlfriend|gf|girl|partner)\b|girlfriend hacks/i.test(txt)) flagsV.push('frames her as a problem');
            if (v.bracket && words(v.bracket).length > 6) flagsV.push('bracket too long or a scene');
            const stock = txt.match(/\b(cry\w*|sunday\w*|dinner\w*|birthday\w*|bathroom\w*|car)\b/i);
            if (stock && ++stockSeen > 1) flagsV.push('stock moment again');
        }
        const judgeRank = ranking.indexOf(i);
        out.push({ ...v, original: !!(v as any).original, features: Object.fromEntries(FEATS.map((k) => [k, f[k]])), clear2s: Math.min(5, Math.max(1, Math.round(Number(f.clear2s) || 3))), note: String(f.note || ''),
            relative: rel, band: rel?.[goal]?.band || null, score: rel?.[goal]?.score ?? null, judgeRank: judgeRank < 0 ? null : judgeRank + 1,
            kept: (v as any).original ? 1 : keptRatio(skel, `${v.hook} ${v.bracket || ''}`), flags: flagsV });
    }
    // Final order: scorer percentile + the judge's rank + clarity, minus lint flags. The original is kept for reference.
    const n = all.length;
    // Review 2026-12-12: the scorer rates most versions "above", so faithfulness and the judge carry the order; a lint flag drops a version below every clean one.
    for (const v of out) v.total = Math.round(((v.score ?? 50) * 0.3 + (v.judgeRank ? ((n - v.judgeRank) / (n - 1)) * 100 : 50) * 0.4 + (v.kept ?? 0.5) * 25 + v.clear2s * 2) - v.flags.length * 100);
    const original = out.find((v) => v.original);
    const ranked = out.filter((v) => !v.original).sort((x, y) => y.total - x.total);
    return {
        id: Date.now().toString(36), at: new Date().toISOString(), goal, account, source,
        input: { hook, bracket: bracket || null },
        analysis: { template: an.template, skeleton: an.skeleton, slots: an.slots, fixedWords: an.fixedWords, mechanism: an.mechanism, trigger: an.trigger, goalFit: an.goalFit, wordCount: an.wordCount },
        templateStats: tplStat,
        evidence: { winners: winners.map((x) => ({ hook: x.hook, bracket: x.bracket, account: x.account, pctShares: x.pctShares, pctSaves: x.pctSaves, plays: x.plays })), flops: flops.map((x) => ({ hook: x.hook, bracket: x.bracket, account: x.account, pctShares: x.pctShares })), ours: ours.map((x) => ({ hook: x.hook, bracket: x.bracket })) },
        original, versions: ranked, reason: String(r.out.reason || ''), costUsd: Math.round(usd * 10000) / 10000,
    };
}

// ---------------------------------------------------------------- jobs + routes
const running: Record<string, { label: string; startedAt: string }> = {};
const finished: Record<string, { at: string; ok: boolean; error?: string; resultId?: string }> = {};
let serialQ: Promise<any> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => { const p = serialQ.then(fn, fn); serialQ = p.catch(() => {}); return p; };

async function saveResult(d: Deps, res: any) {
    await serial(async () => {
        const h = await readJSON<any[]>(histFile(d), []);
        h.unshift(res);
        await mkdir(path.dirname(histFile(d)), { recursive: true });
        await writeFile(histFile(d), JSON.stringify(h.slice(0, 200), null, 1));
    });
}

export async function hookState(d: Deps) {
    const [templates, bank, hist] = await Promise.all([loadTemplates(d), loadBank(d), readJSON<any[]>(histFile(d), [])]);
    const bySource: Record<string, number> = {};
    for (const r of bank) bySource[r.source] = (bySource[r.source] || 0) + 1;
    return { bank: { rows: bank.length, bySource }, templates, running, finished, results: hist.slice(0, 30) };
}

export async function handleHookRoute(req: Request, cleanPath: string, method: string, d: Deps): Promise<Response | null> {
    if (!cleanPath.startsWith('/studio/hooks')) return null;
    try {
        if (cleanPath === '/studio/hooks/state' && method === 'GET') return d.sendJSON(await hookState(d));
        if (cleanPath === '/studio/hooks/adapt' && method === 'POST') {
            const body: any = await req.json().catch(() => ({}));
            const key = `adapt-${Date.now().toString(36)}`;
            running[key] = { label: `Adapting "${String(body?.hook || body?.url || '').slice(0, 60)}"`, startedAt: new Date().toISOString() };
            adapt(d, body).then(async (res) => { await saveResult(d, res); finished[key] = { at: new Date().toISOString(), ok: true, resultId: res.id }; })
                .catch((e) => { finished[key] = { at: new Date().toISOString(), ok: false, error: e.message || String(e) }; console.warn('[hooks]', e.message); })
                .finally(() => { delete running[key]; });
            return d.sendJSON({ started: true, key });
        }
        const star = cleanPath.match(/^\/studio\/hooks\/results\/([\w-]+)\/star$/);
        if (star && method === 'POST') {
            const body: any = await req.json().catch(() => ({}));
            await serial(async () => {
                const h = await readJSON<any[]>(histFile(d), []);
                const x = h.find((r) => r.id === star[1]);
                if (x) { x.starred = Array.isArray(body?.hooks) ? body.hooks.map(String).slice(0, 20) : []; await writeFile(histFile(d), JSON.stringify(h, null, 1)); }
            });
            return d.sendJSON({ ok: true });
        }
        return d.sendJSON({ error: 'Not found' }, 404);
    } catch (e) {
        return d.sendJSON({ error: (e as Error).message }, 500);
    }
}

// For the library test run (scripts): adapt one hook without the job wrapper.
export { adapt as adaptHook };

// Clone flow: adapt the copied post's hook, keep it in the Hook Lab history, return the 5 best clean versions.
export async function hooksForClone(d: Deps, o: { hook?: string; image?: { mime: string; buf: Buffer }; goal: string; account: string; slides?: string[]; source?: any }) {
    const res = await adapt(d, { hook: o.hook || "", image: o.image, goal: o.goal, account: o.account, slides: o.slides, source: o.source });
    await saveResult(d, res);
    const clean = res.versions.filter((v: any) => !v.flags.length);
    const pick = [...clean, ...res.versions.filter((v: any) => v.flags.length)].slice(0, 5);
    return { resultId: res.id, costUsd: res.costUsd, original: res.input, options: pick.map((v: any) => ({ hook: v.hook, bracket: v.bracket, band: v.band, score: v.score, kept: v.kept, placement: v.placement, angle: v.angle, flags: v.flags })) };
}
