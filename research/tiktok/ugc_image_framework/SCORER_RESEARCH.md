# Pre-post scorer: what it needs (2026-12-12)

Test script: `scorer_eval.mjs` (bun, free, local). Raw numbers: `scorer_eval.json`.

## 1. How good is the scorer today

The test is leave-one-out on 437 carousels: each post is predicted from the other 436. Rho is the rank correlation between predicted and actual (0 = guessing, 1 = perfect).

| Goal | Rho | Format-only baseline | Real median, predicted top third vs bottom third | Same-account pairs ordered right |
|---|---|---|---|---|
| Shares | 0.39 | 0.23 | 0.92 % vs 0.32 % (2.9×) | **68 %** (176 pairs) |
| Saves | 0.60 | 0.39 | 3.7 % vs 1.1 % (3.5×) | **53 %** (coin flip) |
| Views | 0.43 | 0.12 | 1.8M vs 440k | 58 % |
| Comments | 0.27 | 0.16 | 0.06 % vs 0.03 % | n/a |

- Results stay the same when the test account's own posts are excluded (rho shares 0.386), so the scorer is not just recognising accounts.
- **Verdict.** It is useful for comparing drafts on shares and for a rough band. It cannot give exact numbers.
- **Saves trap.** Across accounts the saves prediction looks best (0.60). Inside one account it is a coin flip: what it learned is "tips formats from tips accounts get saves", not which of your two tips posts wins.

## 2. The five gaps, biggest first

1. **The account explains most of the outcome.** Among the 31 accounts with 2+ posts, the author explains 68 % of the share-rate variance and 91 % of the views variance. The literature agrees that follower count is the strongest single predictor (Martin 2016, Khosla 2014, TikTok virality study 2021). The scorer has no idea of our account, so absolute view numbers mean little for a new account.
2. **Survivorship.** The data holds only winners (fresh: ≥200k plays). The scorer has never seen a flop, so it cannot say "this will flop". It can only say "this looks like a weak winner".
3. **Too little data, and the curve is still rising.** Trained on 50 posts rho is 0.27; 100 → 0.30; 200 → 0.38; 300 → 0.43; 400 → ~0.50 (noisy, few test posts). It has not levelled off, so more data still helps.
4. **Thin formats.** POV has 6 posts, quiz 10, before/after 13, product showcase 24. For those the 25 neighbours come mostly from other formats.
5. **Rater noise.** Sonnet scores move about ±1 point between runs. This has not been measured yet; one retest costs about $0.30 for 30 posts.

## 3. Do we need a bigger dataset? Yes, but a different kind

More winners help less than **whole account timelines, flops included**.

- **What:** about 30 niche accounts (mental health, BPD, self-care, couples, app UGC) × their last 30–50 carousels each = 1,000–1,500 posts.
- **Why:** comparing posts within one account removes the account effect (gap 1). Flops fix survivorship (gap 2). The size moves us further up the learning curve (gap 3). We can pick accounts to fill the thin formats (gap 4).
- **Cost:** ScrapeCreators profile-posts calls, about 1–2 per account. Sonnet rating at about $0.01 per post ≈ $10–15 for 1,200 posts. About half a day of work.
- **Target:** same-account pair accuracy for shares 68 % → 75 %+, and saves above 60 %.
- **Rule:** keep 20 % of the accounts out of training as a test set.

## 4. What we build (our side)

| Priority | Build | Why |
|---|---|---|
| 1 | **Compare mode:** score 2–3 hook or slide variants side by side and say which wins | Ranking is what the scorer can do (68 % pairs). Research also finds LLMs are better at "A or B" than at absolute numbers (LOLA, Upworthy tests) |
| 2 | **Own-post loop:** save the score at posting time, pull real stats after 7 days through Monid, show predicted vs actual | Our posts are the only ground truth for our account. After about 30 posts this becomes our own calibration |
| 3 | **Account baseline:** show results relative to our account's median ("1.4× your usual shares") once 10+ own posts exist | Fixes gap 1 for us without needing follower features |
| 4 | **Confidence line:** "low confidence" when fewer than 10 of the 25 neighbours share the format, or the neighbours spread widely | Honest about gap 4 |
| 5 | **Stabilise ratings:** score twice and average, or rate with temperature 0 | Fixes gap 5 if the retest shows real noise |

Later: add slide-1 image tags to the distance (shot, setting, mood are already tagged in `share_feats.jsonl`). Those are only worth it if the larger set shows they add accuracy.

## 5. What we still need to research

1. **Timeline dataset** (section 3): build it, re-run `scorer_eval.mjs`, compare pair accuracy.
2. **Retest:** score 30 posts twice and measure the noise.
3. **Drift:** trends change, and popularity models age (Anchoring Trends 2025). Rerun the test monthly on the newest posts. If rho drops, refresh the data.
4. **Niche subset:** check whether mental-health posts alone follow the same drivers (needs the bigger set; today too few).
5. **Things we can't score before posting:** sound, posting time and the first-hour push. We control the choice of sound and time, so log them per post in the own-post loop and test them later.

## Sources

- Martin et al., Predictability of Popularity (2016), https://arxiv.org/abs/1603.09436: content explains under half the variance; the seed user matters more.
- Khosla et al., WWW 2014, https://people.csail.mit.edu/khosla/papers/www2014_khosla.pdf: content plus social cues give rank correlation 0.81.
- Hessel et al., Cats and Captions vs Creators and the Clock, https://arxiv.org/abs/1703.01725: within a community, content can beat author features.
- Ling et al., Indicators of Virality in TikTok, https://arxiv.org/abs/2111.02452: follower count is the strongest predictor; shot scale also matters.
- SMP Challenge 2025 winner, https://arxiv.org/html/2507.00950v1: visual features plus user stats plus posting time.
- LOLA, LLM content experiments, https://arxiv.org/abs/2406.02611: prompted LLMs reach ≤65 % on headline A/B; fine-tuned embeddings reach about 82 %.
- Anchoring Trends (2025), https://arxiv.org/abs/2507.19863: prediction drift over time.

## 6. Result with the bigger dataset (built 2026-12-12)

**Data:** `timelines/` holds the last ~50 posts of 58 probed niche accounts. 35 of them post mostly carousels, which gives 1,282 carousels. Posts younger than 7 days are left out. 1,275 were rated with Sonnet 5.5 for $12.30; pinned posts are dropped in the tests. Cost: 129 ScrapeCreators credits (1,787 left). Median plays 5,550; 63 % of posts have under 10k, so flops are included now. Scripts: `timeline_collect.mjs`, `timeline_rate.mjs` (HEIC fallback), `scorer_eval2.mjs`, `scorer_linear.mjs`.

**Key finding: the earlier 68 % was too optimistic.** On winners only, content looked more predictive than it is. Inside real account timelines:

| Model (test accounts held out) | Shares | Saves | Views | Comments |
|---|---|---|---|---|
| kNN on log lift (old method) | rho 0.11, pairs 56 % | 0.22, 58 % | 0.08, 53 % | 0.11, 56 % |
| **Ridge on in-account percentile (new, live)** | **rho 0.26, pairs 60 %** | **0.23, 60 %** | **0.18, 56 %** | 0.09, 55 % |

- Posts the model puts in the top third land on average at the account's 60th percentile for shares; bottom-third picks land at the 42nd.
- **Learning curve has flattened.** Training on 183 posts gives rho 0.22; 549 → 0.25; 1,097 → 0.30. Saves stay flat at about 0.21. More posts of the same kind add little. The limit is what content features can know, not the amount of data.
- **The account matters less inside one niche:** it explains 10 % of share-rate variance (62 % for views). Most of the rest is luck and distribution, which no pre-post scorer can see.

**Drivers that hold inside accounts** (rank correlation with in-account lift):
- shares: send-to-someone 0.23, wholesome 0.19, ad feel −0.09;
- saves: useful 0.25, text amount 0.14.

**Format effects inside accounts:**
- **Love/relationship notes get 6.4× the account's usual shares and 1.55× its views** (n 48), the strongest effect in the data.
- Quizzes 0.51× shares, product showcases 0.78× shares and 0.67× views.

**What changed in the Studio:** the main verdict per tile is now "Above / About / Below your usual", from `scorer_model.json`. The 25-nearest winner number remains as a small "Similar winners" line. `scorer_model.json` must be deployed with the code.

**What follows:**
1. **Dataset: enough for now.** Rebuild monthly (about 130 credits plus $12) against drift, not to grow it.
2. **The next accuracy gain comes from our own posts.** Log the score at posting, then compare with real stats after 7 days. Content features top out around rho 0.3.
3. **Ideas for better features to test later:** hook-text strength judged in pairs (an LLM comparing two hooks), slide-1 image tags, and posting hour.
