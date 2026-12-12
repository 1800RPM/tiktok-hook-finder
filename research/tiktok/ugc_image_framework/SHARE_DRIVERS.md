# What drives shares in slideshow carousels (2026-12-12)

**Data:** 437 carousels from `tags.jsonl`:

| Source | Posts |
|---|---|
| fresh search posts, ≥200k plays | 274 |
| ugcformats brand posts | 100 |
| refs | 38 |
| refs_apps | 25 |

The median share rate is 0.51 %.

**Method:**
- Sonnet 5.5 read the first 4 slides plus the caption, without any stats. It rated 9 share triggers from 1 to 5 and labelled the format and who the text speaks to. Results are in `share_feats.jsonl`.
- Spearman correlation against shares/plays, with permutation p-values.
- Scripts: `share_rate.mjs`, `share_corr.mjs` (run with bun). Cost $4.31.

## Ranking (all 437 posts)

| Driver | rho | p | share rate at score 1–2 → 4–5 |
|---|---|---|---|
| **"Send to someone" factor** | **0.38** | <0.001 | 0.35 % → **1.16 %** (3.3×) |
| Emotional intensity | 0.31 | <0.001 | 0.44 % → 0.69 % |
| Wholesome / awww | 0.22 | <0.001 | 0.44 % → 0.79 % |
| Surprise ("wait what") | 0.13 | 0.008 | 0.49 % → 0.59 % |
| Funny | 0.08 | 0.09 | 0.51 % → 0.80 % (strongest in brand posts: rho 0.33) |
| Relatable ("so me") | 0.02 | 0.73 | no effect |
| Useful / save-worthy | −0.15 | 0.004 | lifts saves, not shares |
| **Ad feel** | **−0.31** | <0.001 | 0.55 % → **0.21 %** |

**Who the text speaks to:** a specific person (bestie, boyfriend, "the person who…") gets **1.50 %**. Plain "you" gets 0.47 %, and a group ("girls who…") gets 0.43 %.

**Format** (median share rate):

| Format | Share rate |
|---|---|
| love or relationship note | **1.08 %** |
| POV | 0.84 % |
| relatable meme | 0.76 % |
| quote | 0.60 % |
| tips list | 0.46 % |
| personal story | 0.40 % |
| before/after | 0.25 % |
| product showcase | 0.19 % |

**Image side** (slide 1 tags):
- Mood: romantic 1.13 %, funny 0.83 %, cozy 0.33 %.
- Setting: cafe 1.06 %, bed or bathroom 0.25–0.35 %.
- Length: 1–3 slides beat 4–6 (0.69 % vs 0.38 %).

The same order holds within the search posts and within the brand posts separately.

## Top-share pattern

- 15 of the top 20 posts (4–7.5 % share rate) are **love notes or relationship posts aimed at one person**: "rating things my boyfriend has done", "this is for you", "the person who,", "send it to your favourite person".
- The bottom posts are product showcases, "that girl" reset itineraries and photo dumps, all around 0.0 %.

## What it means for DBT-Mind

1. Shares come from **giving the viewer a message for someone else**, not from "this is so me". Relatable alone does nothing.
2. Write for one person: "send this to your person who…" or "for the friend who stayed when I was a lot". The BPD angle goes on the sender's side, as a feeling, never as a stigma punchline.
3. Emotional and wholesome beats useful for shares. Tips earn saves; keep them for save-goal posts.
4. Any ad feel halves shares. The app must never be the subject of slide 1.
5. This confirms format hunt 3 ("ill love you when…" send-to-someone slides, about 10 % share rate) and the couple story format.
