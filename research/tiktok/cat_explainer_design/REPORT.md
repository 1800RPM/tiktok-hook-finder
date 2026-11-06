# Cat explainer design study (2026-11-06)

Why: the user found our white Kittie video cleaner, but the teal word pill with white text hard to read and the
emoji pops at the start childish. Question: how do successful cat explainers on TikTok design theirs?

Method: 10 TikTok keyword searches ("explained by cats", "kitty explains", "erklärt mit Katzen", ...), ranked
by plays; top video of 6 explainer accounts downloaded, 10 frames each (sheet_<handle>.jpg; white-background
ones together in overview_white_explainers.jpg). Scripts: find.mjs, frames.mjs. About 30 ScrapeCreators credits.

| Account | Plays (top video) | Look |
|---|---|---|
| @kitty.explains | 18.2M | white, handwritten captions, one red word, speech bubbles, photo cards |
| @kittyexplainings | 14.6M | white, small outlined caption above the cat, recurring cat with pink bows, props |
| @history.intellect | 11.1M | AI scene backgrounds, white caption boxes (history niche) |
| @whisker.pedia | 8.6M | white, handwritten caption, recurring pair of cats, speech + thought bubbles |
| @cutehachiware01 | 7.8M | light paper texture, red numbered sections, phone mockups, hand-drawn red arrow |
| @thinkittyog | 6.6M | white, speech bubbles with a tiny picture inside, simple drawn props, red arrow cycle |

## What the white-background explainers have in common

1. Captions are calm: black, handwritten or casual font, no outline box, no karaoke highlight. Emphasis is
   ONE word in red ("it's **not** that deep", "**don't** do it too often").
2. Speech and thought bubbles (hand-drawn outline) carry the dialogue: "help", "im fine", "Okeyy", "Miaw".
3. A recurring main character (the chubby cat with a pink bow, or a fixed pair) plus meme cats as reactions.
4. Hand-drawn accents: red arrows, a red cycle diagram, doodled eyebrows or glasses on a cat.
5. Structure made visible: big red section numbers ("1 signs", "2 signs") with a small line under them.
6. Flat: no glass, no gradients, barely any shadow. Meme stills often sit in rounded photo cards.
7. Emoji only where they mean something (a pointing hand, a few sparkles around the title), never as decoration.

## Recommendation for Kittie (white theme)

- Captions: black handwritten-style font, no pill, no stroke; the line's key word in red; words still appear
  in time with the voice.
- First frame: hook as a handwritten title with a small "Kittie erklärt's dir" under it (the "explained by
  cats" pattern), no emoji pops.
- New elements: speech and thought bubbles, hand-drawn red arrows and circles, big red point numbers
  ("1", "2", "3") with the point as a short line, photo cards for meme stills.
- Flatter UI: thin dark outlines instead of shadows; emoji only when they carry meaning.
- Bring back a recurring Kittie (the chubby white cat) between the meme reactions.
- Show 3 still mockups (hook, point, bubble) before animating, per the user's earlier rule for new looks.
