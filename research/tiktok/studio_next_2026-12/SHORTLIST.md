# Studio next: ranked shortlist (2026-12-12)

Sources: AUDIT.md (code gaps), COMPETITORS.md (other tools), SIGNALS.md (1,211 carousels, 33 accounts, in-account percentiles), INSTALLS.md (attribution design). Cost of the research: $0.

## Do now (small, high value)

1. **Fix the measurement loop (~1.5 h).** Day-7 stats are only fetched when someone opens the old Top 5 panel (post_scorer.ts:317), so the own-post loop stays at 0. A picked Hook Lab hook keeps the old hook's score (studio_system.ts:754), which mislabels retraining data. Fix: daily job fetches day-7, pickHook re-scores.
2. **AI label for Tess (~0.5 h + check).** TikTok requires labels on realistic AI content; a removed account costs more than any feature. Check the rule, turn on the label in the AdaptlyPost draft or caption.
3. **Generator rules from the data (~1-2 h).** 7-9 slides for tips/quotes/love notes (saves 0.56 vs 0.40 for 1 slide), not for memes/stories; no question as slide 1 (shares -0.15); after a hit, post the same format next (0.57 vs 0.51, momentum rho 0.20); prefer creators' original sounds (views +0.13, thin data). Posting hour, caption length: no effect, stop worrying.

## Build next (the big levers)

4. **Installs per format and account.** App: when onboarding answer = "tiktok", ask "which account?" with both profile pictures (1-2 h, app release). Studio: store format slug + daily views per post, join PostHog daily, show installs per 1k views with a low-data badge (~3 h). Readable after ~2-3 weeks per account, 4-6 weeks per format; needs format rotation per account.
5. **Automatic image QA (~4-6 h).** Before "Ready": Sonnet vision compares each slide with the original + Tess kit; flags leftover text/mascot, near-identical copy, faint text, face drift; re-makes once, else marks the slide. Today flaws only surface when someone looks.
6. **Autopilot (~5 h).** Fill empty calendar slots: pick best idea per account, clone, pick hook #1 (or ask), schedule draft. 28 posts/week today = ~100 clicks. Raise the $60 monthly cap to ~$80 first (4 posts/day ≈ $75).

## Later / research

7. **Diagnosis loop:** high views + no installs = fix demo/app slide; low views = fix hook; write lessons into generator rules (Larry-style).
8. **Comment engine:** draft founder replies, answer "what app?" comments, reply-with-slideshow, feed questions into topic bags.
9. **Spark Ads on proven winners only** (App Install objective, small budget) to get a paid CPI to compare organic against.
10. **Paid creators posting Studio templates** (~$1 CPM, capped) — only after 4 shows which formats convert.

Smaller fixes from the audit: "Re-make images" uses the old non-faithful path (studio_system.ts:652); weekly scan stops at 80 pool accounts (studio_system.ts:322).

Avoid: promo codes on slides, TikTok Events SDK (health data to an ad platform), account farming / bot engagement.
