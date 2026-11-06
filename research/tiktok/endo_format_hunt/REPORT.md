# Endo format hunt (2026-11-05)

Goal: value-sharing formats for Endumi (German endo app) that the web app can clone. No UGC / faces.

Method: 40 TikTok queries (top + keyword, last 6 months), 16 hashtags (slideshow surface), 20 Instagram
reel queries; endo, PCOS, PMDD, cycle, chronic illness, gut, EN + DE. 2,686 TikToks + 366 IG reels.
About 300 covers checked by eye (sheets/). Roughly 90% are talking-head UGC (doctors, creators).
Instagram was almost entirely doctors talking, so all picks are TikTok. Repeatability check: the
account's top 10 posts (accounts.json). Cost: about 220 ScrapeCreators credits.

Scripts: hunt.mjs -> hashtags.mjs -> sheets.py -> accounts.mjs -> detail.mjs (picks/, picks.json).

## Top 5 (cloneable, value first)

| # | Format | Reference | Proof | Effort for us |
|---|--------|-----------|-------|---------------|
| 1 | "X explained with cats": cut-out meme-cat clips on white, AI voice, short lines ("Kitty bloated. Kitty angry.") | @kittyexplainings (sister format @diplomaduck, ducks) | 463K followers, median of top 10 4.7M, 10/10 over 100K; "Periods explained with cats" 15M plays / 785K shares | Low: meme cats + HyperFrames + ElevenLabs are already in the repo |
| 2 | "How to explain endometriosis to people who don't get it": 10-15 text cards (white card on a coloured frame, serif headlines) | @fieflow | 8K followers, 5.9M plays / 51K saves, 7/10 over 100K | Very low: slideshow renderer |
| 3 | Myth check carousel: a trending endo "hack" (onion tea etc.) checked over 5 branded slides ("MYTHOS") | @vozendometriosis | 16K followers, 7/10 over 100K, top 1.2M | Low; fits the no-treatment rule because it debunks |
| 4 | Cheat-sheet grid: 4 cycle phases x 2 photos, or "5 ways to..." save-bait | @ounbioma, @pcospcod | 46K / 71K followers, median 979K / 974K, 10/10 over 100K, up to 127K saves | Low; stock/food photos + labels. Watch the ban on diet/healing promises |
| 5 | Talking organ character: a sad 3D uterus/ovary character gets "visited" by helpful things | @organsalive | 84K followers, median 4.4M, 10/10 over 100K, top 15M | Medium: needs AI images (GPT Image) or Umi as the character |

Runners-up: question card for comment bait ("What's your 'the doctor said it was nothing' story?",
@tryroraproducts, 2.2M on 850 followers, few saves); 3D anatomy + exercise demo (@nikita_harivansh,
needs a person on camera).

Rejected: everything with a face (doctor reacts, POV skits, day-in-the-life, green-screen talk).
