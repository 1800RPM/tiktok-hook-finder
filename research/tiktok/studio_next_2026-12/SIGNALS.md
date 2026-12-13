# Untested signals vs in-account performance (2026-12-12)

Data: timeline dataset (`ugc_image_framework/timelines/posts.json` + `feats.jsonl`), 1,211 unpinned carousels from 33 accounts with 8 or more posts, all at least 7 days old.
Target: the post's percentile inside its own account (0 = worst, 1 = best), the same as in SCORER_RESEARCH.md. 0.50 = the account's usual.
Stats: continuous variables use pooled Spearman rho of the in-account percentile of x against the in-account percentile of y. Binary variables use the delta of mean percentile, counting only accounts that have both kinds of post. The 95 % CIs come from a bootstrap over accounts (600 resamples).
Scripts: `studio_next_2026-12/scripts/signals.py` (output `signals_out.json`), `scripts/streak_check.py`. Cost: $0, local files only.
Rule of thumb: |rho| < 0.1 or a delta under 0.05 is too small to act on, even when the CI excludes 0.

## Ranked findings

### 1. Momentum: the post after a hit also does well (strongest, views only)
- Previous post's views percentile vs this post's: rho **0.20** [0.14, 0.26], n 1,178. After removing the account's trend over time it stays at 0.19.
- After a top-quarter post the next one lands at **0.55** (n 310). After a bottom-quarter post it lands at **0.40** (n 301).
- Consecutive posts fall on the same side of the account median 55.8 % of the time (50 % would mean no streaks).
- It is weaker for shares: rho 0.11 [0.04, 0.18]; 0.53 after a share hit vs 0.46 after a share flop.
- After a hit, repeating the same format gives 0.57 (n 204) vs 0.51 for another format (n 106), p 0.06. Borderline.
- After a hit, posting within 1.5 days gives 0.56 vs 0.53 later, p 0.39. Speed does not matter.
- Caveat: this is correlation. Likely causes are distribution windows (TikTok pushing the account for a while) and the account's hot periods, not the next post's content. It is not something a pre-post scorer can see.
- **Studio:** add an "account state" input to the verdict, from our own last post's 48-hour stats. After a hit, nudge the next slot towards the same format (do not wait, but no rush either). After two flops in a row, expect a low baseline and do not judge a new format on that post alone. Log this in the tracker so our own data can confirm it.

### 2. More slides go with more saves and shares, but only for list/value formats
- Slide count: saves rho **0.17** [0.06, 0.28], shares 0.12 [0.05, 0.19], views 0.05 (n.s.), n 1,211.
- By bucket (views / shares / saves):
  - 1 slide: 0.40 / 0.47 / 0.38 (n 65, 10 accounts);
  - 2-3 slides: 0.50 / 0.48 / 0.48 (n 432);
  - 4-6 slides: 0.50 / 0.50 / 0.50 (n 455);
  - 7-9 slides: **0.54 / 0.55 / 0.56** (n 236);
  - 10+ slides: 0.52 / 0.54 / 0.57 (n 23, small).
- The effect depends on format. Within formats, shares/saves rho:
  - tips_list: +0.06 / +0.10 (n 573);
  - quote: +0.12 / +0.08 (n 285);
  - love note: shares +0.20 (n 48);
  - relatable_meme: −0.11 / −0.22 (n 111);
  - personal_story: −0.10 / −0.29 (n 88).
- Single-slide posts are the account's weakest for views (0.40).
- The scorer's ridge model already has a linear `slides` term, which misses the sign flip for memes and stories.
- **Studio:** tips, quotes and love notes default to 7-9 slides (hook + 5-7 items + app/CTA). Meme and story formats stay short (3-5). Never post 1 slide. In the scorer, replace the plain `slides` term with slides × format group.

### 3. A question as the slide-1 text costs shares
- Slide-1 hook ends in or contains "?": shares **−0.15** [−0.19, −0.12], views −0.04 (n.s.), saves −0.02 (n.s.); n 85 posts in 17 accounts.
- The CI is narrow, but only 85 posts back it. Treat it as likely, not settled. Note that the hook bank has question winners ("what's the worst feeling?"), so the format can work on big accounts.
- A question in the caption is neutral: shares −0.05 [−0.13, 0.03], n 87.
- **Studio:** in Hook Lab, add a soft lint "question hook: −0.15 share percentile in niche timelines". Prefer statement or "send this to..." versions of the same idea. Do not ban questions.

### 4. Sound: a non-label sound goes with more views (n small)
- Music data exists only for posts in the probe sample (the first 10 posts per account), which leaves 209 joined carousels.
- "Original sound" (in practice other creators' sounds; none of the 33 accounts used their own) vs label tracks: views **+0.13** [0.02, 0.23], n 127 posts in 23 accounts. Shares and saves are about 0.
- Licensed label (PGC) track: views −0.10 [−0.19, 0.02], n 79. Same signal, mirrored.
- Sound with vocals: shares +0.29, saves +0.21, but **n 12**, so it is anecdotal.
- Sound picked from TikTok's slideshow recommendations: 0.00 (n 159). Reusing the same sound inside the account: saves −0.14 [−0.25, 0.05], n 28 (n.s.).
- **Studio:** the sound picker should prefer trending "original sound - creator" audios over label tracks. Do not reuse one sound across posts. Re-test once the tracker has 50+ own posts with the sound logged. A full timeline pull with music (about 130 credits) would firm this up; only run it if the user agrees to spend the credits.

### 5. Hashtag count: weak link to saves
- Saves rho 0.12 [0.04, 0.20]; views and shares are n.s.
- The 7+ hashtag bucket reaches 0.53 saves, but comes from only 10 accounts. This is probably a niche-tag effect (search traffic for tips), not the count itself.
- **Studio:** keep 4-6 relevant niche tags (#bpd #dbt #mentalhealthtips). No change needed.

### 6. Weak or null (do not build on these)
- **Posting hour (UTC):** no effect. Kruskal p 0.94 views, 0.61 shares; every 4-hour bucket sits at 0.47-0.53. Keep the US-peak schedule for operational reasons, but the data does not reward any hour.
- **Weekday:** views p 0.024 (Friday 0.56, Thursday 0.46), shares and saves n.s. With 7 groups, this is likely noise. Do not schedule around it.
- **Days since the previous post:** rho 0.03 views, 0.04 shares, n 1,197. Buckets from under 12 hours to 10+ days all land at 0.48-0.53. Posting several times a day does not cannibalise.
- **Caption:** length rho 0.08 views (barely), 0.04 shares. CTA in caption −0.03 (n 72). Caption emoji −0.05 views [−0.10, −0.01], tiny. Captions hardly matter.
- **Slide-1 text length:** chars and words rho about 0.00. This confirms hook_lab's "word count barely matters".
- **Slide-1 emoji:** about 0 (n 48).

## Missing or too thin to judge
- **App mention and which slide carries it:** there is no slide text beyond the hook. A regex on caption + hook finds only 35 posts in 6 accounts (delta about 0, CIs ±0.15). Getting the slide position needs OCR or an LLM pass over the slide images. It is free only if a local OCR is installed; none is (no tesseract). The old format result still stands: product showcase 0.78× shares.
- **Series parts:** n 15 in 9 accounts, CIs ±0.2. No verdict; the memory note "series parts are not followed" stands.
- **Music for the full timeline:** only 209 posts (see finding 4).
- **Time zones:** all times are UTC. The accounts' audiences are mostly US but mixed, so finer hour effects could hide in this data.
- **Post age confound:** newer posts in a timeline sit lower on views (rho −0.11 [−0.22, −0.02]), because views keep accumulating after day 7. It does not change the findings above: momentum was checked detrended, and the other variables do not drift over time.
- **ugcformats library (98 carousels):** mostly 1 post per creator, so in-account percentiles are impossible. `slideshows_ranked.json` and `app_slideshows_ranked.json` contain winners only. Both were left out of the stats.

## What the Studio should do, in order
1. Slide count per format group (7-9 for value/love formats, 3-5 for memes/stories), plus the slides × format term in the scorer. About 1 h.
2. "Account state" line from our last post's 48-hour percentile. After a hit, suggest the same format next. About 2 h; needs tracker stats.
3. Soft question-hook lint in Hook Lab (−0.15 shares). About 20 min.
4. Sound picker: prefer original-sound audios, no reuse. Log the sound per post so our own data can test it. About 1 h.
5. Drop posting hour, gap and caption tweaks from the backlog; the data shows no lift.
