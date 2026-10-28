# Poetic but plain: what the shared narrated videos do (2026-10-28)

Source: 8 keyword searches on ScrapeCreators (bpd poem, spoken word, "too much" poems, emotional voiceover, bpd animation),
216 videos ranked by shares, transcripts for the top 25 (`ranked.json`, `top_transcripts.json`).
Web sources on spoken word and Rupi Kaur agree: concrete words, repetition, plain language, read it aloud, rhyme only as a surprise.

## Six devices the winners share

1. **One picture carried the whole way.** "I will light myself on fire because you mentioned you were cold. And while I am
   burning, I will ask if you are warm enough." (6.8K shares). The picture never changes into another one; it grows.
2. **A refrain.** "You didn't notice ... for the last time" (48.9K shares) repeats one opener 6+ times, each with a new
   everyday object (the car, chalk on the sidewalk, plastic play phones). The repetition makes the plain words sound like a poem.
3. **Contrast pairs in tiny words.** "Kitty loves hard. Kitty fears harder." / "One kind word. Kitty floating. One weird look.
   Kitty spiraling." (477K shares, the top video). Parallel structure, 2-4 words a beat.
4. **Feelings told as the body or a thing, never named.** Music "leans against my ribs, curls its fingers around my lungs".
   Emotions "others feel as waves hit you like tsunamis". Abstract feeling words ("sad", "overwhelmed") are rare.
5. **Ordinary objects.** Car seat, chalk, unread text, napkins, a song on a quiet night. No moons, no oceans of tears.
6. **A last line that turns the picture.** "When it ends for me, something else stays." / "And I never find it in time."
   Short, plain, the picture from the start seen one last time.

## What loses

Explainer voice ("Your brain struggles to regulate feelings"), therapy lists ("One: stay steady"), "here's the thing",
and long run-on sentences that can't be said in one breath.

## Applied in

`server/src/projects/dbt/shorts.ts` SYSTEM_PROMPT (CRAFT section) and `validateShortScript` (AI-poetry word ban, long-word cap).
