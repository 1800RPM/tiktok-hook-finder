# Studio slideshow system: spec to confirm (2026-12-12)

## Flow
Scout → overview (5–10 cards) → Clone → finished slides → post → own-post loop.

## Accounts (2)
| Account | Character | Shot types | Formats it gets |
|---|---|---|---|
| Tess | Tess persona kit (cool girl, moon tattoo, frog phone case) | S, A, B, F (her in the photo) + C, D, E, G, H | personal story, "send this to your person" with her photo, POV |
| Faceless | no person at all | C, D, E, G, H + text-on-paper, notes, objects, screenshots | love notes, quotes, tips lists, memes |

- Each account is stored in `studio/accounts.json` (name, handle, character, allowed formats, image style, posting rules).
- Each candidate is matched to the account whose formats fit, with one sentence on why.

## Scout (weekly + button + paste a link)
- Every Monday plus a "Find new slideshows" button: niche carousel accounts (the 35 from `timelines`, plus new ones from search), latest posts only.
- It keeps posts that beat their own account's usual (share or save lift ≥3×, ≥20k plays, not older than 60 days).
- Sonnet checks whether we can rebuild the post (no real people needed beyond Tess, no product the app doesn't have, room for one app slide) and drops the rest.
- Cost: about 150 ScrapeCreators credits a week, plus about $1 Sonnet. Paste-a-link uses the same check on one post.

## Overview card
Cover · "Fits **Faceless**" · "Our score: shares **Above your usual**" · original's numbers (plays, shares ×lift) · **Clone now**.
The score is a quick pre-score of our planned version.

## Clone now (finished slides)
1. The Remix engine writes our version for that account, and the scorer gate checks it (up to 2 rewrites).
2. Images: Tess → UGC photo mode with her kit; Faceless → no-person shot types / paper and notes.
3. TikTok Sans text overlay is burned onto each slide (plan step 5).
4. Result: 1–8 finished 3:4 slides to download, plus caption and sound. About $0.30–0.50 per post.

## Detail page (simple)
Slide preview strip · account · score tiles · Clone or Re-clone · caption + sound to copy · "Posted? paste link".
Everything else (original, what you need, steps, checklist, image tools) sits under **More details**.

## Learnings built in (from FRAMEWORK.md section P)
- Speak to one specific person; love notes for shares; tips lists for saves; 1–6 slides for share posts.
- App appears once, never on slide 1, "i built this one", no ad feel; no BPD behaviour as a punchline.
- Tess: face 6–7/10, appeal through style; images lived-in, never dirty; vs_real check stays.
- Account-relative scoring (60 % pair accuracy): it is a gate, not a target.

## Build order (about 1–1.5 days)
1. Accounts file + matching (1 h)
2. Scout job + weekly task + paste link (3 h)
3. Overview cards (2 h)
4. Clone pipeline incl. images + text overlay (4 h)
5. Simple detail page + "More details" (2 h)
6. Test end to end with 1 real clone per account (~$1)
