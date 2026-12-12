# Getting the most out of the Studio: what to check and build next (2026-12-12)

Based on FRAMEWORK.md section P (P1–P4). Ranked by expected impact per hour.

## Build

1. **Pre-post scorer (gate) — DONE 2026-12-12, see FRAMEWORK P5.**
   - Sonnet 5.5 rates every draft slideshow (text + images) on the same features as `share_rate.mjs`.
   - It shows predicted share and save bands, flags ad feel ≥3 and plain "you" hooks, and suggests a one-person rewrite.
   - This turns P1–P4 into a check on every post instead of a document.
2. **Goal switch + hook bank in the Script Lab — about 1.5 h, free.**
   - Pick the goal per post: Shares, Saves or Views.
   - Each goal loads its own rules (P "What follows") and a hook bank drawn from the 437 posts already scored (`share_feats.jsonl` holds the hooks, formats and share reasons).
   - Shares pulls from the top share posts ("rating things my boyfriend has done", "the person who,", "this is for you"). Saves pulls from the top save tips lists.
3. **Close the loop with our own posts — about 1 h of building, then 2–3 weeks of posting.**
   - The tracker (Monid) already pulls our stats. Store the scorer's prediction with each post and show predicted vs real share and save rates.
   - After about 20 posts, check whether P1 holds for our account and niche (BPD/DBT). If it doesn't, the account's own data wins over the general data.
4. **A/B the image on purpose — no build, just a posting plan.**
   - All the data so far is correlation. Post the same text twice with two image styles (Tess candid vs a text card, or romantic vs cozy) on two accounts or a week apart.
   - That is the only way to know what the images are worth.
5. **Monthly data refresh — about 30 min of setup.**
   - A scheduled job pulls fresh top carousels (ugcformats by saves and reach, plus search) and reruns tagging, `share_rate`, `share_corr` and `build_refs`.
   - Formats wear out; P1 should show a date.

## Check (data we don't have yet)

1. **Comments on the top share posts.** ScrapeCreators comments, about 20 credits. They show the exact words people use when they forward ("sending this to my bf"). That is copy material for hooks and captions.
2. **Sound, caption and posting time.** The 437 posts have music IDs and timestamps. Check whether trending sounds, caption length or hour of posting change share rate. Sound is often the hidden variable in slideshows.
3. **BPD/DBT-specific share drivers.** Most of the 437 posts are general lifestyle. Score only the mental-health posts (`query` in fresh_posts) to see whether "send to someone" still leads. Sensitive topics may share less and save more.
4. **Slide-count effect done properly.** 1–3 slides share best, but that may just reflect format (love notes are short). Rerun it within formats.
5. **A persona per account.** The `studio/personas` folder exists. Give each of the 3 characters a kit.json and Studio picker, and test which persona fits which goal.

## Already decided (don't redo)

- Image beauty/looks: no effect on views; a prettier face costs shares (P3).
- Image type barely moves shares; text does (P1).
- Vision scoring runs on Sonnet 5.5.
