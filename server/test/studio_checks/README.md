# Studio check regression set

Fixed cases for the two Claude gates of the Studio clone pipeline, so a prompt change cannot quietly undo a decision.

- `fitCheck` in `src/projects/dbt/studio_system.ts`: may we clone this post at all ("clone" / "skip")?
- `contentCheck` in `src/projects/dbt/remix.ts`: are our words as good as the original's ("pass" / "fail")?

## Run

From `server/`:

```powershell
bun --env-file=G:/Projects/Tiktok_Hook_Finder/server/.env test/studio_checks/run.ts
```

- Default: suites `fit` (9 cases) and `content` (6 cases). About 2-4 min, about **$0.50-0.80**.
- Add `calib` for the Part B calibration set (22 winners + 6 weak clones, 28 cases): about 3 min more, about **$1.20-1.60**.
- `--only <text>` runs only case ids that contain the text. `--no-retry` turns off the retry.
- `--out LAST_RUN.md` writes a Markdown report, `--json file` the raw rows.
- Exit code 1 if any case misses (known failures excepted). Costs are Sonnet 5.5 at $3 / $15 per M tokens, as the helpers log them.

Each line prints `PASS`, `FLAKY` (missed once, matched on the one retry), `FAIL` or `KNOWN` (a recorded known failure), with the scores.

## Cases

All decided on 2026-12-13 by the founder or the content audit (`research/tiktok/studio_content_audit/`).

- `fixtures/fit.json`: 8 posts whose value is the topic itself (Canva apps x2, Canva fonts, AI tool prices, Wattpad ranking, reading list, faith reading plans, deodorant picks) must be `skip`; the notebook post 7601927285792361750 must be `clone`.
- `fixtures/content.json`: on the notebook post's original slides, our failed copy and the first re-clone (tension-question app slide, ad caption) must fail; the original's words, the V1 rewrite and the shipped clone must pass. The fonts clone must fail (it passed with 7 before P15). The shipped clone is `known: true`: it scores 5-6 in every test run with both prompts; the founder decides its label.
- `RUN_BEFORE_P15.md` is the baseline with the old prompt, `LAST_RUN.md` the run with the P15 prompt, `CALIBRATION.md` the per-case calibration before/after.
- `fixtures/calib.json`: positives are niche winners judged with their own words against their own slides; negatives are our weak clones and recipes against the post they cloned.
- `fixtures/posts.json` + `fixtures/posts/<id>/slide-N.jpg`: the original slides, downscaled to max 768 px JPEG, plus caption and stats.

## Rebuild the fixtures

`build_fixtures.ts` copies slides and texts from the local research data (main checkout, not in git) and holds the transcriptions of the positives. Run it only to add cases:

```powershell
bun test/studio_checks/build_fixtures.ts
```

## Limits

- Slides are downscaled, production sends the originals: scores can differ by about 1 point.
- The model is not deterministic: one retry hides noise, FLAKY cases show where it matters.
- `fitCheck` runs without the scorer model here (`relativeFor` returns null), which only affects the `relative` field, not the decision.
