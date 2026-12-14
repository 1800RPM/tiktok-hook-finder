# UGC slideshow image framework (from 1,182 real slideshow images)

Built 2026-12-10. Data: 338 TikTok photo slideshows (275 fresh posts with ≥200k plays from 15 niche searches, plus 63 older refs).
I tagged 1,182 slides with Claude Haiku 5.5 vision on a fixed schema (`tag.mjs` → `tags.jsonl`) and grouped them by shot × people × setting (`cluster.mjs` → `clusters.json`).
Only groups found on at least 3 different accounts count. Example sheets: `clusters_sheet.jpg` (6 key clusters) and `clusters_sheet_all.jpg` (24).
Cost: 32 ScrapeCreators credits and about $3.70 in Claude tokens.

Supersedes the "vibe" parts of `../outlier_finder/studio/CANDID_UGC_PROMPTING.md`. Its camera, framing and phrasing rules still apply.

**How this file is organised:**
- **P.** What makes a post perform: shares, saves, the persona's looks. Read this first, because it decides the text and the format.
- **Prompting method, persona, Studio:** how to make the images.
- **0–2.** What real winning images look like, and the 8 shot types.
- **3–5.** Vibe rules, templates, slide order.

Judgement and scoring passes with vision use **Sonnet 5.5**. Haiku skips judgement fields and is only for plain tagging.

## P. Performance drivers (2026-12-12)

**P1. Shares come from the text, and above all from "send this to someone".**
Source: `SHARE_DRIVERS.md`. 437 carousels; Sonnet 5.5 rated each one without seeing its stats; Spearman correlation with share rate.

| Driver | Effect on share rate (score 1–2 → 4–5) | rho |
|---|---|---|
| **Send-to-someone factor** | 0.35 % → **1.16 %** | **0.38** |
| Emotional intensity | 0.44 % → 0.69 % | 0.31 |
| Wholesome / awww | 0.44 % → 0.79 % | 0.22 |
| Surprise | 0.49 % → 0.59 % | 0.13 |
| Funny | 0.51 % → 0.80 % (rho 0.33 in brand posts) | 0.08 |
| Relatable ("so me") alone | no effect | 0.02 |
| Useful tips | slightly lower (they earn saves instead) | −0.15 |
| **Ad feel** | 0.55 % → **0.21 %** | **−0.31** |

- **Who the text speaks to:**
  - one specific person ("the person who…", bestie, boyfriend): **1.50 %**;
  - plain "you": 0.47 %;
  - a group ("girls who…"): 0.43 %.
- **Format** (median share rate):

  | Format | Share rate |
  |---|---|
  | love or relationship note | **1.08 %** |
  | POV | 0.84 % |
  | relatable meme | 0.76 % |
  | quote | 0.60 % |
  | tips list | 0.46 % |
  | personal story | 0.40 % |
  | before/after | 0.25 % |
  | product showcase | 0.19 % |

- 15 of the top 20 posts (4–7.5 % share rate) are notes aimed at one person, such as "rating things my boyfriend has done" or "this is for you".

**P2. The image adds a little on top.**
- Slide 1 mood: romantic 1.13 %, funny 0.83 %, aesthetic 0.48 %, cozy 0.33 %.
- Setting: café 1.06 %, street 0.70 %, outdoors 0.62 %; bed, car and bathroom 0.25–0.35 %.
- Shot: object close-up 0.92 % and friend candid 0.88 %; mirror selfie 0.41 % and room wide 0.33 %.
- Length: 1–3 slides 0.69 %, 4–6 slides 0.38 %, 7+ slides 0.50 %.

**P3. The persona's looks don't drive views.**
Source: `BEAUTY_VS_VIEWS.md`. Sonnet 5.5 scored 181 posts.
- Looks vs views: rho 0.04, no link.
- With the face visible, **prettier means fewer shares** (rho −0.29, p 0.009): looks 5–6 get 0.82 %, looks 8–10 get 0.43 %. Likes drop the same way.
- Style (outfit, look) slightly lifts saves (rho 0.16).

**P4. Shares, saves and views pull in different directions.**
Same 437 posts and features; checked against views, save rate and comment rate.

| Feature | Views | Saves | Comments |
|---|---|---|---|
| Useful tips | **−0.27** | **+0.52** (1.35 % → 4.02 %) | −0.25 |
| Funny | +0.22 | **−0.43** (2.25 % → 0.50 %) | +0.09 |
| Surprise | +0.23 | −0.32 | ≈0 |
| Emotional intensity | **+0.26** | ≈0 | +0.17 |
| Send-to-someone | +0.21 | ≈0 | +0.11 |
| Ad feel | −0.21 | −0.09 | −0.20 |

- **Tips lists** win saves (3.48 %) but get the fewest views.
- **Love notes and quotes** win views, shares and comments (love notes reach 0.12 % comments, the top format).
- **Relatable memes** get the fewest saves (0.58 %).
- **Emotional + send-to-someone is the only mix that helps views, shares and comments together.** Useful content is a separate save play.

**P5. The pre-post scorer in the Studio (built 2026-12-12).** It runs section P as a check on every draft. Find it under Studio → Top 5 slideshows → a recipe → "The slides" → **Score before posting**.
- Pick the goal (Shares, Saves or Views), then press Score. About $0.01–0.02 and 20 s.
- **How it scores:** Sonnet 5.5 reads the slide texts (with the picked hook), up to 4 generated slide photos and the caption. It rates the same 9 triggers as `share_rate.mjs`.
- **What it predicts:** the median share, save and view numbers of the **25 most similar of the 437 real carousels**. A different format counts as extra distance. Each number comes with a band (low, mid, high) and a percentile.
- **What else it shows:**
  - P1–P4 rule flags: ad feel ≥3, the app on slide 1, no person addressed, too many slides for a share post, tips-heavy, and so on;
  - 3 hook rewrites for the goal, following the voice rules;
  - up to 3 concrete fixes.
- **History:** every score is kept in `studio/scores/<itemId>.json`, so real results can be compared with predictions later (STUDIO_NEXT step 3).
- **Code:** `server/src/projects/dbt/post_scorer.ts`, plus `scorePanel` in `client/studio/top5.js`.
- **Limits:**
  - Ratings vary by about ±1 point between runs, so treat a band, not a decimal.
  - The predictions come from general lifestyle carousels, not our niche. Calibrate them after about 20 own posts.
  - `share_feats.jsonl` must be deployed together with the code.
- **Measured accuracy.** It was retested on whole timelines (1,275 carousels from 33 niche accounts, flops included). Details are in `SCORER_RESEARCH.md` section 6.
  - The verdict is now relative: **above, about or below your usual post**, from the ridge model in `scorer_model.json`.
  - It picks the better of two drafts 60 % of the time for shares and saves, and 56 % for views.
  - Content tops out around rho 0.3. More data barely helps; our own post results are the next lever.
  - **Use it to compare drafts, not as a forecast.**
  - Inside accounts, love/relationship notes get 6.4× the account's usual shares and 1.55× its views.
  - `scorer_model.json` must be deployed with the code.
- **Compare hooks** (built 2026-12-12). It sends the recipe's 2–3 hook options in one call for about $0.01.
  - Two opinions are shown: the model's pick and Claude's direct pick. "Strong pick" means both agree.
  - "Use" applies the chosen hook to slide 1.
- **Own-post loop** (built 2026-12-12). After posting, paste the TikTok link under "Posted it?".
  - The link is saved with the latest score in `studio/score_loop.json`.
  - After 7 days the real stats are fetched once: Monid (free) plus 1 ScrapeCreators credit for saves.
  - Once 10 posts have day-7 stats, the panel shows how often the band was right on our account.
  - Those rows are the data for retraining `scorer_model.json` on our own posts.

**P6. Remix (built 2026-12-12).** It turns a winning carousel into our own recipe. Find it under Studio → Top 5 slideshows → **Your remixes**.
- **How to use it:** paste a TikTok slideshow link and pick the goal. One remix costs about 1 credit plus $0.08–0.15 and takes about 40 s.
- **What happens:**
  1. Sonnet reads up to 6 original slides.
  2. It names the structure (format, slide roles, hook shape).
  3. It writes our DBT version in the recipe format, following the voice rules and `studio/APP_FACTS.md`.
  4. The 3 hooks go through the scorer gate (compare mode).
  5. If the goal comes out "Below" or a red flag stays, it rewrites, up to 2 times. The winning hook goes first.
- **Where it's saved:** `studio/remixes.json`. Each remix has all the recipe tools: images, scorer and loop.
- **Pick what to remix:** posts that beat their own account's usual, not just big accounts. Love/relationship notes are the best bet. The timeline data lists them by lift.
- **First test:** @theangerbook "if you love your best friend, send this to her" (1.16M plays, 7.35 % shares). It became "for the friend who stayed on my hardest day, send this." and passed the gate in round 1 (shares Above). Cost $0.077.
- **Code:** `server/src/projects/dbt/remix.ts`, plus `remixSec` and `gateBox` in `client/studio/top5.js`.

**What follows for every post:**
1. **Pick the goal first.** For shares, write a send-to-someone or relationship note to one person, emotional or wholesome. For saves, write a tips list. Don't expect both from one post.
2. **Write the hook to one person**: "for the friend who…", "send this to your person". The BPD feeling sits with the sender, never as a stigma punchline.
3. **Zero ad feel.** The app is never the subject of slide 1 and appears once, as a step or a native mention.
4. **The image sets the mood:** romantic or funny, out in the world (café, street), not cozy in bed.
5. **The persona looks pretty but normal (6–7/10)**, and her appeal comes from her style. Never model-perfect.

## Prompting method (updated 2026-12-11 after tests v1–v2; overrides sections 3 and 4 where they conflict)

Test v1 used the section 4 templates in words only, and the user said it "still looks AI": too clean, everything one beige palette, centred, every photo soft and evenly lit. Test v2 gave the model a real ugcformats photo as a reference image and was clearly more real. The remaining problem was the light. Details: `ASSESSMENT_test_v1.md`, `compare_ugcf_vs_ours.jpg`, `../outlier_finder/studio/images/framework-test-v2/sheet_vs_real.jpg`.

1. **Reference image first.** Image 1 is a real ugcformats photo of the same shot type. Copy only the camera angle, framing, overall brightness, colour cast and phone quality from it. Images 2 and 3 are the persona (identity only).
2. **Never copy the reference's content.** Give the persona her own outfit, a different place and different objects. In v2, B2, A1 and A2 came out almost 1:1 copies because the prompt described the reference outfit.
3. **Motivated light, no invisible fill.** Name the one source that lights her face and which side it comes from. The other side of her face falls into shadow, and brightness falls off with distance, so far areas are clearly darker. The phone exposes for one thing and gets the rest wrong (blown-out window or lamp, dark corners). Write "no extra fill light, no studio or beauty light". At night, use the phone screen or one lamp as the light.
4. **A named place and occasion**, not "a nice flat": the gym changing room, the office kitchen, the lift, the train, the uni library toilet.
5. **No palette words** (cream, sage, oatmeal); the place sets the colours. **No "edited lightly, warm and faded"**: use the default iPhone HDR look, muddy shadows and noise, or name a filter app (Dazz cam) for film looks.
6. **An awkward or real expression** (deadpan, eyebrows up, cheesy grin, face hidden), never a polite model smile.
7. **Faces drift between images.** Keep the persona kit in every call and say "she must clearly be the same woman".
8. **Selfies (from the S1 redo, 2026-12-11):**
   - Indoors at night, the normal ceiling light is on, and her face gets the same dull room light as everything else. Never write "dark room lit by the phone screen": the model fakes it with a beauty light (the user rejected that as unnatural).
   - The phone is close (~30 cm) and held low, so the ceiling is in the frame and the wide lens slightly distorts her nose and forehead. Her face sits off-centre and is cut by one edge.
   - She looks at the screen or to the side, mid-reaction, not into the lens. The free hand is mid-gesture and cut by the frame, never placed at the chin.
   - The reference room leaks through: name your own background objects, or the model copies the reference's shelf and pictures.

**Persona kit (v3, 2026-12-11):** `persona_tess/` holds Tess as a "cool girl" with permanent marks: curtain bangs, gold glasses, a moon tattoo on the wrist, chipped dark red nails, a frog phone case.
- 5 unique moments: laundromat selfie, noodle bar candid, supermarket close-up, fitting room mirror, train POV.
- `kit.json` holds the identity, look and marks lines; the script is `tess_kit_v3.mjs` ($0.32).
- Older kits: `v2_coolgirl/` and `v1_plain/`; the user rejected v1 as "way too normal".
- Per slide: image 1 = real ugcformats photo, then at most 2 kit images picked by shot (`kit.json` → `useFor`). Put the identity, look and marks lines in the prompt; put the mole in the face description, or it gets dropped.
- Kit images carry identity and style only: never copy their rooms or light.
- A persona needs a signature look (hair, glasses or jewellery), clearly visible make-up, clothes with personality and attitude. Real hook creators are styled and memorable; a plain, pretty face gets scrolled past.
- Her face stays pretty-but-normal (about 6–7/10) and never model-perfect. A prettier face costs shares (see P3); put the appeal into style.
- Give her a reaction (mid-sip, laugh, eyebrow up), never a neutral face. Close-ups show one object in use, never arranged props.

**Uniqueness (2026-12-11, `persona_tess/DETAIL_COMPARISON.md`):** each real photo could belong to only one person; ours read as a genre average ("cool girl starter pack").
- Persona marks kept in every image: a fine-line tattoo, a mole, a specific phone case.
- Every prompt names 3 specific details: one readable real-world text (shop name, table number), one odd personal object, one action that happens only once.
- Banned genre defaults: fairy lights, monstera, cherry or graphic baby tee, iced coffee with lip gloss, wired earphones, framed café prints, leaning mirror with a rug.
- Camera is never at face height and medium distance: go extreme close, from below or above, with arms stretched or with the near object filling the frame.
- Name what cuts into the frame edges.
- At most one detail faces the camera; the rest is half hidden, angled or out of focus. Real details are incidental, not presented.
- One imperfection per shot: a motion-blurred hand, a hazy lens or a soft corner. Spell out every visible text, or keep signs out of focus, since unnamed signs come out as gibberish.
- One odd thing plus boring surroundings beats 3 cute props per frame.

**Vibe rules (tested 2026-12-11, `persona_tess/VIBE_TEST_RESULT.md`; the first set that read as real posted slides):**
- Start the prompt with intent: "the photo she chose to post because she looks good / it shows her aesthetic". Never "a relatable candid moment".
- Generate in **3:4** (the iPhone's native format; 32 of 54 real refs are 3:4).
- Use iPhone processing words, never "pores, no retouching": skin smoothed a little by the phone, slightly over-sharpened, brightest areas blown out to white, dark areas muddy.
- Give each slide a different edit: plain iPhone, warm film filter (name it strongly), Vibrant.
- Faces either pose for the lens (bored stare, pout, chin down) or don't notice the camera. Never acting out an emotion.
- Judge as a finished slide with its text overlay (`persona_tess/overlay.mjs`, TikTok Sans, about 38 px at 1080 width).
- Never reuse a reference image for two slides in a post; the model copies its pose.
- Name the hair length. No thin white tops.

**In the Studio (built 2026-12-11):** Studio → Top 5 slideshows → a recipe → "The slides" → Photos: **UGC · Tess + real ref** (default) or Plain.
- Each slide card has a shot-type picker (guessed from the slide's image text; slide 1 = arm selfie) and the real reference photo it will use, with buttons to swap it or hide it from the library.
- Server: `server/src/projects/dbt/ugc_photo.ts` builds the prompt from these rules plus the reference's camera recipe and `persona_tess/kit.json`. It generates in 3:4 and rotates the edit (plain, film, Vibrant).
- It stores which reference each slide used (`studio/images/<item>/ugc_meta.json`), counts reference uses so the least-used one comes first (`studio/ugc_ref_uses.json`), and keeps hidden references in `studio/ugc_ref_curation.json`.
- No Batch in UGC mode, since the batch route can't send reference images. About $0.06 per photo.
- First real test: without the "new clothes / new place" lines she wore the kit outfit and the reference mirror came back. With them, both were new.

**Always assess against real photos:** after every generation, build `vs_real.jpg` (ours on top, real ugcformats photos of the same shot type below, `vs_real.mjs`) and write a short verdict before the next step. Judge light, framing, texture, setting, colour and the persona's appeal: is she as styled and memorable as the real creators?

**Reference library (built 2026-12-11):** `ref_library/refs.json` holds 54 real photos, 6 per shot type (S B A F C D E G H), in `ref_library/<type>/`. Overview: `ref_library/sheet.jpg`.
- Picked by `build_refs.mjs` from `tags.jsonl`: realness ≥4, tidiness 2–4, ugcformats weighted ×2, ranked by save rate, text overlays penalised, one photo per post.
- Each entry has a Haiku-written `recipe` (camera, framing, light, colour, pose, texture, avoid) to paste into the prompt.
- Picks are automatic and a few misfit (C market scene, A black-and-white). Curate them in the Studio.
- Haiku 5.5 thinks first, so it needs max_tokens ≥ 3000.
- Add the 100 save-sorted ugcformats carousels after the limit resets on 2026-12-12, then rerun the script; it is resumable.

The prompt order that works: intent → refs line → moment, outfit, place → light paragraph → light rules → END (iPhone HDR, no bokeh, no text). Script: `framework_test_v3.mjs` (run 2026-12-11; user approved all 6 after the S1 redo).

## 0. Primary source: app UGC carousels from ugcformats.com (weighted highest)

Added 2026-12-11: 100 app-promo photo carousels from the ugc-formats MCP (338 slides), tagged the same way. Selection:
- 50 by reach across all apps;
- 50 by reach in health, lifestyle and dating;
- 12 by saves in wellness/education.

Sheets: `ugcf_sheet.jpg` (top by share rate) and `ugcf_saves_sheet.jpg` (top by save rate). These are the closest match to what we post (an app inside a carousel), so **where they disagree with section 1, they win.**

**The app carousel recipe they share:**
1. **Slide 1 = a real photo of the creator herself, plus the hook text.** Real photos make up 53 % of slide 1s; screenshots 26 %.
   - Shot: arm selfie 25 %, friend candid 19 %, mirror selfie 17 %, from behind 8 %.
   - **Face visible in 57 %.** Mood playful 40 %, aesthetic 28 %, funny 15 %.
   - **Unedited phone snapshot in 70 %** (rawer than the general set, 49 %). Flash in 11 %.
   - Settings are ordinary: home, bed, outdoors, café, car.
2. **The middle slides are mostly app screenshots (44 %) or real item photos (31 %).** The item photos are scenery for each list item, overhead flatlays, hands holding the product, and friend candids. Text cards: 9 %.
3. **High-save carousels (≥3 % saves, 18 posts)** open with a mirror selfie, an arm selfie, a from-behind photo, or straight away with the app screen. Then they list items: one per slide, each a screenshot or a real photo with the item name in TikTok text.
4. Posts with real photos get a 0.46 % median share rate; text-only posts get 0.25 %. Here, **real photos clearly beat text cards.**

**What this changes for us:**
- **Add shot type S, the arm-selfie hook** (now the most important): her own selfie at arm's length at home, in the car or outside, playful or deadpan, unedited, flash allowed. Nano Banana only needs to make the **hook selfie and the item photos**. App slides stay real screenshots.
- Faces matter more for the hook than section 1 suggested: Tess's face goes on slide 1. Faceless shots (H, E, D) are for item slides.
- Finish: unedited phone snapshot by default. The light warm edit is optional, not standard.
- Tidiness stays at 3 (75 %). Messy still only appears in 15 %; never dirty.

**S. Arm-selfie hook (template)**
```
Create a real selfie from a 25-year-old woman's camera roll: she took it herself at arm's length on her iPhone front camera {at home on the sofa / in her parked car / on the bed / outside on a walk}, {playful: tongue out, one eyebrow up / deadpan, slightly tired, half smile}. {persona} Everyday clothes, hair a bit messy, a real background behind her ({2 ordinary items}). {Window daylight / the overhead room light / phone flash at night}. Front-camera wide angle, her face fills about a third of the frame, slightly tilted, not edited. No text, no watermark.
```

## 1. What winning slideshow images really look like (real photos only, n = 727)

| Measure | Result | What it means for us |
|---|---|---|
| Tidiness (1 messy … 5 styled) | 3 = 60 %, 4 = 20 %, 5 = 7 %, 1–2 = 12 % | **A normal lived-in home that is nice to look at.** Not dirty, not a showroom. |
| Finish | phone snapshot 49 %, light phone edit 46 %, professional 5 % | Real phone photos, often with a warm, slightly contrasty edit. Never studio. |
| Light | window daylight 23 %, mixed 22 %, warm lamp 19 %, overcast 10 %, sun 8 %, night 7 % | Window light or a warm lamp. Flash only for specific shots (see F and H). |
| Warmth | warm 47 %, neutral 36 %, cool 17 % | Lean warm. |
| Mood | aesthetic 35 %, cozy 17 %, playful 16 %, calm 11 %, romantic 7 % | Pretty, cozy, playful. **Sad or dark moods barely appear.** |
| People | nobody 49 %, face visible 24 %, face hidden 12 %, hands/feet 9 %, body 5 % | Half the images have no person. Full faces are a minority. |
| Who took it | none/object 37 %, self 31 %, unclear 18 %, friend/partner 14 % | Mostly "I took this of my stuff / my view". |

Other findings:
- Kinds of slide: real photos 62 %, text cards 18 %, collages 7 %, illustrations 5 %, screenshots 5 %, AI-looking 2 %.
- **Text sits right on a busy photo**: white TikTok text with a shadow or outline, over curtains, sky, sheets or people. Nobody leaves an empty wall for it. Drop "keep space for text" from all prompts.
- **The hook image is often unrelated to the topic.** A cute moment (girl with cotton candy at a fair, a couple on a beach) carries text about insomnia hacks or anxious attachment. The image sells the vibe; the text sells the topic.
- Share rates hardly differ between image types: posts with real photos have a 0.51 % median share rate, text-only posts 0.55 %. **Images set the vibe and stop the scroll; the text drives shares** (measured in P1). Do not over-invest in image perfection.

## 2. The 8 shot types (archetypes)

Ranked by how often winners use them. "Use for" maps to our slideshow formats.

| # | Shot type | Who / what | Light | Seen on | Median save rate | Use for |
|---|---|---|---|---|---|---|
| A | **Cute outing candid** | her face, friend took it, holding something fun (cotton candy, iced coffee, flowers) | daylight / golden hour | 15 accounts | **4.1 %** | Hook slide (vibe ≠ topic) |
| B | **Faceless mirror selfie** | phone covers her face, outfit, normal flat or hallway | window daylight | 13 accounts | **4.4 %** | Hook or "do this" slide |
| C | **Warm room, nobody** | bedroom or living room at night, bed/sofa/TV/curtain, lived-in but nice | warm lamp, TV glow, red curtain | 28 accounts | 2.5 % | Body slides with long text |
| D | **Object close-up** | journal page, book, mug, candle, takeaway boxes on the first night in a flat | warm lamp | 29 accounts | 2.9 % | Body slides, "small habit" tips |
| E | **Overhead flatlay** | journal on the sheets, matcha on a café table, things on the bed | window daylight | 13 + 16 accounts | 2.3–3.2 % | Body slides, routine/kit lists |
| F | **Couple moment** | partner/friend photo: hug on a beach, him holding flowers; faces partly visible | golden hour, or flash at night | 6–15 accounts | 4.1 % / 1.2 % | Relationship topics, the "he built her the app" story |
| G | **Scenery, nobody** | golden-hour field, snowy chalet with moon, night street with lamp | golden hour / night | 21 + 8 accounts | 2.4 %; **share 0.8–1.4 %** | Quiet/emotional slides; one line per slide |
| H | **POV body / hands** | looking down at legs under a blanket or feet; a hand holding a product or a phone | daylight / mixed | 7–10 accounts | 2.8–3.4 % | Faceless "me right now" slides |

Experiment, not a standard: **handwritten note on black with flash** (crumpled paper, 4 accounts, 2.9 % share rate, the highest found). Too few accounts to trust; test once.

## 3. Global vibe rules for every prompt

1. **Lived-in but nice (tidiness 3).** Name 2–3 normal everyday things (a phone charger, a hoodie on the chair, a half-drunk iced coffee). No dirt, no dirty dishes, no trash, no stains, no grim mess.
2. **Warm and pretty, never grim.** Window daylight, a warm lamp, golden hour, the TV glow. Use "warm", "cozy", "soft evening", never "dark", "gloomy" or "sad".
3. **A real phone photo with a light edit.** One or two flaws at most (a slight tilt, a little grain). The other half of winners have a warm, slightly faded phone edit: say "edited lightly on the phone, warm and a bit faded".
4. **Faces are optional.** Use a face only for A and F. Otherwise go faceless, use hands, or show no people.
5. **No space for text.** The text goes over the photo in the web app. Compose the photo naturally.
6. Keep the candid rules: write a moment, not a pose; say who took it; handheld and off-centre; phone wide lens with no bokeh; positive phrasing; end with "No text, no watermark."

## 4. Prompt templates (Nano Banana 3, 9:16, 1K)

`{persona}` = the persona reference lines (Image 1/2 = identity only). `{LOOK}` = "Phone wide lens, everything in focus, edited lightly on the phone: warm and a bit faded."

**A. Cute outing candid**
```
Create a real photo from a 25-year-old woman's camera roll. Her friend took it on her iPhone at {place: a fair / a flower market / a beach promenade} on a {sunny afternoon / golden-hour evening}, because she looked happy. {persona} She is holding {fun object: a huge pink cotton candy / an iced coffee / a bunch of tulips}, smiling half at the camera, wind in her hair, wearing {everyday outfit}. Other people and stalls in the background, slightly out of the moment. Handheld, she is a little off-centre. {LOOK} No text, no watermark.
```

**B. Faceless mirror selfie**
```
Create a real mirror selfie from a woman's camera roll: she stands in front of the hallway mirror of her normal rented flat, holding her phone in front of her face, showing her outfit ({outfit}). {persona-hand: skin tone, hair, rings} Behind her: a coat on a hook, a tote bag on the floor, a plant on a shelf. Window daylight from the side. The mirror has a few smudges, the frame cuts off at the edge. {LOOK} No text, no watermark.
```

**C. Warm room, nobody**
```
Create a real photo from someone's camera roll: her bedroom at about 9pm, taken from the door because it looked cozy. An unmade bed with a soft throw, a lamp on the nightstand giving warm light, {one detail: fairy lights / the TV playing a film / red curtains glowing}, a mug on the nightstand, a hoodie over the chair. Lived-in but tidy enough. Handheld, slightly tilted. {LOOK} No people. No text, no watermark.
```

**D. Object close-up**
```
Create a real close-up photo from someone's camera roll: {object: an open journal with a few handwritten lines / a library book on the duvet / two takeaway pizza boxes on the floor of an empty new flat} under the warm light of a lamp in the evening. Taken by hand from above at an angle, the edge of {a blanket / the floor / a sleeve} in the frame. {LOOK} No text other than the handwriting, no watermark.
```

**E. Overhead flatlay**
```
Create a real overhead photo from someone's camera roll: {things: her journal, a pen, a mug of tea and her phone / an iced matcha, a croissant and sunglasses} on {white bedsheets / a small café table}, arranged the way they happened to land, not styled. Morning window light from one side, soft shadows. {LOOK} No people except maybe a hand at the edge. No text, no watermark.
```

**F. Couple moment**
```
Create a real photo from a couple's camera roll: a friend took it of them on {a beach at sunset / a street at night with phone flash}. {persona} Her boyfriend hugs her from behind, both laughing, her face partly turned towards him. Everyday clothes, wind, other people far away. Handheld, slightly tilted. {LOOK} No text, no watermark.
```

**G. Scenery, nobody**
```
Create a real phone photo of {a field at golden hour / a snowy street at night with one street lamp / a quiet lake dock in the evening}, taken by someone on a walk who stopped because it was pretty. Slightly tilted horizon, a bit of grain in the sky. {LOOK} No people. No text, no watermark.
```

**H. POV body / hands**
```
Create a real photo from her camera roll, taken looking down at herself: {her legs under a soft checked blanket on the sofa, one foot in a thick sock / her hand holding {object}}, {2 normal items: the TV remote, a phone charger}. Afternoon window light from the side. Handheld, tilted, a finger slightly blurry at the edge. {persona-hand} {LOOK} No face visible. No text, no watermark.
```

## 5. How a slideshow uses this

- **Length by goal (P2):** a share post works best with 1–3 slides, such as a note to one person. A save post (tips list) runs 6–8 slides, using the order below.
- **Slide 1 (hook):** first choice S (arm selfie with her face), then B or A, or F for relationship topics. Choose for the vibe and the face; the topic does not have to match the photo.
- **Body slides:** one list item per slide. Use a real app screenshot where the app is the item; otherwise D, E or H (the item in her hands or on the table), and G once for an emotional line. Never use the same shot type twice in a row.
- **App slide:** a real screenshot, as now.
- **Last slide:** G or C (calm close).

## 6. Next steps (as of 2026-12-12)

1. Write 3 send-to-someone hooks (P1) and make one Tess slideshow per hook in the Studio.
2. Add the TikTok Sans overlay in the Studio, then post 3 slideshows and track their share rate against P1.
3. Pull 100 more ugcformats wellness carousels sorted by saves (the daily limit has reset), then rerun `build_refs.mjs`, `share_rate.mjs` and `share_corr.mjs`.

## P7 Studio slideshow system (built 2026-12-12, server `studio_system.ts`, UI `client/studio/system.js`)

Studio → Slideshows now opens the system; the old top 5 and remixes sit under "More".

| Part | What it does | Cost |
|---|---|---|
| Accounts | `studio/system/accounts.json`: Tess (character, person + object shots) and Faceless (object shots only, founder voice). Handle, AdaptlyPost account, posts/day, slot times (America/New_York) | – |
| Scout | Weekly on the server laptop (jobsHost desktop-a5bebud) + "Find new now" + paste link. Lift ≥3× in shares or saves vs the account's own median (history seeded from the 35 timeline accounts), ≥20k plays, 3–60 days old. Sonnet fit check: rebuildable?, which account, our hook, scorer band | 1 credit per account + 1 per hit; ~$0.04 per fit check |
| Clone | remix.ts with account rules, avoid list (account's last 20 hooks), 3 sounds from ss_sound_pool → UGC photos per slide (faceless prompt has no kit and no person) → TikTok Sans overlay (white + shadow, black on bright paper) → app slide = uploaded screenshot card | ~$0.08 text + $0.06 per photo |
| Queue | Next free slot per account (posts/day, max 5, existing AdaptlyPost bookings) → Supabase → AdaptlyPost draft, autoAddMusic false, "🎵 Sound: title – artist" as last caption line. Lane proven (source lift ≥5×) vs experiment, target 80/20 | – |
| Results | Daily: draft delivery status, live post found on the account (caption start or slide count within 3 days of the slot) → own-post loop automatically; day-7 stats; "More like this" makes a new clone of the same source for that account | 1 credit per account per day |
| Health | Alert when the last 3 posts get under 30 % of the account's usual views (median of posts 4–23); monthly cap $60 / 400 credits (402 error when reached) | – |

First real fit check (@theangerbook 7601927285792361750): rebuildable, Faceless, hook "send this to the friend you're scared of losing", shares above (79), 16 s, $0.037. The sketch used a texting-panic line, so the fit prompt now bans BPD-behaviour punchlines too.
Retrain at 30 measured own posts is a counter plus reminder, not automatic yet.

**Scout discovery (2026-12-12):** the scan now starts with 15 ScrapeCreators top searches (1 credit each). Monid's free search returns videos only (0 photo posts in 20 results). Plain phrases return almost only videos; adding "slideshow" to the query brings photo posts, but still only about 1 recent (≤60 days, ≥20k plays) photo post per 2 searches. `publish_time`/`sort_by` filters returned no photo posts at all. `create_time` comes as an ISO string in top search, not a number. So the bigger gain is pool growth: every author with a 10k+ photo post in 120 days is checked through Monid's free list, and joins the weekly pool when ≥5 of their latest 10 posts are carousels (`studio/system/scout_pool.json`). Authors without enough carousels for their own baseline are judged on niche medians (0.5 % shares, 1 % saves). First test: 3 searches → 1 hit (@eyehatemirrors, 11× its usual shares), 2 new pool accounts.

**ugcformats library (2026-12-12):** ugcformats has no bulk export; its connector shows 100 different posts a day. A daily scheduled task (08:00, this PC) pulls the next 100 app carousels sorted by saves (3,369 in total, about 34 days) into `ugcf_library/carousels.jsonl` and `append.mjs` pushes only that folder to master from the worktree `Tiktok_Hook_Finder_ugcf_push`. The weekly scout takes the 25 best unchecked rows (save rate ≥1 % or ≥10 views per follower, ≥20k views) into the fit check, with slides from ugcformats' media links (0 credits, ~$0.04 per fit check). Their data leans towards hits with no flops per account, so these ideas count as proven by save rate, not by "3× the account's usual". First test: Wattpad "favourite reads" listicle (11.6 % saves) → Tess, "ranking my top 5 calm-down moves that actually worked", saves About your usual.

**First real clones (2026-12-12, sheets `clone-*_sheet.jpg`, `clones_vs_real.jpg`):** 8 ugcformats slideshows checked ($0.30): 5 Faceless, 3 Tess. Cloned: Tess "the calm-down tools i keep for big feeling days" (source: hygiene-products mirror-selfie listicle) and Faceless "5 dbt skills to save for when feelings hit 100" (source: Canva-apps cartoon listicle). 7 slides each, gate Above in round 1, $0.36 images each, 2–3 min each. What worked: Tess consistent and UGC-like, app slide shows the real screen, sound + caption filled. Problems: (1) Tess slide 1 copied the source's pose, black dress and its "series pt 1" line burned into the photo, (2) generated notes, sticky notes and handwriting clash with the overlay, (3) app slide at slide 2 reads as an ad, (4) Faceless objects get literal (a stop sign for STOP, a water glass for TIPP). Fixes: clone prompt bans copying person/outfit/pose/room, any writing in the photo and "series/pt 1"; every scene gets "no writing" appended; an app slide in the first half moves to second-to-last. Open: literal faceless objects.

**Faithful clone (2026-12-12, `faithful_tess.jpg`, `faithful_faceless.jpg`):** after the user said the first clones looked "completely different", clones now copy each original slide (as Nano Banana image 1): same layout, framing, colours, style; only the named things change; text is overlaid in the original's position/colour/size. Same 2 slideshows: 6 slides each, gate Above, $0.30 images each. Result: looks like the original at first glance. Tess = same mirror pose + same aisle hold-up shots with DBT "cards" instead of deodorants. Faceless = same yellow Canva-grid template with fire/ice cube, Wise Mind venn. Remaining: app slide text too faint; one overlay sits on top of a held object (Tess slide 5); Faceless kept the original creator's cartoon mascot and the bike-basket photo almost unchanged (too close to their own art).

## P8 Posting signals from 1,211 carousels (2026-12-13, `../studio_next_2026-12/SIGNALS.md`)
In-account percentile, 33 accounts. Built into the Studio on 2026-12-13:
- Momentum is the strongest signal: previous post percentile predicts the next (rho 0.20). Same format again after a hit 0.57 vs 0.51. Idea list moves the last hit's format up per account (`lastHits`/`ideaBoost` in studio_system.ts).
- 7-9 slides help tips, quotes, love notes (saves 0.56 vs 0.40 for 1 slide); they hurt memes and personal stories. Idea list ranks by this.
- A question as the slide-1 hook costs shares (-0.15, n 85 / 17 accounts). Hook Lab rule + lint flag "question hook".
- Creators' original sounds vs label tracks: views +0.13 (n 127, thin). Not built yet.
- No effect: posting hour, days between posts, caption length, caption question/CTA, slide-1 text length.

## P9 Clone mode: copy 1:1, adapt or skip (2026-12-13)
Trigger: the Tess clone of a Wattpad "ranking my top 5 books" post (`studio/images/clone-tess-7707816901157670157/vs_real.jpg`). The selfie copied well, but the payoff of the original lives in the real Wattpad screens and real books; our version became fake app screens with DBT text, and ugcformats gave only 3 of 7 slides, so the hook promised 5 skills and showed 2.
The fit check now sets `fit.cloneMode`:
- **clone** (faithful, slide by slide): slides are things we can own (selfies, flat-lays, objects, notes, simple text or Canva-style slides) and the visible slides carry the whole payoff.
- **adapt** (remix with our own UGC shots, same hook shape and structure): most slides are screenshots of another app or platform (Wattpad, Spotify, Pinterest, Letterboxd, games), they rate or show real products, books, shows or places, or the payoff sits in slides we do not have (ugcformats gives at most 6 slides).
- **skip**: the appeal only exists in the original (celebrity, fandom, real event, trend sound, a joke about that exact item).
Also: a hook that names a number must get exactly that many items in our slides (remix prompt rule).
First prompt version sent all 6 open ideas to adapt (missing slides alone counted). Tuned: clone is the default, swapping objects/covers/logos is normal clone work, missing slides only matter when the hook promises a count. Re-check of 6 open ideas ($0.50 for both runs): 2 clone (movie-poster fonts, best-friend notebook notes), 4 adapt (Canva UI + celebrity edits, Substack/Letterboxd screens, YouVersion plan screens, "6 categories" with 3 visible).
**Adapt dropped (2026-12-13, user decision):** the adapt test clone of the Wattpad post (7 own UGC photos, full 5-to-1 ranking) had no visible relation to the original, so it was no clone at all. Rule now: we only post 1:1 clones; everything that would have been "adapt" is "skip" and leaves the idea list. cloneIdea refuses skipped ideas. Of the 6 open ideas, 2 stay (movie-poster fonts, best-friend notebook notes); both Wattpad clones were removed from Ready.

## P10 Check 3: match score + real-UGC standard set (2026-12-13)
After the slide check (P9 context), every faithful clone gets a measured match score: Sonnet sees all original and all our slides and scores layout, text, subject, look and "same post at first glance" 0-10 plus each slide (`matchClone` in studio_system.ts, ~$0.015, `finished.match`). Pass = average ≥ 6 and no photo slide below 5 (app slides never count).
Standard set: `server/data/real_standard/` = 40 real UGC photos, one per account, 11 shot types, realness ≥ 4, little overlay text, from `tags.jsonl` (top plays first). Used for a blind realism test (our raw photo hidden among 3 real ones of the same kind, Sonnet names the AI photo).
Calibration ($0.63, `studio/system/match_calibration*.json`):
- Match: good faithful clones 8.4 (Tess mirror/aisle) and 7.6 (Faceless Canva); faithful clones with content or leftover-text problems 7.6 (Wattpad) and 7.0 (notebook); the adapt clone with no visible relation 3.6. So the score catches "not a clone", not leftovers or wrong content: those stay with the slide check. App slides score 2-4 even in good clones.
- Realism: our clones caught 3 of 28 times, real photos 5 of 16 (chance 25 %). Sonnet cannot tell our photos from real ones, so the test has no signal and does not decide pass. Needs a stronger detector or a known-AI control set before it counts.

## P11 Text that belongs to the picture stays in the picture (2026-12-13)
Trigger: Faceless notebook clone (@theangerbook source): handwriting stayed on the page and our white overlay sat on top; one automatic re-make could not fix it because the recipe never asked for the writing to change (textInImage was only allowed for "graphic" slides).
Now: `textInImage` is true for any non-app slide whose text is part of the scene (handwriting on a note/page/book, printed prompts, signs, whiteboards, designed lettering). Nano Banana rewrites that writing in the same handwriting/typeface, pen, size, slant and position; we overlay nothing. Handwritten texts read like a private note about big feelings; printed prompt + handwritten answer stay two parts. Overlay text only where the original's text is a TikTok overlay. App slide text now sits at the top (y 0.09) so it never covers the phone card.
Recipe test on the same post ($0.11): slides 1 and 3 came back textInImage, slide 3 = new printed prompt + handwritten answer.
Follow-up same day: the recipe's textInImage flag was random (true in the test, false in the next real clone → leftover handwriting again, match 5.4, slide check bad). Now a separate Sonnet look at the original slides (`textPlacement`, ~$0.01) decides scene vs overlay per slide and overrides the recipe; app slides always get overlay text. Third clone: slides 1 and 3 handwritten in the same pen, slide check ok on both, match 7.2 (photo slides 9/9, app slide 3), gate above (shares 77). Also: remix and scorer Claude calls retry once on unreadable JSON (2 failures in a row that day).


## P12. Content check before images (2026-12-13)
Trigger: the third notebook clone passed every check (slide check ok, match 7.2, gate above) but the founder called the copy "super poor"; the audit (`studio_content_audit/REPORT.md`) rated it 0.5–1/10 vs the original 8.5–9. No check judged words.
Now (`remix.ts` contentCheck, ~$0.03 per call): Sonnet sees the ORIGINAL slides plus our words and scores mechanism, specific, truth, payoff, voice, appFit 0–10 plus overall, with anchors from the audit (original 9, niche rewrite V1 9, failed clone 1). Pass = overall ≥ 7, every dim ≥ 5, no vague words. Fail → one rewrite with per-slide fixes and the original images → re-gate → re-check. Still failing → no images are made, the idea goes to status "review".
Recipe fixes: vulnerability allowed (universal fears said plainly are not stigma), vague-word lint (loud, too much, big feelings, feel everything, heavy, intense, overwhelming, messy; ALL-CAPS printed prompts skipped), concrete detail per slide, origText required, rewrite rounds now see the original images, the scorer gate passes only "above" (usual passed 86%).
Calibration on the notebook post ($0.19): original 8 pass, failed clone 2 fail, V1 rewrite 9 pass. First run flagged "out loud" in the printed prompt and an empty app slide as an ad; both fixed. Caveat: the anchors come from the same post, so other formats are not yet calibrated.

## P13. Fit check asks value and app first (2026-12-13)
Trigger: a Canva font list ("font recommendations in movie posters") passed the fit check as "clone". The prompt judged only whether the look could be copied; the clone then had fake movie titles, no fonts and no reason to save it. The founder: "a slideshow about fonts has nothing to do with an app and is not copyable at all."
Now `fitCheck` answers two questions before anything else, and code forces "skip" unless both pass:
1. VALUE: what does the viewer get, and does it survive when the topic becomes DBT/emotions? If the payoff is the topic itself (font names, recipes, outfits, travel spots, book or product picks, editing tricks, another app's features), `topicTransfers` = false.
2. APP: `appLink` = "slot" only if the original already has an app, tool, journal or product slot that does a job like ours.
Re-run on all 9 ideas ($0.34): 8 skip (Canva apps x2, fonts, AI tool prices, Wattpad ranking, reading list, faith reading plans, deodorant picks), only the notebook "send this to your best friend" post stays clone. The 4 clones of now-skipped posts were removed from Ready (backup: queue.backup-20261213.json).
Lesson for the scout: most ugcformats app listicles are topic-value posts that cannot carry a DBT topic; scout sources must lean to emotional, send-to-someone, journal and self-help formats.
Scout retarget (same day): the ugcformats daily import now uses the filters in `ugcf_library/state.json` "query": carousels (apps and products, so journals count) in Self-improvement, Wellness, Health, Social, AI companions, Dating, Screen time, Faith, Astrology, sorted by saves, offset reset to 0. The laptop task prompt must read that query (UGCF_IMPORT_LAPTOP.md step 2). `runUgcf` only fit-checks rows whose topic is in `settings.ugcfTopics`; of the old 198 rows, 8 pass (YouVersion plans, Yuka, Airbuds, Coffee Meets Bagel), the rest were design/AI/travel.

## P14. Ready only after checks, app slide in the scene (2026-12-13)
- A faithful clone lands in the queue as "review" and becomes "ready" only if the slide check left no bad slide and the match score passed (`setReadiness`; reason in `reviewWhy`). Trigger: the fonts clone (3 bad slides, match 6.2) had landed in Ready.
- App slide: `sceneAppSlide` re-makes the original's product slide with a phone lying in the same place showing our screenshot, no overlay. The recipe gives it empty text when the original's slide is a product shot with only its name. App slides now count in the slide check and match score. Captions carry no call to action; the founder line at most once, plainly.
- Notebook re-clone run 1 ($0.29, no images): content 6/10, stopped before images (app slide "How high is your tension?", ad caption). After the rule fix, run 2 ($0.33): content 7 (payoff 6, no "not you" exception), slide check 3/3 ok, match 8.4 (app slide 7), status ready. Copy: "if she sat on / your bathroom floor, / send this to her." + "when you go quiet / i think it's me. / please tell me it's not."
- Still open: slide 1 is close to a pixel copy of the creator's page (shared words keep her exact glyphs), so duplicate/copyright risk; handwriting approach undecided; the phone looks a little too clean.

## P15. Regression set and broader content-check anchors (2026-12-13)
Trigger: prompt changes kept undoing earlier decisions, and the content check's anchors all came from one notebook post (it passed the fonts clone with 7).
Regression set (`server/test/studio_checks/`, README there): fixtures (slides at max 768 px, committed) for every case decided on 2026-12-13. `run.ts` runs them, retries a miss once (FLAKY), exits 1 on a miss; `LAST_RUN.md` holds the last run, `RUN_BEFORE_P15.md` the baseline. Part A = 9 fit cases + 6 content cases, ~50 s, ~$0.40.
- Baseline (old prompt): fit 9/9. Content: failed copy fail, original words pass only on retry (spec 5), V1 pass 8.5, re-clone fail 6, fonts clone **pass 7** (known failure), shipped clone **fail 6 twice**.
- After P15: fit 9/9, content 5/6 as expected; fonts clone now fails (5-6 in 4 runs). Shipped clone stays 5-6 in every run with either prompt (hook reads as the sender's rescue story, no "only you" exception), so it is recorded as a known failure for the founder to relabel or keep. It scored 7 in production (full-size slides).
Calibration set: 22 niche winners (NICHE.md + Coffee Meets Bagel phrases), their own words judged against their own slides, and 6 weak clones/recipes against the post they cloned (`calib.json`, `CALIBRATION.md` per case). Same fixtures, one run each:
- Before: winners pass 6/22 (mean overall 5.45), weak clones fail 5/6 (mean 5.08; fonts passed). Mean gap 0.4.
- After: winners pass 11/22 (mean 6.05), send winners with share rate ≥ 1.5 % pass 9/14, save/view winners 2/8; weak clones fail 6/6 (mean 4.50, max 7 but blocked by the vague-word lint). Mean gap 1.6. Without the posts used as anchors: winners 7/16 (before 4/16). A second run of the same prompt gave 11/22 and 6/6: run-to-run noise is about ±2 points per case.
- What still fails: generic healing letters and thank-you lists (colourmeki, theangerbook 7315087), clinical BPD explainers (bpdtips, borderline.bug), three 0.4 %-share journal confessions where the empty product slide is read as a break. These won on saves or the look, not on the words, so failing them is acceptable for a clone gate.
What changed in `contentCheck` (rubric and pass rule unchanged):
1. Anchors: five engines from real winners, each with a weak version: love test + confession with exception (original 9, V1 9, failed clone 1), forever promise (are_you_okay66 5.2 %, 9 vs our past-tense remix 3), receiver-framed message (theangerbook 6.0 %, 8 vs listed generic thank-yous 5), thank-you that names the gift (5.0 %, 8 vs "thank you. i noticed." 1), keepable self-help list (itsrainingjae 6 % saves, 9 vs the fonts clone 3).
2. Keepable-value rule: if the original's value is named things a viewer keeps, every list slide of ours must hand over an equally keepable thing; invented stand-ins (made-up movie titles) cap mechanism and specific at 3.
3. Data-driven fixes from the first calibration (winners 2/22): "specific" accepts one plain, big sentence in a note as the concrete thing (the original notebook line scored spec 4-5 before); wordless slides are part of the engine; no mark-down for wording close to the original or for not naming DBT/the app; no app slide = appFit on the caption; an empty app slide in the original's product place does not break the flow; a hook that picks the friend by something flattering and concrete is as good as an unconditional one.
Cost: $5.88 of Sonnet 5.5 in total (Part A 3 runs $1.17, calibration 7 runs $4.55 of which 2 with the old prompt, content-only rerun $0.17, retries included). No images.
Not verified: production sends full-size slides, so scores can differ by about 1 point; the rewrite loop (`remixPost` faithful) was not rerun with the new prompt; calibration positives are identity cases (our words = theirs), which test false fails, not how well a real rewrite is judged.

## P16. Own slideshow library from free account lists (2026-12-14)

Why: the owner scrolled ugcformats' app carousels and found them brand posts where the app is the hero, not our style (the post useful on its own, the app one item). Paid libraries (Mentis, Genviral, Volume) do the same thing we can do for free.

How (`server/src/projects/dbt/studio_library.ts`, Studio → Slideshows → Library):
- Monid's free search returns videos only (P7), so discovery is per account: every account the Studio knows (scout pool, scout history, idea authors, extra handles). The weekly scout search keeps growing that pool.
- The server laptop reads 20 accounts per 30-minute tick, oldest-checked first, at most `libPerDay` 80 a day (the free limit is 50/hour, 200/day, shared with the tracker).
- Outlier = carousel with 10k+ plays and 3x+ the median views of the account's other latest posts. Posts younger than 2 days are left out of the median (they pulled it down: first runs showed 2,000x+ lifts).
- The free list's `thumbnailUrl` (slide 1) is saved locally because the signed link expires after about 2 weeks. Some covers are HEIC (signed, no other format): ffmpeg converts them, since Claude, sharp and Chrome can't read HEIC.
- Claude tags each new outlier from the cover and caption (~$0.005): topic, hook type, format, hook text, niche (carries a feeling or a self-help tool), fit 1–5, app role (none / item / hero), why it works. The app role from the cover alone is mostly "none"; the full fit check decides.
- "Check for cloning" runs the normal scout link check (1 credit + fit check) and turns the post into an idea.

First runs (main PC, 33 accounts, $0.11): 21 outliers, 18 tagged as fitting us. Topics: healing, self-improvement, love. "Ways to help your mental health" (1.3M plays) passed the full fit check as copy 1:1.

**P16 update (2026-12-14, afternoon):** the owner set the library's direction: feelings/relationships/healing/self-improvement; ordinary creators, not brands; driven by shares or saves; a raw look we can rebuild; clearly above usual. Tags now carry creator, driver, raw, needsOthers and look. Two owner corrections from reviewing two sheets of 10:
- Couple photos can't be cloned (Tess has no partner, Faceless shows no one): `needsOthers` excludes them.
- "Pretty woman or couple photo + hook + tips" is the Vent Now look; it shows up in every search, we copied it and it flopped. `look: photo_tips` is saturated and never counts. It was 25 of 67 posts. Left: text pages, comment screenshots, memes, collages (13 posts, 7 creators).
- Discovery: ScrapeCreators search/top returns 0–5 photo posts per query, mostly 1–2 years old, so authors are kept up to 730 days old and their latest posts decide. Monid's free limit (about 50/hour, shared with the laptop) lets through about one account per minute when both machines run.
