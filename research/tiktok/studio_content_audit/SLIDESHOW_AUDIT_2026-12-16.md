# Slideshow audit, 2026-12-16: what the "minor changes" probably are

Your friend gave no details, so this is my read of the data, not his words.
Proof sheet: `then_vs_now_2026-12-16.jpg` (same folder).

Corrected the same day: an earlier version named "no sound picked" as finding 1. That was wrong.
You pick the sound by hand in TikTok on every post; see "Withdrawn" below.

## The short version

The "10x" gap is real and it is the gap to your own earlier posts:

| Format | Then | Now |
|---|---|---|
| Unhinged tips, @unhingedbpd | 72k (12 Nov, Pt1), 109k (about 15 Nov) | 750 to 4,700 (6 to 15 Dec, Pt25 to Pt34) |
| Weird hacks | 26k to 580k on @lifewithbpd479 (Oct 2025) | 430 to 3,500 on @lifewithbpd5 (Dec) |

All 8 accounts sit between 250 and 4,700 views on each of their last 10 posts.

Only one finding below is backed by measurements (weird hacks). For the Unhinged drop I have no
proven cause.

## 1. Weird hacks: slides are much darker and less concrete than your own 580k posts (measured)

| | Old winners (top 4 posts) | Now (@lifewithbpd5, 9 posts) |
|---|---|---|
| Mean brightness of slides 2 to 7 (0 to 255) | 95 | 41 |
| Photo | shows the hack being done (hand writing "AND") | generic mood photo |
| Words per hack slide | about 19 to 22 | about 28 to 29 |
| Text size | about 15% larger | 48 px on 1080 |
| Slide shape | 1080 x 1620 | 1080 x 1920 |
| Saves per view | 6.1% | 0.7% |
| Likes per view | 14% | 2.5% |

Saves per view do not depend on reach, so the slides themselves hold people about 8 times worse.
The dark layer was your own request on 2026-11-11 (slider, default 35%); the old winners had none.

Change: dark layer to 0 to 10%, photos that show the hack, at most 20 words per slide, text one step larger.

Also true: @lifewithbpd5 is new (20 followers). A new account alone can explain part of the gap,
so this needs a test, not a belief.

## 2. Unhinged tips: the drop is real, the cause is open

What I can rule out as the difference between Pt1 (72k) and Pt31 (4.7k):

- Look: same cover style, same text style.
- Text length: 28 to 33 words per slide in both.
- Sound: hand-picked in TikTok both times.

What I see:

- Saves per view fell from 6.3% (Pt1) and 6.5% (the 109k post) to 3.5% on the best recent post.
  So the posts hold people about half as well as in November, and reach fell much more than that.
- The newest 16 posts decline steadily: about 10k, 7k, 6k, 6.5k, 14.6k, then 3k, 4k, 1.5k, 1k,
  1.3k, 3.6k, 2.8k, 4.7k, 4.6k, 1.1k, 0.75k.
- Followers barely moved in a month (5,302 to 5,910).
- My judgement, not a measurement: Pt1 tips pair an everyday moment with a trick you get in one
  read ("change your phone language to one you can't read"). Pt31 tips are vaguer and need their
  explanation ("put your coat and shoes on and say thanks for having me to the room").

A guess I checked and dropped: that the no-repeat rule from 30 Nov caused it. Posts go live one
to two weeks after they are written, so everything published up to about 6 Dec was written before
that rule, and views had already fallen from 109k to 6k to 15k by then.

Open candidates I cannot test from here: series fatigue (part 34 of the same format to the same
audience), weaker tips, an account-level change. A test would be 3 to 4 posts that reuse the
moments and tricks of the November hits, without a part number on the cover.

## 3. Account region (inference only, not verified)

The avatar files of the new accounts sit on a TikTok EU storage path, the old 580k account and
the Unhinged original (@softfocus.help) on US paths. An EU account posting English content can
get a smaller audience pool. @unhingedbpd still reached 109k as an EU account, so this is not a
hard cap. ScrapeCreators is out of credits (HTTP 402), so I could not read the region field.

## Withdrawn: sound

What the data shows: all 128 posts sent through AdaptlyPost since 2026-11-20 carry
`autoAddMusic: true` and no sound line in the caption (`client/batch.js:2113`). I read that as
"TikTok picks the track". Wrong: the sound is chosen by hand in the TikTok app when the draft is
published, so that setting says nothing about the sound on the live post. There is no evidence
here that sound explains the drop.

## What I could not check

- The Studio tracker is empty on both machines, and the live app needs your Cloudflare login,
  so stats came from Monid (free), AdaptlyPost and the public TikTok pages.
- ScrapeCreators: 0 credits. No saves or sound data in bulk; I read 14 posts by hand.
- TikTok showed only the newest 16 posts of @unhingedbpd without login, so 16 to 29 Nov is missing.

## Numbers used

- Monid `/free/tiktok/videos`: latest 10 posts of each of the 8 accounts, 2026-12-16.
- AdaptlyPost `GET /social-posts`: 128 posts, 2026-11-20 to 2026-12-15, slide images and settings.
- Old winners: `research/tiktok/weird_hack_2026-11/posts.json`.
- November hits: `research/tiktok/ugc_image_framework/fresh_posts.json`, `cat_meme_hunt/hunt12/ranked_top.json`.

## Built on 2026-12-16: the old-look test format

Batch tab, format "Slideshow · Weird hacks from my therapist (old look test, 5 new photos, about $0.27)".
It changes only what was measured as different on the 580k posts:

- 22 words per hack at most (test post: 18 to 21; old posts: 19 to 22; classic format: about 28).
- One generated photo per hack that shows the hack (handwriting on a hand, a sticky note on a phone, an index card), as a close-up with the key detail under the text. Classic: a mood photo from a folder.
- 2:3 slides (1080x1620), text 54 px in one size, no dark layer unless the slider is moved.
- Mean brightness of slides 2 to 7 on the test post: 73. The old 580k post: 73. The classic posts measured 41.

Comparison sheet: `old_look_test_2026-12-16.jpg` (old 580k post above, test post below).

How to run the test: 4 posts in this look on the same account, same posting time, sound picked by hand as always.
Compare views and saves per view with the classic posts (430 to 3,500 views, 0.7 percent saves).
Four posts cannot prove a cause, but a jump to five-figure views would be a clear signal.

What was checked: text and photo generation with real calls (2 posts, 10 photos), the render, the Batch click path
(generate, preview, "Make a new photo", download as 1080x1620 files) on a local test server.
Not checked: sending a 2:3 draft through AdaptlyPost into TikTok, and the format on the laptop server (needs a push to master).

Cost per post: about $0.27 for the photos ($0.044 to $0.062 each, the thinking tokens make it more than the $0.034 list price) plus one text call.
Spent on the test itself: $0.53 for 10 photos and two text calls.

Known weak spots: the bonus slide takes its photo from the CTA folder, where one photo is very dark (brightness 29) and one is only 382x421 px.
In-photo handwriting can end up partly under the text (the index card on slide 4 of the test); "Make a new photo" or dragging the text fixes it.

## Built on 2026-12-16: mirror selfie hook with changing wordings

Batch tab, format "Slideshow · Weird hacks from my therapist (mirror selfie hook, changing hooks, 5 new photos, about $0.27)".
Slides 2 to 7 are the old-look test format above. Only the hook slide and the hook wording are different.

Hook slide (after the "Red Flags when House Hunting" reference):

- A mirror selfie from the new folder "Posts/Weird Hacks Slideshows/Images/Mirror selfies" (10 photos, sources in `sources.json` there).
- The hook as keywords in three places: two big words in cream serif italic at the top, a small connector plus the symptom in white sans lower left (flush right), the therapist line at the bottom centre above TikTok's caption.
- No outline. A soft dark patch behind the small text and a 12 percent dark layer keep it readable on white bedding and trousers.
- Each of the three blocks can be dragged on its own in the review; the text field holds four blocks with a blank line between them.

Hook wordings (8, drawn without repeats; the wording a post got is saved on the post as `hookShape`):
Weird Hacks for X from my therapist / Obscure Ways to deal with X my therapist taught me / Bizarre Things I do for X because my therapist said so /
Unhinged Hacks for X my therapist taught me / Weird Rules for X my therapist gave me / Odd Things I tried for X because my therapist made me /
Bizarre Hacks for X my therapist gave me / Strange Tricks to get through X my therapist taught me (only for states that pass, not for traits).
X is a hand-set short form of the topic that always contains "BPD".

Where the wordings come from: the hook bank (`research/tiktok/hook_lab/bank.jsonl`), therapist hooks in the top 15 percent of their own account:
"bizarre/insane things my therapist told me that saved my relationship" (1.9M and 4.0M plays), "bizarre nervous system hacks my therapist gave me" (657k),
"unhinged rules my therapist gave me to stay detached while dating" (1.38M), "unhinged hacks my therapist taught me to eliminate my anxiety" (224k).
These are relationship and neurodivergent accounts, not BPD accounts.

What the data does not show: that TikTok punishes a repeated hook. On the old account the same hook sentence sat on the 8 best posts.
That is why the old-look format with the fixed hook stays as its own entry: it is the control for this one.

Comparison sheet: `mirror_hook_test_2026-12-16.jpg` (reference left, 10 rendered hooks right).

What was checked: all 8 wordings x 20 topics read as sentences; one real text call with the mirror hook (topic rejection sensitivity, wording "Unhinged Hacks", 19 to 21 words per hack);
the render of 10 hooks at 1080x1620; the Batch click path on a local test server (generate, drag one block, edit the text, "New photo" stays in the selfie folder, download).
Not checked: a full post with its 5 hack photos in this format (the photo step is unchanged from the old-look test), a draft sent to TikTok, the laptop server.

Open points:

- The selfies are other people's Pinterest photos (phone in front of the face on all ten). Using them on our account is a rights question for the owner to decide. The alternative is generated selfies of our own persona.
- "Pretty woman photo + hook + tips" is the look that flopped for us before (Vent Now look). This test differs in the hook treatment and in the hack photos; watch whether it behaves differently.
- Selection rules used for the selfies: real phone photo at home, phone covers the face, free wall or ceiling above the head for the big words, no drawn or AI images, no shots that are mostly bare midriff. 16 of 26 downloaded candidates were rejected by these rules.

Cost of this step: about $0.015 for 8 Pinterest searches through Monid, about $0.06 for one text call.
