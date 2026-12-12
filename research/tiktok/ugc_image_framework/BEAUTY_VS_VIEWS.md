# Looks of the UGC person vs post performance (2026-12-12)

**Question:** do slideshows with a more attractive person get more views?

**Method:**
- Data: 206 tagged posts (`tags.jsonl`) where a real photo shows a person.
- Scoring: **Claude Sonnet 5.5** vision rated the main person (slide 1 if a person is on it) from 1 to 10 on two things: looks (5 = average) and style/aspirational. Scores are in `beauty_sonnet.jsonl`; Sonnet scored 181 posts. Cost $1.75.
- Tests: Spearman correlation against log plays, like rate, save rate and share rate, with permutation p-values. Scripts: `beauty_rate.mjs`, `beauty_corr.mjs` (run with bun).
- A first Haiku run left out the score on 150 of 205 posts, so it was dropped (`beauty.jsonl`).

**Caveats:**
- The search posts all have ≥200k plays, so flops are missing.
- About 30 tests were run, so one or two p < 0.05 results are expected by chance.

## Result

Looks do **not** predict views.

| Score vs | All (n=181) | Face visible (n=84) |
|---|---|---|
| looks vs views | rho 0.04, p 0.57 | −0.05, p 0.61 |
| looks vs share rate | −0.07, p 0.38 | **−0.29, p 0.009** |
| looks vs save rate | −0.10, p 0.17 | 0.06, p 0.57 |
| style vs save rate | **0.16, p 0.03** | 0.21, p 0.05 |

**Looks bucket, face visible:**

| Looks | n | median plays | median share rate | median like rate |
|---|---|---|---|---|
| 5–6 | 27 | 1.00M | **0.82 %** | **15.6 %** |
| 7 | 44 | 1.20M | 0.55 % | 11.8 % |
| 8–10 | 13 | 1.12M | 0.43 % | 9.3 % |

- Score spread: 5 = 33, 6 = 61, 7 = 73, 8 = 14. Nobody below 5. Winners are ordinary to pretty.
- **When the face is visible, prettier people get fewer shares and likes.** The views stay the same. A likely reason: a relatable face makes people feel "that's me" and share. A model face reads as an ad, or as someone to look at rather than relate to.
- **Style weakly lifts saves.** That fits "her style is worth saving".

## What it means for Tess

- Keep her face **pretty-but-normal, around 6–7/10**, and never model-perfect.
- Put the appeal into **style**: outfit, glasses, nails, marks. That is what lifts saves.
- This confirms the kit v3 direction ("cool girl", not "beautiful girl").
