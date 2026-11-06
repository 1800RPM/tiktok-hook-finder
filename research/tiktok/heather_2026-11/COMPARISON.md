# @heather.xoxo vs our "proven topics" slides (2026-11-06)

Inputs: 20 latest Heather posts (`SLIDES.md`, 132 slides) vs 4 fresh `ss_proven.ts` posts on the same
kind of topics (`our_samples.json`: talking_stage, men_dont_understand, red_flags_normal, loud_anxiety_rules).

## Gaps, ranked by how much they explain the difference

### 1. One body template per post, picked for the topic. Ours mixes "example / what it means" everywhere
Heather picks ONE template and runs it on every tip of that post:

| template | posts | plays |
|---|---|---|
| `instead of:` / `try:` 2–3 quoted lines with `or` / one-line payoff | flirting ×3 | **824K, 320K**, 102K |
| `example:` situation / `what most girls do:` think / think / act / `what better girlfriends do:` think / think / `say:` / `⭐ maxim` | better gf part 3 | **2.6M** |
| `example:` / `INSTEAD OF` / `DO THIS INSTEAD` / `say:` / `⭐ maxim` | better bf part 3 | 98K |
| headline IS the quote (`"if i'm the only one trying, i'll stop trying."`) + 2 lines why | boundaries | 24K |
| `too much:` / `bare minimum:` · `love:` / `love bombing:` | contrast posts | 41K |
| first-person rule + one odd physical detail ("i never text from my bed … cold kitchen floor") | strict dating rules | 21K |
| `example:` / `what it means:` | wakeup call anxious gf | 27K |

Ours: every post uses the same two shapes (`example: / what it means:` or two plain sentences), mixed
within one post. "example / what it means" is Heather's *weakest* template in this set.

### 2. Several quoted lines per tip, written like real texts. Ours has one, written like therapy
Heather: `try: "welcome back." "there you are." or "you've been busy, i see."`. These are short, cocky, funny lines that people screenshot.
Ours: `"hey, my brain is making up stories about your reply. can you just tell me we're good?"` reads
like a therapist's script. Nobody would screenshot that or send it.

### 3. Each tip ends on a quotable one-liner. Ours ends on an explanation
Heather: "the best flirting feels observant." · "⭐ calm energy is more attractive than anxious pursuit" ·
"attraction pays attention to chemistry. compatibility pays attention to patterns."
Ours: "what it means: asking early is kind to both of you and saves you months of guessing."

### 4. The app is an aside, not the tip
Heather adds it AFTER the tip, marked `*`, `**` or `( )`, credited to someone, with a named feature:
"*i also like getting everything out in the vent now app before i text" · "(my boyfriend uses the vent
now app to help him bring up difficult convos)" · "my therapist recommended the vent now app" ·
"i actually had my boyfriend take the love language quiz on the vent now app". On the 2 best flirting posts it
is its own closing slide instead: "before you hit send!!!".
Ours makes the tip itself an app action ("3. breathe before you answer a weird text / i do the short
breathing exercise in dbt-mind…"), which reads like a feature tour. The app tip also repeats tip 2.

### 5. The "bpd moment" headlines are the clunkiest lines in every sample
"4. if one bad moment ruins the whole day, eat something warm" · "1. when one late reply feels like
the end, ask". Heather's headlines are 2–6 word imperatives ("leave first sometimes", "plan the date.")
or the quote itself. Her anxious moments live in the `example:` situation line ("he takes longer than
usual to text back"), never in the headline.

### Smaller gaps
- **Line breaks.** Heather stacks short lines and puts each label on its own line. We strip every `\n` (prompt + `.replace(/\s*\n\s*/g,' ')`).
- **Length.** Heather's tip slides have a median of 47 words (p25 38, p75 59). We ask for 15–40 and reject anything over 48, so long but good slides trigger retries (seen in this run).
- **Texture.** Sparing CAPS ("ANYONE", "STRICT", "HAVE to"), emoji inside quoted texts only (😭🤣🤍🥱), "lol", "...", "(sadly)". Our RULES ban all of it.
- **Real-world nouns.** target, ranch, matcha, taco spot, snap score, mini golf, coffee order, "8 hours later". Ours: "a boring tuesday", "wash one mug".
- **Slide count.** 3–11 slides (5 to 14 tips); ours is fixed at 6. Lowest priority.
- **Subtitle under the hook.** Heather: "examples for this generation!", "part 3: anxious attachment coded", "plain & simple". Ours is always "(from a girl with bpd…)". That was a deliberate niche-signal choice, so leave it as is.

## Proposed changes to ss_proven.ts (not done yet)
1. Add `template` per topic (instead_try / girls_vs_better / quote_headline / contrast / odd_rule / example_meaning) and enforce one template per post.
2. Allow `\n` in bodies, render label lines on their own line, and raise the word limit to 30–70.
3. Quotes: 2–3 short, playful, real-text lines per tip; ban therapy-script wording ("my brain is making up stories").
4. End every tip with one quotable payoff line (optionally starting with `⭐`).
5. App: an aside after a normal tip (`*`/parenthesis, credited to a person, one named feature), or a closing "before you hit send" slide for texting topics.
6. BPD moments: move them out of the headline into the example/situation line.
7. Human feel (user, 2026-11-06): allow `⭐` maxim lines, emoji inside quoted texts, sparing CAPS, "lol", "...", asides in brackets.
8. Model: switch the proven format to Opus 5.5 (`claude-opus-5-5`).
