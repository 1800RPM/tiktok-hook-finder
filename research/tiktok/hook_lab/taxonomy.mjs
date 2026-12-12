// Step B: ask Claude for 25-40 hook templates from a stratified sample -> taxonomy.json
// Run: node research/tiktok/hook_lab/taxonomy.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ask, parseJson, readJsonl, HERE, spentSoFar } from './claude.mjs';

const bank = readJsonl(path.join(HERE, 'bank.jsonl'));
const MECHS = ['borrowed_authority', 'list_promise', 'send_to_person', 'identity_mirror', 'contrarian_gap', 'curiosity_secret', 'near_loss_story',
    'how_to_fix', 'ranking_confession', 'pov_scene', 'quiz_self_test', 'romance_contrast', 'other'];

// deterministic shuffle
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (xs, n) => [...xs].sort(() => rnd() - 0.5).slice(0, n);

const sample = [];
for (const src of ['niche', 'network']) {
    const xs = bank.filter((r) => r.source === src && r.pctShares != null && !r.ocrSuspect);
    const top = xs.filter((r) => r.pctShares >= 0.8), mid = xs.filter((r) => r.pctShares > 0.35 && r.pctShares < 0.65), bot = xs.filter((r) => r.pctShares <= 0.2);
    sample.push(...pick(top, 60), ...pick(mid, 40), ...pick(bot, 50));
}
sample.push(...pick(bank.filter((r) => r.source === 'ugcf' && !r.ocrSuspect), 50));
const ours = bank.filter((r) => r.source === 'ours');
const fmt = (r) => `- ${r.hook}${r.bracket ? ' ' + r.bracket : ''}`;

const user = `You are building a taxonomy of TikTok photo-carousel HOOKS (the slide-1 text) for a mental-health / DBT-skills app aimed at people with BPD. A later step will tag ~3,000 real hooks with these templates and compare their performance, and a "hook tool" will write new hooks from the templates.

Below are ${sample.length} real hooks from niche BPD/mental-health accounts, relationship/self-help accounts and app-promo carousels (a mix of hits, middling posts and flops, unlabelled), followed by ${ours.length} hooks we wrote ourselves. A parenthetical after a hook is its sub line (bracket line) on the same slide.

Derive 25 to 40 hook TEMPLATES that together cover nearly all of these hooks. A template is a reusable sentence shape, not a topic. Make them specific enough to write from (e.g. "[weird adj] [things] my [authority] taught me ([credential])", "rules we made after we almost [loss]", "how to love someone who [struggle] (from a girl who [struggle])", "[things] you need to know", "pov: [scene]", "which one are you", "harsh reminder: [truth]"), but general enough that each covers at least ~1% of hooks. Split shapes that work differently (a list promise vs. a pov scene vs. a quote card). Include one template with slug "other" for leftovers.

For each template give:
- slug: short kebab-case
- skeleton: the sentence shape with slots in [brackets]; put an optional bracket line in parentheses
- mechanism: exactly one of ${MECHS.join(', ')}
- description: one line on what it is and why a viewer stops / shares / saves
- examples: 2 hooks from the lists below that fit

Reply with only a JSON array of objects, no prose.

REAL HOOKS:
${sample.map(fmt).join('\n')}

OUR HOOKS:
${ours.map(fmt).join('\n')}`;

const { text, stop, usd } = await ask({ user, maxTokens: 24000, step: 'taxonomy' });
fs.writeFileSync(path.join(HERE, 'taxonomy_raw.txt'), text);
const arr = parseJson(text);
for (const t of arr) if (!MECHS.includes(t.mechanism)) t.mechanism = 'other';
if (!arr.some((t) => t.slug === 'other')) arr.push({ slug: 'other', skeleton: '(anything else)', mechanism: 'other', description: 'Hooks that fit no template.', examples: [] });
fs.writeFileSync(path.join(HERE, 'taxonomy.json'), JSON.stringify(arr, null, 2));
console.log(`templates: ${arr.length}, stop: ${stop}, call $${usd.toFixed(3)}, total $${spentSoFar().toFixed(3)}`);
for (const t of arr) console.log(`${t.slug} | ${t.mechanism} | ${t.skeleton}`);
