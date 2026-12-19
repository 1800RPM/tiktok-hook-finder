# Cozy list (kimestudy format) as a Batch format: plan

## What @kimestudy varies (49 posts, 2026-05-29 to 2026-12-17)

Every post is a new list title. Three looks over time:

| Era | Dates | Look | Views |
|---|---|---|---|
| 1 | May to Aug 5 | coloured theme per post (pink, lilac, sage, brown, blue), retro iMac, anime girl, serif title, search pill | 76k to 311k, all 10 hits |
| 2 | Aug 8 to Sep 3 | sunset-cloud backgrounds, script fonts, "get good at anything" style titles | 1k to 29k |
| 3 | Nov 25 to Dec 17 | white background, real-object cut-outs, "N websites for X", 9 to 10 slides | 1k to 8k (one 39k) |

Lesson: the coloured era-1 look won; our mocks copy that one. Per post they change:
title, colour theme, the girl's hair and outfit, props, kicker and search-pill wording,
4 to 6 items, and the outro question. Constant: serif title, search pill, device, stickers,
one product slide early (periplus at slide 2 to 4), collage outro with a save/follow card.

## Batch kind `story:cozylist`

1. **Draw per post (drawBag, no repeats until a bag is empty)**
   - family (10 below), colour theme (7: pink, lilac, sage, brown, blue, peach, mint),
     girl look (6 hair/outfit combos), kicker + pill wording, outro question.
2. **Items come from a curated bank per family, not from the model**
   (apps with App Store ids, skills with correct acronym letters, resources with URLs,
   books with ISBN). Bank entries rotate through drawBag so lists differ per post.
   Claude (Sonnet 5.5) only writes title, tagline, body and stickers in the voice rules:
   no em dashes, stigma gate ([[bpd-copy-no-behaviour-punchlines]]), max lengths.
3. **Phone screens**
   - apps: first App Store screenshot via iTunes lookup, cached
   - websites: Playwright phone screenshot, cookie banners rejected, cached
   - DBT-Mind: current in-app screens (Plan Hub, STOP, Breathwork), chosen per family
   - notes, lock screens, checklists: drawn by gpt-image from the slide text
4. **Images**: gpt-image 2.6 edit, background opaque, 1536x2048, then 1080x1440.
   Style refs are OUR approved mock slides, one per colour theme (the repo is public,
   kimestudy's slides must not go in it).
5. **QA**: vision check that every word is spelled as given and no em dash or stray
   reference prop (chess, "hobbies", iMac) appears; regenerate a failed slide once.

DBT-Mind sits at slide 3, inside a real item where possible (STOP, ride the wave).

## Families

Built as tests: apps that calm your brain down, dbt skills easier than you think,
dbt acronyms for hard conversations, dbt sentences for hard days, dbt resources.

New, all DBT/BPD-close:
6. dbt worksheets worth printing (diary card, chain analysis, pros and cons, PLEASE tracker)
7. mindfulness exercises that aren't boring (5-4-3-2-1, observe, describe, half smile)
8. dbt skills for exactly this feeling (lonely, numb, overwhelmed, jealous: one skill each)
9. books about bpd that don't make you feel broken (lived-experience memoirs, Linehan's memoir; stigma titles excluded)
10. dbt skills by moment (2am, before a hard talk, after a bad day, on the bus)

## Effort

Server generator + banks + screen cache about 4 h, Batch tab UI about 2 h, tests and a
real batch run about 1 to 2 h. Roughly one working day. Image cost: 6 to 7 gpt-image
calls per post, about 1.5 min per post with 5 in parallel.
