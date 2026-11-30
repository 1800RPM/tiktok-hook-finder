// Scene catalogue for generated photos of the couple (2026-11-10). Each scene is a real kind of
// couple photo, written from about 80 real ones the user pointed to as the standard: three
// screenshots of a Pinterest travel board and the first 24 pins of the board
// de.pinterest.com/cbuban1345/3 (Pinterest shows a login wall after that). The photos themselves
// were only looked at: nothing was downloaded and none is sent to an image model. A scene here is
// a description in words, adapted to this couple (late twenties, Germany, their dog Kira, no
// beachwear, no party drinking).
//
// What real couple photos have in common, and what every prompt built from this file must keep:
//  1. Someone took it. Every scene says who: his or her selfie, one of them photographing the other,
//     a friend or passer-by, a mirror, a phone propped up with the timer.
//  2. The two are busy with each other or with something, not with the lens. In roughly half of
//     the real photos at least one face is hidden or cut off (kiss on the cheek, hood, cap, hair,
//     food, the phone in a mirror selfie, shot from behind, hands only).
//  3. The place or the moment fills the frame; faces are small unless it is a very close, messy selfie.
//  4. Plain phone look: daylight as it is, or direct flash at night with a dark background. Never
//     studio, never cinematic.
//  5. Accidental framing: tilted, heads cut off, too much sky or floor, something in the way.
//  6. Photo-dump habits: two near-identical frames, a black-and-white one, a detail shot without faces.
// Not wired into the app yet; client/story-slides.js still uses the hand-filled photo folder.

export type SceneFaces = 'hidden' | 'small' | 'close';
// Which beat of a post the photo can sit behind (see couple_story.ts): the hook, her waiting and
// struggling, him putting in the work, the two of them close (the aww beat), or anything.
export type SceneFit = 'hook' | 'waiting' | 'effort' | 'aww' | 'any';
export type CoupleScene = { id: string; group: string; by: string; scene: string; faces: SceneFaces; light: string; fits: SceneFit[] };

export const COUPLE_SCENES: CoupleScene[] = [
    // --- selfies, close and messy ---
    { id: 'cheek-kiss-selfie', group: 'selfie', by: 'his selfie, front camera, arm out', scene: 'she kisses his cheek with her eyes closed and one hand on his jaw, he grins with his eyes half shut; her hair blows across half of his face', faces: 'close', light: 'low sun from behind them, faces slightly in shadow', fits: ['hook', 'aww'] },
    { id: 'wide-selfie-old-town', group: 'selfie', by: 'his 0.5x selfie held high, forearm in one corner', scene: 'a narrow old-town lane, the two in the lower third seen from above, she leans her head on his shoulder and looks up at the lens, he looks at her', faces: 'small', light: 'hard midday sun, half the lane in shadow', fits: ['hook', 'any'] },
    { id: 'field-path-selfie', group: 'selfie', by: 'her selfie, front camera, on a walk', scene: 'a gravel path between fields, she in front squinting, he behind her shoulder pulling a face, Kira small on the path behind them looking away', faces: 'close', light: 'late afternoon sun from the side', fits: ['hook', 'any'] },
    { id: 'car-flash-selfie', group: 'selfie', by: 'her selfie from the passenger seat, flash on', scene: 'parked car at night, both belted in, she laughs with her head tipped back, he grins at the lens; windows black', faces: 'close', light: 'direct phone flash, dark around them', fits: ['any', 'aww'] },
    { id: 'viewpoint-selfie', group: 'selfie', by: 'his selfie, arm out, a bit too low', scene: 'a hilltop viewpoint with a wide valley behind them, wind, she holds her hair out of her face with one hand, his forehead is cut off', faces: 'close', light: 'overcast bright', fits: ['hook', 'any'] },
    { id: 'from-above-selfie', group: 'selfie', by: 'his selfie held straight above them, both looking up', scene: 'standing on a cobbled square, she hugs his waist and looks up laughing, a tote bag on her shoulder, their shoes and the paving visible', faces: 'small', light: 'soft evening light', fits: ['hook', 'aww'] },
    { id: 'sunglasses-selfie', group: 'selfie', by: 'her selfie, held low', scene: 'both in sunglasses in front of a castle wall, he looks down at the lens deadpan, she makes a peace sign at the edge of the frame', faces: 'close', light: 'harsh sun, blown-out sky', fits: ['any'] },
    { id: 'scooter-blur-selfie', group: 'selfie', by: 'his selfie while walking fast', scene: 'both pulling faces mid-laugh, the picture is motion-blurred, bikes and a shop front behind them', faces: 'close', light: 'daylight, blurry', fits: ['any'] },
    { id: 'kira-face-selfie', group: 'selfie', by: 'her selfie, lying down, far too close', scene: 'Kira\'s nose and eyes fill the lower half of the frame, her eye and cheek at one edge, his forehead and hair at the top; nobody fits in the picture', faces: 'hidden', light: 'window light on a couch', fits: ['any', 'aww'] },
    { id: 'rain-hoods-selfie', group: 'selfie', by: 'his selfie in the rain', scene: 'forest path in the rain, both with hoods pulled tight so only eyes, noses and grins show, drops on the lens', faces: 'close', light: 'grey wet daylight', fits: ['hook', 'any'] },

    // --- taken by a friend or a passer-by ---
    { id: 'passerby-viewpoint', group: 'taken by someone', by: 'a passer-by a few metres away, slightly crooked', scene: 'a railing above the sea just after sunset, full body, small in the frame, they face each other and laugh, her arms around his waist', faces: 'small', light: 'backlit, they are a little dark', fits: ['aww', 'hook'] },
    { id: 'hug-white-house', group: 'taken by someone', by: 'a friend across the street', scene: 'in front of a plain whitewashed house with shutters, he stands and she hugs him with her face buried in his chest; they take up a third of the height', faces: 'hidden', light: 'flat daylight', fits: ['aww', 'waiting'] },
    { id: 'harbour-cheek-kiss', group: 'taken by someone', by: 'a friend, waist-up, off-centre', scene: 'a harbour wall with boats and a lighthouse behind, she stretches up to kiss his cheek, he looks at the camera with a small smile, hands in his pockets', faces: 'small', light: 'clear evening light', fits: ['aww'] },
    { id: 'mountain-full-body', group: 'taken by someone', by: 'a hiker they asked, from far back', scene: 'a wooden fence at a mountain viewpoint, both in hiking clothes and backpacks, arms around each other, tiny against the peaks', faces: 'small', light: 'bright with clouds', fits: ['any'] },
    { id: 'square-kiss-far', group: 'taken by someone', by: 'a friend from across a square', scene: 'a cobbled old-town square with flower boxes, they kiss in the middle distance, other people walking through the frame', faces: 'hidden', light: 'midday', fits: ['aww'] },
    { id: 'rooftop-embrace', group: 'taken by someone', by: 'a friend, from the side', scene: 'a terrace wall with a city below at dusk, he stands behind her with his chin on her head, both look at the view and not at the camera', faces: 'small', light: 'blue hour, city lights starting', fits: ['aww', 'waiting'] },
    { id: 'lift-hug-night-flash', group: 'taken by someone', by: 'a friend with flash, too close', scene: 'outside at night at a town festival, he has lifted her off the ground in a hug, her face is hidden in his neck, lights and people behind them', faces: 'hidden', light: 'direct flash, dark background', fits: ['aww'] },
    { id: 'couch-from-across', group: 'taken by someone', by: 'a friend from the other side of the living room', scene: 'they lie on the couch under one blanket, she asleep on his chest, he looks at his phone; a coffee table and a lamp in the way', faces: 'small', light: 'warm room light in the evening', fits: ['waiting', 'aww'] },
    { id: 'walk-from-behind', group: 'taken by someone', by: 'a friend walking behind them', scene: 'seen from behind on a city pavement, his arm around her shoulders, her arm around his waist, Kira on the lead beside them', faces: 'hidden', light: 'afternoon, long shadows', fits: ['waiting', 'any'] },
    { id: 'table-candid', group: 'taken by someone', by: 'a friend across the table', scene: 'a small cafe table outside with two coffees and a shared piece of cake, he is mid-sentence, she laughs with her hand in front of her mouth, neither looks at the camera', faces: 'small', light: 'shade under an awning', fits: ['any'] },
    { id: 'christmas-market', group: 'taken by someone', by: 'a friend, flash on', scene: 'a christmas market at night, both in winter jackets and scarves holding mugs, she leans into him laughing, stalls and fairy lights behind', faces: 'small', light: 'flash plus warm stall lights', fits: ['any', 'aww'] },
    { id: 'bw-hug', group: 'taken by someone', by: 'a friend, black and white', scene: 'she hugs him from the side and laughs into his shoulder, he looks down at her; a street behind, slightly out of focus', faces: 'small', light: 'black and white, soft daylight', fits: ['aww'] },

    // --- one of them photographing the other ---
    { id: 'she-photographs-him-desk', group: 'photographing the other', by: 'her, from the doorway, he has not noticed', scene: 'he sits at a tidy desk in the evening seen from the side, typing, a normal ceiling light on, a glass of water next to the keyboard; the door frame cuts into one side of the picture', faces: 'small', light: 'plain room light', fits: ['effort'] },
    { id: 'he-asleep-at-laptop', group: 'photographing the other', by: 'her, standing over the couch', scene: 'he has fallen asleep sitting on the couch with the laptop still open on his knees, head tipped back, Kira asleep against his leg', faces: 'small', light: 'one lamp, late evening', fits: ['effort', 'aww'] },
    { id: 'he-reads-book', group: 'photographing the other', by: 'her, from the other end of the couch, her feet in the frame', scene: 'he reads a paperback with a pencil behind his ear, frowning in concentration, a few books and sticky notes on the couch arm', faces: 'small', light: 'window light on a sunday', fits: ['effort'] },
    { id: 'he-photographs-her-walk', group: 'photographing the other', by: 'him, walking behind her', scene: 'she walks ahead on a field path with Kira, hood up, looking back over her shoulder at him with half a smile', faces: 'small', light: 'grey afternoon', fits: ['waiting', 'any'] },
    { id: 'her-at-window', group: 'photographing the other', by: 'him, from the room', scene: 'she sits on a windowsill with a mug, knees pulled up, looking out; taken from behind and to the side so her face is mostly hidden by her hair', faces: 'hidden', light: 'cold daylight from the window', fits: ['waiting'] },
    { id: 'her-on-phone-couch', group: 'photographing the other', by: 'him, standing', scene: 'she sits cross-legged on a tidy couch looking at her phone, Kira\'s head on her thigh looking up at the camera', faces: 'small', light: 'grey daylight', fits: ['waiting'] },
    { id: 'she-photographs-him-cooking', group: 'photographing the other', by: 'her, from the kitchen table', scene: 'he stands at the stove with his back half turned, tasting from a wooden spoon, a tea towel over his shoulder', faces: 'small', light: 'kitchen light in the evening', fits: ['effort', 'any'] },
    { id: 'him-with-kira-floor', group: 'photographing the other', by: 'her, from above', scene: 'he lies on the living room floor and Kira lies across his chest, he laughs with his eyes closed, one hand in her fur', faces: 'small', light: 'daylight', fits: ['aww', 'any'] },
    { id: 'her-laughing-ice-cream', group: 'photographing the other', by: 'him, close, flash on', scene: 'she bites into an ice cream cone at night with her eyes squeezed shut, a bit of ice cream on her nose, a street behind her', faces: 'close', light: 'direct flash, dark background', fits: ['any'] },

    // --- food and small actions ---
    { id: 'shared-croissant', group: 'action', by: 'her selfie while walking, arm in the frame', scene: 'both bite into the same croissant from opposite sides in front of a bakery, cheeks full, eyes half closed against the sun, his head cut off at the top', faces: 'hidden', light: 'harsh midday sun', fits: ['any', 'aww'] },
    { id: 'shared-ice-cream-flash', group: 'action', by: 'his selfie, flash on, very close', scene: 'both lick the same ice cream cone at night, tongues out, eyes on each other, slightly out of focus', faces: 'close', light: 'direct flash', fits: ['aww', 'any'] },
    { id: 'pizza-box-couch', group: 'action', by: 'the phone propped on the tv shelf, timer', scene: 'both on the couch with one pizza box between them, she holds a slice towards the camera, he is mid-bite, Kira staring at the pizza', faces: 'small', light: 'room light, evening', fits: ['any'] },
    { id: 'cheers-hands', group: 'action', by: 'him, looking down', scene: 'only their two hands clinking takeaway coffee cups, her rings and his watch visible, pavement and their shoes below', faces: 'hidden', light: 'daylight', fits: ['any', 'waiting'] },
    { id: 'board-game-hands', group: 'action', by: 'her, looking down at the floor', scene: 'only hands and knees: the two build something small together on a blanket, pieces and an instruction sheet spread out', faces: 'hidden', light: 'daylight', fits: ['waiting', 'effort'] },
    { id: 'holding-hands-walk', group: 'action', by: 'her, pointing the phone down while walking', scene: 'their joined hands in the middle of the frame, his jacket sleeve and her sleeve, a path and Kira\'s tail ahead', faces: 'hidden', light: 'soft daylight', fits: ['waiting', 'aww', 'any'] },
    { id: 'his-lockscreen', group: 'action', by: 'him, one hand', scene: 'his hand holds his phone in front of his jeans; the lock screen shows a photo of her laughing', faces: 'hidden', light: 'daylight', fits: ['aww'] },
    { id: 'supermarket-trolley', group: 'action', by: 'him, from the front of the trolley', scene: 'she pushes a shopping trolley down an aisle and pulls a face at him, a pack of toilet paper and dog food in the trolley', faces: 'small', light: 'flat supermarket light', fits: ['any'] },

    // --- at home, quiet ---
    { id: 'hoodies-in-bed', group: 'home', by: 'his selfie, lying down', scene: 'both in hoodies with the hoods up lying under a duvet, she has her face pressed into his shoulder so only her hood shows, he looks sleepily at the lens', faces: 'hidden', light: 'grey morning light', fits: ['waiting', 'aww'] },
    { id: 'mirror-selfie-hall', group: 'home', by: 'his mirror selfie in the hallway', scene: 'a tall mirror leaning on the wall, he holds the phone in front of his chin, she stands in front of him leaning back into him and looks at the floor smiling, jackets on, about to go out', faces: 'small', light: 'hallway ceiling light', fits: ['hook', 'any'] },
    { id: 'bw-mirror-hoodies', group: 'home', by: 'her mirror selfie, black and white', scene: 'both in hoodies, the phone covers her face, he hides his face in her neck from behind with his arms around her', faces: 'hidden', light: 'black and white, bathroom light', fits: ['waiting', 'aww'] },
    { id: 'asleep-on-shoulder', group: 'home', by: 'his selfie on the couch', scene: 'she is asleep on his shoulder with her mouth slightly open, he looks at the lens with a tired grin, Kira\'s head pushed into the bottom of the frame', faces: 'close', light: 'tv light, dim but clear', fits: ['aww', 'effort'] },
    { id: 'breakfast-table', group: 'home', by: 'her, across the table', scene: 'a small kitchen table with two plates, bread rolls and coffee, he is still in a sweatshirt with messy hair buttering a roll and looking up at her', faces: 'small', light: 'morning light from the side', fits: ['any'] },
    { id: 'balcony-evening', group: 'home', by: 'the phone on the balcony table, timer', scene: 'both on a small balcony wrapped in one blanket with mugs, looking at each other; the table edge and a plant in the foreground', faces: 'small', light: 'dusk', fits: ['aww', 'waiting'] },
    { id: 'kira-between-them', group: 'home', by: 'her selfie in bed', scene: 'Kira has pushed herself between them on the bed, he pretends to be asleep with an arm over the dog, she looks at the lens with raised eyebrows', faces: 'close', light: 'morning light', fits: ['any', 'aww'] },

    // --- photo-dump extras ---
    { id: 'two-frames-bridge', group: 'photo dump', by: 'a friend, two almost identical shots stacked', scene: 'on a stone bridge: in the first frame he kisses her cheek and she looks at the camera, in the second she laughs and looks away; same framing', faces: 'small', light: 'evening', fits: ['aww'] },
    { id: 'torso-crop-street', group: 'photo dump', by: 'a friend, cropped at the shoulders', scene: 'no heads in the frame: he stands behind her with his arms around her waist, her hands on his, an ordinary street behind', faces: 'hidden', light: 'daylight', fits: ['aww', 'waiting'] },
    { id: 'arm-around-crop', group: 'photo dump', by: 'her, very close, flash', scene: 'only his forearm around her shoulder and a bit of her hair and jacket, night, nothing else in focus', faces: 'hidden', light: 'direct flash', fits: ['waiting', 'aww'] },
    { id: 'shadows-on-path', group: 'photo dump', by: 'him, pointing the phone at the ground', scene: 'their two long shadows holding hands on a field path, Kira\'s shadow next to them', faces: 'hidden', light: 'low evening sun', fits: ['waiting', 'any'] },
];

// The look every scene shares. Written after six rounds of test images and the user's verdicts on
// them: close perfect faces read as AI, mess and blur made them look like slobs, a third-person
// view nobody could have taken stands out, and soft pictures are not wanted either.
export const COUPLE_LOOK = `Photorealistic, an ordinary photo from a real couple's camera roll that was later posted, not a generated portrait and not a photoshoot.
- Sharp and in focus like a current flagship phone: crisp edges on buildings, clothing and hair, clean detail when zoomed in.
- Plain phone processing: daylight as it is, standard HDR, or direct flash with a dark background at night. No golden glow, no colour grading.
- Skin natural for the distance: no exaggerated pores or freckles, no glossy lips, no beauty lighting.
- Framing a person gets by accident: a bit tilted, something cut off, too much sky or floor.
- They look good: well groomed, nice everyday outfits (a good jacket, knitwear, well-fitting jeans), light that is kind to faces. Their home is tidy and cosy.
Avoid: model poses, both smiling into the lens, symmetrical framing, cinematic or studio light, portrait-mode blur, mess and clutter, grain, blur, washed-out colours, meaningful props. No text, no watermark. Vertical 9:16.`;

// Who they are, for the image model, next to the reference photos. Only what is visible; the
// builds are spelled out because without them the models invent a gym body for him. Until 2026-11-10 this
// also said "do not make them more attractive"; the user's verdict on those pictures: "wir sehen nicht gut
// genug aus". Now: the same two people, on a good day.
export const COUPLE_LIKENESS = `THE TWO PEOPLE. They are real and this must be unmistakably them; likeness matters more than anything else in this picture.
HIM: tall, clearly taller than her, slim to average build with narrow shoulders, not muscular. Long oval face, short dark-blond hair with short sides, short trimmed beard and moustache, straight eyebrows.
HER: shorter than him, soft rounded face with full cheeks, a small ring in the left nostril, grey-green eyes, long straight light-brown hair to the middle of her back.
KIRA, their dog: a medium-sized reddish golden retriever mix with a white chest. She is in the picture ONLY if the scene names her; otherwise there is no dog at all. (Without this line both models put her into every picture: random test of 2026-11-10.)
The person who took the photo is never visible in it, except for the arm of a selfie.
Copy faces, hair, heights and builds from the reference photos: it must be the same two people, recognisable to their friends.
Show them at their best, the way they look in a photo they would choose to post: rested, fresh skin, hair done the way they wear it in the references, relaxed real smiles, clothes that fit well and suit them. Flattering in the way a good photo of a real person is flattering (good light on the face, camera at eye level or slightly above, never from below, no double chins from a bad angle), never by changing who they are: do not swap in other faces or model bodies.`;

export function scenePrompt(scene: CoupleScene): string {
    const faces = scene.faces === 'hidden' ? 'At least one face is hidden or out of the frame, as described.' : scene.faces === 'small' ? 'Faces are small in the frame: no face larger than about a sixth of the image height.' : 'A close selfie held at eye level or slightly above: faces fill much of the frame and both look good in it.';
    return `Who took it: ${scene.by}.\nScene: ${scene.scene}.\nLight: ${scene.light}.\n${faces}\n\n${COUPLE_LIKENESS}\n\n${COUPLE_LOOK}`;
}
