# The proof post: format behind the 8 tips (2026-12-18, third check)

**Recommended now: version 5** – `example_5/sheet.jpg` (source `mock_v5.html`).
Render: `node research/tiktok/format_proof4_2026-12/render.mjs mock_v5.html example_5`

Version 2 (recommended on 2026-12-17) lost the third check. Versions 1 to 4 stay in the folder for comparison.

## Version 5: the format

One post = 6 slides, always the same skeleton.

1. **Hook** – mirror selfie, mirror-hook look. "what healing looks like with bpd" with "with bpd" as the largest line,
   and the bracket "(spoiler: it still dips)". No app on this slide.
2. **Proof** – only the graph, cut out of the Mood Progress screen (no tiles, no nav bar, no SOS tab).
   Note below: "the dips never stopped. / the floor just got higher."
3. **Move 1** – "what i do in a dip now" + "1. say it out loud: 'this is a dip, not day one'".
4. **Move 2** – "2. push against a wall as hard as i can for 20 seconds, then let go".
5. **Move 3** – "3. do the opposite of what the dip wants" + "it says stay in bed, so i shower".
6. **Close** – "a dip is not day one." and once in brackets "(the chart is from dbt-mind)".

Pinned comment by the account itself: "the chart is from dbt-mind. what does your dip look like rn?"

Not on the slides any more: "free to download" (both viewer judges read it as "paywall ahead"; it may go in the
pinned comment), the App Store card, cold water as a tip (the most recycled tip in the niche).

## Version 6: version 5 in the Vent Now voice (2026-12-18, current pick)

User feedback: the version 5 text did not sound like UGC. Version 6 keeps the six slides and the
pictures and rewrites every line after our own Vent Now research (`../heather_2026-11/SLIDES.md`,
`COMPARISON.md`, `../format_hunt_2026-10/raw/ocr.json`, voice rules in `ss_proven.ts`).
Files: `mock_v6.html`, `example_6/`.

What changed against version 5:
- Tip shape of the originals: short numbered headline, stacked short lines, one personal aside,
  one closing line. 25 to 45 words per slide instead of 8 to 15.
- Text look of the originals: TikTok Sans SemiBold 45px, centred, no outline (`.vn`).
- Four moves instead of three; the old slogan slide ("a dip is not day one.") is gone.
- The app name sits on the chart card of slide 2 (app icon + "DBT-Mind" in the app's headline font,
  top right, like a watermark; user, 2026-12-18: without it the chart could be any graph). Named
  once, only there. No CTA line. Tip 4 keeps a bracket aside without the name.
- Hook: "what getting better actually looks like with bpd (spoiler: it still dips. here's what i
  do when it does)". "healing" is out.

Slide texts:
1. what getting better / actually looks like / with bpd · (spoiler: it still dips. here's what i do when it does)
2. my mood chart since i started dbt · and yes the drops are still there. i still get days where i'm convinced nothing worked. · but look where a bad day lands now vs. the start. · my bad days now are what my ok days used to be
3. 1) say it out loud · "this is a dip. not day one." · yes out loud. to my plant. i felt so dumb the first time. · a bad day used to mean "cool, so i'm back at zero." now it's just... a bad day. · one bad tuesday doesn't delete the good weeks.
4. 2) push a wall · both hands. as hard as you can. count to 20. then let go. · my therapist showed me this and i genuinely laughed at her. · then my shoulders dropped for the first time that whole day. · your body kind of HAS to relax after it's been that tense.
5. 3) do the small opposite · the dip says stay in bed. so i shower. · it says i'm not hungry. so i make toast. just toast. · i never feel like it. i do the tiny version anyway
6. 4) look at where i started · when i'm in it i swear nothing has changed. · so i scroll back to the start. past me would've called today a good day. · (i just log my mood before bed, takes like 2 seconds lol)

Blind check (one judge: ideal viewer, stigma gate first, real Heather posts as yardstick; version
6 as X against version 5 as Y): both pass the gate, version 5 only narrowly. Voice 7/10 for
version 6, 5/10 for version 5 ("a skeleton", "zero asides and no person behind them", app credit
"this is an ad"). Applied afterwards from its list: the slogan pair on slide 2, "check the
receipts", the coach line on slide 5, the triple "it says / so i" cut to two, "don't eat" softened,
the app aside reworded, more dim on slides 3 to 6. Not judged again after these fixes.

Still open from the judge: the chart straight after the hook can smell like an ad; the chart has
no x-axis and runs off the card; the mirror selfie reads as Pinterest, not as her.
The Vent Now picture look (pretty woman or couple photo + tips) flopped for us before, so only the
voice and the text look are taken over, not the pictures.

## Chart lab: a nicer mood chart (2026-12-18)

User: the chart should be much nicer to look at, built in the app or built for the posts.
Three designs on slide 2, same demo data (the 60-day dev seed, 55 check-ins), app tokens (warm
cream, Playfair headline, Plus Jakarta Sans labels, one coral hue). Files: `chart_lab.mjs` (marks
placed from the data), `chart_lab.html`, `chart_lab/sheet.jpg` (current chart, then A, B, C).

- A, soft line: today's line, cleaner. Gradient stroke, the low point of every dip as a ring,
  first and last dip labelled (2 and 5), month axis, three stat tiles.
- B, week bars: one capsule per week from its worst to its best day, a dot on the average.
  Shows the post's claim directly: worst day of week 1 is 2, worst day now is 7.
- C, weeks grid: one tile per day, one column per week, deeper colour = better day. The
  prettiest one; the app already has a monthly mood heatmap (MoodInsightsScreen).

Pick: B for this post (it is the sentence "my bad days now are what my ok days used to be" as a
picture), C as the second look. With B the line "the drops are still there" needs a small edit.

### Round 2 (same day): B and C pushed further

User: B and C go in the right direction but should look more aesthetic. Round 2 drops the
dashboard parts (grid lines, axis numbers, three stat tiles) and adds: soft mesh light and fine
grain behind the card, the card as tray + plate, an italic Playfair title, one big numeral row,
the app name as a small pill. Files: `chart_lab2.mjs`, `chart_lab2.html`, `chart_lab2/sheet.jpg`.

- B, week bars: fatter capsules, filled with the mood scale itself (the colour is the height),
  soft glow underneath, "2 → 7" as the one number.
- C, day dots: one bead per day instead of tiles, a tiny dot for a day without a check-in, a ring
  on today. "Life in dots" look.
- Two palettes each: "dusk to peach" (rough = lilac, ok = sand, good = peach; two hues with a
  neutral middle, which fits a scale with a good and a bad end) and "coral only" (the app today).

Own read: C in dusk to peach is the one people would screenshot; B in dusk to peach carries the
post's sentence best. Lilac is new to the app's light theme, so that palette is an app decision.
Built with the dataviz rules and `taste-skill:high-end-visual-design`.

### Round 3 (same day): the progress has to read at a glance

User: round 2 looks much better, but with the pills the progress is hard to see. Cause: floating
shapes and colour alone make the eye compare heights by itself; a line going up does that for it.
Files: `chart_lab3.mjs`, `chart_lab3.html`, `chart_lab3/sheet.jpg`.

- D, soft line: every check-in on one line, the line takes the colour of its height, dips as rings.
- B + average: the pills stay, the weekly average runs through them as one dark line.
- C + average: the dots stay, a weekly average strip sits under the columns (3.2 to 7.8).
- The big number is now the progress itself: "3.2 → 7.8, my average day, week one and now".
  "now" is the last block of the seed, which has 4 days.

Own read: B + average shows both things in one look, the climb (line) and the drops that are
still there (long pills). D is the fastest to read. C + average is the prettiest but the tallest;
its slide text would have to lose a paragraph.

### Round 4 (same day): pills + line picked, every word on the card is app UI

User picked pills + line and pointed out that first-person text on the card ("the line is my
average", "my average day") reads as user content and makes the screenshot look less real.
Rule from now on: the card speaks only in the app's voice, the first person lives only in the
TikTok text under it. Files: `chart_lab4.mjs`, `chart_lab4.html`, `chart_lab4/`.

- Title "Mood Progress" and "Last 60 days", upright, as on the app's screen today.
- Legend: "Lowest to highest day", "Weekly average". Axis: "Good", "Rough", "Week 1", "Now".
- Number row: "3.2 → 7.8 · Weekly average · Week 1 to now" and "55 Check-ins".
- The DBT-Mind pill on the card is what an in-app share export would add (like a Strava or
  Wrapped card). So the feature to build is "share this chart as an image", not only a restyle.
- Palette still open: dusk to peach or coral only.

### Round 5 (same day): the pick

User: coral only, an encouragement line from the app, the new app icon. Files: `chart_lab5.mjs`,
`chart_lab5.html`, `chart_lab5/slide_1.jpg`.
- Icon: the redesigned mark from the app repo (`DBT-Mind/dbt-mind/assets/icon.png`, 2026-12-16).
- Encouragement row at the bottom of the card, written by the app to the user (second person),
  filled from the data: "Your rough days are lighter now. / Your lowest day went from 2 to 7.
  Keep showing up." The old screen already had such a row ("Keep showing up, even with setbacks").
  In the app it needs a few variants picked by the data (lower lows, higher average, more
  check-ins), never a line that claims progress the data does not show.

Rule: the picture in the post must be a screen the app really has. A chart drawn only for posts,
with the DBT-Mind mark on it, shows people something they will not find after installing. So the
chosen design goes into the app first (restyle of the Mood Progress card), then the post uses a
real screenshot of real data.

## More than the mood chart: post topics from other app screens (2026-12-18)

The format is "one picture of my own data + what i do about it", not "the mood chart". The
picture rotates, the skeleton stays (hook, data slide with the mark, 3 to 4 moves in the Vent Now
voice). Screens that exist in the app today (`DBT-Mind/dbt-mind/src`):

1. Skill effectiveness (MoodInsightsScreen): "the skills that actually worked for me, ranked by
   my own data". Closest to the Vent Now tip list, and the ranking is the proof.
2. Tension day curve (TensionDayCurve): "one day of mine, hour by hour" with the moves pinned
   where the curve peaks.
3. Weeks grid / month heatmap (MoodInsightsScreen): "60 days in tiles". Design C above.
4. Diary card week (DiaryCardWeekScreen): "my dbt diary card this week". Mirrors the paper card,
   so the dbt crowd recognises it at once.
5. Chain analysis (chainAnalysis screens): "i mapped one bad night link by link, and where i
   could have got off". Needs care with the stigma gate: universal feeling, no behaviour punchline.
6. Mood links (CorrelationModal: sleep, exercise, skills, time of day): "what my data says
   actually moves my mood".
7. Mood chart (this post).

Not checked: how these screens look today (none was opened in the emulator for this list), and
whether the dev seed fills them. All of them need real data before posting, like the chart.

## Stigma check (2026-12-18)

The first two judge rounds only had "allergic to stigma" in the persona. A third judge got the Idea-Agent's
ideal viewer (24, gen-z, BPD, uses DBT skills) and our stigma rules as a pass/fail gate before any scoring
(no line built on a BPD behaviour, no stereotype topic, no healing promise, no outside voice, no pity).

- Version 5: pass, 7/10. Borderline: "healing with bpd" next to a rising chart and the app's name reads as
  "the product made me fine". Fixed in the mock: bracket is now "(spoiler: it still dips)", the on-chart label
  is gone (the line was used three times), move 3 is concrete. Still open: the chart must be real and show a real late crash.
- Version 3: pass, 5/10. Borderline: "my bpd brain" makes the brain the defect, and with the small "my"
  the cover reads as the outside voice. Avoid "bpd brain" in hooks.

## Blocker before posting: the chart is demo data

`mood_progress_full.png` shows the app's seed data. In both rounds the viewer judge called it out unprompted:
too smooth, the late dips bottom at about 6, "with BPD that is a good day, not a dip".
A first-person post over invented data is also a made-up testimonial.
The format needs a real chart (a tester's, with consent, or the founder's own log labelled as such),
or the caption has to say it is an example chart. Without that, do not post it.

## Why version 2 lost (third check, 2026-12-18)

**1. Slide count.** 25 TikTok photo searches in our niche, 264 posts (`evidence_2026-12-18/posts.json`):

| Slides | Posts | Median views | Median save rate |
|---|---|---|---|
| 1 | 17 | 50,800 | 0.88 % |
| 2–4 | 15 | 4,735 | 1.08 % |
| 5–7 | 168 | 16,150 | 2.75 % |
| 8–10 | 41 | 54,800 | 2.93 % |
| 11+ | 23 | 112,400 | 4.31 % |

Of the 48 posts from accounts under 60,000 followers with 150,000+ views, 46 have 5 or more slides
(median 7), 2 are single images, none has 2 to 4. Tip 1 of the screenshot ("4 slides max") does not hold in this niche.
Contact sheets of the 20 strongest: `evidence_2026-12-18/s00.jpg` to `s03.jpg`.

**2. An app named inside a tips list gets called out.** Comments sampled on 14 winners that carry an app
(`evidence_2026-12-18/app_comments.json`, up to 150 comments each): 0 to 2.8 % of comments are about the app,
and the most-liked ones are often against it ("undisclosed advertisement for an AI app", 1,108 likes;
"this is just an ad for an app"). Friendly ones exist ("im getting loomi rn", 487 likes) but may be seeded.
Nearly all of these posts are Vent Now style lists with the app as one text tip. That is the pattern version 2 and 3 copy.

**3. Mental-health app lists do not travel.** Search medians: "apps that helped me heal" 780 views,
"this app saved my mental health" 2,116, "mood tracker app" 1,762, against "weird hacks my therapist taught me" 422,900.
The app-list structure one judge proposed was therefore not built.

**4. Two blind rounds with two judges each** (a 24-year-old viewer with BPD, a growth marketer; they saw only the slides):

- Round 1, versions 1, 2, 3: both ranked version 1 (chart as proof) first. Versions 2 and 3 read as
  "one of the tips is the ad"; the generic "Three-Minute Mindfulness" screen sells nothing.
- Round 2, version 1 against 4: the marketer picked 4 (6 slides, one move per slide), the viewer picked 1
  (version 4 shows app UI on slide 1 and a store card on slide 6, "ad, spotted in half a second").
- Both asked for the same merge: hook of version 1, body of version 4, name in a plain bracket. That is version 5.
  Version 5 itself has not been judged.

The judges are language models, not viewers. Their verdicts are a direction; only posting it tells.

## What this still is

Not a new format. It is the healing-pov post we already have (mood chart as the app moment) with a text hook
and three moves added. Nothing here supports "1 install per 500 views": installs per view are in no public data.

---

# Earlier state (2026-12-17, second check)

Rebuilt from the screenshot of tips and checked twice against our own data.

- **Recommended: version 2, value first** – `example_2/sheet.jpg` (source `mock_v2.html`)
- Version 1, emotion first – `example_1/sheet.jpg` (source `mock.html`); keep as the B test

Render: `node research/tiktok/format_proof4_2026-12/render.mjs mock_v2.html example_2`

## Verdict of the second check

The skeleton of version 1 was right (4 slides, raw app screenshot in the middle, name only at the end).
The weighting was wrong: three emotional slides and one value slide. Our data says short app posts win when they are a small list.

Short app carousels (2–4 slides, dating apps left out, 61 posts from
`research/tiktok/ugc_image_framework/ugcf_library/carousels.jsonl`):

| Kind of post | Posts | Median views | Median save rate | Median share rate |
|---|---|---|---|---|
| Tutorial | 6 | 365,050 | 9.40 % | 0.70 % |
| Listicle | 15 | 170,500 | 6.09 % | 0.50 % |
| Showcase (app shown off) | 16 | 103,450 | 0.28 % | 0.07 % |
| Relatable meme | 10 | 89,250 | 0.20 % | 0.23 % |

Version 1 was a meme/showcase post with one value slide. Version 2 is a list with the app as one item.
The groups are small (6 to 16 posts), so read this as a direction, not a proof.

The honest summary: this is most likely not a new format. It is the weird-hacks list that already worked
on the old account (580k), cut to 3 tips, with the app moved from the last slide to slide 3 and shown
as a raw screen without its name.

## Version 2: the format

One post = 4 slides, always the same skeleton. Hook, tips and app screen rotate.

1. **Hook** – mirror selfie, mirror-hook look. Promises 3 things and a time ("each one takes under 3 minutes").
2. **Tip 1** – a body skill, on a photo that shows it. One line what to do, one line why.
3. **Tip 2 is the app** – raw screenshot of the tool in use, full width, no phone frame, no name.
   One note typed over it in TikTok's text box ("three minutes, guided. i just press start.").
4. **Tip 3, then the name** – a third real move, and below it once in brackets:
   "(the app on slide 3 is dbt-mind, free to download)".

Pinned comment, written by the account itself: "the app on slide 3 is dbt-mind".

## How each tip from the screenshot is covered

| Tip | In version 2 |
|---|---|
| 4 slides max | exactly 4 |
| repeatable format | fixed skeleton; hook, 3 tips and screen rotate |
| plug at slide 2 or 3 | slide 3 (slide 2 is the A/B variant) |
| app must sell visually in 3 seconds | a tool screen that explains itself: title, "3 min", one instruction, one button |
| emotional + high-value | hook and "why" lines carry the feeling; three usable tips carry the value |
| subtle plug, name in the CTA | no name on the app slide; name once at the very end |
| target the US | already done: US accounts, US peak hours |
| comment seeding | the account's own pinned comment only |

## Other patterns checked and dropped

- **Question hook, one image** ("wellness girl to wellness girl, what's one thing you do…"):
  11.1 M and 5.5 M views from accounts that usually get about 5,000. Both are single-image posts;
  the app can only sit in the comments. That needs seeded comments from other accounts, which we don't do.
- **Emotional line, then app screenshot** (version 1): strong for faith and dating apps, weak on saves.
- **Before / after**: highest median views among app posts in our Studio library (1.97 M, only 11 posts),
  but a "before" picture of bpd is a behaviour punchline, which our copy rules exclude.

## App screens for slide 3

| Screen | Tip wording | Screenshot |
|---|---|---|
| Three-Minute Mindfulness ("Your turn") | three minutes, guided | have it (English) |
| "Day 3 done – did the skill help you?" | it asks me afterwards if it helped | have it (English) |
| Mood chart, 90 days | i watch the floor get higher | have it, demo data |
| Tension check, slider 0–100, "the body helps more than the mind" | i rate it 0–100 and it picks the skill | missing |
| Breathing orb, dark mode | follow the light, 4 in, 6 out | missing |

The tension check is the strongest screen for this format. The emulator build is an old German dev build
behind a login, so the two missing screenshots have to come from a phone with the current English app.

## Open points

1. **Not checked against the full 18,000-post library.** Its daily limit (100 posts) was used up on 2026-12-17.
2. **Installs per view** cannot be checked from public data; "1 per 500 views" stays a claim.
3. **The mood chart is demo data.** No "my 90 days" claim with it.
4. **ScrapeCreators has no credits left** (payment required). Monid covered this check for about $0.01.

## Sources of new assets

- `example_2/assets/sink.jpg`: Pinterest pin 781656079068732886.
- `example_2/assets/app_three_minute.png`: emulator screenshot from the app repo (`docs/roadmap/entwuerfe/emulator-einsteiger-uebung.png`).

## Not doing

- Comments from other accounts that ask for the app's name. The account's own pinned comment does that job honestly.
- A promise of installs per view.

## Safe zones (checked 2026-12-18, sheet safezone/v6_safezone.jpg)

Zones used: top 150 px (Following/For You tabs), bottom 450 px from y 1470 (caption, sound, carousel dots), right rail x > 930 between y 760 and 1470 (like, comment, share), 60 px left margin.

- Slides 3-6 (tips): inside, fine.
- Slide 1 (hook): the serif hook starts at y 120, inside the top band; the teaser at y 1420 runs into the caption. Move the hook to y 170+ and the teaser to about y 1300.
- Slide 2 (chart): the last line under the chart ("my ok days used to be") sits in the caption zone.
- Round-5 card as a full slide: "55 Check-ins" at x ~1000, y ~880 sits under the like button, and the text under the card runs down to y 1730. Fix used in the variants: card scaled to 0.86 inside x 60-930, the text under it cut to five lines that end above y 1470.

## Batch tab: what it needs

1. A real chart. Posts may only show an export of real data (a tester's with written consent, or the founder's own log). Until the app has "share as image" (roadmap item feature-mood-progress-share-card), the Batch tab renders the card from a JSON of daily moods that the user uploads or picks, not from the demo seed.
2. A server generator `server/src/projects/dbt/mood_proof.ts`: picks a hook from a no-repeat bag (topic-rotation pattern), writes the chart caption and four tips with the Vent Now voice prompt + skeptic check, returns slide texts. About half a day with tests.
3. A renderer: the chart card as canvas code in `client/story-slides.js` (or an HTML/Playwright render on the server like the unhinged math renderer), reusing drawMirrorHook for slide 1 and the Vent Now tip look for slides 3-6. About one day, most of it the card.
4. A format entry in `client/batch.js` (`{ id: 'story:mood_proof', kind: 'story', story: 'mood_proof' }`), photo sets for hook + tips from the existing Weird Hacks image library, and the app slide off (the chart is the plug).
5. Posting is already there (AdaptlyPost); the sound stays hand-picked in TikTok.

Total: about 2 days of work once a real chart exists; the honesty blocker in point 1 comes first.

## Test variants (2026-12-18, variants.mjs -> variants/sheet.jpg, demo data)

All 19 slides checked against the safe zones above. The round-5 card is the plug in every variant; no app slide.
- A the dip (6): version 6, fixed for safe zones, chart text cut to two paragraphs.
- B chart is the hook (4): slide 1 = card + "60 days of logging my mood with bpd", then 3 things that moved it (check-in, TIPP cold water, one tiny plan).
- C then vs now (5): mirror hook "a bad day with bpd / then vs now", chart, three then/now slides.
- D the skeptic (4): "i thought mood tracking was pointless / then i scrolled back 60 days", chart, what i noticed (lowest day 2 -> 7, true to the data shown), how i do it.
Test plan: post each once on the same account in US peak hours, judge on shares + saves per 1k views after 48 h.

### Value pass (2026-12-18, user call)

Every tip now has a "when:" trigger (a moment or a mood number from the chart scale) and a hedged "why:" line (can help, never a promise). Every variant ends on a screenshot-able checklist card ("my bad day plan", "the 3 things, in order", "my bad day, now", "how to start tracking"): A 7, B 5, C 6, D 5 slides, all 23 inside the safe zones. The user confirmed the chart is used as it is, in the UGC voice.

## In the Batch tab (2026-12-18, not committed yet)

Format "Slideshow · Mood chart proof" (`story:mood`): server/src/projects/dbt/mood_proof.ts (+ test), route format `mood_proof` in api.ts, renderer look 'mood' in client/story-slides.js, generateMood in client/batch.js. Angles rotate from a bag (getting-better, then-now, skeptic, bad-days). The chart is the fixed picture client/assets/mood/mood_card.png, made by card_asset.mjs from variants.html. Hook photos: Mirror selfies; tip photos: Weird Hacks Images (least used first); dark layer default 45%. Tested: generator via the API (clean first try), renderer of all 7 slides in the browser; not tested: a full batch run with photos and posting.

### Layouts per angle (2026-12-18, after the first 5 Batch posts all looked the same)
The first build gave every angle one layout (mirror hook, chart, 4 tips, checklist). Now each angle has its own: getting-better and bad-days 7 slides (4 tips), then-now and skeptic 6 slides (3 tips), and the new chart-hook angle (variant B) 5 slides: the chart is slide 1 with "60 days of logging my mood / with bpd" above it, no mirror photo. The angle bag rotates all 5.

## Proof formats without the mood chart: E to H (2026-12-18, mock, demo data)
User: the variants A to D are all the same format (mood chart). Wanted: other pieces of "my own data" in the same idea, invented in the app's card style; they don't have to exist in the app yet. Files: `proof_formats.mjs` -> `proof_formats.html` -> `proof_formats/slide_1..25.jpg`, `proof_formats/sheet.jpg`.
- E skill ranking (7): "i rated every dbt skill i tried for 60 days". Card "What helps me": 5 skills, one dot per use, filled = it helped; the last one is "scroll until it passes, 2 of 10" (honest flop slide). Then top 3 how-to, the flop, checklist.
- F tension day (5): the card is the hook, "a bad day with bpd, hour by hour". Curve 0 to 100 with three skill pins where it drops; one slide per spike (time, number, what i did).
- G diary card (7): "the dbt homework that helped me the most (2 minutes a night)". Week grid of 3 feelings + 1 urge (0 to 5) + skills ticked; four how-to slides; checklist "copy this for your own card".
- H what moves my mood (6): mirror hook "i tracked my mood for 60 days with bpd". Card: sleep +1.6, skill +1.1, people +0.9, skipped breakfast -0.7, phone in bed -1.3; one slide per change.
All four stay inside the safe zones (checked on the sheet). Not judged by viewer agents yet. In the app today: skill effectiveness, tension curve, diary card week and mood links exist in some form (not checked in the emulator); the cards here are drawn for TikTok.

### In the Batch tab: E to H inside the one format (2026-12-18)
The Batch entry is now "Slideshow · Proof post" (id still `story:mood`). The server first draws the kind of card from a bag (mood, skills, day, diary, links, all equally often), then the mood angle when it is mood. The model writes the card's numbers in `"card"`; `validateCard` keeps them in range (ranking order, spikes 3 h apart, diary 0 to 5, no food in mood links). `story-slides.js` draws the cards on canvas (`drawProofCard`, App Serif + App Sans from the app). Hooks: E photo + serif, F the card itself, G photo + TikTok text, H mirror selfie. One test post per kind generated and rendered on 2026-12-18; 15 tests pass. The format menu is grouped by app (DBT-Mind / Endumi), then slideshows, memes, videos.

### Rotating hooks (2026-12-18, after the user saw one fixed hook per card)
Every angle now has 3 to 5 hook wordings (33 in total, `HOOK_ALTS` in mood_proof.ts), drawn from one bag per angle; the post carries `hookId`. Each wording is a winner of `research/tiktok/hook_lab/bank.jsonl` rebuilt for the card (source in the code comment): "bad day protocol" (5.2M, 0.98 saves), "my therapist told me / taught me" (borrowed authority, 0.62 saves), "tiny habits ... in 21 days" (time frame + change), the credential bracket "(from a girl with bpd who ...)". Every wording says bpd or dbt (test). All 33 rendered on their slide in the browser; three posts generated with new hooks (skeptic/therapist-eyeroll, diary-card/how-to-card, bad-days/bad-day-protocol) and the tips follow the hook.
