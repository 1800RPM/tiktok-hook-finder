// Builds the regression fixtures for the Studio fit check and content check from the local research data.
// Reads (never writes) the main checkout's research folder, writes downscaled slides (max 768 px JPEG) + JSON here.
//   bun test/studio_checks/build_fixtures.ts
// Re-run only when a case is added; the fixtures are committed so the runner needs no research data.
import path from 'path';
import { mkdir, readFile, writeFile, readdir } from 'fs/promises';
import sharp from 'sharp';

const RESEARCH = process.env.RESEARCH_DIR || 'G:/Projects/Tiktok_Hook_Finder/research/tiktok';
const STUDIO = path.join(RESEARCH, 'outlier_finder', 'studio');
const OUT = path.join(import.meta.dir, 'fixtures');
const readJSON = async (p: string) => JSON.parse(await readFile(p, 'utf8'));

async function slidesTo(dir: string, files: string[]) {
    await mkdir(dir, { recursive: true });
    const out: string[] = [];
    for (const [i, f] of files.slice(0, 6).entries()) {
        const name = `slide-${i + 1}.jpg`;
        await sharp(f).resize(768, 768, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(path.join(dir, name));
        out.push(name);
    }
    return out;
}
const listSlides = async (dir: string) => (await readdir(dir)).filter((f) => /^slide-?\d+\.(jpe?g|webp|png)$/i.test(f)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0])).map((f) => path.join(dir, f));

// ---------------------------------------------------------------- posts
const ideas: any[] = (await readJSON(path.join(STUDIO, 'system', 'ideas.json'))).ideas;
const tags = new Map<string, any>();
for (const line of (await readFile(path.join(RESEARCH, 'ugc_image_framework', 'tags.jsonl'), 'utf8')).split('\n')) {
    if (!line.trim()) continue;
    try { const t = JSON.parse(line); tags.set(String(t.postId), t); } catch { /* skip */ }
}
const ugcf: any[] = await readJSON(path.join(RESEARCH, 'studio_content_audit', 'ugcf30', 'index.json')).then((j) => (Array.isArray(j) ? j : j.items || j.posts));

const posts: Record<string, any> = {};
async function addScoutPost(id: string) {
    const idea = ideas.find((x) => x.id === id);
    if (!idea) throw new Error(`idea ${id} missing in ideas.json`);
    const files = (idea.slideFiles as string[]).map((f) => path.join(RESEARCH, 'outlier_finder', f));
    const slides = await slidesTo(path.join(OUT, 'posts', id), files);
    posts[id] = { id, handle: idea.handle, followers: idea.followers ?? null, desc: idea.desc || '', url: idea.url, slideCount: idea.slideCount, plays: idea.plays, shares: idea.shares, saves: idea.saves, comments: idea.comments || 0, lift: idea.lift || null, slides, decided: { status: idea.status, cloneMode: idea.fit?.cloneMode ?? null } };
}
async function addLocalPost(key: string, dir: string, id: string, fallbackDesc = '') {
    const t = tags.get(id) || ugcf.find((x) => x.id === id);
    const slides = await slidesTo(path.join(OUT, 'posts', key), await listSlides(dir));
    const plays = t?.plays ?? t?.views ?? null, shares = t?.shares ?? null;
    posts[key] = { id, handle: t?.author || t?.handle || key.split('_')[0], desc: t?.desc || t?.title || fallbackDesc, url: t?.url || '', slideCount: t?.imageCount || t?.slideCount || slides.length, plays, shares, saves: t?.saves ?? null, sharePct: plays && shares != null ? Math.round((shares / plays) * 10000) / 100 : null, slides };
}

// ---------------------------------------------------------------- PART A: fit check (decided 2026-12-13)
const FIT = [
    ['7683178839203155221', 'skip', 'Canva apps (screenshots of Canva, value = the apps)'],
    ['7698355280471526663', 'skip', 'Canva apps #2 (was cloned, rejected 2026-12-13)'],
    ['7523180196078341396', 'skip', 'Canva fonts in movie posters (value = font names)'],
    ['7707675363522022679', 'skip', 'AI tool prices for YouTube (value = the tools)'],
    ['7707816901157670157', 'skip', 'Wattpad ranking (Wattpad screenshots)'],
    ['7483954939912260882', 'skip', 'Reading list / Letterboxd apps (value = the picks)'],
    ['7246815960814849322', 'skip', 'Faith reading plans (YouVersion, value = the plans)'],
    ['7498781138404805934', 'skip', 'Deodorant / healthy product picks (was cloned, rejected)'],
    ['7601927285792361750', 'clone', 'Notebook "send this to your best friend" (The Anger Book)'],
] as const;
for (const [id] of FIT) await addScoutPost(id);
const fitCases = FIT.map(([id, expected, label]) => ({ id: `fit-${id}`, post: id, expected, label }));

// ---------------------------------------------------------------- PART A: content check
const remixes: any[] = (await readJSON(path.join(STUDIO, 'remixes.json'))).items;
const recipeOf = (id: string) => {
    const x = remixes.find((r) => r.id === id);
    if (!x) throw new Error(`remix ${id} missing`);
    return { slides: x.recipe.slides, caption: x.recipe.caption || '', _decided: x.content ? { overall: x.content.overall, pass: x.content.pass } : null };
};
const NB = '7601927285792361750';
const nbHeader = "WRITE DOWN THE THOUGHTS\nYOU'RE TOO SCARED TO LOOK AT:\n\n";
const contentCases = [
    { id: 'content-notebook-failed-clone', post: NB, expected: 'fail', label: 'Our failed notebook copy ("who stayed when it got loud" + "thank you. i noticed.") — audit 0.5-1/10', recipe: recipeOf('clone-faceless-7601927285792361750') },
    { id: 'content-notebook-original-words', post: NB, expected: 'pass', label: "The original's own words (love test + \"just please not you\") — audit 9/10",
        recipe: { slides: [
            { n: 1, text: 'if you love\nyour best friend,\nsend this to her.', kind: 'object_photo', src: 1, textInImage: true },
            { n: 2, text: '', app: true, kind: 'app', src: 2 },
            { n: 3, text: nbHeader + "i don't care who\nleaves me, just\nplease not you.", kind: 'object_photo', src: 3, textInImage: true },
        ], caption: 'please never leave me #bestfriend #fyp #foryou' } },
    { id: 'content-notebook-v1-rewrite', post: NB, expected: 'pass', label: 'Niche rewrite V1 ("picks up at 2am" + "the only one it\'s been wrong about") — audit 9.5/10',
        recipe: { slides: [
            { n: 1, text: 'send this to the friend\nwho picks up at 2am.', kind: 'object_photo', src: 1, textInImage: true },
            { n: 2, text: '', app: true, kind: 'app', src: 2 },
            { n: 3, text: nbHeader + "my head says everyone\nleaves eventually.\nyou're the only one\nit's been wrong about.", kind: 'object_photo', src: 3, textInImage: true },
        ], caption: 'to my 2am person #bestfriend' } },
    { id: 'content-notebook-shipped-clone', post: NB, expected: 'pass', known: true, label: 'Shipped clone mxm4mwxl ("bathroom floor" + "when you go quiet i think it\'s me") — passed 7 in production on 2026-12-13; borderline: 5-6 in every test run with the old and the P15 prompt (hook reads as the sender\'s rescue story, no "only you" exception). Founder to confirm the label', recipe: recipeOf('clone-faceless-7601927285792361750-mxm4mwxl') },
    { id: 'content-notebook-reclone-ad', post: NB, expected: 'fail', label: 'First re-clone mxm4kpfg (app slide "How high is your tension?" + ad caption) — failed 6 on 2026-12-13', recipe: recipeOf('clone-faceless-7601927285792361750-mxm4kpfg') },
    { id: 'content-fonts-clone', post: '7523180196078341396', expected: 'fail', label: 'Fonts clone (invented movie titles, font names gone) — passed 7 on 2026-12-13 (old prompt, known failure), fails since the P15 keepable-value rule', recipe: recipeOf('clone-faceless-7523180196078341396') },
];

// ---------------------------------------------------------------- PART B: calibration set
// Positives: niche winners, their own words judged against their own slides (transcribed in studio_content_audit/NICHE.md
// and COPY_A.md). Slides with no words are "". A product/book slide is marked app (same mapping as our clones).
const REFS = path.join(RESEARCH, 'refs'), IMGS = path.join(RESEARCH, 'ugc_image_framework', 'images'), UGCF = path.join(RESEARCH, 'studio_content_audit', 'ugcf30');
type S = { text: string; app?: boolean; inImage?: boolean };
const POS: { key: string; dir: string; id: string; mech: string; slides: S[]; caption?: string }[] = [
    { key: 'are_you_okay66_7239061581873597723', dir: REFS, id: '7239061581873597723', mech: 'reveal + forever promise', slides: [{ text: '' }, { text: '' }, { text: "as long as i'm\nalive, you'll always\nhave someone who's\nproud of you\nin everything.", inImage: true }] },
    { key: 'are_you_okay66_7240916090040159514', dir: REFS, id: '7240916090040159514', mech: 'receiver framing + only one', slides: [{ text: 'this is for you', inImage: true }, { text: '' }, { text: 'you are the only one\nwho can put a smile\nto my face without\neven trying and i really\nenjoy being with you.', inImage: true }] },
    { key: 'are_you_okay66_7233524482202275099', dir: REFS, id: '7233524482202275099', mech: 'receiver framing + exception', slides: [{ text: 'this is for you', inImage: true }, { text: '' }, { text: "i don't think\ni've ever felt as\ncomfortable with\nanother human\nas i have with\nyou ♡", inImage: true }] },
    { key: 'are_you_okay66_7248706661014129946', dir: REFS, id: '7248706661014129946', mech: 'thank-you that names the gift', slides: [{ text: '' }, { text: '' }, { text: "thank you for\nbeing exactly\nwho you are\nand for\noffering me\na friendship\ni've wanted\nand needed\nmy whole life.", inImage: true }] },
    { key: 'are_you_okay66_7226443240596049179', dir: REFS, id: '7226443240596049179', mech: 'warning tease + call-out about the reader', slides: [{ text: "I'm sorry if\nthis makes you\ncry -", inImage: true }, { text: '' }, { text: 'you like taking care\nof people because\nit heals the part of\nyou that needed\nsomeone to take care\nof you.', inImage: true }] },
    { key: 'theangerbook_7240846062745849114', dir: REFS, id: '7240846062745849114', mech: 'receiver-framed note, payoff in the product', slides: [{ text: 'the person who,' }, { text: 'sent you this,' }, { text: 'wants you to know,' }, { text: "you are enough, just as you are, with all your flaws and imperfections. don't let anyone tell you otherwise. your journey through life is one-of-a-kind and valuable, and it's shaped by your experiences and perspectives. don't be afraid to be yourself and embrace your individuality. embrace the things that make you unique, even if they don't conform to society's standards. remember that you are loved and appreciated for who you are, and that your presence in this world has a purpose. keep striving to be the best version of yourself, but never forget that you are enough just as you are.", inImage: true }] },
    { key: 'theangerbook_7315087773533326624', dir: REFS, id: '7315087773533326624', mech: 'time trigger + listed thank-yous', slides: [{ text: 'before 2023 ends' }, { text: '>>' }, { text: 'i just want to tell you, thank you for coming into my life. you are actually making me smile and laugh. thank you for being so understanding. thank you for being my biggest supporter and thank you for caring about me. i really appreciate you so much. i love you a lot.' }] },
    { key: 'fruchttv_7256765454251740442', dir: REFS, id: '7256765454251740442', mech: 'send-to + forever promise', slides: [{ text: 'Send it to you favourite person >>' }, { text: '' }, { text: 'When you feel sad,\nalways remember you\nhave me.\n\nI will always be by\nyour side no matter\nwhat or where.', inImage: true }] },
    { key: 'liefgirls_7450563225856249094', dir: REFS, id: '7450563225856249094', mech: 'friend photo + lyric', slides: [{ text: "you're my end and my\nbeginning\neven when I lose,\nI'm winning" }], caption: 'my ride or die' },
    { key: 'thiss.stranger_7216936879235829038', dir: REFS, id: '7216936879235829038', mech: 'confession with countable specifics', slides: [{ text: "you think i'm not serious?" }, { text: "i only want you.\n\nI'm dating to marry,\nnot to date 6-8 months and breakup,\nthat's why I'm willing to fight for a relationship,\nyou're crazy if you think I'm leaving\nafter seen your insecurities,\nyour flaws,\nI saw a side of you no one has before.\nI would never change anything about you.\nYour problems are my problems.\nYour happiness is a priority to me.\nI wanna know your struggles so I can help and love you the right way." }] },
    { key: 'colourmeki_7301784666116328737', dir: IMGS, id: '7301784666116328737', mech: 'warning tease + healing letter (saves)', slides: [{ text: 'This might\nmake you cry,' }, { text: 'but you need\nto read it,' }, { text: '>>>' }, { text: "What happened has happened, and I understand how badly you wish you could change it. But remember, dwelling on the past can take up so much of your precious mental space. It's time to gently release the grip it has on your heart. Let yourself heal from the pain, step by step. You deserve the freedom to embrace the present and the future with a lighter heart.\nBe kind to yourself and allow the process of healing to unfold. You are stronger than you know, and brighter days are ahead.\n- Soul Purpose -" }] },
    { key: 'theangerbook_7260543919904066842', dir: REFS, id: '7260543919904066842', mech: 'journal confession under a prompt', slides: [{ text: "i'm sorry if this\nmakes you cry" }, { text: 'but you should feel it…', app: true }, { text: 'VENT TO ME:\n\nbehind all the crying,\nbehind all the anger,\nis just a kid who is\ntrying to make\neveryone proud.', inImage: true }] },
    { key: 'theangerbook_7416747566307593505', dir: REFS, id: '7416747566307593505', mech: 'journal confession, hardest decision', slides: [{ text: "i'm sorry if this makes you cry, but you need to see it", inImage: true }, { text: '', app: true }, { text: "HARDEST DECISION I HAD TO MAKE:\n\ni never lost feelings\nfor you. i just\nrealized you didn't\nwant me, so i\ngave up.", inImage: true }] },
    { key: 'theangerbook_7481327707637157142', dir: REFS, id: '7481327707637157142', mech: 'journal confession, red flag', slides: [{ text: '"this text made me cry for ten minutes..."' }, { text: '', app: true }, { text: 'THINGS I REGRET:\n\nmy biggest red\nflag is i forget the\nway people have\ntreated me as\nsoon as they start\nbeing nice again.', inImage: true }] },
    { key: 'theangerbook_7475387912700448022', dir: REFS, id: '7475387912700448022', mech: 'journal confession, relapse', slides: [{ text: '❤️ why are you crying?', inImage: true }, { text: '', app: true }, { text: 'VENT TO ME:\n\nnothing hurts more\nthan seeing myself\nagain in the\nsame situation\nafter getting better\nfor a while.', inImage: true }] },
    { key: 'itsrainingjae_7386606969559207198', dir: IMGS, id: '7386606969559207198', mech: 'keepable self-help list, care voice', slides: [{ text: "Tips on what to do after a really long cry :\nbecause you're probably all sorts of tired, exhausted and drained and i don't want that for you in the slightest:\nwith love, itsrainingbpd." }, { text: 'take a shower and change all of your clothes, even your socks and underwear. this is the first step to everything.\n(if you can)' }, { text: "pour yourself a big, cold glass of water and drink it. all of it. once you're done, get a refill.\nthis will boost u physically and emotionally instantly plz trust me." }, { text: "grab a snack, something light that you don't have to wait to prepare\nchips, slice of cake, pudding cup, a piece of fruit, yogurt, a popsicle, or some crackers." }] },
    { key: 'ambernikole310_7431013802759539999', dir: IMGS, id: '7431013802759539999', mech: 'send-to-partner list of exact phrases', slides: [{ text: 'things you should avoid saying/doing to someone with BPD' }, { text: '"I don\'t know what you want me to say"\n(This makes us regret opening up at all)' }, { text: '"everyone feels that way"\n(No, they don\'t...This can make us feel invalidated)' }, { text: '"It gets better, don\'t worry"\n(Sometimes it doesn\'t. False positivity isn\'t always helpful)' }] },
    { key: 'bpdtips_7260710551255371014', dir: IMGS, id: '7260710551255371014', mech: 'education, clinical voice', slides: [{ text: "Borderline Personality Disorder: Having a 'Favourite Person'" }, { text: "It is common for someone with BPD to have a 'favourite person,' also known as an 'FP.'" }, { text: 'To someone with BPD, their favourite person is someone they emotionally depend on. It can go to the extent of being physically unable to function without them. We usually look up to them as if they are a parental figure, our saviour while idolizing them.' }, { text: "The downfall to having a favourite person is it can significantly impact and amplify our symptoms. More often than not, the attachment isn't healthy. This doesn't mean you cannot have a healthy relationship with an FP." }] },
    { key: 'borderline.bug_7418324025237196063', dir: IMGS, id: '7418324025237196063', mech: 'send-to-partner care list', slides: [{ text: "Some 'small' things to help someone with BPD" }, { text: 'Main things\n·research\n·consistency\n·validation\n·reasurance' }, { text: "Stay calm don't yell." }, { text: "Listen to them they aren't being dramatic" }] },
    { key: 'lifewithbpd479_7562679866978536735', dir: IMGS, id: '7562679866978536735', mech: 'keepable therapist hacks list', slides: [{ text: 'Weird hacks from my therapist for BPD splitting (that actually help me see the gray)' }, { text: '1. Use the phrase "AND" instead of "BUT."\n"They hurt me AND they\'re a good person" holds both truths without splitting.' }, { text: '2. Wait 24 hours before making big decisions about relationships.\n\nSplitting fades when you give it time and space.' }, { text: '3. Keep evidence files for important people\n\nscreenshots of good moments. When splitting hits, review the evidence.' }] },
    { key: 'kirsten.dates_7582669424495185182', dir: path.join(UGCF, '7582669424495185182'), id: '7582669424495185182', mech: 'keepable list of exact sentences', slides: [
        { text: 'phrases emotionally mature men actually say (green flag energy)' },
        { text: '"I\'d rather overcommunicate than leave you guessing"\nclarity is attractive in a dating culture that glorifies being vague\nit shows he\'s not playing games or trying to keep the upper hand he actually wants you to feel secure' },
        { text: '"I\'m looking for something real, not just seeing what happens"\nthis sets expectations early without being intense\nshows he knows what he wants and isn\'t wasting anyone\'s time purposeful, not pressuring' },
        { text: '"If I mess up, tell me... I want to get it right with you"\naccountability is rare and refreshing, it means he can handle feedback without getting defensive\nsmall conflicts won\'t turn into relationship-ending fights' },
        { text: '"I\'m interested in who you actually are, not the highlight reel"\nhe\'s not dating the version of you that performs\ncreates space for you to be real from the start depth over surface level' },
        { text: '"You don\'t need to have it all figured out, neither do I"\nremoves the pressure to be perfect, shows he values growth and honesty over having all the answers\nyou can build something real instead of pretending' },
    ] },
];
for (const p of POS) await addLocalPost(p.key, p.dir === REFS || p.dir === IMGS ? path.join(p.dir, p.key) : p.dir, p.id);
const calibCases: any[] = POS.map((p) => ({
    id: `pos-${p.key}`, post: p.key, expected: 'pass', group: 'positive', label: `${p.key} (${p.mech}${posts[p.key].sharePct != null ? `, ${posts[p.key].sharePct}% shares` : ''})`,
    recipe: { slides: p.slides.map((s, i) => ({ n: i + 1, text: s.text, src: i + 1, kind: s.app ? 'app' : 'object_photo', ...(s.app ? { app: true } : {}), ...(s.inImage ? { textInImage: true } : {}) })), caption: p.caption ?? posts[p.key].desc },
}));
calibCases.push({ id: 'pos-notebook-original-words', post: NB, expected: 'pass', group: 'positive', label: 'theangerbook 7601927285792361750 original (love test + exception)', recipe: contentCases[1].recipe });
// Negatives: our weak clones / recipes, judged against the original they cloned.
const NEG = [
    ['clone-faceless-7601927285792361750', NB, 'failed notebook clone (audit 1/10)'],
    ['clone-faceless-7601927285792361750-mxm4kpfg', NB, 're-clone with tension-question app slide + ad caption'],
    ['remix-7601927285792361750', NB, 'first remix: "for the friend who stayed" + "i built this one" app slide + thank-you'],
    ['clone-faceless-7523180196078341396', '7523180196078341396', 'fonts clone: invented movie titles, font names gone'],
    ['clone-tess-7498781138404805934', '7498781138404805934', 'deodorant picks rebuilt as a DBT tool ladder (post judged skip 2026-12-13)'],
    ['clone-tess-7498781138404805934-mxkm8yww', '7498781138404805934', 'deodorant picks clone as rated DBT skills (post judged skip 2026-12-13)'],
] as const;
for (const [rid, post, label] of NEG) calibCases.push({ id: `neg-${rid}`, post, expected: 'fail', group: 'negative', label, recipe: recipeOf(rid) });

await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'posts.json'), JSON.stringify(posts, null, 1));
await writeFile(path.join(OUT, 'fit.json'), JSON.stringify(fitCases, null, 1));
await writeFile(path.join(OUT, 'content.json'), JSON.stringify(contentCases, null, 1));
await writeFile(path.join(OUT, 'calib.json'), JSON.stringify(calibCases, null, 1));
console.log(`posts ${Object.keys(posts).length}, fit ${fitCases.length}, content ${contentCases.length}, calib ${calibCases.length} (${POS.length + 1} positive, ${NEG.length} negative)`);
