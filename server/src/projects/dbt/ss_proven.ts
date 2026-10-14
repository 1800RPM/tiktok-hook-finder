// "Proven topics" slideshow format: the Vent Now playbook (research/tiktok/format_hunt_2026-10).
// Their network of 16 seeded accounts posts ~2,000 carousels, and 76% of their 300K+ hits are
// topics they had already posted 3+ times. So this format does not invent topics: it draws
// from a bank of proven ones, pins the hook, rotates the bracket under it, and turns a repeat
// into "part 2". The topics are relationship and everyday-feelings situations that anyone gets
// in two seconds; BPD shows up only in the bracket, DBT only inside the tips, in plain words.
import { buildDescription, buildTitle, extractJsonObject, firstTextBlock, normalizeSsSlideText } from './ss_slideshow';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';

const s = (v: any, fallback = ''): string => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;

export type ProvenTopic = {
    id: string;
    hook: string;
    brackets: string[];
    // tips: hook + 5 numbered tips, app in tip 3. quiz: hook + 4 A-D questions + results.
    kind: 'tips' | 'quiz';
    // Written to the partner of the anxious girl instead of to her.
    partner?: boolean;
    // A repeat gets "part N" on the hook. Quizzes repeat verbatim, like the originals did.
    series?: boolean;
    // A: the original passed 1M plays or a 200K median across accounts. B: 300K+, or a topic the
    // network posted 3+ times across accounts (recycled means it kept working for them).
    // C: written in-house in the network's style (2026-10-14), not proven yet. Drawn half as
    // often as B so the numbers can show which ones carry.
    tier: 'A' | 'B' | 'C';
    // Which hook photo fits. Without it, provenPhoto guesses from the hook's words.
    photo?: 'couple' | 'solo';
    angle: string;
    source: string;
};

export const PROVEN_TOPICS: ProvenTopic[] = [
    // ---- loving someone who gets anxious (written to the partner) ----
    { id: 'love_anxious', tier: 'A', kind: 'tips', partner: true, series: true,
      hook: 'how to love someone who gets anxious in relationships',
      brackets: ['(from a girl with bpd who gets anxious in relationships)', '(from a girl with bpd, save this for your person)'],
      angle: 'small concrete things a partner can do that calm an anxious brain: updates, clear plans, saying the quiet part out loud, how to answer "are we okay"',
      source: '@heather.xoxo 7.5M' },
    { id: 'underrated_love_anxious', tier: 'A', kind: 'tips', partner: true, series: true,
      hook: 'underrated ways to love someone who gets anxious in a relationship',
      brackets: ['(as a girl with bpd and an anxious attachment style)', '(with examples, from a girl with bpd <3)'],
      angle: 'each tip is one tiny behaviour, then example: "a literal text or sentence", then what it means: why it calms her',
      source: '@sarahealz 4.9M' },
    { id: 'harsh_reminder_anxious_gf', tier: 'A', kind: 'tips', partner: true,
      hook: 'harsh reminder: how to love your anxious girlfriend',
      brackets: ['(from an anxious girl with bpd)', '(from a girl with bpd who needed this)'],
      angle: 'direct, slightly blunt reminders to a boyfriend: consistency over grand gestures, never weaponise her fears, how to handle her spiral without fixing it',
      source: '@sarahealz 1.6M' },
    { id: 'anxious_these_matter', tier: 'B', kind: 'tips', partner: true,
      hook: 'if you love someone with anxious attachment, THESE things matter',
      brackets: ['(from a girl with bpd)', '(more than any gift, from a girl with bpd)'],
      angle: 'the small things that matter most to an anxious partner, each with a real example',
      source: 'Vent Now network' },
    { id: 'gf_pulling_away', tier: 'B', kind: 'tips', partner: true,
      hook: 'how to love your girlfriend when she starts pulling away',
      brackets: ['(from a girl with bpd who pulls away when she is scared)', '(it is almost never about you, from a girl with bpd)'],
      angle: 'what pulling away usually means for her (fear, shame, overwhelm) and what helps: staying steady, low pressure check ins, not chasing, not punishing',
      source: '@realtalkwithang 335K' },
    { id: 'love_avoidant', tier: 'B', kind: 'tips', partner: true,
      hook: 'how to love a partner with an avoidant attachment style',
      brackets: ['(from a girl with bpd dating an avoidant)', '(without losing yourself, from a girl with bpd)'],
      angle: 'giving space without spiraling, asking for needs clearly, not reading distance as rejection',
      source: '@heather.xoxo 517K' },
    { id: 'men_dont_understand', tier: 'A', kind: 'tips',
      hook: "what men don't understand about women (but REALLY should)",
      brackets: ['(from a girl with bpd who overthinks everything)', '(from a girl with bpd)'],
      angle: 'emotional needs, validation before solutions, why consistency beats grand gestures, why "when she has to ask, it is too late"',
      source: '@selfbysarah 8.0M, @heather.xoxo 5.8M' },
    { id: 'better_boyfriend', tier: 'A', kind: 'tips', partner: true, series: true,
      hook: 'guide on how to be a better boyfriend',
      brackets: ['(written by a girl with bpd)', '(from his girlfriend with bpd)'],
      angle: 'concrete scenario based tips: what to say when she goes quiet, after a fight, when plans change',
      source: 'network 18 posts, median 238K, max 1.6M' },

    // ---- being the anxious one in a relationship ----
    { id: 'better_girlfriend', tier: 'A', kind: 'tips', series: true,
      hook: 'guide on how to be a better girlfriend',
      brackets: ['(bpd girlfriend edition)', '(from a girl with bpd who used to get this wrong)'],
      angle: 'the girl improving herself: pausing before reacting, asking instead of assuming, repairing after a fight',
      source: '@heather.xoxo 2.6M' },
    { id: 'reassurance_not_needy', tier: 'A', kind: 'tips',
      hook: 'ways to ask for reassurance WITHOUT seeming needy',
      brackets: ['(from a girl with bpd)', '(from a girl with bpd and anxious attachment)'],
      angle: 'asking clearly for what you need: say the fact, say the feeling, ask for one small specific thing. each tip has an example sentence',
      source: '@selfbysarah 660K' },
    { id: 'detached_dating', tier: 'A', kind: 'tips', series: true,
      hook: 'strict rules i made for myself to stay detached while dating',
      brackets: ['(as a girl with bpd who attaches way too fast)', '(as a girl with bpd and anxious attachment)'],
      angle: 'pacing, keeping your own life full, checking the facts before reading into a text, not making one person your whole day',
      source: '@selfbysarah 3.2M' },
    { id: 'red_to_green', tier: 'A', kind: 'tips',
      hook: 'red flags i found in my man that turned out to be green flags',
      brackets: ['(my bpd was reading him wrong)', '(almost sabotaged the loml because of my bpd)'],
      angle: 'things her anxiety read as rejection that were actually healthy: he needs alone time, he says no, he takes time to reply. each one: what she thought vs what it actually meant',
      source: '@kaiya01__ 2.1M, @selfbysarah 1.9M' },
    { id: 'red_flags_normal', tier: 'A', kind: 'tips',
      hook: 'red flags that are actually normal',
      brackets: ['(things your bpd brain has probably overthought before)', '(from a recovering overthinker with bpd)'],
      angle: 'normal relationship things an anxious brain reads as danger, each with the calmer explanation',
      source: '@heather.xoxo 1.2M' },
    { id: 'healthy_fights', tier: 'B', kind: 'tips',
      hook: 'fights that are actually healthy in a relationship',
      brackets: ['(from a girl with bpd who used to think every fight was the end)', '(but your bpd brain reads them as red flags)'],
      angle: 'kinds of disagreement that mean the relationship is safe, and how to tell a repairable fight from a real problem',
      source: '@heartbreakhottiee 590K' },
    { id: 'petty_fights', tier: 'A', kind: 'tips',
      hook: "petty fights we've had that are normal in a relationship",
      brackets: ['(and what they actually mean, bpd girlfriend edition)', '(what they taught me as a girl with bpd)'],
      angle: 'small funny relatable fights (the thermostat, the tone of a text) and the real need under each one',
      source: '@maeve.xoxo 1.1M' },
    { id: 'harsh_truths_gf', tier: 'B', kind: 'tips',
      hook: 'harsh truths i had to learn to actually be a better girlfriend',
      brackets: ['(from a girl with bpd)', '(no one warns you about these when you have bpd)'],
      angle: 'uncomfortable lessons: your feelings are real but not always facts, he cannot be your only coping skill, repair matters more than being right',
      source: '@selfbysarah 344K' },
    { id: 'anxious_attachment_healed', tier: 'A', kind: 'tips',
      hook: 'physical things i did to heal my anxious attachment',
      brackets: ['(from a girl with bpd)', '(and finally feel okay on my own, as a girl with bpd)'],
      angle: 'physical actions, not mindsets: phone in another room, cold water on the face, a walk before replying, sleeping on it',
      source: 'Vent Now network' },
    { id: 'never_seek_validation', tier: 'B', kind: 'tips',
      hook: 'how to never seek external validation again',
      brackets: ['(from a girl with bpd who needed reassurance 24/7)', '(from a former chronic overthinker with bpd)'],
      angle: 'small daily practices that build self trust: deciding without polling everyone, keeping a note of evidence, being okay with someone being mildly annoyed',
      source: '@healinghereera 515K' },

    // ---- couples who made it ----
    { id: 'almost_broke_up', tier: 'A', kind: 'tips', series: true,
      hook: 'rules we made after we almost broke up',
      brackets: ['(these saved us, bpd edition)', '(we still use them today, from a girl with bpd)'],
      angle: 'conflict rules: a pause word, no fighting over text, naming the feeling before the complaint, a repair ritual',
      source: '@maeve.xoxo 4.4M, @kaiya01__ 2.3M' },
    { id: 'therapist_saved_relationship', tier: 'A', kind: 'tips', series: true,
      hook: 'BIZARRE things my therapist told me that saved my relationship',
      brackets: ['(nothing worked until we started doing THIS, bpd edition)', '(from a girl with bpd, she was right about all of them)'],
      angle: 'odd but concrete couple habits: sit on the floor when you argue, hold hands while saying what you are mad about, a 20 minute pause rule',
      source: '@naomilifeguide 4.0M, @healinghereera 1.9M' },
    { id: 'couple_therapist', tier: 'B', kind: 'tips',
      hook: 'things our couple therapist actually told us to do',
      brackets: ['(this brought back the butterflies, from a girl with bpd)', '(bpd girlfriend edition)'],
      angle: 'practical couple exercises, each specific enough to try tonight',
      source: 'network 7 posts, max 694K' },
    { id: 'restart_same_person', tier: 'A', kind: 'tips',
      hook: 'how to restart with the same person',
      brackets: ['(the healthy way, from a girl with bpd)', '(without repeating the same ending, bpd edition)'],
      angle: 'after a break or a big fight: what actually has to change, how to rebuild trust in small steps',
      source: '@healingera895 1.5M, @maeve.xoxo 896K' },
    { id: 'parents_habits', tier: 'B', kind: 'tips',
      hook: 'bizarre relationship habits i stole from my parents',
      brackets: ['(they made my bpd feel so safe)', '(from a girl with bpd who grew up watching them)'],
      angle: 'warm but oddly specific habits from a long marriage that quietly calm an anxious partner, each with one strange concrete detail (an object, a fixed time, a little ritual) nobody would guess',
      source: '@selfbysarah 1.7M' },
    { id: 'healthiest_advice', tier: 'A', kind: 'tips',
      hook: "the healthiest relationship advice i've ever been given",
      brackets: ['(from a girl with bpd who learned it the hard way)', '(from my dbt therapist, for my bpd)'],
      angle: 'short, quotable pieces of advice, each with one line on how to actually use it',
      source: '@heather.xoxo 1.3M' },
    { id: 'micro_rules', tier: 'B', kind: 'tips',
      hook: 'micro-rules that completely changed how we love each other',
      brackets: ['(from a girl with bpd and her very patient boyfriend)', '(going 3 years strong, bpd edition)'],
      angle: 'tiny house rules for a couple, each one a small agreement that prevents a spiral',
      source: '@selfbysarah 493K' },
    { id: 'rules_gf_years', tier: 'B', kind: 'tips',
      hook: 'my relationship rules as a girlfriend of 3 years',
      brackets: ['(the non negotiables, from a girl with bpd)', '(bpd girlfriend edition)'],
      angle: 'her own boundaries and agreements, said plainly, with why each one exists',
      source: '@heather.xoxo 821K' },
    { id: 'habits_destroy', tier: 'B', kind: 'tips',
      hook: 'habits that quietly destroy good relationships',
      brackets: ['(i did 3 of these before my bpd diagnosis)', '(and are realized too late, from a girl with bpd)'],
      angle: 'testing your partner, keeping score, mind reading, silent treatment. each with what to do instead',
      source: '@selfbysarah 338K' },
    { id: 'bare_minimum_bf', tier: 'A', kind: 'tips',
      hook: 'bare minimum things you should be doing for your boyfriend',
      brackets: ['(from a girl with bpd who used to forget these)', '(bpd girlfriend edition)'],
      angle: 'concrete everyday care: asking about his day and listening, saying thank you, fighting fair',
      source: '@maeve.xoxo 1.8M' },
    { id: 'asking_too_much', tier: 'B', kind: 'tips',
      hook: "signs you're asking for too much vs. the bare minimum",
      brackets: ['(for the bpd girls who always think they are too much)', '(how to tell the difference, from a girl with bpd)'],
      angle: 'each tip is a need, then whether it is reasonable and how to ask for it calmly',
      source: 'network 4 posts, max 221K' },
    { id: 'boundaries_hurt', tier: 'B', kind: 'tips',
      hook: 'boundaries that stopped me from getting hurt in relationships',
      brackets: ['(from a girl with bpd)', '(from a girl with bpd who used to have none)'],
      angle: 'boundaries with exact sentences to say, and how to hold them without a fight',
      source: '@heather.xoxo 608K' },
    { id: 'accept_breakup', tier: 'B', kind: 'tips',
      hook: "how to accept a breakup you didn't choose",
      brackets: ['(from a girl with bpd who begged him to stay)', '(it gets quieter, from a girl with bpd)'],
      angle: 'radical acceptance in plain words: stop arguing with what happened, grieve on purpose, mute instead of check',
      source: '@heather.xoxo 345K' },

    // ---- dating and the talking stage ----
    { id: 'pre_date_questions', tier: 'A', kind: 'tips', series: true,
      hook: 'pre-date questions nobody talks about but EVERYONE should be asking',
      brackets: ['(take notes, from a girl with bpd)', '(from a girl with bpd who ignored all of these once)'],
      angle: 'questions about how they handle conflict, space, bad days. each with what the answer tells you',
      source: '@selfbysarah 2.4M' },
    { id: 'talking_stage', tier: 'A', kind: 'tips',
      hook: "advice if you're in the talking stage",
      brackets: ['(for the bpd girls who get attached way too fast)', "(and don't want a situationship, from a girl with bpd)"],
      angle: 'pacing, not over reading texts, asking what this is, keeping your own plans',
      source: '@selfbysarah 1.5M' },
    { id: 'crush_over_text', tier: 'B', kind: 'tips',
      hook: 'how to keep your crush interested over text WITHOUT trying too hard',
      brackets: ['(from a girl with bpd who used to triple text)', '(anxious bpd girl edition)'],
      angle: 'letting the conversation breathe, not filling silence, sitting with the urge to double text. each with an example text',
      source: 'network 4 accounts, median 693K' },
    { id: 'flirt_not_desperate', tier: 'B', kind: 'tips',
      hook: 'how to flirt without sounding desperate',
      brackets: ['(from a recovering over texter with bpd)', '(bpd girl edition)'],
      angle: 'confident relaxed flirting, each with an example line, built on not needing the instant reply',
      source: 'network 9 posts, max 823K' },
    { id: 'love_vs_lovebombing', tier: 'B', kind: 'tips',
      hook: 'how to spot: love vs lovebombing',
      brackets: ['(for the bpd girls who fall fast)', '(from a girl with bpd, with real texts)'],
      angle: 'side by side: what real interest looks like vs intensity that burns out. never name a diagnosis',
      source: '@heartbreakhottiee 1.8M' },
    { id: 'slow_burn', tier: 'B', kind: 'tips',
      hook: 'slow burn vs situationship: how to tell the difference',
      brackets: ['(for the bpd overthinkers)', '(from a girl with bpd, with actual text examples)'],
      angle: 'each tip contrasts one sign of a slow burn with the situationship version',
      source: 'network 10 posts, max 830K' },

    // ---- everyday feelings (not relationships) ----
    { id: 'bad_day_protocol', tier: 'A', kind: 'tips', series: true,
      hook: '5 simple "bad day protocol" my therapist taught me',
      brackets: ['(my dbt therapist has worked with bpd for 20+ years)', '(she has been treating bpd for over 25 years)'],
      angle: 'odd, physical, specific steps for a heavy day: stand in the shower without washing your hair, lie on the floor for 5 minutes, a timer to cry on purpose',
      source: '@rohan18111 5.2M + 3.0M' },
    { id: 'emotionally_bulletproof', tier: 'B', kind: 'tips', series: true,
      hook: 'how i trained myself to be emotionally bulletproof',
      brackets: ['(after years of bpd overthinking everything)', '(still healing my bpd, but this works)'],
      angle: 'practices that make other people\'s moods affect her less: checking the facts, not answering at full emotion, a short list of what is hers to fix',
      source: '@healinghereera 405K' },
    { id: 'defeat_anxious_thoughts', tier: 'B', kind: 'tips',
      hook: 'things that DEFEAT anxious thoughts',
      brackets: ['(from a girl with bpd)', '(from someone with bpd who used to spiral daily)'],
      angle: 'concrete moves against a spiral: name the thought out loud, a worry window, cold water, change the room',
      source: '@heather.xoxo 510K' },
    { id: 'anxiety_tricks_psychiatrist', tier: 'B', kind: 'tips',
      hook: 'weird anxiety tricks my psychiatrist taught me that ACTUALLY help',
      brackets: ['(for my bpd, and they actually work)', '(i laughed at number 2, bpd edition)'],
      angle: 'small odd physical tricks with a plain why, never textbook words',
      source: '@realtalkwithang 324K' },
    { id: 'brutal_advice', tier: 'B', kind: 'tips',
      hook: 'brutal self-improvement advice my therapist gave me',
      brackets: ['(as a woman with bpd)', '(as a girl with bpd who needed to hear it)'],
      angle: 'short blunt quotes from the therapist, each followed by what it changed',
      source: '@gentlemindclub 1.2M' },
    { id: 'assume_dislike', tier: 'B', kind: 'tips',
      hook: 'how to stop assuming people secretly dislike you',
      brackets: ['(from a girl with bpd who thought everyone was mad at her)', '(advice my dbt therapist gave me for my bpd)'],
      angle: 'checking the facts, asking instead of guessing, noticing evidence that people like you',
      source: '@sydneysynced 394K' },
    { id: 'take_nothing_personally', tier: 'B', kind: 'tips',
      hook: 'the art of taking nothing personally',
      brackets: ['(from a girl with bpd who took everything personally)', '(advice my therapist gave me for my bpd)'],
      angle: 'reframes with one concrete action each: other people\'s tone is usually about their day, wait before reacting',
      source: '@sydneysynced' },
    { id: 'emotionally_independent', tier: 'B', kind: 'tips',
      hook: 'habits that make you emotionally independent',
      brackets: ['(from a girl with bpd who used to need one person for everything)', '(holding your hand as i say these, bpd edition)'],
      angle: 'calming yourself first, having more than one person, plans that are only yours',
      source: '@sydneysynced' },
    { id: 'alone_know_yourself', tier: 'B', kind: 'tips',
      hook: 'things you need to do alone to truly know yourself',
      brackets: ['(from a girl with bpd who could not be alone for 5 minutes)', '(heavy on number 3, bpd edition)'],
      angle: 'concrete solo challenges: eat alone without your phone, decide something without asking anyone',
      source: '@heather.xoxo 1.2M' },
    { id: 'high_functioning', tier: 'B', kind: 'tips',
      hook: 'things people with high-functioning anxiety do without realizing',
      brackets: ['(i have bpd and do all of them)', "(you're not alone, from a girl with bpd)"],
      angle: 'recognition first: rehearsing conversations, over apologizing, reading tone into texts. each tip ends with one small thing that helps',
      source: '@sydneysynced' },

    // ---- quizzes ----
    // ---- more self topics from the network's recycled list (2026-10-14), all posted 3+ times ----
    { id: 'anxiety_less_scary', tier: 'B', kind: 'tips', photo: 'solo',
      hook: 'things i learned that made my anxiety less scary',
      brackets: ['(things i WISH i knew sooner, as a girl with bpd)', '(from a girl with bpd who used to panic daily)'],
      angle: 'plain facts that take the fear out of anxious moments: a spiral peaks and passes, a racing heart is not danger, a thought is not a fact. each with one thing to do',
      source: 'Vent Now network 962K, 6 posts / 5 accounts' },
    { id: 'calm_your_anxiety_habits', tier: 'B', kind: 'tips', photo: 'solo',
      hook: 'habits that actually calm your anxiety',
      brackets: ['(from a girl with bpd)', '(small ones, from a girl with bpd)'],
      angle: 'small daily habits with a plain why: a longer breath out, sunlight early, a walk after a hard message, the same wind down every night',
      source: 'Vent Now network 314K (as "nervous system" habits), 5 posts / 3 accounts' },
    { id: 'unbothered_boundaries', tier: 'B', kind: 'tips', photo: 'solo',
      hook: 'boundary habits i stole from the most unbothered person i know',
      brackets: ['(from a girl with bpd who used to say yes to everything)', '(they actually work, bpd edition)'],
      angle: 'calm everyday boundaries with the exact words: "let me get back to you", leaving on time, not explaining a no',
      source: 'Vent Now network 257K, 6 posts / 3 accounts' },
    { id: 'instantly_cooler', tier: 'B', kind: 'tips', photo: 'solo',
      hook: 'niche things that make you instantly cooler',
      brackets: ['(from a girl with bpd who used to overthink being liked)', '(bpd girl approved)'],
      angle: 'light, fun self-trust habits: having one weird hobby, not filling every silence, being fine eating alone, a signature thing people remember',
      source: 'Vent Now network 231K, 4 posts / 2 accounts' },
    { id: 'most_confident', tier: 'B', kind: 'tips', photo: 'solo',
      hook: 'tips on being the most confident person in the room',
      brackets: ['(EASIER than you think, from a girl with bpd)', '(from an anxious girl with bpd)'],
      angle: 'small physical and social moves: slower talking, holding eye contact one second longer, asking people about themselves, not apologizing for taking space',
      source: 'Vent Now network 116K, 3 posts / 2 accounts' },
    // ---- self topics written in-house in the network's style (tier C, 2026-10-14) ----
    { id: 'alone_feels_good', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'things that made being alone feel good instead of scary',
      brackets: ['(from a girl with bpd who hated being alone)', '(bpd edition, number 4 changed everything)'],
      angle: 'small solo rituals that turn alone time into her own: a solo date, a playlist only for her, cooking something nice for one',
      source: 'in-house, Vent Now style' },
    { id: 'loud_anxiety_rules', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'little rules i follow on days my anxiety is loud',
      brackets: ['(from a girl with bpd)', '(my bpd survival list)'],
      angle: 'gentle rules for a loud day: no big decisions, one small task, eat something warm, reply to messages tomorrow',
      source: 'in-house, Vent Now style' },
    { id: 'calmest_girl_habits', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'habits i stole from the calmest girl i know',
      brackets: ['(as a girl with bpd who was never calm)', '(bpd edition, she has no idea)'],
      angle: 'calm habits with a plain why: she pauses before answering, she leaves the room, she says "let me think about it"',
      source: 'in-house, Vent Now style' },
    { id: 'stopped_apologizing', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'things i stopped apologizing for',
      brackets: ['(and my life got easier, from a girl with bpd)', '(from a girl with bpd who said sorry 40 times a day)'],
      angle: 'everyday over-apologies and what to say instead: "thanks for waiting" instead of "sorry i\'m late", asking for what you need',
      source: 'in-house, Vent Now style' },
    { id: 'replaying_at_2am', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'how to stop replaying conversations at 2am',
      brackets: ['(from a girl with bpd who replays everything)', '(bpd overthinker edition)'],
      angle: 'concrete moves for the night replay: write it down and close the note, a boring podcast, the "would i notice this if they said it" check',
      source: 'in-house, Vent Now style' },
    { id: 'bad_day_ten_percent', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'small things that make a bad mental health day 10% better',
      brackets: ['(from a girl with bpd)', '(only 10%, but it counts, bpd edition)'],
      angle: 'tiny wins on a heavy day: open a window, change your shirt, one glass of water, one text to a safe person',
      source: 'in-house, Vent Now style' },
    { id: 'text_already_sent', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'how to stop overthinking a text you already sent',
      brackets: ['(from a girl with bpd who rereads every message)', '(bpd overthinker approved)'],
      angle: 'what to do after sending: put the phone in another room, set a time to check, the facts you actually know',
      source: 'in-house, Vent Now style' },
    { id: 'healing_signs', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'signs you are healing even if it does not feel like it',
      brackets: ['(from a girl with bpd who could not see it either)', '(bpd recovery is not linear)'],
      angle: 'quiet signs of progress: you notice spirals sooner, you recover faster, you ask instead of assuming',
      source: 'in-house, Vent Now style' },
    { id: 'everyone_mad_at_me', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'what i do when i feel like everyone is mad at me',
      brackets: ['(from a girl with bpd who feels it weekly)', '(bpd edition, step 2 helps the most)'],
      angle: 'steps for the "everyone is mad at me" feeling: list the facts, ask one person, do something kind for yourself',
      source: 'in-house, Vent Now style' },
    { id: 'anxious_mornings', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'morning habits that make anxious days easier',
      brackets: ['(from a girl with bpd)', '(no 5am club, bpd edition)'],
      angle: 'gentle mornings: phone stays off for the first ten minutes, light first, the same breakfast, one thing you look forward to',
      source: 'in-house, Vent Now style' },
    { id: 'calm_down_in_public', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'weird ways to calm down in public that nobody notices',
      brackets: ['(from a girl with bpd)', '(bpd edition, i do number 3 daily)'],
      angle: 'invisible calming moves: pressing your feet into the floor, holding something cold, counting five blue things',
      source: 'in-house, Vent Now style' },
    { id: 'own_safe_person', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'how to be your own safe person',
      brackets: ['(from a girl with bpd who always needed someone else)', '(bpd edition, it took me years)'],
      angle: 'self-soothing that does not need anyone: talk to yourself like a friend, a comfort box, keeping promises to yourself',
      source: 'in-house, Vent Now style' },
    { id: 'not_too_much', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'things about you that are not too much',
      brackets: ['(from a girl with bpd who heard it all her life)', '(bpd girls, read this twice)'],
      angle: 'reframes with warmth: feeling deeply, remembering details, caring loudly, each with how to keep it and stay okay',
      source: 'in-house, Vent Now style' },
    { id: 'after_my_spiral', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'rules i made for myself after my last spiral',
      brackets: ['(from a girl with bpd)', '(bpd edition, learned the hard way)'],
      angle: 'rules that catch the next spiral early: no texting during it, name it out loud, a set person to call',
      source: 'in-house, Vent Now style' },
    { id: 'good_day_alone', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'how to have a good day completely alone',
      brackets: ['(from a girl with bpd who used to hate it)', '(bpd edition, try it this weekend)'],
      angle: 'a simple plan for a solo day: one outing, a nice meal, no checking who is online, ending the day with something cozy',
      source: 'in-house, Vent Now style' },
    { id: 'less_reassurance', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'tiny habits that made me need less reassurance',
      brackets: ['(from a girl with bpd who needed it 24/7)', '(bpd edition, slowly but it works)'],
      angle: 'self-reassurance moves: write what you know is true, wait ten minutes before asking, keep proof that people care',
      source: 'in-house, Vent Now style' },
    { id: 'wish_knew_at_19', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'things i wish someone told me at 19 about my emotions',
      brackets: ['(from a girl with bpd)', '(bpd edition, for my younger self)'],
      angle: 'warm truths with one practical line each: feelings pass, you can feel it without acting on it, asking for help is not weak',
      source: 'in-house, Vent Now style' },
    { id: 'less_sensitive_criticism', tier: 'C', kind: 'tips', photo: 'solo',
      hook: 'habits that made me less sensitive to criticism',
      brackets: ['(from a girl with bpd who cried at every comment)', '(bpd edition, it gets easier)'],
      angle: 'small moves for feedback: wait a day before reacting, separate the comment from who you are, ask one clear question',
      source: 'in-house, Vent Now style' },
    { id: 'attachment_quiz', tier: 'A', kind: 'quiz',
      hook: 'how to know your attachment style in 30 seconds',
      brackets: ['(this explains 90% of your relationships, bpd girls especially)', '(this determines your relationship patterns, from a girl with bpd)'],
      angle: 'A anxious, B secure, C avoidant, D disorganized (fearful). everyday relationship moments as questions',
      source: '@sarahealz 5.5M, @heartbreakhottiee 2.0M' },
    { id: 'love_language_quiz', tier: 'A', kind: 'quiz',
      hook: 'how to know your love language in 30 seconds',
      brackets: ['(and what it says about how your bpd gets hurt)', '(this explains all your relationship habits, bpd edition)'],
      angle: 'A words of affirmation, B quality time, C acts of service, D physical touch. small daily moments as questions',
      source: '@sarahealz 3.0M' },
    { id: 'attachment_test_5q', tier: 'B', kind: 'quiz',
      hook: 'the 4 question attachment style test',
      brackets: ['(aka how you show up in relationships, from a girl with bpd)', '(be honest, bpd girls)'],
      angle: 'A anxious, B secure, C avoidant, D disorganized. moments after a fight or a slow reply',
      source: '@heather.xoxo 372K' },
];

// The two examples are transcribed from the originals (@sarahealz, @heartbreakhottiee). They teach
// the slide shape; the topics they are about must not be reused.
const GOLD = `SHAPE EXAMPLES (real slides from the format's originals, other topics):
tips slide:
  headline: "1. send the stupid update"
  body: "example: \\"just saw a dog wearing rain boots and thought you'd appreciate that information.\\" what it means: anxious people feel loved through little reminders that you're thinking about them when they aren't around."
quiz slide:
  headline: "2. they text, \\"i'm gonna take a night to myself.\\""
  body: "A) your brain instantly starts searching for hidden meaning. B) you feel relieved and enjoy having some distance. C) you trust that needing space doesn't threaten the connection."`;

// One feature per post, drawn in code: left alone the model writes the same journal line on
// every post, whatever the topic. The part before ": " is a label for the log only; the model
// took it as a feature name ("the looking back part of dbt-mind"), so the prompt gets just the
// description.
const APP_ANGLES = [
    'the journal: writing the feeling out in dbt-mind before deciding what to do with it',
    'the AI chat: typing the whole spiral out to dbt-mind before she reacts, so it is out of her head',
    'the skills library: dbt-mind walking her through one step at a time when her head is blank',
    'looking back: going back through what set the feeling off in dbt-mind, step by step, so next time she sees it coming',
    'guided breathing: a short breathing exercise in dbt-mind before she answers or acts',
];

// BPD-typical moments, in plain words. Two of the five tips are built on one each, so a girl
// with bpd reads "that is exactly me" while the hook stays broad enough for anyone. Drawn in
// code so a batch does not lean on the same two every time.
const BPD_MOMENTS = [
    'a small change (a late reply, a shorter text, a cancelled plan) feels like proof she is about to be left',
    'one bad moment makes the whole day, or the whole relationship, feel ruined, when an hour ago everything was perfect',
    'the feeling arrives at full volume within seconds, and twenty minutes later it is gone and she is embarrassed',
    'when she gets scared she goes quiet or pulls away first, so she cannot be the one who gets left',
    'after a fight she cannot settle until she hears that they are still okay',
    'a neutral face or a plain "ok" reads to her as anger',
    'after she overreacts the shame hits hard and she apologises over and over',
    'when the person she loves is not around she feels empty, like she does not quite know who she is',
];
// The moments that need no partner. A self topic drew "when you feel empty without him" and
// "one late reply" into posts about anxiety and apologising; it takes only these.
const SOLO_MOMENTS = [1, 2, 5, 6].map((i) => BPD_MOMENTS[i]!.replace(', or the whole relationship,', ''));

const APP = `DBT-MIND: the app tip uses ONE real feature, the assigned one below. Like the originals,
the app line is one plain, casual sentence in passing, never a scene (no time of day, no "when
everyone is asleep") unless this topic is about nights. Never invent features,
never mention price, never "download", never "link in bio", never recommend it to the reader.
The narrator USES it, first person, in passing, and the tip must fit THIS post's topic (a bad-day
post is not about texting a boyfriend). Write your own sentence; no stock phrasing like "the calm
version is the one he gets".`;

const RULES = `LANGUAGE (this is what makes the format feel like a real girl and not a brand):
- lowercase, plain, warm. texting rhythm. a 13-year-old understands every word.
- NO diagnosis words on any slide: no "bpd", "borderline", "dbt" (the app name "dbt-mind" is the
  only exception). No skill names either: no "wise mind", "dear man", "check the facts",
  "opposite action", "radical acceptance", "tipp", "distress tolerance", "validation". The DBT
  idea goes in plain words: "ask yourself if you know this or just feel it".
- no textbook words: nervous system, dysregulation, cortisol, amygdala, trauma response, attachment wound.
- no dashes of any kind (no em dash, en dash, " - " or "--"). periods and commas.
- no emoji, no hashtags inside slides, no "bestie", no CAPS for emphasis inside tips.
- no invented theatrical precision ("at exactly 2:14am"). small real details.
- nothing about self-harm, suicide, medication, hospitals. no cure promises.
- never villain framing: nobody is toxic, crazy, manipulative or "too much".`;

type Plan = { kind: 'tips' | 'quiz'; count: number; appIndex: number };

// What a hook promises with one word, and what every tip then has to be. The originals keep
// these promises on every slide ("BIZARRE things my therapist told me": sit on the floor to
// argue, a silly code word for spiralling).
const PROMISES: Array<{ pattern: RegExp; rule: string }> = [
    { pattern: /\b(bizarre|weird|odd|strange|unhinged)\b/i, rule: 'each tip has one oddly specific concrete detail nobody would guess (an object, a place, a fixed time, a small ritual). A plain nice habit (saying goodnight, having a ritual, listening more) fails: make it strange and specific, or replace it.' },
    { pattern: /\bphysical\b/i, rule: 'each tip is something done with the body, the hands or the room (cold water, a walk, moving the phone to another room). Texting or talking alone is not physical.' },
    { pattern: /\bmicro\b/i, rule: 'each tip is tiny: one sentence or one action that takes under a minute.' },
];
const promiseOf = (hook: string) => {
    const found = PROMISES.find((p) => p.pattern.test(hook));
    return found ? { word: hook.match(found.pattern)![0].toLowerCase(), rule: found.rule } : null;
};

function buildPrompt(topic: ProvenTopic, bracket: string, part: number, plan: Plan, appAngle: string, moments: Array<{ tip: number; moment: string }>): string {
    const promise = promiseOf(topic.hook);
    const reader = topic.partner
        ? 'This post is written TO THE PARTNER of a girl who gets anxious in love. She is never a problem to manage; the tips are how to love her well. The narrator is that girl.'
        : 'This post is written to someone like the narrator: a girl who loves hard, overthinks, and is learning to stay steady.';
    const shape = plan.kind === 'tips'
        ? `STRUCTURE, exactly 6 slides:
1. HOOK (role "hook"). headline = the assigned hook. body = the assigned bracket. Both are fixed copy.
2.-6. FIVE TIPS (role "skill"), headlines "1." to "5.": the number, a period, a space, then the
   tip in 2 to 8 plain words. body: 15 to 40 words. Either
     example: "a literal sentence or text" then what it means: one plain sentence why it works
   or two plain sentences with NO labels: what to do, then why it works. Only "example:" and
   "what it means:" are ever written out as labels.
   Use the example shape on at least two tips; real quoted sentences are what people screenshot.
   Five different moves: no two tips use the same action (two walks, cold water twice, the phone
   put away twice).
   EVERY TIP IS ONE OF WHAT THE HOOK PROMISES, the app tip included, like in the originals: in a
   boundaries post every tip is a boundary (with the sentence she says), in a habits post a habit,
   in a rules post a rule. A calming trick in a boundaries post is off topic.
   Tip 3 (slide 4) is the APP TIP, role "cta". Same shape and length as the others: the tip is a
   real move, and doing it in dbt-mind is how the narrator does it. dbt-mind is named once, only
   on this slide. It must not read like an ad break.
BPD MOMENTS (what makes a girl with bpd think "that is literally me" and send it on): ${moments.map((m) => `tip ${m.tip} is built on this moment: ${m.moment}`).join('; ')}.
   ${topic.partner ? 'Written to the partner: the tip names the moment the way he sees it from outside ("when she goes quiet after something small") and says what to do.' : 'The tip names the moment the way she lives it ("when one late reply feels like the end") and says what helps.'}
   The HEADLINE of each of these two tips names the moment itself, starts with "when", "after"
   or "if", and stays short like every other headline: at most 9 words after the number (the
   shape of "5. when she apologises again and again, stay kind"), because most viewers only read
   the headlines. Never hide the moment in "what it means". Plain words, no
   diagnosis word. The moment is the SITUATION; the move is still one of what the hook promises
   (in a boundaries post: the boundary she sets in that moment). Fit the moment to THIS topic's
   situation (with a crush there is no fight yet, so "after a fight" becomes "after a weird
   text"). The other two tips stay broad.`
        : `STRUCTURE, exactly 6 slides:
1. HOOK (role "hook"). headline = the assigned hook. body = the assigned bracket. Both are fixed copy.
2.-5. FOUR QUESTIONS (role "skill"), headlines "1." to "4.": the number, a period, a space, then an
   everyday moment in 3 to 12 words. body: exactly four answers "A) ... B) ... C) ... D) ...",
   each 4 to 12 words, first person, honest, none of them obviously "right".
6. RESULTS (role "cta"). headline: "results". body: "mostly A's: ..." through "mostly D's: ...",
   one short plain line each, kind to every type. Then ONE first-person sentence where the
   narrator mentions how she uses dbt-mind with her own type. dbt-mind is named once, only here.`;
    return `You write slide copy for a TikTok slideshow account in the relationships and feelings niche.
The narrator: a girl in her early 20s with bpd and anxious attachment, in a relationship, who did a
year of DBT therapy. She never says any of that on a slide. It shows in what she knows.

THE FORMAT: aesthetic photo slideshow, small centered text, 6 slides. The topic is a proven one.
It works because anyone who has ever been in love gets it in two seconds and sees themselves in it.
Keep every tip that easy: one idea, everyday words, a moment the viewer has lived.

THIS POST'S TOPIC (fixed, do not change it):
- hook headline: ${topic.hook}${part > 1 ? ` part ${part}` : ''}
- bracket: ${bracket}
- what the tips cover: ${topic.angle}
- ${reader}${part > 1 ? `\n- This is part ${part}: earlier parts exist, so every tip must be a NEW move, not a reworded old one.` : ''}

Under the hood, the tips come from DBT: pausing before acting on an urge, asking yourself if you
know something or only feel it, saying what you need clearly and kindly, calming the body first
(cold water, breathing out longer than in, a walk), doing the opposite of what the panic wants,
accepting what you cannot change, keeping a life outside one person. Translate, never name.

${shape}
${promise ? `
THE PROMISE TEST (the hook promises "${promise.word}", so every tip delivers it, the app tip included):
${promise.rule} Keep the originals' feel: simple, doable today, a little playful. Never exotic.
` : ''}
${GOLD}

${APP}
THIS POST'S APP FEATURE: ${appAngle.slice(appAngle.indexOf(": ") + 2)}

${RULES}

OUTPUT: valid JSON only, no markdown:
{"slides": [{"role": "hook"|"skill"|"cta", "headline": "...", "body": "...", "image_query": "..."}, ...6 of them],
 "title": "...", "hashtags": ["#...", 5], "caption": "...", "description": "...", "pinned_comment": "...", "save_trigger": "..."}
Never put a line break inside a headline or body.
image_query: a Pinterest search for a bright, soft, airy photo. hook: a candid couple or a girl at
the beach or golden hour. other slides: pastel sky, sunset over the ocean, calm sea, clouds.
TITLE: max 8 words, lowercase, like the originals: "retired overthinker", "effort is seriously attractive".
HASHTAGS: exactly 5: two tags for this topic's audience (relationship posts: #relationshipadvice
#anxiousattachment #datingadvice #healthyrelationships; everyday feelings posts: #anxietyrelief
#selfcare #healingjourney), one feelings tag (#overthinking #mentalhealth #selflove), and BOTH #bpd
and one of #dbt #bpdtok #dbtskills. The bpd tags tell TikTok which audience this post is for.
CAPTION: 2 to 3 short lowercase lines, first person. The FIRST line names bpd in passing, the way
a girl with bpd mentions it, tied to THIS post's topic, in your own words (no stock opener). One line
mentions the app the way the slide did. The slides themselves still never say bpd.
DESCRIPTION: exactly two lowercase sentences, first person, no app, no question, no hashtags.
PINNED_COMMENT: the friendly answer to "what app?", naming DBT-Mind once, no link.
SAVE_TRIGGER: one sentence on why someone would save or send this.`;
}

const DIAGNOSIS = /\b(bpd|borderline|dbt)\b(?!-mind)/i;
const JARGON = ['chain analysis', 'wise mind', 'dear man', 'check the facts', 'opposite action', 'radical acceptance', 'tipp', 'distress tolerance',
    'validation', 'nervous system', 'dysregulat', 'cortisol', 'amygdala', 'trauma response', 'attachment wound'];

export function validateProven(candidate: any, previousTexts: string[], plan: Plan, momentTips: number[] = []): string[] {
    const failures: string[] = [];
    const slides: any[] = Array.isArray(candidate?.slides) ? candidate.slides : [];
    if (slides.length !== 6) return [`The post must be exactly 6 slides (got ${slides.length}).`];
    const text = (slide: any) => `${s(slide?.headline)} ${s(slide?.body)}`;
    for (let i = 1; i <= plan.count; i++) {
        const headline = s(slides[i]?.headline), body = s(slides[i]?.body);
        if (!new RegExp(`^\\s*${i}\\.\\s`).test(headline)) failures.push(`Slide ${i + 1} headline must start with "${i}. " (got "${headline.slice(0, 40)}").`);
        if (headline.split(/\s+/).length > 13) failures.push(`Slide ${i + 1} headline is too long. Keep it short.`);
        const words = body.split(/\s+/).filter(Boolean).length;
        if (plan.kind === 'tips' && (words < 10 || words > 48)) failures.push(`Slide ${i + 1} body is ${words} words. Keep it between 15 and 40.`);
        if (plan.kind === 'quiz' && !/\bA\).*\bB\).*\bC\).*\bD\)/.test(body)) failures.push(`Question ${i} needs four answers "A) ... B) ... C) ... D) ...".`);
    }
    for (const tip of plan.kind === 'tips' ? momentTips : []) {
        const headline = s(slides[tip]?.headline);
        if (!/^\s*\d+\.\s*(when|after|if)\b/i.test(headline)) failures.push(`Tip ${tip} is built on a bpd moment: its headline names that moment and starts with "when", "after" or "if" (got "${headline.slice(0, 60)}").`);
        // 11, not 9: at 9 the model kept landing on 10 and a whole post failed after three tries.
        else if (headline.split(/\s+/).length - 1 > 11) failures.push(`Tip ${tip} headline is ${headline.split(/\s+/).length - 1} words. Keep it at 11 or fewer, short like the others.`);
    }
    const app = slides[plan.appIndex];
    if (!/dbt-mind/i.test(text(app))) failures.push(`Slide ${plan.appIndex + 1} must name dbt-mind once, in first person.`);
    if (/dbt-mind/i.test(s(app?.headline))) failures.push('The app goes in the body, never the headline.');
    if (slides.some((slide, i) => i !== plan.appIndex && /dbt-mind/i.test(text(slide)))) failures.push(`dbt-mind is named only on slide ${plan.appIndex + 1}.`);
    if (/free|price|download|link in bio|subscription|check it out/i.test(text(app))) failures.push('The app slide reads like an ad (price, download or link talk). Say what she does in it.');
    // The caption is where TikTok reads the niche; the slides stay broad.
    if (!/\bbpd\b/i.test(s(candidate?.caption).split('\n')[0] || '')) failures.push("The first caption line must name bpd in passing, in a sentence about this post's topic.");
    if (/every quiet night/i.test(s(candidate?.caption))) failures.push("The caption opener is stock phrasing. Write a first line about this post's topic.");
    if (/calm version is the one/i.test(text(app))) failures.push('The app line is stock phrasing. Write a fresh sentence that fits this topic.');
    if (plan.kind === 'quiz' && !/mostly a/i.test(text(slides[5]))) failures.push('The results slide lists "mostly A\'s:" through "mostly D\'s:".');
    const body = slides.slice(1).map(text).join(' ');
    const lower = body.toLowerCase();
    if (DIAGNOSIS.test(body)) failures.push('No "bpd", "borderline" or "dbt" on the tip slides. Only the app name dbt-mind.');
    const jargon = JARGON.filter((w) => lower.includes(w));
    if (jargon.length) failures.push(`Say these in plain words instead: ${jargon.join(', ')}.`);
    if (/[—–]|--|\s-\s/.test(body)) failures.push('No dashes anywhere. Use periods and commas.');
    if (/\b(the move|why it works)\s*:/i.test(body)) failures.push('Drop the "the move:" and "why it works:" labels. Only "example:" and "what it means:" are written out.');
    if (previousTexts.length) {
        const used = new Set(previousTexts.map(normalizeSsSlideText));
        const repeats = slides.slice(1).filter((slide) => used.has(normalizeSsSlideText([s(slide?.headline), s(slide?.body)].join('\n\n'))));
        if (repeats.length) failures.push(`${repeats.length} slide(s) repeat earlier posts word for word. Rewrite them.`);
    }
    return failures;
}

// How often each topic already ran, read from the hook slides in the slide history.
export function provenTopicUses(previousTexts: string[]): Map<string, number[]> {
    const uses = new Map<string, number[]>();
    previousTexts.forEach((t, index) => {
        const norm = normalizeSsSlideText(t);
        for (const topic of PROVEN_TOPICS) {
            if (norm.startsWith(normalizeSsSlideText(topic.hook))) uses.set(topic.id, [...(uses.get(topic.id) || []), index]);
        }
    });
    return uses;
}

// Random posts alternate between a couple topic and a self topic (a woman on her own under the
// hook), half and half (user's choice, 2026-10-14). A plain draw from the bank gave a batch of five
// couple posts and no mix of photos.
const nextPhotoKind = drawBag(['couple', 'solo'] as const);

// Topics this server handed out in the last half hour. The batch writes two posts at once, so the
// second one starts before the first one's texts reach the history it sends: two posts of one
// batch got "physical things i did to heal my anxious attachment". A random pick skips these.
const HANDED_OUT_MS = 30 * 60 * 1000;
const handedOut = new Map<string, number>();
function recentlyHandedOut(): Set<string> {
    const now = Date.now();
    for (const [id, at] of handedOut) if (now - at > HANDED_OUT_MS) handedOut.delete(id);
    return new Set(handedOut.keys());
}

export function pickProvenTopic(previousTexts: string[], pinned?: string, photo?: 'couple' | 'solo', exclude: Set<string> = new Set()): { topic: ProvenTopic; part: number } {
    const uses = provenTopicUses(previousTexts);
    const pinnedTopic = pinned && pinned !== 'random' ? PROVEN_TOPICS.find((t) => t.id === pinned) : undefined;
    // ~8 posts of history: a topic that ran in it sits out, so the feed does not repeat itself.
    const recentFrom = Math.max(0, previousTexts.length - 60);
    const rested = PROVEN_TOPICS.filter((t) => !exclude.has(t.id) && !(uses.get(t.id) || []).some((i) => i >= recentFrom));
    const all = rested.length ? rested : PROVEN_TOPICS;
    const ofKind = photo ? all.filter((t) => provenPhoto(t) === photo) : all;
    const pool = ofKind.length ? ofKind : all;
    const weighted = pool.flatMap((t) => Array(t.tier === 'A' ? 3 : t.tier === 'B' ? 2 : 1).fill(t) as ProvenTopic[]);
    const topic = pinnedTopic ?? pick(weighted);
    const count = (uses.get(topic.id) || []).length;
    return { topic, part: topic.series && count > 0 ? count + 1 : 1 };
}

// Every post carries #bpd plus one second niche tag, whatever the model returned: these are the
// tags TikTok uses to place the post with the bpd audience.
const NICHE_SECOND = ['#dbt', '#bpdtok', '#dbtskills'];
const HASHTAG_FALLBACKS = ['#relationshipadvice', '#anxiousattachment', '#overthinking', '#mentalhealth'];
export function buildProvenHashtags(raw: any): string[] {
    const clean = (Array.isArray(raw) ? raw : [])
        .map((entry) => s(entry).toLowerCase().replace(/^#*/, '#').replace(/[^#a-z0-9_]/g, ''))
        .filter((tag, i, all) => tag.length >= 3 && all.indexOf(tag) === i);
    const second = clean.find((tag) => NICHE_SECOND.includes(tag)) ?? '#dbt';
    const rest = [...clean, ...HASHTAG_FALLBACKS].filter((tag, i, all) => tag !== '#bpd' && !NICHE_SECOND.includes(tag) && all.indexOf(tag) === i);
    return ['#bpd', second, ...rest.slice(0, 3)];
}

export async function generateProvenSlideshow(params: { model?: string; topic?: string; previousTexts?: string[]; effort?: 'low' | 'medium' | 'high'; ANTHROPIC_API_KEY: string }) {
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-4-6'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const thinks = sonnet55 || model === 'claude-fable-5' || model === 'claude-opus-5';
    const previousTexts = (params.previousTexts || []).filter((t) => typeof t === 'string' && t.trim()).slice(-250);
    const pinned = params.topic && params.topic !== 'random';
    const { topic, part } = pickProvenTopic(previousTexts, params.topic, pinned ? undefined : nextPhotoKind(), pinned ? undefined : recentlyHandedOut());
    if (!pinned) handedOut.set(topic.id, Date.now());
    const bracket = pick(topic.brackets);
    const appAngle = /\bphysical\b/i.test(topic.hook) ? APP_ANGLES.find((a) => a.startsWith('guided breathing'))! : pick(APP_ANGLES);
    // Two of the four non-app tips (1, 2, 4, 5), each with its own moment.
    const momentTips = [1, 2, 4, 5].sort(() => Math.random() - 0.5).slice(0, 2).sort();
    const moments = [...(provenPhoto(topic) === 'solo' ? SOLO_MOMENTS : BPD_MOMENTS)].sort(() => Math.random() - 0.5).slice(0, 2).map((moment, i) => ({ tip: momentTips[i]!, moment }));
    const plan: Plan = topic.kind === 'quiz' ? { kind: 'quiz', count: 4, appIndex: 5 } : { kind: 'tips', count: 5, appIndex: 3 };
    const hook = `${topic.hook}${part > 1 ? ` part ${part}` : ''}`;
    console.log(`[SS Proven] topic: ${topic.id} (tier ${topic.tier}, ${topic.kind}${part > 1 ? `, part ${part}` : ''}) · bracket: ${bracket} · app: ${appAngle.split(":")[0]} · bpd moments in tips ${moments.map((m) => m.tip).join(", ")}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{
        role: 'user',
        content: `Write the slideshow now.${previousTexts.length ? `\n\nALREADY USED (never repeat any of these slides word for word):\n${previousTexts.slice(-120).map((t) => `- ${t.replace(/\s+/g, ' ').slice(0, 160)}`).join('\n')}` : ''}`,
    }];
    let parsed: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(170000),
            headers: {
                'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json',
                'anthropic-beta': sonnet55 ? 'server-side-fallback-2026-07-01' : 'server-side-fallback-2026-06-01',
            },
            body: JSON.stringify({
                model, max_tokens: thinks ? 16000 : 6000, system: buildPrompt(topic, bracket, part, plan, appAngle, moments), messages,
                ...(params.effort || sonnet55 ? { output_config: { effort: params.effort || 'medium' } } : {}),
                ...(sonnet55 ? { fallbacks: 'default' } : model === 'claude-fable-5' || model === 'claude-opus-5' ? { fallbacks: [{ model: 'claude-opus-4-8' }] } : {}),
            }),
        });
        if (!response.ok) {
            const err = await response.text();
            if (response.status === 529 || err.includes('overloaded')) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
            throw new Error(`Anthropic API error ${response.status}`);
        }
        const data = await response.json() as any;
        logClaudeUsage('Slideshows · proven', data, attempt);
        if (data.stop_reason === 'refusal') throw new Error('Anthropic declined this request. Try again.');
        const raw = firstTextBlock(data);
        let candidate: any;
        try { candidate = extractJsonObject(raw); } catch { candidate = null; }
        const failures = candidate ? validateProven(candidate, previousTexts, plan, momentTips) : ['The response was not valid JSON. Return only the JSON object.'];
        if (!failures.length) { parsed = candidate; break; }
        console.warn(`[SS Proven] check failed (attempt ${attempt + 1}):`, failures.join(' | '));
        if (attempt === 2) throw new Error(`Generation failed three times. Last reasons: ${failures.join(' ')}`);
        messages.push({ role: 'assistant', content: raw || '(empty)' }, { role: 'user', content: `Rewrite the FULL slideshow. Fix every issue:\n${failures.map((f) => `- ${f}`).join('\n')}\nReturn valid JSON only.` });
    }
    if (!parsed) throw new Error('Generation failed.');
    // The hook and bracket are the proven copy; pin both even if the model paraphrased.
    parsed.slides[0].headline = hook;
    parsed.slides[0].body = bracket;
    const slides = parsed.slides.slice(0, 6).map((slide: any, index: number) => {
        const headline = s(slide?.headline).replace(/\s*\n\s*/g, ' ');
        let body = s(slide?.body).replace(/\s*\n\s*/g, ' ');
        // Tip bodies are lowercase. Not the bracket (fixed copy) and not quizzes ("A) ...").
        if (index > 0 && plan.kind === 'tips') body = body.charAt(0).toLowerCase() + body.slice(1);
        const role = index === 0 ? 'hook' : index === plan.appIndex ? 'cta' : 'skill';
        return { n: index + 1, role, headline, text: [headline, body].filter(Boolean).join('\n\n'), image_query: s(slide?.image_query) };
    });
    return {
        slides,
        topic_seed: '',
        variety: {
            archetype: { id: 'proven_topic', label: `${topic.id}${part > 1 ? ` · part ${part}` : ''}` },
            domain: { id: 'proven_source', label: `tier ${topic.tier} · ${topic.source}` },
        },
        save_trigger: s(parsed.save_trigger),
        title: buildTitle(parsed.title, slides),
        hashtags: buildProvenHashtags(parsed.hashtags),
        caption: s(parsed.caption),
        description: buildDescription(parsed.description),
        pinned_comment: s(parsed.pinned_comment),
        // Which hook photo fits, like the originals: a couple for love and dating topics, a girl
        // on her own at the sea for the self topics (anxiety, validation, being alone).
        photo: provenPhoto(topic),
        language: 'en',
    };
}

export const provenPhoto = (topic: ProvenTopic): 'couple' | 'solo' => topic.photo ??
    (/anxi(ety|ous thoughts)|self-improvement|emotionally|validation|alone|dislike you|personally|bad day|physical things|bulletproof|high-functioning/i.test(topic.hook)
        ? 'solo' : 'couple');
