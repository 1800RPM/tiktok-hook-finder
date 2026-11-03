import { readFileSync } from 'fs';
import path from 'path';
import { logClaudeUsage } from '../../claude_usage';
import { drawBag } from '../../common/draw_bag';
import { buildDescription, buildHashtags, buildTitle } from './ss_slideshow';
import { memeCtaMode, type MemeCtaMode } from './meme_cta';

// Starter-pack carousels: one "type" of BPD girl per slide, each a collage of a cut-out woman,
// object stickers, three things she says and a Pantone chip on a flat colour. The format is the
// teen "which one are you" starter packs (6.6M plays, 114K shares on a 1.6K account) moved to
// BPD. The model writes the copy and picks the objects; the client lays out and renders.
//
// Topics come from the Vent Now "Proven" list (ss_proven.ts) wherever the topic already sorts
// people into types: attachment styles, love languages, the anxious girlfriend, "red flags" that
// are normal. Each topic fixes its cover and the slots its types fill, so the model writes inside
// a proven subject instead of leaning on example posts in the prompt (approved examples got
// copied back nearly word for word, and the same "sorry" type turned up in every post).

const OBJECTS: string[] = JSON.parse(readFileSync(path.join(import.meta.dir, '../../../../client/assets/starter-pack/objects.json'), 'utf8'));
const OBJECT_SET = new Set(OBJECTS);
const APP_PATTERN = /dbt[\s-]?mind/i;
// The app is always named "dbt-mind app": lowercase like the rest of the quotes, and with
// "app" so viewers know to look for it in the app store.
const APP_NAME = 'dbt-mind app';
// A DBT skill said in plain words. Every post has at least one type that uses one, so the
// carousel gives something useful besides recognition.
const SKILL_PATTERN = /check(?:ing|ed)? the facts|opposite action|wise mind|cold water|ice water|\bice\b|self[- ]soothe|radical acceptance|chain analysis|paced breath|breath(?:e|ing|work)|dear man|\btipp\b|\bdbt\b|journal|writ(?:e|ing|es) it (?:all )?down|walk(?:s|ed|ing)? it off|laps? around|ride the wave|urge|both (?:things )?can be true|pros and cons|half[- ]smile|5[- ]4[- ]3[- ]2[- ]1|diary card/i;

type Slot = { d: string; skill?: boolean };
export type StarterTopic = {
    id: string; tier: 'A' | 'B' | 'C'; source: string;
    covers: string[]; subtitles: string[];
    angle: string;
    // Types are either all of `slots` (a fixed typology: attachment styles, love languages) or
    // five drawn from them, always including at least one skill slot.
    slots: Slot[]; fixed?: boolean;
    // Written for the partner: every type's third quote is "what she needs: ...".
    partner?: boolean;
    // Words the banned list normally blocks that this topic is about.
    allow?: 'red flag';
    // A DBT topic for anyone who has heard of DBT; the types are skills, not BPD traits.
    pool?: 'dbt';
};

export const STARTER_TOPICS: StarterTopic[] = [
    { id: 'attachment_styles', tier: 'A', source: 'Proven attachment_quiz: @sarahealz 5.5M, @heartbreakhottiee 2.0M', fixed: true,
      covers: ['bpd attachment styles starter pack', 'the attachment styles starter pack (bpd edition)'], subtitles: ['(which one are you?)', '(tag your attachment style)', '(be honest, which one)'],
      angle: 'each type is one attachment style as a girl with BPD lives it in dating and friendships; the viewer finds her own style',
      slots: [
          { d: 'the anxious one: attaches fast, needs to hear it again, reads every silence' },
          { d: 'the avoidant one: goes quiet when it gets close, "i need space" right when it gets good' },
          { d: 'the fearful-avoidant one (the most BPD one): come closer, no wait, go away, no come back' },
          { d: 'the secure one: the calm friend everyone wishes they were, said with love not envy' },
          { d: 'the one earning secure with DBT skills: pauses, checks the facts, asks instead of guessing', skill: true },
      ] },
    { id: 'love_languages', tier: 'A', source: 'Proven love_language_quiz: @sarahealz 3.0M', fixed: true,
      covers: ['bpd love languages starter pack', 'the love languages starter pack (bpd edition)'], subtitles: ['(which one are you?)', '(send it to your person)', '(which one is your girl?)'],
      angle: 'the five love languages the way a girl with BPD gives them: everything at full intensity, funny and sweet. At least one type uses a DBT skill in a quote (e.g. when the love is not returned the same way)',
      slots: [
          { d: 'words of affirmation, BPD edition' },
          { d: 'quality time, BPD edition' },
          { d: 'acts of service, BPD edition' },
          { d: 'gifts, BPD edition' },
          { d: 'physical touch, BPD edition' },
      ] },
    { id: 'anxious_girlfriend', tier: 'A', source: 'Proven love_anxious @heather.xoxo 7.5M, underrated_love_anxious @sarahealz 4.9M, gf_pulling_away', partner: true,
      covers: ['bpd girlfriend starter packs', 'the anxious bpd girlfriend starter pack'], subtitles: ['(send it to your person)', '(which one is your girl?)', '(and what she needs)'],
      angle: 'sendable to a partner: each type is one way a girl with BPD loves and worries, and the third quote tells him what helps her',
      slots: [
          { d: 'reads his face and mood like a weather app' },
          { d: 'needs to hear it one more time, today too' },
          { d: 'pulls away when she is scared, not when she is done' },
          { d: 'loves out loud and all at once' },
          { d: 'apologises before anything even happened' },
          { d: 'needs a plan to feel safe: when, where, what time' },
          { d: 'uses a skill in the middle of a hard talk', skill: true },
      ] },
    { id: 'reassurance', tier: 'A', source: 'Proven reassurance_not_needy @selfbysarah 660K, less_reassurance',
      covers: ['bpd reassurance starter pack', 'asking for reassurance starter pack (bpd edition)'], subtitles: ['(which one are you?)', '(no shame, which one)'],
      angle: 'the ways a girl with BPD asks for reassurance, from the clumsy way to the skilled way; warm, never needy-shaming',
      slots: [
          { d: 'asks the same question in three different outfits' },
          { d: 'has a code word with her partner or best friend' },
          { d: 'checks the facts before she asks', skill: true },
          { d: 'asks clearly with DEAR MAN: describe, express, ask', skill: true },
          { d: 'writes it down first, then decides if she still needs to ask', skill: true },
          { d: 'reads the old nice messages instead of asking again' },
      ] },
    { id: 'red_flags_green', tier: 'A', source: 'Proven red_flags_normal @heather.xoxo 1.2M', allow: 'red flag',
      covers: ['bpd "red flags" that are green flags starter pack', 'bpd girl "red flags" starter pack'], subtitles: ['(they are actually green)', '(which one are you?)'],
      angle: 'habits people call red flags in a girl with BPD that are actually care, honesty or skills; each type ends on the green side',
      slots: [
          { d: 'asks a lot of questions (because not knowing where she stands feels huge, and she says so)' },
          { d: 'cries easily (because she feels it all, and says so)' },
          { d: 'needs a plan (because surprises feel like danger, and she tells you)' },
          { d: 'leaves the room mid-argument (to calm down, and she comes back)', skill: true },
          { d: 'says exactly how she feels (no guessing games)' },
          { d: 'gets attached fast (and she is loyal for years)' },
      ] },
    { id: 'high_functioning', tier: 'B', source: 'Proven high_functioning @sydneysynced',
      covers: ['high-functioning bpd starter pack', 'the high-functioning bpd girl starter pack'], subtitles: ['(nobody would guess)', '(which one are you?)'],
      angle: 'girls with BPD who look completely fine from the outside: what people see, then what is really going on, then what helps',
      slots: [
          { d: 'perfect calendar, cries in the car between meetings' },
          { d: "everyone's therapist, then cries alone after giving the perfect advice" },
          { d: 'holds it together all day, falls apart at her own door' },
          { d: 'the funniest one in the room, jokes when it hurts' },
          { d: 'overprepares everything so nothing can go wrong' },
          { d: 'has a quiet skill she uses in the bathroom at work', skill: true },
      ] },
    { id: 'bad_day', tier: 'A', source: 'Proven bad_day_protocol @rohan18111 5.2M + 3.0M, bad_day_ten_percent',
      covers: ['bpd coping starter packs', 'bpd bad day starter pack'], subtitles: ['(which one are you on a bad day?)', '(save for the bad days)'],
      angle: 'each type copes with a bad day through one real DBT skill, said the way she would say it; funny and actually useful',
      slots: [
          { d: 'cold water on her face (TIPP)', skill: true },
          { d: 'walks or moves it off (TIPP, intense exercise)', skill: true },
          { d: 'self-soothes with her five senses', skill: true },
          { d: 'writes it all down, chain analysis style', skill: true },
          { d: 'does the opposite of what the feeling says', skill: true },
          { d: 'rides the urge like a wave until it passes', skill: true },
          { d: 'calls her person just to hear about their day' },
      ] },
    { id: 'calm_in_public', tier: 'C', source: 'Proven calm_down_in_public (in-house)',
      covers: ['bpd calming down in public starter pack', 'bpd in public starter pack'], subtitles: ['(nobody even notices)', '(which one are you?)'],
      angle: 'quiet ways a girl with BPD calms down in public without anyone noticing, each one a real skill',
      slots: [
          { d: 'holds something ice cold (the drink, the can, the window)', skill: true },
          { d: 'counts things around her, 5 things she sees', skill: true },
          { d: 'the long exhale nobody notices', skill: true },
          { d: 'the bathroom break that is really a reset', skill: true },
          { d: 'the half-smile and relaxed hands trick', skill: true },
          { d: 'texts her person one word and gets one word back' },
      ] },
    { id: 'too_much', tier: 'C', source: 'Proven not_too_much (in-house)',
      covers: ['the "too much" bpd girl starter pack', 'bpd "too much" starter pack'], subtitles: ['(send it to the one who thinks she is)', '(which one are you?)'],
      angle: 'the awww side: the ways she is called "too much" that are love; warm, sendable to the friend who needs it',
      slots: [
          { d: 'loves too much (she shows up for everyone)' },
          { d: 'feels too much (cries at the good parts too)' },
          { d: 'remembers too much (birthdays, coffee orders, what you said once)' },
          { d: 'cares too much (texts "are you okay" three times after your bad day and then worries she was too much)' },
          { d: 'talks too much about the thing she loves this week' },
          { d: 'and the one who learned to say "i need a minute" instead', skill: true },
      ] },
    { id: 'healing_signs', tier: 'C', source: 'Proven healing_signs (in-house)',
      covers: ['bpd getting better starter pack', 'the bpd "it is working" starter pack'], subtitles: ['(which one are you this month?)', '(proud of you, which one)'],
      angle: 'small signs a girl with BPD is getting better even when it does not feel like it; proud and funny, each one a skill showing up',
      slots: [
          { d: 'waits 20 minutes before she replies now', skill: true },
          { d: 'says "i need an hour" instead of disappearing' },
          { d: 'lets plans change without a whole day lost' },
          { d: 'cries and still goes to the thing' },
          { d: 'catches the story her brain is telling and checks the facts', skill: true },
          { d: 'forgives herself the same day' },
      ] },
    { id: 'alone_time', tier: 'B', source: 'Proven alone_know_yourself, alone_feels_good, good_day_alone',
      covers: ['bpd solo date starter pack', 'bpd alone time starter pack'], subtitles: ['(which one are you?)', '(learning to like my own company)'],
      angle: 'a girl with BPD learning to enjoy her own company: the solo date types, cute and a little brave',
      slots: [
          { d: 'takes herself to the movies and picks the best seat' },
          { d: 'the café girl with a journal and one long coffee', skill: true },
          { d: 'the solo walk with a playlist for every mood' },
          { d: 'cooks a real dinner just for herself' },
          { d: 'the solo museum or bookshop girl' },
          { d: 'spends a whole evening without checking her phone', skill: true },
      ] },
    { id: 'talking_stage', tier: 'B', source: 'Proven crush_over_text, flirt_not_desperate (B)',
      covers: ['the bpd talking stage starter pack', 'bpd crush starter pack'], subtitles: ['(which one were you this week?)', '(tag your talking stage self)'],
      angle: 'the first weeks of liking someone with BPD: attaching fast, the hope, the overthinking, and one girl who uses a skill before she replies',
      slots: [
          { d: 'already planned the future after date two' },
          { d: 'takes on his hobbies and taste in a week' },
          { d: 'one small thing flips him from perfect to over, then back' },
          { d: 'keeps proof that he likes her' },
          { d: 'reads every message three ways' },
          { d: 'waits and writes it down before she replies', skill: true },
      ] },
    { id: 'friend_group', tier: 'C', source: 'in-house (approved hand-written post 2026-10-15)',
      covers: ['the bpd friend group starter pack', 'bpd friends starter pack'], subtitles: ['(send it to your group chat)', '(tag your slide)'],
      angle: 'the different BPD girls in one friend group and what each one is like as a friend; loving and funny',
      slots: [
          { d: 'becomes whoever she is with this month' },
          { d: 'best friends after one conversation' },
          { d: 'hears "can we talk" and fears the worst' },
          { d: 'feels everything at full volume' },
          { d: 'reads the whole room before she sits down' },
          { d: 'does DBT out loud in the group chat', skill: true },
      ] },
    { id: 'family_dinner', tier: 'C', source: 'in-house (approved hand-written post 2026-10-15)',
      covers: ['bpd at family dinner starter pack', 'bpd holiday dinner starter pack'], subtitles: ['(tag your sibling)', '(which one are you?)'],
      angle: 'being the BPD daughter or sister at a family meal; funny, warm to the family, and one girl with a skill or a plan',
      slots: [
          { d: 'rehearsed every answer on the way there' },
          { d: 'the "sensitive one" since childhood' },
          { d: 'needs five minutes away from the table' },
          { d: 'turns into her teenage self after one comment' },
          { d: 'changes her mind about a relative three times in one dinner' },
          { d: 'has a plan for after: a kit in the car, a call, acceptance', skill: true },
      ] },
    { id: 'feedback_at_work', tier: 'C', source: 'Proven less_sensitive_criticism (in-house)',
      covers: ['bpd at work starter pack', 'bpd coworker starter pack'], subtitles: ['(which one are you?)', '(tag your work friend)'],
      angle: 'a girl with BPD at work or school: feedback, the boss\'s "quick chat", the group project; funny and kind',
      slots: [
          { d: 'hears "quick chat?" and fears the worst' },
          { d: 'rereads one comment on her work all day' },
          { d: 'the hardest worker so nobody can be disappointed' },
          { d: 'takes on the mood of whoever sits next to her' },
          { d: 'waits a day before reacting to feedback', skill: true },
          { d: 'separates the comment from who she is', skill: true },
      ] },
    // 2026-10-15: 15 more topics, so a batch of 16 to 24 posts never needs the same topic twice.
    { id: 'everyone_mad', tier: 'A', source: 'Proven everyone_mad_at_me, assume_dislike',
      covers: ['bpd "they hate me now" starter pack', 'bpd "what did i do" starter pack'], subtitles: ['(which one are you?)', '(nobody was actually upset)'],
      angle: 'the tiny everyday signals a girl with BPD reads as "they are upset with me", and how it turns out; funny and relieving',
      slots: [
          { d: 'a full stop at the end of a text' },
          { d: 'the boss writes "see me after"' },
          { d: 'her friend replies with one emoji instead of three' },
          { d: 'someone laughs right after she walks in' },
          { d: 'asks one calm question instead of guessing', skill: true },
          { d: 'notices the story her brain wrote and does not believe it yet', skill: true },
      ] },
    { id: 'after_send', tier: 'B', source: 'Proven text_already_sent',
      covers: ['bpd after i hit send starter pack', 'the "i just sent it" bpd starter pack'], subtitles: ['(which one are you?)', '(we have all been slide 3)'],
      angle: 'the minutes after a girl with BPD sends a big text: the waiting, the rereading, and the girl who lets it be',
      slots: [
          { d: 'phone face down, then face up every 30 seconds' },
          { d: 'rereads what she sent until the words stop meaning anything' },
          { d: 'drafts the follow-up to the message they have not answered yet' },
          { d: 'puts the phone in another room and cleans the whole kitchen', skill: true },
          { d: 'turns on airplane mode and takes a walk', skill: true },
          { d: 'their reply was "haha yes" and she needs to lie down' },
      ] },
    { id: 'bpd_mornings', tier: 'C', source: 'Proven anxious_mornings',
      covers: ['bpd mornings starter pack', 'bpd girl morning starter pack'], subtitles: ['(which one are you?)', '(before the coffee kicks in)'],
      angle: 'the first hour of the day for a girl with BPD: the mood that arrives before she does, and the small things that set the day',
      slots: [
          { d: 'checks the group chat before her eyes are open' },
          { d: 'replays one moment from yesterday on loop' },
          { d: 'one nice text decides her whole day' },
          { d: 'feels everything before breakfast' },
          { d: 'cold water and a stretch before she opens any app', skill: true },
          { d: 'names the feeling and plans one kind thing for herself', skill: true },
      ] },
    { id: 'after_spiral', tier: 'B', source: 'Proven after_my_spiral',
      covers: ['bpd after the spiral starter pack', 'the bpd "okay that was a lot" starter pack'], subtitles: ['(which one are you?)', '(the cleanup crew)'],
      angle: 'the gentle, funny aftermath when a big feeling has passed: the repair, the tiredness, the self-forgiveness',
      slots: [
          { d: 'sends the "sorry about earlier" text with a meme' },
          { d: 'needs a nap after one big feeling' },
          { d: 'replays what she said and cringes into her pillow' },
          { d: 'makes it right with a calm talk, clear and kind', skill: true },
          { d: 'looks back at what set it off, link by link', skill: true },
          { d: 'treats herself like she would treat her best friend' },
      ] },
    { id: 'how_we_fight', tier: 'A', source: 'Proven healthy_fights, petty_fights',
      covers: ['how bpd girls argue starter pack', 'bpd girl in an argument starter pack'], subtitles: ['(which one are you?)', '(send it to your person)'],
      angle: 'the ways a girl with BPD argues with someone she loves; warm and honest, never cruel, and the girls who use skills mid-argument',
      slots: [
          { d: 'starts crying mid-sentence while making a really good point' },
          { d: 'needs to fix it tonight, cannot sleep on it' },
          { d: 'remembers exactly what was said three weeks ago' },
          { d: 'asks for a pause and comes back in twenty minutes', skill: true },
          { d: 'says "both things can be true" and means it', skill: true },
          { d: 'apologises first and then explains for an hour' },
      ] },
    { id: 'first_date', tier: 'B', source: 'Proven pre_date_questions, slow_burn',
      covers: ['bpd first date starter pack', 'bpd girl first date starter pack'], subtitles: ['(which one are you?)', '(tag your date self)'],
      angle: 'a girl with BPD on a first date: falling fast, the nerves, the hope, and the one who keeps her own pace',
      slots: [
          { d: 'changed her outfit six times and wore the first one' },
          { d: 'is already a little in love by the second drink order' },
          { d: 'the pep talk in the restaurant bathroom mirror' },
          { d: 'reads the goodbye hug for clues all the way home' },
          { d: 'waits a day and asks wise mind if she actually likes him', skill: true },
          { d: 'tells her friends every detail before she is home' },
      ] },
    { id: 'go_slow', tier: 'C', source: 'Proven love_vs_lovebombing, slow_burn',
      covers: ['bpd learning to go slow starter pack', 'bpd slow love starter pack'], subtitles: ['(which one are you this time?)', '(we are trying)'],
      angle: 'a girl with BPD learning to fall in love slower: funny about the urge to go fast, proud of each small slow step',
      slots: [
          { d: 'waits a whole week before calling it something' },
          { d: 'does not meet his family on week two, as a treat' },
          { d: 'keeps her own plans on the weekend' },
          { d: 'notices the urge to text all day and rides it', skill: true },
          { d: 'lets him show who he is instead of deciding for him' },
          { d: 'writes down how she feels before she says it', skill: true },
      ] },
    { id: 'own_safe_person', tier: 'B', source: 'Proven own_safe_person, emotionally_independent',
      covers: ['bpd "my own safe person" starter pack', 'bpd self comfort starter pack'], subtitles: ['(which one are you learning?)', '(no text needed)'],
      angle: 'a girl with BPD learning to comfort herself without needing someone to answer; tender and proud',
      slots: [
          { d: 'has a comfort box with a candle and her favourite snack', skill: true },
          { d: 'talks to herself like she talks to her best friend' },
          { d: 'takes herself for a walk when it gets loud inside', skill: true },
          { d: 'has a playlist for each big feeling' },
          { d: 'waits before reaching for her phone', skill: true },
          { d: 'keeps a note of kind things people said to her' },
      ] },
    { id: 'group_chat', tier: 'A', source: 'Proven take_nothing_personally, assume_dislike',
      covers: ['bpd in the group chat starter pack', 'the bpd group chat starter pack'], subtitles: ['(send it to the chat)', '(which one are you?)'],
      angle: 'the BPD girls in a group chat: noticing every reaction, the overflow of love, and the one who checks the facts',
      slots: [
          { d: 'notices exactly who reacted to her message and who did not' },
          { d: 'sends a voice note that is four minutes long' },
          { d: 'unsends a message one second later' },
          { d: 'hypes everyone up like it is her full-time job' },
          { d: 'a plan was made without her and she checks the facts first', skill: true },
          { d: 'reads the chat but waits to reply until she is calm', skill: true },
      ] },
    { id: 'birthday', tier: 'C', source: 'in-house (awww topic, share-first)',
      covers: ['bpd birthday starter pack', 'bpd girl on her birthday starter pack'], subtitles: ['(which one are you?)', '(tag the birthday girl)'],
      angle: 'a girl with BPD on her birthday: the big feelings, the hope, the joy and the sad bit at the same time; awww and funny',
      slots: [
          { d: 'counts who texted by noon' },
          { d: 'cries when they sing, happy tears' },
          { d: 'plans her own party so nothing goes wrong' },
          { d: 'happy and a little sad at the same time', skill: true },
          { d: 'remembers every birthday of everyone else' },
          { d: 'reads every card twice and keeps all of them' },
      ] },
    { id: 'party', tier: 'C', source: 'in-house (calm_down_in_public cousin)',
      covers: ['bpd at a party starter pack', 'bpd girl at the party starter pack'], subtitles: ['(which one are you?)', '(tag your party self)'],
      angle: 'a girl with BPD at a party: the intensity, the deep talks, and the quiet ways she takes care of herself',
      slots: [
          { d: 'best friends with a stranger after ten minutes' },
          { d: 'finds the host\'s dog and stays there' },
          { d: 'reads the room before she takes off her coat' },
          { d: 'the quiet reset in the bathroom with cold water', skill: true },
          { d: 'leaves when it gets too much, and texts the host', skill: true },
          { d: 'has the deepest talk of the night in the kitchen' },
      ] },
    { id: 'therapy_day', tier: 'B', source: 'Proven therapist_saved_relationship (in-house DBT angle)',
      covers: ['bpd therapy day starter pack', 'bpd girl in dbt starter pack'], subtitles: ['(which one are you?)', '(proud of you, which one)'],
      angle: 'a girl with BPD on the day of therapy or DBT group: nervous, funny, proud; it shows DBT as normal and doable',
      slots: [
          { d: 'brings a list of things to talk about and forgets the list' },
          { d: 'says "it was a good week actually" and then talks for 50 minutes' },
          { d: 'does her DBT homework on the bus there', skill: true },
          { d: 'the diary card girl with colour coding', skill: true },
          { d: 'feels lighter on the walk home and buys herself a treat' },
          { d: 'practises the new skill on her sister the same evening', skill: true },
      ] },
    { id: 'breakup', tier: 'B', source: 'Proven accept_breakup',
      covers: ['bpd after a breakup starter pack', 'bpd girl after the breakup starter pack'], subtitles: ['(which one are you?)', '(send it to her)'],
      angle: 'a girl with BPD after a breakup: the big feelings, the funny coping, and slowly accepting it; warm, never bitter',
      slots: [
          { d: 'archives every photo and then looks at them all again' },
          { d: 'needs a new haircut immediately' },
          { d: 'sad and relieved at the same time', skill: true },
          { d: 'sleeps at her best friend\'s place for a week' },
          { d: 'accepts it is over without needing a reason that fits', skill: true },
          { d: 'writes the text and sends it to her notes app instead', skill: true },
      ] },
    { id: 'boundaries', tier: 'B', source: 'Proven boundaries_hurt, unbothered_boundaries',
      covers: ['bpd setting boundaries starter pack', 'bpd girl saying no starter pack'], subtitles: ['(which one are you?)', '(still learning)'],
      angle: 'a girl with BPD learning to say no and ask for what she needs: the guilt, the practice, the first time it works',
      slots: [
          { d: 'says yes, then sits in her car and regrets it' },
          { d: 'practises saying no in the mirror' },
          { d: 'writes a whole speech for one small no' },
          { d: 'asks clearly with DEAR MAN and it actually works', skill: true },
          { d: 'feels guilty for an hour after a kind no' },
          { d: 'lets the other person be a bit sad about it', skill: true },
      ] },
    { id: 'texting_styles', tier: 'A', source: 'Proven crush_over_text, text_already_sent', fixed: true,
      covers: ['bpd texting styles starter pack', 'how bpd girls text starter pack'], subtitles: ['(which one are you?)', '(send it to the one you text most)'],
      angle: 'five texting styles of girls with BPD; the viewer finds hers and sends it to the person she texts most',
      slots: [
          { d: 'the paragraph texter' },
          { d: 'the voice note sender' },
          { d: 'the one who replies in two seconds or two days' },
          { d: 'the one who drafts in her notes app first' },
          { d: 'the one who sends a meme instead of saying how she feels' },
      ] },
];
// Every topic comes up once before any repeats. Topics from the client's recent posts are
// skipped too, so a restarted server does not start over with last week's topics.
// DBT topics for anyone who has heard of DBT, not only BPD: every type is one skill said in
// plain words, so a viewer who never saw a worksheet still gets it. Every third post is one.
export const DBT_TOPICS: StarterTopic[] = [
    { id: 'dbt_which_skill', tier: 'A', source: 'in-house DBT basics', pool: 'dbt', fixed: true,
      covers: ['which dbt skill are you starter pack', 'dbt skills starter pack'], subtitles: ['(which one are you?)', '(tag the friend who needs one)'],
      angle: 'five well-known DBT skills as five girls; the viewer finds the one she uses most',
      slots: [
          { d: 'cold water on her face when it gets too much', skill: true },
          { d: 'checks if the thought is actually true before reacting', skill: true },
          { d: 'does the opposite of what the feeling tells her to do', skill: true },
          { d: 'accepts what she cannot change, and stops fighting it', skill: true },
          { d: 'asks for what she needs, calm and clear', skill: true },
      ] },
    { id: 'dbt_wise_mind', tier: 'A', source: 'in-house DBT basics', pool: 'dbt', fixed: true,
      covers: ['wise mind starter pack', 'which mind are you in starter pack'], subtitles: ['(which one are you today?)', '(be honest)'],
      angle: 'the DBT states of mind as girls: only feelings, only logic, and wise mind in the middle; funny and instantly clear',
      slots: [
          { d: 'decides everything with her feelings only (emotion mind)', skill: true },
          { d: 'decides everything with logic only, ignores her feelings (reasonable mind)', skill: true },
          { d: 'listens to both and knows what is right (wise mind)', skill: true },
          { d: 'thinks she is in wise mind but it is very much emotion mind', skill: true },
          { d: 'sleeps on it first and asks wise mind in the morning', skill: true },
      ] },
    { id: 'dbt_calm_fast', tier: 'A', source: 'in-house (TIPP tips go viral as "cold water on your face")', pool: 'dbt',
      covers: ['how dbt girls calm down fast starter pack', 'calm down in 60 seconds starter pack (dbt edition)'], subtitles: ['(save this for later)', '(which one are you?)'],
      angle: 'the fast body-based calming skills from DBT, each one a girl; useful enough to save',
      slots: [
          { d: 'cold water on her face, holds her breath for a few seconds', skill: true },
          { d: 'runs up the stairs until the feeling burns off', skill: true },
          { d: 'breathes out longer than she breathes in', skill: true },
          { d: 'tenses her hands and shoulders, then lets them go', skill: true },
          { d: 'holds something ice cold in her hands', skill: true },
          { d: 'names five things she can see in the room', skill: true },
      ] },
    { id: 'dbt_bad_day', tier: 'A', source: 'Proven bad_day_protocol (DBT angle)', pool: 'dbt',
      covers: ['dbt girl on a bad day starter pack', 'getting through a bad day with dbt starter pack'], subtitles: ['(which one are you today?)', '(save for the bad days)'],
      angle: 'getting through a bad day with simple DBT skills; warm and practical',
      slots: [
          { d: 'names the feeling out loud, exactly', skill: true },
          { d: 'rides the feeling like a wave until it passes', skill: true },
          { d: 'distracts herself on purpose with something easy', skill: true },
          { d: 'comforts her senses: blanket, tea, music, a candle', skill: true },
          { d: 'writes it all down to get it out of her head', skill: true },
          { d: 'does one tiny thing she is good at', skill: true },
      ] },
    { id: 'dbt_new', tier: 'B', source: 'in-house DBT basics', pool: 'dbt',
      covers: ['new to dbt starter pack', 'first month of dbt starter pack'], subtitles: ['(which one were you?)', '(we all started here)'],
      angle: 'the first weeks of learning DBT: funny, honest, and the first skill that actually worked',
      slots: [
          { d: 'surprised that there is homework' },
          { d: 'thinks accepting it means giving up, then gets it', skill: true },
          { d: 'laughs at all the abbreviations' },
          { d: 'the first skill that actually worked, and she is shocked', skill: true },
          { d: 'now explains DBT to everyone at dinner', skill: true },
          { d: 'practises a skill on a tiny problem first', skill: true },
      ] },
    { id: 'dbt_real_life', tier: 'A', source: 'in-house DBT basics', pool: 'dbt',
      covers: ['dbt in real life starter pack', 'dbt skills in the wild starter pack'], subtitles: ['(which one are you?)', '(nobody even notices)'],
      angle: 'DBT skills used in ordinary moments of a normal day; nobody notices, and it works',
      slots: [
          { d: 'checks the facts before she answers a short text', skill: true },
          { d: 'a small half-smile and open hands through an awkward meeting', skill: true },
          { d: 'asks for something at work with a clear, calm script', skill: true },
          { d: 'leaves the room to cool down and comes back', skill: true },
          { d: 'in the traffic jam, accepts it instead of fighting it', skill: true },
          { d: 'one thing at a time: just the dishes, just the dishes', skill: true },
      ] },
    { id: 'dbt_relationships', tier: 'B', source: 'Proven healthy_fights (DBT angle)', pool: 'dbt',
      covers: ['dbt girl in a relationship starter pack', 'dbt skills for love starter pack'], subtitles: ['(send it to your person)', '(which one are you?)'],
      angle: 'simple DBT relationship skills as girls in love: asking, listening, saying no, repairing',
      slots: [
          { d: 'asks for what she needs without blaming', skill: true },
          { d: 'listens to understand before she defends herself', skill: true },
          { d: 'says no kindly and keeps her self-respect', skill: true },
          { d: 'takes a break in the fight and comes back calmer', skill: true },
          { d: 'repairs after a fight with one honest sentence', skill: true },
          { d: 'remembers both things can be true: she is upset and she loves him', skill: true },
      ] },
    { id: 'dbt_self_care', tier: 'B', source: 'in-house (the body basics skill in plain words)', pool: 'dbt',
      covers: ['dbt self care starter pack', 'the boring dbt basics starter pack'], subtitles: ['(the boring stuff works)', '(which one are you?)'],
      angle: 'the body basics DBT teaches for steadier emotions, made cute: sleep, food, movement, rest, small wins',
      slots: [
          { d: 'goes to bed at the same time, even on weekends', skill: true },
          { d: 'eats a real meal before a hard conversation', skill: true },
          { d: 'takes a short walk when her mood dips', skill: true },
          { d: 'rests properly when she is sick, no guilt', skill: true },
          { d: 'does one thing a day that makes her feel capable', skill: true },
          { d: 'plans one nice thing to look forward to', skill: true },
      ] },
    { id: 'dbt_mindful', tier: 'B', source: 'in-house DBT basics', pool: 'dbt',
      covers: ['mindfulness for beginners starter pack (dbt edition)', 'dbt mindfulness starter pack'], subtitles: ['(no meditation retreat needed)', '(which one are you?)'],
      angle: 'tiny everyday mindfulness from DBT, no incense or retreats; easy for anyone',
      slots: [
          { d: 'drinks her coffee and only drinks her coffee', skill: true },
          { d: 'notices her thoughts like clouds passing', skill: true },
          { d: 'describes what happened without judging it', skill: true },
          { d: 'feels her feet on the floor when her head gets loud', skill: true },
          { d: 'does one thing at a time, phone in the other room', skill: true },
          { d: 'listens to one song with her full attention', skill: true },
      ] },
    { id: 'dbt_urges', tier: 'A', source: 'in-house DBT basics', pool: 'dbt',
      covers: ['dbt girl vs her urges starter pack', 'the urge vs the skill starter pack'], subtitles: ['(which one are you?)', '(the urge always passes)'],
      angle: 'everyday urges (text him, quit, cancel, snap back) and the plain DBT skill each girl uses instead',
      slots: [
          { d: 'urge to text him: waits twenty minutes and rides it', skill: true },
          { d: 'urge to quit everything: makes a quick pros and cons list', skill: true },
          { d: 'urge to cancel plans: does the opposite and goes for one hour', skill: true },
          { d: 'urge to snap back: takes a breath and asks a question', skill: true },
          { d: 'urge to check his profile again: puts the phone in another room', skill: true },
          { d: 'urge to fix everything tonight: sleeps on it', skill: true },
      ] },
    { id: 'dbt_comfort_kit', tier: 'C', source: 'in-house (self-soothe kit)', pool: 'dbt',
      covers: ['dbt comfort kit starter pack', 'self-soothe starter pack (dbt edition)'], subtitles: ['(build yours)', '(which one are you?)'],
      angle: 'the five-senses comfort kit from DBT, one girl per sense; cozy and easy to copy',
      slots: [
          { d: 'the one with a candle or perfume that calms her (smell)', skill: true },
          { d: 'the one with the softest blanket or hoodie (touch)', skill: true },
          { d: 'the one with a calm playlist ready (sound)', skill: true },
          { d: 'the one with tea or her favourite snack (taste)', skill: true },
          { d: 'the one with photos that make her smile (sight)', skill: true },
      ] },
    { id: 'dbt_feelings', tier: 'B', source: 'in-house DBT basics', pool: 'dbt',
      covers: ['dbt girl and her feelings starter pack', 'naming your feelings starter pack (dbt edition)'], subtitles: ['(which one are you?)', '(name it to tame it)'],
      angle: 'learning to understand feelings with DBT: naming them, finding the one underneath, checking if it fits',
      slots: [
          { d: 'names it exactly: not bad, disappointed', skill: true },
          { d: 'finds the hurt underneath the anger', skill: true },
          { d: 'checks if the feeling fits the facts', skill: true },
          { d: 'lets the feeling be there without acting on it', skill: true },
          { d: 'knows a feeling is a wave and it will pass', skill: true },
          { d: 'notices the feeling in her body first', skill: true },
      ] },
    { id: 'dbt_acceptance', tier: 'A', source: 'in-house DBT basics', pool: 'dbt',
      covers: ['radical acceptance starter pack', 'accepting what you can\'t change starter pack'], subtitles: ['(which one are you working on?)', '(it is not giving up)'],
      angle: 'radical acceptance in everyday life, small to big; never giving up, just stopping the fight with reality',
      slots: [
          { d: 'accepts the traffic jam instead of yelling at it', skill: true },
          { d: 'accepts that the plan got cancelled and finds a new one', skill: true },
          { d: 'accepts she cannot control what other people think', skill: true },
          { d: 'accepts the past happened and stops replaying it', skill: true },
          { d: 'accepts today is a low energy day', skill: true },
          { d: 'accepts it, then does what she can about it', skill: true },
      ] },
    { id: 'dbt_kind_to_self', tier: 'B', source: 'in-house (self-validation)', pool: 'dbt',
      covers: ['dbt girl being kind to herself starter pack', 'self-validation starter pack (dbt edition)'], subtitles: ['(which one are you learning?)', '(proud of you)'],
      angle: 'self-validation from DBT: telling herself her feelings make sense, warm and a little brave',
      slots: [
          { d: 'tells herself "it makes sense that i feel this"', skill: true },
          { d: 'talks to herself like she talks to her best friend', skill: true },
          { d: 'celebrates the tiny win out loud', skill: true },
          { d: 'rests without earning it first', skill: true },
          { d: 'forgives herself the same day', skill: true },
          { d: 'says "this is hard" without adding "and i am bad at it"', skill: true },
      ] },
    { id: 'dbt_taught_me', tier: 'A', source: 'in-house (DBT sayings everyone knows)', pool: 'dbt',
      covers: ['things dbt taught me starter pack', 'dbt sayings starter pack'], subtitles: ['(which one changed you?)', '(send it to your therapy friend)'],
      angle: 'the well-known DBT sayings as girls living them; each type is one saying shown in a real moment',
      slots: [
          { d: '"feelings are not facts"', skill: true },
          { d: '"two things can be true at once"', skill: true },
          { d: '"this feeling will pass"', skill: true },
          { d: '"you can be doing your best and still need to do better"', skill: true },
          { d: '"don\'t make it worse"', skill: true },
          { d: '"check the facts before you react"', skill: true },
      ] },
];
const nextTopic = drawBag(STARTER_TOPICS);
const nextDbtTopic = drawBag(DBT_TOPICS);
const ALL_TOPICS = [...STARTER_TOPICS, ...DBT_TOPICS];
// One DBT topic after every two BPD topics; the account stays BPD-first.
let drawn = 0;
// Plain-words skills the DBT topics use beyond the BPD list. Kept apart so BPD posts are not
// counted as "skill types" for ordinary words like "notice".
const DBT_EXTRA = /run(?:s|ning)? up the stairs|tens(?:e|es|ing)|feet on the floor|five things|one thing at a time|notic(?:e|es|ing)|name(?:s|d)? (?:it|the feeling)|pros and cons|accept|makes sense|will pass|wave|distract|blanket|playlist|candle|tea\b|wise mind|emotion mind|reasonable mind|feelings are not facts|two things can be true|walk|sleep|bed at|real meal|rest|calm|ask(?:s|ed)? for|says? no|listen|break|repair|without judging|clouds|breath/i;
// Skills by name, so a post or a batch can see which ones it already leans on.
const SKILL_NAMES: Array<[string, RegExp]> = [
    ['check the facts', /check(?:ing|ed)? the facts/i], ['opposite action', /opposite action|opposite of the feeling/i],
    ['wise mind', /wise mind/i], ['cold water (tipp)', /cold water|ice water|\bice\b|\btipp\b/i],
    ['self-soothe', /self[- ]soothe/i], ['radical acceptance', /radical acceptance|accept(?:ing|ed)? it/i],
    ['chain analysis', /chain analysis|link by link/i], ['breathing', /breath(?:e|ing|work)|paced breath|exhale/i],
    ['dear man', /dear man/i], ['writing it down', /journal|writ(?:e|ing|es) it (?:all )?down/i],
    ['moving it off', /walk(?:s|ed|ing)? it off|laps? around|intense exercise/i], ['riding the urge', /ride the wave|riding the (?:urge|wave)|urge/i],
    ['both can be true', /both (?:things )?can be true/i], ['pros and cons', /pros and cons/i],
    ['half-smile', /half[- ]smile/i], ['diary card', /diary card/i], ['5-4-3-2-1', /5[- ]4[- ]3[- ]2[- ]1|five things i see/i],
];
export const skillsIn = (text: string) => SKILL_NAMES.filter(([, re]) => re.test(text)).map(([name]) => name);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
const shuffle = <T,>(list: T[]) => [...list].sort(() => Math.random() - 0.5);

// The five slots of one post, with at least one skill slot.
function drawSlots(topic: StarterTopic): Slot[] {
    // A fixed typology without a skill slot gets one at random, so the skill sits in one type
    // instead of being bolted onto all five.
    if (topic.fixed) {
        const slots = topic.slots.slice(0, 5).map((s) => ({ ...s }));
        if (!slots.some((s) => s.skill)) slots[Math.floor(Math.random() * slots.length)]!.skill = true;
        return slots;
    }
    const skills = shuffle(topic.slots.filter((s) => s.skill));
    const first = skills[0] ? [skills[0]] : [];
    const rest = shuffle(topic.slots.filter((s) => s !== first[0])).slice(0, 5 - first.length);
    return shuffle([...first, ...rest]);
}

const SYSTEM_PROMPT = `You write the copy for a DBT-Mind TikTok "starter pack" photo carousel for women with BPD. Each slide is a collage: a cut-out photo of a woman in the middle, six object stickers around her, three short things she says in quotation marks, and a Pantone colour chip with a playful colour name. Slide 1 is the cover with every woman together; its words are given. You write the types, their quotes, the objects and the Pantone names.

THE GOAL IS SHARES. The cover asks the viewer to find herself. She sends the post to her best friend ("you're slide 4"), her partner ("this is me") or her group chat. That happens only when a woman with BPD instantly recognises herself, so every type has to feel like BPD from the inside, not like a nice-friend habit anyone could have. Kindness alone (remembers birthdays, checks on you, gives good advice) is not BPD; show the intensity, the fear or the big feeling behind it.

THE TOPIC AND THE SLOTS are given in the user message. The topic is a subject that already worked on TikTok; stay inside it. Each slot describes one type; write one type per slot, in the given order. Make each slot specific and alive in your own words; the slot text is a brief, not the title.

THE TYPE NAME is the slide's title: 4 to 9 words, lowercase, naming a person: "the one who...", "the girl who...", or a short variation. Plain words a 16-year-old uses, understood in two seconds.

THE QUOTES: exactly three per type, each 3 to 10 words, lowercase, what she says or types, in a small arc: 1) the moment she would recognise, 2) it goes one step further, 3) the turn: the joke lands, she catches herself, or the skill brings her back. Use a small real detail only when it carries the feeling; never a random detail for its own sake.

THE DBT SIDE: only slots marked "uses a DBT skill" use one; the other types stay pure recognition and never name a skill. A marked slot names the skill in plain words inside a quote, the way she would say it (checking the facts, opposite action, wise mind, cold water on her face, self-soothe, radical acceptance, chain analysis, writing it down first, riding the urge, DEAR MAN). Correct to how the skill actually works, never a cure or a promise. Each skill appears at most once per post. Skills listed under skillsUsedALotThisBatch are already overused: pick a different skill for a marked slot unless the slot itself names that skill.

BANNED, anywhere in the copy: 2am, 3am, midnight or any late-night framing; "era"; "lover girl", "overthinker", "main character", "people pleaser", "empath", "hopeless romantic"; "is he mad", "are you mad", "i'm fine"; "0 to 100"; dry texts, double texting, favourite person or FP; "manipulative", "toxic", "crazy", "psycho", "unhinged", "drama", "abandonment", "trauma", "red flag" (unless the topic is about it), "gaslight", "delulu", "it's giving", "slay", "bestie", "literally me", "core memory", "vibe". Never an em dash or en dash.

WARMTH, NOT STIGMA: every type is someone the viewer would be happy to be. She is never cruel, dangerous, a burden, a liar or a problem for the people around her; her BPD shows as intensity, love and funny self-awareness. No self-harm, eating, alcohol, drugs, medication, suicide, hospitals or diagnosis claims.

THE OBJECTS: exactly six per type, chosen ONLY from the OBJECT LIST in the user message, written exactly as listed. Each object belongs to that type's moment. No object twice on one slide, and use each object on at most two slides of the post.

THE PANTONE NAME: 2 to 4 words, Title Case, a colour name that makes the type's joke once more. No numbers, no codes.

Inside one post the types never repeat an opening phrase pattern, a joke or a detail.

TITLE (typed into TikTok): at most 7 words, lowercase, specific to this post, no hashtags, no emojis, no app.
DESCRIPTION: exactly two lowercase first-person sentences in the poster's voice, one more true thing about the post, no question, no call to action, no app, no emojis.
HASHTAGS: exactly 5, lowercase, mixing broad BPD tags with two that fit this post. No app tag.

Return only JSON:
{"types":[{"name":"","quotes":["","",""],"objects":["","","","","",""],"pantone":""}],"title":"","description":"","hashtags":[]}`;

const BANNED: Array<[RegExp, string]> = [
    [/\b[1-5]\s?(?:am|a\.m\.)(?![a-z])|\bmidnight\b|\blate at night\b/i, 'late-night framing (2am, 3am, midnight)'],
    [/\bera\b/i, '"era"'],
    [/lover girl|overthink|main character|people[- ]pleas|\bempath|hopeless romantic/i, 'a persona label'],
    [/\bis (?:he|she) mad\b|\bare you mad\b|\bi'?m fine\b|0 to 100|zero to (?:a )?hundred/i, 'a stock BPD phrase'],
    [/dry text|double text|favou?rite person|\bfp\b/i, 'a stock BPD cliche (dry text, double texting, FP)'],
    [/manipulat|toxic|\bcrazy\b|psycho|unhinged|\bdrama|abandon|trauma|gaslight|delulu|it'?s giving|\bslay|bestie|literally me|core memory|\bvibes?\b/i, 'a banned word'],
    [/self[- ]harm|\bcut(?:ting)? myself|suicid|\bpills?\b|\bmeds\b|medication|\bdrunk\b|\bwine\b|\bvodka|hospital|diagnos/i, 'a sensitive topic this format never touches'],
    [/\bdie\b|\bdying\b|\bdead\b|\bkill/i, "death words (i'd die for you) that read badly on a BPD account"],
    // The stock check-the-facts line turned up eight times in one batch of 16.
    [/\b(?:he|she|they)(?:'s| is| are|'re) (?:just |probably |only )?(?:at work|busy|driving|in a meeting)\b/i, "the stock fact (he's just at work, she's busy); write a fresher fact for this moment"],
    [/[–—]/, 'an en or em dash'],
];
const RED_FLAG = /red flags?/i;

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();

export type StarterType = { name: string; quotes: string[]; objects: string[]; pantone: string; app?: boolean };
export type StarterPack = { hook: { title: string; subtitle: string }; types: StarterType[]; title: string; description: string; hashtags: string[]; theme: string; skills: string[]; appName?: AppName; warning?: string };

export function validateStarterPack(value: unknown, mode: MemeCtaMode, slots: Slot[], topic: StarterTopic, previous: string[] = [], appName: AppName = 'routine') {
    const raw = value as any;
    const expected = slots.length + (mode === 'slide' ? 1 : 0);
    const list = Array.isArray(raw?.types) ? raw.types : [];
    if (list.length !== expected) throw new Error(`Write exactly ${expected} types, one per slot, got ${list.length}.`);
    const objectUse = new Map<string, number>();
    const types: StarterType[] = list.map((t: any, i: number) => {
        const name = clean(t?.name).toLowerCase().replace(/dbt[\s-]?mind(?:\s+app)?/g, APP_NAME);
        const quotes = (Array.isArray(t?.quotes) ? t.quotes : []).map((q: unknown) => clean(q).replace(/^["“”]+|["“”]+$/g, '').replace(/^'(.*)'$/, '$1').toLowerCase().replace(/dbt[\s-]?mind(?:\s+app)?/g, APP_NAME));
        const objects = (Array.isArray(t?.objects) ? t.objects : []).map((o: unknown) => clean(o).toLowerCase().replace(/\s+/g, '_'));
        const pantone = clean(t?.pantone);
        if (!/^the\b/.test(name)) throw new Error(`Type ${i + 1} must name a person, starting with "the" ("the one who...", "the girl who...").`);
        if (words(name) < 3 || words(name) > 10) throw new Error(`Type ${i + 1} name has ${words(name)} words; use 4 to 9.`);
        if (quotes.length !== 3 || quotes.some((q: string) => !q || words(q) > 11)) throw new Error(`Type ${i + 1} needs exactly three quotes of at most 10 words.`);
        if (topic.partner && i < slots.length && !/^what (?:she|he|they) needs?:/.test(quotes[2])) throw new Error(`Type ${i + 1}: in this topic the third quote starts with "what she needs:" and tells the partner what helps.`);
        if (objects.length !== 6) throw new Error(`Type ${i + 1} needs exactly six objects.`);
        const unknown = objects.filter((o: string) => !OBJECT_SET.has(o));
        if (unknown.length) throw new Error(`Type ${i + 1} uses objects that are not in the OBJECT LIST: ${unknown.join(', ')}. Use names exactly as listed.`);
        if (new Set(objects).size !== 6) throw new Error(`Type ${i + 1} repeats an object.`);
        for (const o of objects) objectUse.set(o, (objectUse.get(o) || 0) + 1);
        if (!pantone || words(pantone) > 5 || /\d/.test(pantone)) throw new Error(`Type ${i + 1} needs a Pantone colour name of 2 to 4 words without numbers.`);
        return { name, quotes, objects, pantone, ...(mode === 'slide' && i === expected - 1 ? { app: true } : {}) };
    });
    const overused = [...objectUse].filter(([, n]) => n > 2).map(([o]) => o);
    if (overused.length) throw new Error(`These objects appear on more than two slides: ${overused.join(', ')}. Swap them for others from the list.`);
    const all = [...types.flatMap((t) => [t.name, t.pantone, ...t.quotes]), clean(raw?.title), clean(raw?.description)].join('\n');
    for (const [pattern, label] of [...BANNED, ...(topic.allow === 'red flag' ? [] : [[RED_FLAG, '"red flag"'] as [RegExp, string]])]) {
        const hit = all.match(pattern);
        if (hit) throw new Error(`The copy uses ${label} ("${hit[0]}"). Rewrite that line.`);
    }
    // Every skill slot has to name its skill; the post as a whole needs at least one.
    const dbt = topic.pool === 'dbt';
    const isSkill = (text: string) => SKILL_PATTERN.test(text) || (dbt && DBT_EXTRA.test(text));
    slots.forEach((slot, i) => {
        if (slot.skill && !isSkill([types[i]!.name, ...types[i]!.quotes].join(' '))) throw new Error(`Type ${i + 1} uses a DBT skill: name the skill in plain words in one of its quotes.`);
    });
    if (!types.some((t) => SKILL_PATTERN.test([t.name, ...t.quotes].join(' ')))) throw new Error('No type uses a DBT skill. Name one in plain words in a quote.');
    // Skills bolted onto every type read as a lecture; one extra beyond the marked slots is fine.
    const skillTypes = types.slice(0, slots.length).filter((t) => SKILL_PATTERN.test([t.name, ...t.quotes].join(' '))).length;
    const marked = slots.filter((s) => s.skill).length;
    // DBT topics are all skills, several from one family (cold water and ice are both TIPP).
    if (!dbt && skillTypes > marked + 1) throw new Error(`${skillTypes} types use a DBT skill, but only ${marked} slot${marked === 1 ? ' is' : 's are'} marked for one. Keep the other types pure recognition, no skill.`);
    const seenSkills = new Map<string, number>();
    // The app type names a feature (breathwork, journal), which is not a second use of a skill.
    types.slice(0, slots.length).forEach((t) => skillsIn([t.name, ...t.quotes].join(' ')).forEach((k) => seenSkills.set(k, (seenSkills.get(k) || 0) + 1)));
    const twice = [...seenSkills].filter(([, n]) => n > 1).map(([k]) => k);
    if (!dbt && twice.length) throw new Error(`These DBT skills appear in more than one type: ${twice.join(', ')}. Use each skill once per post.`);
    const names = new Set<string>();
    for (const t of types) {
        // The home-screen app name is a fixed CTA line and may come back across posts.
        if (!(t.app && appName === 'home') && previous.some((p) => normalize(p) === normalize(t.name))) throw new Error(`"${t.name}" was used in a recent post. Write that type differently.`);
        if (names.has(normalize(t.name))) throw new Error('Two types have the same name.');
        names.add(normalize(t.name));
    }
    // Where the app may appear: one quote of the closing app type (slide), one quote of a type
    // that uses a DBT skill (native), nowhere at all (none). Always as "dbt-mind app".
    const mentions = types.map((t) => t.quotes.filter((q) => APP_PATTERN.test(q)).length + (APP_PATTERN.test(t.name + t.pantone) ? 1 : 0));
    const total = mentions.reduce((a, n) => a + n, 0);
    if (APP_PATTERN.test([clean(raw?.title), clean(raw?.description)].join(' '))) throw new Error('The app appears in the title or description. It belongs in one quote only.');
    if (mode === 'none' && total) throw new Error('This post has no app mention. Remove the dbt-mind app.');
    if (mode === 'slide' && appName === 'home') {
        const last = types[expected - 1]!;
        if (total !== 1 || !APP_PATTERN.test(last.name)) throw new Error(`In this post the app is named once, in the NAME of type ${expected} (her phone or home screen), and in no quote.`);
        if (!/^the (?:one|girl)\b/.test(last.name)) throw new Error(`Type ${expected}'s name still names her, not the app: "the one with...", "the girl whose...".`);
        if (!last.name.includes(APP_NAME)) throw new Error(`Write the app exactly as "${APP_NAME}" (lowercase, with the word app) in type ${expected}'s name.`);
    } else if (mode !== 'none') {
        const at = mode === 'slide' ? expected - 1 : mentions.findIndex((n) => n > 0);
        if (total !== 1 || at < 0 || mentions[at] !== 1) throw new Error(`Mention the ${APP_NAME} exactly once, in one quote of ${mode === 'slide' ? `type ${expected}` : 'a type that uses a DBT skill'}, never in a name or Pantone.`);
        const quote = types[at]!.quotes.find((q) => APP_PATTERN.test(q))!;
        if (!quote.includes(APP_NAME)) throw new Error(`Write the app exactly as "${APP_NAME}" (lowercase, with the word app).`);
        if (mode === 'native' && !SKILL_PATTERN.test([types[at]!.name, ...types[at]!.quotes].join(' '))) throw new Error(`The ${APP_NAME} belongs in a type that uses a DBT skill.`);
    }
    return types;
}

// The app slide's name is A/B tested: "routine" names her DBT routine as an identity and the
// app sits in a quote; "home" names the app in the title as a thing on her phone, starter-pack
// style ("the one with the dbt-mind app on her home screen"), and the quotes stay app-free.
export type AppName = 'routine' | 'home';
function ctaRule(mode: MemeCtaMode, appName: AppName = 'routine') {
    if (mode === 'slide' && appName === 'home') return `APP TYPE: after the slots, write ONE more type (the last one), the strongest slide of the post: the girl whose DBT practice has become part of who she is, the one the viewer wants to become. Her name still names her ("the one...", "the girl...") and names the app as a thing on her phone, the way starter packs list what is on a girl's home screen, written exactly as "${APP_NAME}" (lowercase, with the word app), 6 to 10 words, in plain words a 16-year-old uses; vary the phrasing to fit this post's topic (on her home screen, her most used app, the app she opens before something everyday). Never "aware of", "download", "check out" or any ad wording. Her three quotes never name the app: one shows her routine in her real life, the second is how she uses one real feature (the DBT skills library, the journal, guided breathwork or chain analysis) with a small real detail like how long or when, and one is the quiet result. Her slide shows a big screenshot of the app and her second quote on a highlighted note. The other types never mention any app.`;
    if (mode === 'none') return 'NO APP: the dbt-mind app and every other app are never mentioned anywhere in this post.';
    const how = `written exactly as "${APP_NAME}" (lowercase, with the word app, so viewers know to search the app store), as a passing detail of her moment, naming ONE real feature (the DBT skills library, the journal, guided breathwork or chain analysis). Never "download", "link in bio", "check out", "game changer", prices or promises.`;
    if (mode === 'native') return `APP MENTION: exactly one quote in the whole post mentions the ${APP_NAME}, inside a type that uses a DBT skill, ${how} Nowhere else.`;
    // The closing type is the girl the viewer wants to become: her DBT practice is who she is
    // now. Her slide puts the app screenshot next to her and the app quote on its own
    // highlighted note, so the name has to carry the routine and the quote the app.
    return `APP TYPE: after the slots, write ONE more type (the last one), the strongest slide of the post: the girl whose DBT practice has become part of who she is, the one the viewer wants to become. Her name names that routine as an identity in plain words, fitting this post's topic (a routine she finally has, the skills she does before something everyday, the practice she keeps even on good days); never name the app in it, and never reuse a recent type's wording. Her three quotes: one shows the routine in her real life, one is the app quote that mentions the ${APP_NAME} with how she uses it (a feature and a small real detail like how long or when), ${how} and one is the quiet result. Her slide shows a big screenshot of the app and the app quote on a highlighted note. The other types never mention any app.`;
}

export async function generateStarterPack(params: { previousTypes?: string[]; topic?: string; recentTopics?: string[]; busySkills?: string[]; appName?: string; model?: string; cta?: string; ANTHROPIC_API_KEY: string }): Promise<StarterPack> {
    const mode = memeCtaMode(params.cta);
    const appName: AppName = params.appName === 'home' ? 'home' : params.appName === 'routine' ? 'routine' : Math.random() < 0.5 ? 'home' : 'routine';
    const recent = new Set(params.recentTopics || []);
    const freshIn = (list: StarterTopic[]) => { const f = list.map((t, i) => (recent.has(t.id) ? -1 : i)).filter((i) => i >= 0); return f.length ? f : undefined; };
    const topic = ALL_TOPICS.find((t) => t.id === params.topic)
        || (drawn++ % 3 === 2 ? nextDbtTopic(freshIn(DBT_TOPICS)) : nextTopic(freshIn(STARTER_TOPICS)));
    const slots = drawSlots(topic);
    const hook = { title: pick(topic.covers), subtitle: pick(topic.subtitles) };
    const model = ['claude-sonnet-5-5', 'claude-fable-5', 'claude-opus-5'].includes(params.model || '') ? params.model! : 'claude-sonnet-5-5';
    const sonnet55 = model === 'claude-sonnet-5-5';
    const previous = (params.previousTypes || []).slice(-80);
    console.log(`[Starter pack] topic: ${topic.id} (${topic.tier}) · cta: ${mode}${mode === 'slide' ? ` · app name: ${appName}` : ''}`);
    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [{ role: 'user', content: JSON.stringify({
        task: `Write ${slots.length + (mode === 'slide' ? 1 : 0)} types for one starter pack post.`,
        cover: `${hook.title} ${hook.subtitle}`,
        topic: topic.angle,
        slots: slots.map((s, i) => `${i + 1}. ${s.d}${s.skill ? ' (uses a DBT skill)' : ''}`),
        ...(topic.pool === 'dbt' ? { dbtRule: 'This is a DBT topic for anyone who has heard of DBT, not a BPD post: never mention BPD in the copy. The types are everyday girls using one DBT skill each, said in plain words a 16-year-old understands; never an abbreviation (TIPP, PLEASE, DEAR MAN) without saying what it does in the same quote. Every marked type shows its skill in a real moment. Hashtags mix #dbt and #dbtskills with broad mental health tags and two that fit the post, no BPD tags.' } : {}),
        ...(topic.partner ? { partnerRule: 'This post is for her partner too: quotes 1 and 2 are hers, quote 3 of every type starts with "what she needs:" and names one small, concrete thing a partner can do.' } : {}),
        app: ctaRule(mode, appName),
        recentTypesToAvoid: previous,
        ...(params.busySkills?.length ? { skillsUsedALotThisBatch: params.busySkills } : {}),
        OBJECT_LIST: OBJECTS.join(', '),
    }) }];
    for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal: AbortSignal.timeout(150000),
            headers: { 'x-api-key': params.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', ...(sonnet55 ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
            body: JSON.stringify({ model, max_tokens: sonnet55 ? 16000 : 4000, system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }], messages, ...(sonnet55 ? { fallbacks: 'default', output_config: { effort: 'medium' } } : {}) }),
        });
        if (!response.ok) throw new Error(`Text provider returned ${response.status}. Please retry.`);
        const data = await response.json() as any;
        logClaudeUsage('Starter pack · copy', data, attempt);
        const raw = (data.content || []).filter((block: any) => block.type === 'text').map((block: any) => block.text).join('\n');
        try {
            let parsed: any;
            try { parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
            catch { throw new Error('The response was not valid JSON. Return only the JSON object.'); }
            const types = validateStarterPack(parsed, mode, slots, topic, previous, appName);
            const titleWords = words(clean(parsed?.title));
            if (titleWords > 8) throw new Error(`The title has ${titleWords} words. Write a complete title of at most 7 words.`);
            return {
                hook, types, theme: topic.id, ...(mode === 'slide' ? { appName } : {}), skills: [...new Set(types.flatMap((t) => skillsIn([t.name, ...t.quotes].join(' '))))],
                title: buildTitle(parsed?.title, [{ text: hook.title }]),
                description: buildDescription(parsed?.description),
                hashtags: buildHashtags((Array.isArray(parsed?.hashtags) ? parsed.hashtags : []).map((h: unknown) => String(h).replace(/start(?:er)?s?pack/i, 'starterpack'))),
            };
        } catch (error) {
            if (attempt === 2) throw new Error(`Generation failed three times. Last reason: ${error instanceof Error ? error.message : String(error)}`);
            messages.push({ role: 'assistant', content: raw }, { role: 'user', content: `Fix this and return the whole JSON again: ${error instanceof Error ? error.message : String(error)}` });
        }
    }
    throw new Error('Generation failed.');
}
