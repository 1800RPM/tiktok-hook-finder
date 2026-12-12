# Test v1 vs ugcformats: why ours still look AI (2026-12-11)

Sheet: `compare_ugcf_vs_ours.jpg`. The top 3 rows are 15 real photos from high-save ugcformats carousels, one per post. The bottom row is ours.

## Verdict

The user is right. Ours look like a stock-photo shoot of a "real" woman, not like a phone camera roll. I overcorrected after the dirty kitchen: the prompts asked for "tidy enough", "one small flaw only", "edited lightly, warm and faded" and a cream/oatmeal/sage palette. That made the photos catalogue-clean, and it broke the framework's own section 0, where 70% of photos are unedited snapshots.

## 7 differences, real vs ours

| # | Real ugcformats | Ours | Fix |
|---|---|---|---|
| 1 | **A place with a name**: a public bathroom mirror, an elevator, a café espresso bar, a plane window, a Christmas tree, a mountain top | Generic "nice rented flat" (sofa, hallway, bedroom) | Name a specific real place and occasion: "the uni library toilet mirror", "the lift at work", "her car in the Lidl car park" |
| 2 | **Harsh, mixed light**: yellow ceiling downlights, fluorescent, blown windows, near-black night | Soft, even, flattering window light in every image | Name ugly but normal light: "overhead bathroom downlights, yellow", "lift ceiling light", "backlit by the window, face a bit dark" |
| 3 | **Strong colour cast or filter**: yellow, blue snow, green, dazz-cam film look, high contrast | The same beige-cream-sage palette in all 9, which is the biggest AI tell | No palette words. Let the place decide the colour. "iPhone default HDR" or "dazz cam filter" for half of them |
| 4 | **Odd framing**: face half hidden by roses, subject tiny in the landscape, lots of ceiling, cropped heads, friend pulling a face | Subject centred, eye level, 3/4 body, magazine composition | Give each prompt one framing accident: "her face partly behind the bouquet", "head cut off at the top", "subject small, lower third" |
| 5 | **Real expressions**: tongue out, deadpan, hiding, mid-word | A polite model half-smile every time | Name an awkward expression: "mid-sentence, mouth open", "pulling a face at the camera" |
| 6 | **Style with identity**: glasses, braids, gym fit, backpack, nails, a phone case with stickers | A generic clean-girl knit and jeans | Give Tess 2 personal things she always has: e.g. wired earphones, a sticker-covered phone case, chipped nail polish |
| 7 | **Phone texture**: HDR smoothing, JPEG mush in shadows, mixed focus | Crisp detail everywhere ("everything in focus" was in my prompt) | Drop "everything in focus"; say "iPhone photo, slight HDR look, shadows a bit muddy" |

Note: every real photo has a text overlay, which makes it read as "TikTok" more strongly. A fair final test needs our text on top.

## Recommendation

Stop describing a look in words alone. **Give Nano Banana one real ugcformats photo per shot as a composition-and-light reference** (labelled: "copy only the framing, light and colour; not the person, place or text"), plus Tess's face. Use the place and occasion as written rules 1–5 above.

Test: the S, B and A hooks only, 2 variants each (6 images, ~$0.30), shown next to their reference photo.
