// "how to explain bpd to your dad (he only speaks car)" (2026-12-28), the user's own format for the brand account @dbtmind.
// One post = one person and the only thing they talk about. The 20 topics are used one after the other, in this order.
// Dad with cars and the little brother with xbox come last: their first posts went to @dbtmind on 2026-12-28.
// `first` is the hand-written post for the first round. From the second round on Claude writes a new one for the topic.
//
// Slide 1 cover, 2 how the feelings work, 3 dbt and the app, 4 what helps while it is loud, 5 what the person can do
// without the right words, 6 the person gets it, in their own language.
export type ExplainCard = { kind: 'rate'; level: number } | { kind: 'skills'; level: number; skill: 'senses' | 'accepts' | 'improve' };
export type ExplainText = { feel: string; app: string; help: string; stay: string; them: string; me: string };
export type ExplainTopic = {
    id: string; cover: string; speaks: string;
    // How the person is called in the last slide ("mom: ...").
    name: string;
    description: string; card: ExplainCard; first: ExplainText;
};
export const EXPLAIN_TOPICS: ExplainTopic[] = [
    { id: 'mom-plants', cover: 'your mom', speaks: '(she only speaks plants)', name: 'mom', card: { kind: 'rate', level: 60 }, description: 'what language does your mom speak? mine’s plants', first: {
        feel: 'you know how your fern misses one watering and goes completely crispy? i’m kind of the fern, one weird ‘ok’ and i’m crispy by lunch',
        app: 'dbt is like the little tag in the pot that says what it needs. i tell my app (dbt-mind) how crispy i am and it gives me a skill to try',
        help: 'when a plant looks sad you don’t water it five times in a row, right? so ask me once and then check on me later',
        stay: 'and you don’t need the perfect words, you can just talk to me like you talk to the monstera',
        them: 'wait have i been overwatering you', me: 'a little bit yeah' } },
    { id: 'grandpa-fishing', cover: 'your grandpa', speaks: '(he only speaks fishing)', name: 'grandpa', card: { kind: 'rate', level: 50 }, description: 'what language does your grandpa speak? mine’s fishing', first: {
        feel: 'you know when a tiny fish bites and the rod bends like it’s a shark? that’s me with feelings, the fish is small but the rod doesn’t know that',
        app: 'you taught me to reel it in slow and dbt is that for feelings. my app (dbt-mind) asks how hard it’s pulling and then i pick a skill',
        help: 'you always say yelling scares the fish, so when i’m upset just talk quietly and give it a minute',
        stay: 'and we don’t have to talk about it, you can sit next to me for two hours and say nothing like at the lake',
        them: 'so how big was the feeling', me: 'you should’ve seen it' } },
    { id: 'best-friend-concerts', cover: 'your best friend', speaks: '(she only speaks concerts)', name: 'her', card: { kind: 'rate', level: 60 }, description: 'tag the one who saves your spot', first: {
        feel: 'you know when you stand next to the speaker and you feel the bass in your teeth? i get that from feelings, on a tuesday, with no ticket',
        app: 'dbt is like earplugs, the show’s still on but i can stand there. i tell my app (dbt-mind) how loud it is and it gives me something to try',
        help: 'if i need to get out of the crowd for a bit i’m not leaving the concert, so save my spot and i’ll come back',
        stay: 'and you don’t have to say anything deep, just hold my hand like when we’re trying to get to the front',
        them: 'so you’re front row for everything', me: 'every single day, no refunds' } },
    { id: 'boyfriend-gym', cover: 'your boyfriend', speaks: '(he only speaks gym)', name: 'him', card: { kind: 'skills', level: 60, skill: 'senses' }, description: 'what language does your boyfriend speak? mine’s gym', first: {
        feel: 'you know the day after leg day when the stairs feel personal? my feelings are sore like that most days, so a small thing hurts like a big one',
        app: 'i’m in dbt so i basically train for this. my app (dbt-mind) asks how heavy it is today and then i do one skill with a timer, like a set',
        help: 'you wouldn’t fix someone’s form in the middle of a heavy rep, so when i’m upset save the advice for later and just stay close',
        stay: 'and you don’t have to lift it for me, just stand behind me like you do when you spot someone',
        them: 'have you tried protein', me: 'have you tried a hug' } },
    { id: 'grandma-baking', cover: 'your grandma', speaks: '(she only speaks baking)', name: 'grandma', card: { kind: 'rate', level: 50 }, description: 'what language does your grandma speak? mine’s baking', first: {
        feel: 'you know how the oven’s off and the kitchen’s still hot an hour later? that’s me after an argument, everyone’s over it and i’m still at 350',
        app: 'dbt is like having the recipe instead of guessing. i put how bad it is in my app (dbt-mind), pick a skill and set the timer',
        help: 'you never touch the tray right out of the oven, so if i’m upset give me ten minutes to cool and then come talk to me',
        stay: 'you can keep baking, i just want to sit in the kitchen and lick the spoon',
        them: 'so you need to cool on the rack', me: 'by the window please' } },
    { id: 'guy-friend-football', cover: 'your best guy friend', speaks: '(he only speaks football)', name: 'him', card: { kind: 'rate', level: 60 }, description: 'send this to the one who can’t talk to you on sundays', first: {
        feel: 'you know when it’s tied with ten seconds left and you forget to breathe? i get that from waiting for a text back',
        app: 'dbt is like practice for that. i put in how bad it is from 0 to 100 and my app (dbt-mind) gives me a few plays to try',
        help: 'nobody coaches you in the middle of the play, so when i’m upset let me call a timeout and tell me you’re still on my team',
        stay: 'then sit on the couch with me and pass the chips',
        them: 'so you need a timeout', me: 'and halftime snacks' } },
    { id: 'girlfriend-thrifting', cover: 'your girlfriend', speaks: '(she only speaks thrifting)', name: 'her', card: { kind: 'skills', level: 60, skill: 'senses' }, description: 'what language does your girlfriend speak? mine’s thrifting', first: {
        feel: 'you know when you find the perfect jacket and you’re so happy you could cry and then it doesn’t zip? i do that whole thing before lunch',
        app: 'dbt is like learning to fix a zipper so i can keep the jacket. when it’s bad i go through the skills in my app (dbt-mind) til one fits',
        help: 'nobody comes into the fitting room, so when i’m upset wait outside the curtain and tell me you’re still there',
        stay: 'after that hold the basket and say ‘get it’ to everything',
        them: 'so you’re delicate', me: 'hand wash only' } },
    { id: 'uncle-grilling', cover: 'your uncle', speaks: '(he only speaks bbq)', name: 'uncle', card: { kind: 'rate', level: 70 }, description: 'every family has this uncle', first: {
        feel: 'you know how the coals look all grey and done but you could still cook on them? that’s me hours after everybody else moved on',
        app: 'dbt is like buying a meat thermometer. i check my number in my app (dbt-mind) and it tells me what i can do at 70',
        help: 'you always say don’t keep poking it, so when i’m upset don’t keep asking, give me ten minutes and i’ll come find you',
        stay: 'or hand me a plate and let me stand next to you at the grill, we can talk about the meat',
        them: 'so you need to rest for ten minutes', me: 'like a steak, yes' } },
    { id: 'big-sister-reality-tv', cover: 'your big sister', speaks: '(she only speaks reality tv)', name: 'her', card: { kind: 'rate', level: 60 }, description: 'what language does your sister speak? mine’s reality tv', first: {
        feel: 'you know when they play the scary music and nobody’s even said anything yet? my head does that when someone texts me ‘ok’',
        app: 'dbt is like the confessional, i get to say what’s going on before i walk back in. i tell my app (dbt-mind) how bad it is and it gives me a skill',
        help: 'nobody calms down while the whole cast is yelling, so when i’m upset come sit on my side of the couch first',
        stay: 'and you don’t have to say anything, just put an episode on and tell me who you can’t stand this week',
        them: 'so am i in your main cast', me: 'you’ve been there since episode one' } },
    { id: 'barista-friend-coffee', cover: 'your barista friend', speaks: '(he only speaks coffee)', name: 'him', card: { kind: 'rate', level: 60 }, description: 'send this to the one who knows your order', first: {
        feel: 'you know when you have one cold brew too many and your heart’s going till midnight? i get that from one nice sentence',
        app: 'dbt is like dialing it in, you change one small thing and taste it again. in my app (dbt-mind) i rate it, try a skill and rate it again',
        help: 'when someone’s drink comes out wrong you don’t ask why they’re upset, you go ‘oh that sucks, one sec’. so start with ‘that sucks’',
        stay: 'then make me the usual and let me sit on the counter while you complain about customers',
        them: 'so you’re four shots of espresso', me: 'in a very small cup' } },
    { id: 'aunt-dogs', cover: 'your aunt', speaks: '(she only speaks dog)', name: 'aunt', card: { kind: 'rate', level: 50 }, description: 'what language does your aunt speak? mine’s dog', first: {
        feel: 'you know how your dog hears one firework and he’s behind the couch til morning? i do that too and my firework was one sentence',
        app: 'dbt is like his little vest, the fireworks still happen but i can sit through them. i tell my app (dbt-mind) how bad it is and pick a skill',
        help: 'you don’t pull him out from behind the couch, you sit on the floor and wait, so sit on the floor with me',
        stay: 'and say it in the voice you use for him, i don’t even care what you say',
        them: 'so no fireworks', me: 'and maybe a treat' } },
    { id: 'other-grandpa-weather', cover: 'your other grandpa', speaks: '(he only speaks weather)', name: 'grandpa', card: { kind: 'rate', level: 60 }, description: 'his knee is more accurate than my phone', first: {
        feel: 'you know when the forecast says sunny and you’re soaked by noon? my feelings do that and i don’t get a warning either',
        app: 'dbt is like keeping an umbrella in the car. it still rains, but i tell my app (dbt-mind) how bad it is and it gives me something to do about it',
        help: 'you don’t argue with a storm, you put the coffee on and wait, so do that when i’m upset',
        stay: 'after that we can sit on the porch and watch it rain',
        them: 'my knee felt that one coming', me: 'next time tell me' } },
    { id: 'little-sister-makeup', cover: 'your little sister', speaks: '(she only speaks makeup)', name: 'her', card: { kind: 'skills', level: 50, skill: 'accepts' }, description: 'what language does your little sister speak? mine’s makeup', first: {
        feel: 'you know when you sneeze right after mascara and it’s everywhere? one tiny thing can do that to my whole day',
        app: 'dbt is like keeping makeup wipes in your bag, stuff still smears but i can do something about it. my app (dbt-mind) has a list for when it’s bad and i pick one',
        help: 'you don’t wipe mascara while it’s still wet, it just smears, so when i’m upset let it dry first and then we can talk',
        stay: 'and you don’t have to cheer me up, just do my makeup really badly and don’t let me look',
        them: 'so you have sensitive skin', me: 'on the inside, yeah' } },
    { id: 'stepdad-lawn', cover: 'your stepdad', speaks: '(he only speaks lawn)', name: 'him', card: { kind: 'rate', level: 40 }, description: 'what language does your stepdad speak? mine’s lawn', first: {
        feel: 'you know how one person steps on the new grass and you can see the footprint all week? people say one thing to me and it’s like that',
        app: 'dbt is like your lawn, a little every day and nobody claps. on bad days i open my app (dbt-mind) and pick one thing to do',
        help: 'you put up a little sign when the seeds are down, so when my door’s closed that’s my sign and you can try again after dinner',
        stay: 'and we don’t need a big talk, just put a second chair out while you look at the grass',
        them: 'so stay off the grass', me: 'just for like twenty minutes' } },
    { id: 'cousin-horses', cover: 'your cousin', speaks: '(she only speaks horse)', name: 'her', card: { kind: 'skills', level: 60, skill: 'improve' }, description: 'every family has one horse girl', first: {
        feel: 'you know how a plastic bag moves and the horse is already in the next county? that’s me when a door closes a bit too loud',
        app: 'dbt is like groundwork, you do it on the calm days too. and when there’s a plastic bag i tell my app (dbt-mind) how spooked i am and pick a skill',
        help: 'you never run at a spooked horse, you stand there being boring until it comes back, so please be boring with me',
        stay: 'then stand next to me for a bit and give me a snack with a flat hand',
        them: 'so you spook easy', me: 'and i like apples' } },
    { id: 'roommate-astrology', cover: 'your roommate', speaks: '(she only speaks astrology)', name: 'her', card: { kind: 'rate', level: 60 }, description: 'what language does your roommate speak? mine’s astrology', first: {
        feel: 'you know how mercury’s in retrograde and everything’s weird for three weeks? i get that on a wednesday because someone said ‘fine’',
        app: 'dbt is like knowing the retrograde dates and having a plan. my app (dbt-mind) doesn’t even need my birth time, just how bad it is from 0 to 100',
        help: 'if you can be patient with a whole planet going backwards you can give me twenty minutes before we talk',
        stay: 'and you don’t have to read my chart, just come sit on my bed and tell me about yours',
        them: 'ok so what’s your real big three', me: 'bpd, dbt, nap' } },
    { id: 'big-brother-guitar', cover: 'your big brother', speaks: '(he only speaks guitar)', name: 'him', card: { kind: 'rate', level: 50 }, description: 'what language does your brother speak? mine’s guitar', first: {
        feel: 'you know when you stop playing and the amp’s still humming? everybody thinks it’s over and i’m still humming from something at breakfast',
        app: 'dbt is like finding the volume knob. i tell my app (dbt-mind) how loud it is from 0 to 100 and then i try to turn it down a bit',
        help: 'nobody starts the song while someone’s still tuning, so let me get back in tune and then we can talk',
        stay: 'or play the one song you always play and let me sing it wrong',
        them: 'people pay a lot for that kind of sustain', me: 'they can have mine' } },
    { id: 'friend-hiking', cover: 'your outdoorsy friend', speaks: '(she only speaks hiking)', name: 'her', card: { kind: 'skills', level: 50, skill: 'accepts' }, description: 'send this to the one who said it’s an easy trail', first: {
        feel: 'you know when there’s one tiny rock in your shoe and it’s all you can think about for the whole hike? one comment can do that to me',
        app: 'dbt is like packing the right stuff. when it gets steep i open my app (dbt-mind) and pick something out of the bag',
        help: 'you never yell at the slow one, you wait at the next sign with the snacks, so do that when i need a minute',
        stay: 'and you don’t have to carry my bag, just walk next to me and say ‘almost there’ even if it’s a lie',
        them: 'so you had a rock in your shoe the whole time', me: 'and i still came' } },
    { id: 'little-brother-xbox', cover: 'your little brother', speaks: '(he only speaks xbox)', name: 'him', card: { kind: 'rate', level: 60 }, description: 'what language does your brother speak? mine’s still xbox', first: {
        feel: 'you know when you’re on half a heart and even a chicken is scary? some days i wake up like that',
        app: 'dbt is like doing the tutorial. my app (dbt-mind) has the list of moves, i put in how bad it is and pick one',
        help: 'you can’t skip a loading screen by yelling at it, so when i go quiet i’m loading, give me five minutes',
        stay: 'and if you want to be nice put a second bed in your minecraft house',
        them: 'so you’re playing on hard mode', me: 'and my controller drifts' } },
    { id: 'dad-car', cover: 'your dad', speaks: '(he only speaks car)', name: 'dad', card: { kind: 'skills', level: 60, skill: 'improve' }, description: 'what language does your dad speak? mine’s still car', first: {
        feel: 'you know when the check engine light comes on and it’s either nothing or the whole engine? that’s me when somebody says ‘we’ll see’',
        app: 'dbt is like finally reading the manual. when the light comes on i open my app (dbt-mind) and it’s like ‘ok try this first’',
        help: 'when my car makes a weird noise you don’t say ‘no it doesn’t’, you come and listen. so when i’m upset just listen first',
        stay: 'and if you don’t know what to say take me with you to get gas and let me pick the music',
        them: 'when’s the last time you had an oil change', me: 'dad is that a hug' } },
];
