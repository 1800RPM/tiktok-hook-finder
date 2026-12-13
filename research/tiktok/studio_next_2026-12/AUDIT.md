# Studio audit: what is still missing or weak (2026-12-12)

Scope: scout → fit → faithful clone → Hook Lab → gate → queue → AdaptlyPost → results/loop.
Read-only review of code + docs, no paid calls. Target: 2 posts/day × 2 accounts (28/week), minimal clicks, max shares + installs.
Note: this PC has no `studio/system/accounts.json`, no `score_loop.json` and no `scout_pool.json`; the live state sits on the server laptop (jobsHost). Local data: 9 ideas, 2 clones, 3 queue items "ready", 0 scheduled.

## Ranked gaps

### 1. No automatic image QA against the original — impact HIGH, ~4–6 h
- Missing: after `faithfulImage` nothing checks the finished slide. Known failure modes go straight to "Ready": leftover original text/logos/mascot, slide almost identical to the original (copy risk), Tess face drift, overlay on top of a held object, faint text, text in TikTok's bottom UI zone.
- Evidence: `studio_system.ts:478-561` (cloneIdea writes slide → queue, no check). FRAMEWORK P7: "app slide text too faint; one overlay sits on top of a held object… Faceless kept the original creator's cartoon mascot and the bike-basket photo almost unchanged". The vs_real check exists only as a memory rule, not code (no `vs_real` in `server/src`).
- Fix: free local checks first (perceptual-hash distance to the source slide = "too close" flag; WCAG contrast of the text box region; safe-zone rule for bottom ~18 %; OCR for stray text), then an optional 1-call Sonnet vision pass (~$0.01/slide) that sees original + clone side by side and returns pass/flags. Failed slides auto re-roll once.

### 2. Day-7 stats are never fetched by the daily job — impact HIGH, ~0.5 h
- Missing: `runResults` links live posts into `score_loop.json`, but `d7` is filled only inside `loopReport`, which only the old Top 5 page calls.
- Evidence: `post_scorer.ts:317` (d7 fetch lives in loopReport); only caller `client/studio/top5.js:593`. `system.js` never calls `/studio/score/loop`, yet Results says "measures them at day 7" (`system.js` resultsView).
- Impact: the "x of 30 measured" counter stays at 0 unless someone opens the old panel → the whole own-post loop stalls.
- Fix: call `loopReport(d, false)` at the end of `runResults`; log its ScrapeCreators credit through `logSpend` (today `fetchStats` bypasses the budget cap).

### 3. Picked hook is never re-scored; the loop stores the wrong prediction — impact HIGH, ~1 h
- Missing: `pickHook` swaps slide 1 but keeps `gate` from the remix's own hook. `runResults` then saves `hook` = new text with `relative` = old gate score.
- Evidence: `studio_system.ts:574-614` (no gate update), `studio_system.ts:754` (`relative: it?.gate?.relative`).
- Impact: every calibration row where a Hook Lab hook was chosen is mislabeled → retraining on own posts learns noise. (1 of 2 local clones already has `hooks.chosen`.)
- Fix: on pick, copy the option's own `relative`/`band` (Hook Lab already computes it) into a `posted` score block; loop reads that.

### 4. No autopilot: every post needs 3–4 manual steps — impact HIGH, ~5 h
- Missing: nothing clones the top ideas, picks the best hook or schedules into free slots. 28 posts/week = 28 × (Clone, wait 2–3 min, review, pick hook, Schedule) plus 28 × publish in TikTok with a sound.
- Evidence: clone, hook pick and schedule are separate buttons (`system.js:238-244`); `scheduleItem` is only called from the route (`studio_system.ts:878`); the calendar shows `n/want` per day but never fills gaps (`system.js` calendar()).
- Fix: a daily "fill tomorrow" job on the server laptop: for each empty slot, clone the best open idea for that account, auto-pick Hook Lab #1 (lint-clean), run QA (gap 1), schedule. User only approves in a morning review list (approve / reject / swap hook). Respect the 80/20 lane mix.

### 5. No install signal anywhere — impact HIGH, ~3 h + research
- Missing: the loop measures plays/shares/saves only; the user's real goal (installs) is not linked to any post, account or format. No PostHog/App Store/RevenueCat data in `server/src`.
- Evidence: grep for installs/posthog/attribution in `server/src` → 0 hits; `post_scorer.ts:249-338` LoopStats has no install field.
- Fix: daily job pulls installs/day per platform (PostHog is already a connected MCP) and per bio link (one UTM/link per account), stores them next to each day's posts; Results shows "installs on post days vs baseline" per account and format.

### 6. "Re-make images" breaks faithful clones — impact MED-HIGH, ~1 h
- Missing: `remakeImages` always uses the old UGC-photo path (`generateUgcPhoto` + `overlayText`, fixed 1080×1440), never `faithfulImage` + `overlayStyled`.
- Evidence: `studio_system.ts:652-653`. Faithful clones (`item.faithful`) re-made after an error lose the original's layout, text style and aspect ratio.
- Fix: branch on `it.faithful` like `cloneIdea` does; add a per-slide "re-roll this slide" button (today only "missing" or all).

### 7. Faithful clones skip the "app slide not in first half" rule — impact MED, ~0.5 h
- Evidence: `remix.ts:122` (`if (!faithful && ai > 0 …)`). FRAMEWORK P7 lists "app slide at slide 2 reads as an ad" as fixed, but only for non-faithful clones. Ad feel is the strongest negative share driver (P1, rho −0.31).
- Fix: apply the move for faithful clones too (the slide's `src` stays, only the order changes), or let the gate flag it as "bad".

### 8. Gate is text-only and does not block — impact MED, ~2 h
- Missing: the gate scores slide texts before any image exists; final slides are never scored; a clone with `gate.pass=false` is still queued "ready".
- Evidence: `remix.ts:132-142` (compareDrafts on text variants); `studio_system.ts:556` pushes to queue regardless of `item.gate.pass`.
- Fix: block auto-scheduling when `pass=false` or QA fails; optionally re-score with slide-1 image once finished (P2 says image mood adds a little).

### 9. Monthly cap is below the target volume — impact MED, ~0.2 h
- Evidence: `studio_system.ts:55` `monthlyUsd: 60`. At 4 posts/day: ~120 clones × (~$0.08 text + ~6 × $0.06 images + $0.08 hooks) ≈ $62, plus scout (~$2.5/scan × 4) and re-rolls → ~$75+/month. The cap returns 402 mid-month and the calendar runs dry.
- Fix: raise to ~$90, or make the cap warn at 80 % and show "posts left this month" in the top bar.

### 10. Scout supply: pool cut at 80 and no per-account quota — impact MED, ~1.5 h
- Missing: `[...pool].slice(0, 80)` keeps insertion order, so authors that join after the pool passes 80 are never scanned weekly. Fit check assigns one account per idea with no target, so one account can starve (local ideas: Faceless 6, Tess 3; Tess needs 14/week).
- Evidence: `studio_system.ts:322`; `fitCheck` returns a single `account` (`studio_system.ts:169-184`). Ideas list is capped at 120 incl. skipped ones (`studio_system.ts:216`), so old ids drop out of `known` and can be fit-checked (paid) again.
- Fix: rotate the pool (oldest-scanned first), store a per-account idea backlog target (≥ 1 week of slots), let fit check return both accounts with a score; keep a separate seen-ids file.

### 11. Own results don't steer anything yet — impact MED, ~3 h
- Missing: winners on our accounts don't raise the rank of similar ideas, don't feed the Hook Lab bank (`ours` rows need a manual `build_bank` rerun), and retraining is a counter.
- Evidence: FRAMEWORK P7 "Retrain at 30 measured own posts is a counter plus reminder, not automatic yet"; idea order uses only fit score + source lift (`studio_system.ts` state() `order`). "Make another like this" is a manual button.
- Fix: after each day-7 result, auto-queue "more like this" for posts ≥ 1.5× account median; append day-7 rows to `hook_lab/bank.jsonl` as `ours`; nightly retrain when n ≥ 30 and keep the old model if held-out pair accuracy drops.

### 12. Health alert and app slide are passive — impact LOW-MED, ~1.5 h
- Health: the shadowban alert only shows a banner (`studio_system.ts` runResults health block); scheduled drafts keep flowing. Fix: pause new scheduling for that account 24–48 h and swap the next slot to a proven-lane clone.
- App slide: every clone uses the same first screenshot (`studio_system.ts:466-470`, `shots[0]`). The install-driving slide never matches the topic (TIPP post shows the same screen as a love note). Fix: tag screenshots by skill/feature and let the recipe pick one.

## Research questions we can't answer yet
1. Do installs follow shares, saves or views on our accounts — and which account (Tess vs Faceless) brings more installs per 1k views? Needs gap 5 data.
2. Does the manual in-app sound matter? Post a few drafts with `autoAddMusic` vs a chosen trending sound and compare day-7 views; if equal, the publish step can be fully automated.
3. Do faithful clones of ugcformats brand carousels (generic app listicles) perform in the BPD niche as well as clones of niche-account outliers? Compare lanes/sources after ~20 posts each.
4. Is the Hook Lab pick better than the remix's own hook? The scorer rates most options "above" (`hook_lab.ts:220`), so only a posted A/B can tell.
5. How close is too close? Where does a faithful clone start to read as copying (reports, creator call-outs) — needs a distance threshold for gap 1.
6. Are the US-peak slots (10/19 and 11/20 New York) right for our actual audience? Needs per-hour results from our own posts.
7. How noisy is the gate between runs (±1 point claimed, never measured)? A 30-post retest (~$0.30) answers it.
