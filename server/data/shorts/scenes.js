// The Shorts scene library: every shot the Shorts tab can use, drawn with the shorts-animator kit
// (~/.claude/skills/shorts-animator/references/kit.md). Copied into each render folder as scenes.js.
// SCENE_INFO is the catalogue Claude picks from; keep it in step with SCENES when adding a shot.
// Cast: "child" (yellow raincoat, little her), "her" (grown up, rose top, long hair),
// "them" (her person, teal sweater). Palette runs storm indigo -> lamp gold -> dawn peach.
// Figures stand above ~0.76 so the captions at 0.8 never cover a head.
const C = {
  ink: "#2f3a57", storm: "#45507a", slate: "#6a7596", mist: "#9fadc6", rain: "#c6d2e4",
  coat: "#e9b949", skin: "#f1d2b8", hair: "#5a3b2a", hair2: "#3b2c26",
  her: "#e7a29a", them: "#3f7480",
  peach: "#f7cfad", gold: "#f3b45f", rose: "#e7a29a", cream: "#fbe9cf",
  sage: "#8ea77a", moss: "#5f7d55", dusk: "#7d6b8f",
};

const child = (k, o) => k.person({ hair: "short", hairColor: C.hair, skin: C.skin, top: C.coat, bottom: "#3c4a6a", shoes: "#2a2a35", ...o });
const her = (k, o) => k.person({ hair: "long", hairColor: C.hair, skin: C.skin, top: C.her, bottom: "#5b5470", shoes: "#2a2a35", ...o });
const them = (k, o) => k.person({ hair: "short", hairColor: C.hair2, skin: C.skin, top: C.them, bottom: "#3a3f55", shoes: "#2a2a35", build: 1.1, ...o });

function stormSky(k, light = 0) {
  k.sky({ stops: [k.mix(C.ink, C.dusk, light), k.mix(C.storm, C.rose, light), k.mix(C.slate, C.peach, light)] });
}

function bolt(k, x, y0, y1, a) {
  if (a <= 0) return;
  const g = k.g;
  g.save();
  g.strokeStyle = k.alpha("#fff8e6", a);
  g.lineWidth = 7 * k.u;
  g.beginPath();
  let px = k.X(x), py = k.Y(y0);
  g.moveTo(px, py);
  for (let i = 1; i <= 6; i++) {
    px += (k.r() - 0.5) * 90 * k.u;
    py = k.Y(y0 + ((y1 - y0) * i) / 6);
    g.lineTo(px, py);
  }
  g.stroke();
  g.restore();
}

const flashOn = (k, phase = 0) => (Math.floor(k.t * 2) % 3 === phase);

// a dark room: back wall, floor, skirting line
function room(k, wall, floor, y = 0.72) {
  k.block({ x0: 0, y0: 0, x1: 1, y1: y, color: wall });
  k.block({ x0: 0, y0: y, x1: 1, y1: 1, color: floor });
  k.block({ x0: 0, y0: y - 0.006, x1: 1, y1: y, color: k.mix(wall, "#000000", 0.25) });
}

function windowFrame(k, x0, y0, x1, y1, glass, frame = "#3a3346") {
  k.block({ x0, y0, x1, y1, color: glass });
  k.block({ x0: (x0 + x1) / 2 - 0.004, y0, x1: (x0 + x1) / 2 + 0.004, y1, color: frame });
  k.block({ x0, y0: (y0 + y1) / 2 - 0.003, x1, y1: (y0 + y1) / 2 + 0.003, color: frame });
  k.block({ x0: x0 - 0.01, y0: y1, x1: x1 + 0.01, y1: y1 + 0.012, color: frame });
}

// rain running down glass, clipped to the window
function glassRain(k, x0, y0, x1, y1, n = 160) {
  const g = k.g;
  g.save();
  g.beginPath(); g.rect(k.X(x0), k.Y(y0), k.X(x1) - k.X(x0), k.Y(y1) - k.Y(y0)); g.clip();
  k.rain({ n, a: 0.85, slant: 0.05, length: 90 });
  g.restore();
}

function tableLamp(k, x, y, s = 1) {
  k.glow({ x, y: y - 0.09 * s, r: 0.35 * s, color: C.gold, a: 0.45 });
  k.block({ x0: x - 0.004 * s, y0: y - 0.08 * s, x1: x + 0.004 * s, y1: y, color: "#4a3a32" });
  k.shape({ pts: [[x - 0.05 * s, y - 0.08 * s], [x + 0.05 * s, y - 0.08 * s], [x + 0.03 * s, y - 0.14 * s], [x - 0.03 * s, y - 0.14 * s]], color: "#f6d39a" });
  k.block({ x0: x - 0.03 * s, y0: y - 0.006, x1: x + 0.03 * s, y1: y, color: "#4a3a32" });
}

function bench(k, x, y, w, color = "#5b4636") {
  k.block({ x0: x - w / 2, y0: y - 0.012, x1: x + w / 2, y1: y, color });
  k.block({ x0: x - w / 2, y0: y - 0.06, x1: x + w / 2, y1: y - 0.05, color });
  k.block({ x0: x - w / 2 + 0.02, y0: y, x1: x - w / 2 + 0.03, y1: y + 0.04, color });
  k.block({ x0: x + w / 2 - 0.03, y0: y, x1: x + w / 2 - 0.02, y1: y + 0.04, color });
}

function waves(k, y, color, n, amp) {
  const g = k.g;
  for (let i = 0; i < n; i++) {
    const yy = k.Y(y + i * 0.035);
    g.fillStyle = k.alpha(color, 0.5 + i * 0.08);
    g.beginPath();
    g.moveTo(0, k.H);
    for (let x = 0; x <= k.W; x += 20 * k.u) {
      g.lineTo(x, yy + Math.sin(x / (120 * k.u) + k.t * 1.6 + i) * amp * k.u);
    }
    g.lineTo(k.W, k.H);
    g.fill();
  }
}

// a phone lying on a table in perspective; lit 0 = dark screen, 1 = message glowing
function phone(k, x, y, s, lit) {
  // portrait phone lying flat, foreshortened: narrower at the far (top) edge
  const g = k.g, top = 0.042 * s, bottom = 0.056 * s, h = 0.06 * s;
  const pts = [[x - top, y - h], [x + top, y - h], [x + bottom, y + h], [x - bottom, y + h]];
  k.shape({ pts: [[pts[0][0], pts[0][1] + 0.012], [pts[1][0], pts[1][1] + 0.012], [pts[2][0], pts[2][1] + 0.012], [pts[3][0], pts[3][1] + 0.012]], color: "rgba(0,0,0,0.25)" });
  k.shape({ pts, color: "#1d1c26" });
  const inset = pts.map(([px, py]) => [x + (px - x) * 0.88, y + (py - y) * 0.75]);
  k.shape({ pts: inset, color: k.mix("#262838", "#fff2d8", lit) });
  if (lit > 0) {
    k.glow({ x, y, r: 0.3 * s, color: "#fff2d8", a: 0.45 * lit });
    g.save();
    g.fillStyle = k.alpha("#c98b7d", lit);
    g.beginPath(); g.roundRect(k.X(x - 0.035 * s), k.Y(y - 0.035 * s), k.X(0.07 * s) - k.X(0), k.Y(0.022 * s) - k.Y(0), 8 * k.u); g.fill();
    g.restore();
  }
}

function mug(k, x, y, color, s = 1) {
  k.block({ x0: x - 0.025 * s, y0: y - 0.05 * s, x1: x + 0.025 * s, y1: y, color });
  k.g.save();
  k.g.strokeStyle = color; k.g.lineWidth = 7 * s * k.u;
  k.g.beginPath(); k.g.arc(k.X(x + 0.03 * s), k.Y(y - 0.025 * s), 14 * s * k.u, -Math.PI / 2, Math.PI / 2); k.g.stroke();
  k.g.restore();
}

function line(k, x0, y0, x1, y1, color, width) {
  const g = k.g;
  g.save();
  g.strokeStyle = color; g.lineWidth = width * k.u; g.lineCap = "round";
  g.beginPath(); g.moveTo(k.X(x0), k.Y(y0)); g.lineTo(k.X(x1), k.Y(y1)); g.stroke();
  g.restore();
}

// two backs on a bench in a park, shared by the four seasons
function benchScene(k, { sky, ground, far, tree, leaves, snow, sun }) {
  k.sky({ stops: sky });
  if (sun) k.sun({ x: 0.7, y: 0.3, r: 60, color: C.cream, glow: C.gold, glowSize: 5, glowAlpha: 0.35 });
  k.ridge({ y: 0.5, amp: 0.02, freq: 2, color: far, shape: "bush" });
  k.ground({ y: 0.54, color: ground, far, flowers: snow ? 0 : 40 });
  k.tree({ x: 0.78, y: 0.6, h: 0.42, kind: tree.kind, crown: tree.crown });
  if (leaves) k.motes({ n: 40, y0: 0.2, y1: 0.8, color: leaves });
  bench(k, 0.45, 0.68, 0.36);
  her(k, { x: 0.38, y: 0.69, h: 0.2, pose: "sit", facing: "back" });
  them(k, { x: 0.52, y: 0.69, h: 0.21, pose: "sit", facing: "back" });
  if (snow) k.motes({ n: 160, y0: 0, y1: 1, color: "#ffffff" });
}

window.SCENE_INFO = {
  // storm: childhood, too much, being called too much
  "wide-child-field": { mood: "storm", who: "child", shows: "tiny child alone in a huge field, storm building on the horizon" },
  "child-wind": { mood: "storm", who: "child", shows: "close on the child's back, wind and seeds blowing" },
  "house-lightning": { mood: "storm", who: "nobody", shows: "a house at night, lightning above it" },
  "window-dinner": { mood: "storm", who: "child", shows: "family dinner through a lit window, rain outside, the child small between two adults" },
  "clouds-rolling": { mood: "storm", who: "nobody", shows: "storm clouds rolling in over rooftops" },
  "rain-child": { mood: "storm", who: "child", shows: "the child standing alone in heavy rain" },
  "puddle": { mood: "storm", who: "child", shows: "the child standing in a wide puddle, rain rings around her" },
  "rain-street": { mood: "storm", who: "child", shows: "wet city street at night, the child walking away under lamps" },
  "tiny-valley": { mood: "storm", who: "child", shows: "a tiny hunched figure in a huge grey valley (making yourself small)" },
  "sea-storm": { mood: "storm", who: "nobody", shows: "a rough sea, big waves, lightning, rain (feelings that won't calm down)" },
  "back-seat": { mood: "storm", who: "child", shows: "the child in a car's back seat at night, looking out a rainy window, streetlights sliding past" },
  "stairs-listening": { mood: "storm", who: "child", shows: "the child sitting on the stairs in the dark, two adults arguing in a lit doorway below" },
  // night: adult her, pushing away, waiting to be left, being stayed with
  "night-apart": { mood: "night", who: "her+them", shows: "rainy street at night, her walking off, them standing under a lamp" },
  "her-back-rain": { mood: "night", who: "her", shows: "close on her back in the rain" },
  "storm-window": { mood: "night", who: "her+them", shows: "dark room, rain on the window, the two of them as silhouettes far apart" },
  "empty-street": { mood: "night", who: "nobody", shows: "an empty wet street, one lamp, nobody there" },
  "old-goodbyes": { mood: "night", who: "her", shows: "her watching people walk away into fog (everyone who left)" },
  "door-ajar": { mood: "night", who: "her", shows: "her curled on the floor, a door open a crack with warm hall light" },
  "floor-together": { mood: "night", who: "her+them", shows: "them sitting down on the floor next to her, a lamp in the room" },
  "lamp-window": { mood: "night", who: "her+them", shows: "two backs on the floor facing a rainy window, lamp beside them" },
  "just-stayed": { mood: "night", who: "her+them", shows: "wide dark room, a small island of lamp light, the two together in it" },
  "phone-dark": { mood: "night", who: "nobody", shows: "close on a phone lying face up on a table at night, screen dark, a cold mug beside it (waiting for a reply)" },
  "phone-glow": { mood: "night", who: "her", shows: "her sitting alone in a dark room, lit only by the phone in her hands, rain on the window" },
  "kitchen-table": { mood: "night", who: "her+them", shows: "the two sitting across a kitchen table under one hanging lamp, mugs between them, a little too far apart" },
  "porch-light": { mood: "night", who: "nobody", shows: "a dark house at night with only the porch light left on, moths around it, stars above" },
  "stars-roof": { mood: "night", who: "her+them", shows: "the two sitting close on a rooftop under a sky full of stars and a moon (calm, safe night)" },
  // dawn: the turn, relief, being understood
  "clouds-part": { mood: "dawn", who: "nobody", shows: "storm clouds parting, first sun rays breaking through" },
  "first-light": { mood: "dawn", who: "child", shows: "first light over a wet field, the child reaching up toward the sun" },
  "house-dawn": { mood: "dawn", who: "nobody", shows: "the childhood house at dawn, warm windows, a tree" },
  "morning-window": { mood: "dawn", who: "her+them", shows: "sunrise through a window, the two of them still there in the morning" },
  "sunrise-hill": { mood: "dawn", who: "her", shows: "grown-up her on a hill, arms open to a full sunrise" },
  "together-sunrise": { mood: "dawn", who: "her+child", shows: "grown-up her sitting next to her little self, watching the sun rise" },
  "hill-sunrise": { mood: "dawn", who: "her+them", shows: "the two of them standing close on a hill against a big sunrise" },
  "phone-lights-up": { mood: "dawn", who: "nobody", shows: "the same phone on the table in morning light, screen lighting up with a message, a small heart" },
  "letter-desk": { mood: "dawn", who: "her", shows: "her at a desk by a sunrise window, writing a letter (to her younger self, to someone)" },
  "swing-child": { mood: "dawn", who: "child", shows: "the child swinging high on a swing in golden light, happy" },
  // day: time passing, years of being loved
  "bench-spring": { mood: "day", who: "her+them", shows: "the two on a park bench, pink blossom tree (spring)" },
  "bench-summer": { mood: "day", who: "her+them", shows: "the same bench in summer sun, green tree" },
  "bench-autumn": { mood: "day", who: "her+them", shows: "the same bench in autumn, orange leaves falling" },
  "bench-snow": { mood: "day", who: "her+them", shows: "the same bench in winter, snow falling, bare tree" },
  "beach-walk": { mood: "day", who: "her+them", shows: "the two walking side by side along a calm sunny beach, small waves" },
};

window.SCENES = {
  "wide-child-field": (k) => {
    stormSky(k, 0.15);
    k.clouds({ y: 0.18, band: 0.16, n: 7, size: 1.6, color: C.slate, shade: C.ink, drift: 0.01 });
    k.ridge({ y: 0.56, amp: 0.025, freq: 3, color: C.storm, shape: "soft" });
    k.ground({ y: 0.6, color: C.moss, far: C.sage, stripes: 0, flowers: 40 });
    k.haze({ y: 0.56, h: 0.08, color: C.mist, a: 0.35 });
    child(k, { x: 0.5, y: 0.7, h: 0.08, pose: "stand", facing: "back" });
  },
  "child-wind": (k) => {
    stormSky(k, 0.05);
    k.clouds({ y: 0.2, band: 0.2, n: 5, size: 2.4, color: C.slate, shade: C.ink, drift: 0.03 });
    k.ground({ y: 0.72, color: C.moss, far: C.sage, flowers: 30 });
    k.motes({ n: 40, y0: 0.3, y1: 0.7, color: C.rain });
    child(k, { x: 0.5, y: 0.98, h: 0.5, pose: "stand", facing: "back" });
  },
  "house-lightning": (k) => {
    k.sky({ stops: [C.ink, C.storm, "#3b4566"] });
    const flash = flashOn(k) ? 1 : 0.15;
    k.glow({ x: 0.55, y: 0.18, r: 0.5, color: "#e8ecff", a: 0.35 * flash });
    bolt(k, 0.58, 0.05, 0.42, 0.9 * flash);
    k.ridge({ y: 0.68, amp: 0.02, freq: 2, color: "#2c3450", shape: "soft" });
    k.house({ x: 0.45, y: 0.72, w: 0.38, h: 0.26, wall: "#4a4d68", roof: "#2a2c40", window: C.gold, lit: true });
    k.ground({ y: 0.72, color: "#2f3a4a", far: "#3a4558" });
  },
  "window-dinner": (k) => {
    k.sky({ stops: ["#3d3f5c", "#4b4b66"] });
    k.block({ x0: 0, y0: 0, x1: 1, y1: 1, color: "#56506a" });
    windowFrame(k, 0.22, 0.26, 0.78, 0.6, C.gold);
    k.glow({ x: 0.5, y: 0.43, r: 0.32, color: C.gold, a: 0.35 });
    k.person({ x: 0.33, y: 0.6, h: 0.2, pose: "sit", silhouette: "#5b3f3a" });
    k.person({ x: 0.67, y: 0.6, h: 0.2, pose: "sit", silhouette: "#5b3f3a", flip: true });
    child(k, { x: 0.5, y: 0.555, h: 0.13, pose: "sit", silhouette: "#6b4c3f" });
    k.block({ x0: 0.22, y0: 0.555, x1: 0.78, y1: 0.6, color: "#7a5a46" });
    k.rain({ n: 300, a: 0.7, slant: 0.1, length: 100 });
  },
  "clouds-rolling": (k) => {
    stormSky(k, 0.1);
    k.clouds({ y: 0.12, band: 0.3, n: 9, size: 2.2, color: C.slate, shade: C.ink, drift: 0.06 });
    k.city({ y: 0.82, h: 0.18, color: "#363c55", lit: true, litColor: C.gold, density: 0.35, n: 9 });
    k.haze({ y: 0.6, h: 0.15, color: C.mist, a: 0.25 });
  },
  "rain-child": (k) => {
    k.sky({ stops: ["#4d5875", C.slate, "#7f8aa6"] });
    k.ground({ y: 0.7, color: "#4f5d6e", far: "#66748a" });
    k.rain({ n: 520, a: 0.9, slant: 0.15, length: 110 });
    child(k, { x: 0.5, y: 0.86, h: 0.32, pose: "stand", facing: "front", hair: "hood" });
    k.rain({ n: 140, a: 0.9, slant: 0.15, length: 140, seed: 3 });
  },
  "puddle": (k) => {
    k.sky({ stops: ["#4a5574", "#66718f"] });
    k.ground({ y: 0.42, color: "#55627a", far: "#6b7690" });
    k.water({ y0: 0.48, y1: 0.95, color: "#7d8ba6", deep: "#3f4a66", glint: C.rain, glints: 30 });
    const g = k.g;
    for (let i = 0; i < 9; i++) {
      const x = k.X(0.15 + k.r() * 0.7), y = k.Y(0.55 + k.r() * 0.35);
      const r = ((k.t * 120 + i * 60) % 260) * k.u;
      g.strokeStyle = k.alpha("#e6edf7", 0.85 * (1 - r / (260 * k.u)));
      g.lineWidth = 6 * k.u;
      g.beginPath(); g.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); g.stroke();
    }
    child(k, { x: 0.5, y: 0.66, h: 0.3, pose: "hold", facing: "front", hair: "hood" });
    k.rain({ n: 420, a: 0.85, slant: 0.1, length: 110 });
  },
  "rain-street": (k) => {
    k.sky({ stops: ["#3b4463", "#56607e"] });
    k.city({ y: 0.6, h: 0.3, color: "#3f4762", lit: true, litColor: C.gold, density: 0.25 });
    k.path({ x: 0.5, y: 0.6, near: 0.9, far: 0.05, color: "#5b6680" });
    k.lamp({ x: 0.2, y: 0.8, h: 0.35, light: C.gold });
    k.lamp({ x: 0.8, y: 0.75, h: 0.3, light: C.gold });
    k.rain({ n: 460, a: 0.85, slant: 0.2, length: 110 });
    child(k, { x: 0.5, y: 0.72, h: 0.12, pose: "walk", facing: "back", hair: "hood", dx: -0.01 });
  },
  "tiny-valley": (k) => {
    stormSky(k, 0.2);
    k.ridge({ y: 0.36, amp: 0.1, freq: 2, color: "#5c6688", shape: "peaks" });
    k.ridge({ y: 0.5, amp: 0.06, freq: 3, color: "#4a5574", shape: "soft" });
    k.haze({ y: 0.45, h: 0.12, color: C.mist, a: 0.4 });
    k.ground({ y: 0.62, color: "#56685a", far: "#6f7f70" });
    child(k, { x: 0.47, y: 0.74, h: 0.05, pose: "sit", hair: "hood" });
  },
  "sea-storm": (k) => {
    k.sky({ stops: [C.ink, C.storm, C.slate] });
    k.clouds({ y: 0.1, band: 0.25, n: 8, size: 2.4, color: "#535d80", shade: C.ink, drift: 0.05 });
    bolt(k, 0.25, 0.08, 0.45, flashOn(k, 1) ? 0.9 : 0);
    k.block({ x0: 0, y0: 0.48, x1: 1, y1: 1, color: "#2b3350" });
    waves(k, 0.48, "#7d8db3", 7, 55);
    k.rain({ n: 380, a: 0.8, slant: 0.35, length: 110 });
  },

  "night-apart": (k) => {
    k.sky({ stops: [C.ink, C.storm, "#56607e"] });
    k.city({ y: 0.62, h: 0.3, color: "#3f4762", lit: true, litColor: C.gold, density: 0.25 });
    k.ground({ y: 0.62, color: "#4a5570", far: "#5b6680" });
    k.lamp({ x: 0.72, y: 0.76, h: 0.4, light: C.gold });
    them(k, { x: 0.66, y: 0.76, h: 0.24, pose: "stand", facing: "front" });
    her(k, { x: 0.28, y: 0.73, h: 0.2, pose: "walk", facing: "back", dx: -0.03 });
    k.rain({ n: 420, a: 0.8, slant: 0.15, length: 110 });
  },
  "her-back-rain": (k) => {
    k.sky({ stops: ["#3b4463", C.slate] });
    k.glow({ x: 0.75, y: 0.3, r: 0.4, color: C.gold, a: 0.18 });
    her(k, { x: 0.5, y: 1.05, h: 0.6, pose: "stand", facing: "back" });
    k.rain({ n: 480, a: 0.85, slant: 0.12, length: 120 });
  },
  "storm-window": (k) => {
    room(k, "#3e3c55", "#2e2c40");
    windowFrame(k, 0.3, 0.18, 0.7, 0.52, "#56628a");
    glassRain(k, 0.3, 0.18, 0.7, 0.52);
    k.glow({ x: 0.5, y: 0.35, r: 0.3, color: "#e8ecff", a: flashOn(k) ? 0.35 : 0 });
    her(k, { x: 0.18, y: 0.76, h: 0.3, pose: "stand", silhouette: "#24222f" });
    them(k, { x: 0.84, y: 0.76, h: 0.32, pose: "stand", silhouette: "#24222f" });
  },
  "empty-street": (k) => {
    k.sky({ stops: [C.ink, "#4b5574"] });
    k.city({ y: 0.6, h: 0.32, color: "#363c55", lit: true, litColor: C.gold, density: 0.15 });
    k.path({ x: 0.5, y: 0.6, near: 0.95, far: 0.04, color: "#56607a" });
    k.lamp({ x: 0.25, y: 0.82, h: 0.38, light: C.gold });
    k.rain({ n: 380, a: 0.75, slant: 0.18, length: 110 });
  },
  "old-goodbyes": (k) => {
    k.sky({ stops: ["#5b6585", C.mist] });
    k.ground({ y: 0.6, color: "#6c7891", far: "#8a95ad" });
    k.haze({ y: 0.5, h: 0.25, color: C.mist, a: 0.5 });
    [[0.3, 0.7, 0.1], [0.55, 0.66, 0.07], [0.72, 0.64, 0.05]].forEach(([x, y, h], i) =>
      k.person({ x, y, h, pose: "walk", facing: "back", silhouette: k.mix("#3a3f55", C.mist, i * 0.3), dx: 0.01 }));
    her(k, { x: 0.5, y: 0.98, h: 0.3, pose: "stand", facing: "back" });
  },
  "door-ajar": (k) => {
    room(k, "#3a3850", "#2b2a3b", 0.66);
    k.block({ x0: 0.55, y0: 0.14, x1: 0.85, y1: 0.66, color: "#2a2838" });
    k.block({ x0: 0.55, y0: 0.14, x1: 0.6, y1: 0.66, color: C.gold });
    k.shape({ pts: [[0.55, 0.66], [0.6, 0.66], [0.42, 1], [0.2, 1]], color: k.alpha(C.gold, 0.35) });
    her(k, { x: 0.25, y: 0.72, h: 0.22, pose: "sit", facing: "front" });
  },
  "floor-together": (k) => {
    room(k, "#45425c", "#34324a", 0.6);
    tableLamp(k, 0.8, 0.62, 1.2);
    her(k, { x: 0.36, y: 0.73, h: 0.24, pose: "sit", facing: "front" });
    them(k, { x: 0.6, y: 0.73, h: 0.26, pose: "sit", facing: "front", dx: -0.02 });
  },
  "lamp-window": (k) => {
    room(k, "#4a4660", "#383449", 0.68);
    windowFrame(k, 0.15, 0.14, 0.85, 0.56, "#5d6890");
    glassRain(k, 0.15, 0.14, 0.85, 0.56, 200);
    tableLamp(k, 0.15, 0.78, 1.1);
    her(k, { x: 0.42, y: 0.84, h: 0.32, pose: "sit", facing: "back" });
    them(k, { x: 0.62, y: 0.84, h: 0.34, pose: "sit", facing: "back" });
  },
  "just-stayed": (k) => {
    room(k, "#2f2d42", "#25233a", 0.7);
    k.glow({ x: 0.5, y: 0.72, r: 0.45, color: C.gold, a: 0.4 });
    tableLamp(k, 0.68, 0.76, 0.8);
    her(k, { x: 0.46, y: 0.74, h: 0.13, pose: "sit", facing: "front" });
    them(k, { x: 0.55, y: 0.74, h: 0.14, pose: "sit", facing: "front" });
  },

  "clouds-part": (k) => {
    stormSky(k, 0.5 + 0.3 * k.p);
    k.sun({ x: 0.5, y: 0.34, r: 70, color: C.cream, glow: C.gold, glowSize: 6, glowAlpha: 0.4 * k.p + 0.2 });
    k.rays({ x: 0.5, y: 0.34, angle: 90, spread: 70, n: 7, a: 0.25 + 0.2 * k.p, width: 0.05 });
    k.clouds({ y: 0.2, band: 0.12, n: 4, size: 2.2, color: C.slate, shade: C.dusk, drift: 0.05 });
    k.ridge({ y: 0.7, amp: 0.03, freq: 3, color: "#6b6a86", shape: "soft" });
  },
  "first-light": (k) => {
    k.sky({ stops: [C.dusk, C.rose, C.peach] });
    k.sun({ x: 0.72, y: 0.5, r: 50, color: C.cream, glow: C.gold, glowSize: 7, glowAlpha: 0.45 });
    k.ridge({ y: 0.56, amp: 0.02, freq: 3, color: "#8a7a96", shape: "soft" });
    k.ground({ y: 0.6, color: C.sage, far: "#b5b58c", flowers: 70 });
    k.motes({ n: 30, y0: 0.4, y1: 0.7, color: C.cream });
    child(k, { x: 0.4, y: 0.88, h: 0.3, pose: "reach", facing: "back", rim: C.gold });
  },
  "house-dawn": (k) => {
    k.sky({ stops: ["#9a88a8", C.rose, C.peach] });
    k.sun({ x: 0.2, y: 0.62, r: 44, color: C.cream, glow: C.gold, glowSize: 6, glowAlpha: 0.35 });
    k.ridge({ y: 0.68, amp: 0.02, freq: 2, color: "#8c7f96", shape: "soft" });
    k.house({ x: 0.55, y: 0.72, w: 0.38, h: 0.26, wall: "#c9a99c", roof: "#7e6276", window: C.gold, lit: true });
    k.ground({ y: 0.72, color: C.sage, far: "#a9ad86", flowers: 30 });
    k.tree({ x: 0.15, y: 0.74, h: 0.2, kind: "round", crown: "#7f9a74" });
  },
  "morning-window": (k) => {
    room(k, "#d9b8a6", "#b89384", 0.72);
    windowFrame(k, 0.2, 0.14, 0.8, 0.5, C.peach, "#9a7468");
    k.sun({ x: 0.5, y: 0.42, r: 50, color: "#fff2d8", glow: C.gold, glowSize: 6, glowAlpha: 0.5 });
    k.rays({ x: 0.5, y: 0.42, angle: 100, spread: 50, n: 6, a: 0.18, width: 0.05 });
    her(k, { x: 0.38, y: 0.8, h: 0.28, pose: "sit", facing: "back" });
    them(k, { x: 0.6, y: 0.8, h: 0.3, pose: "hold", facing: "back" });
  },
  "sunrise-hill": (k) => {
    k.sky({ stops: ["#e9a99a", C.peach, C.cream] });
    k.sun({ x: 0.5, y: 0.5, r: 120, color: "#fff2d8", glow: C.gold, glowSize: 5, glowAlpha: 0.55 });
    k.rays({ x: 0.5, y: 0.5, angle: -90, spread: 160, n: 9, a: 0.15, width: 0.04 });
    k.ridge({ y: 0.6, amp: 0.06, freq: 1, color: "#b0907e", shape: "soft" });
    k.ground({ y: 0.66, color: "#9aa676", far: "#c2b386" });
    her(k, { x: 0.5, y: 0.62, h: 0.14, pose: "open", facing: "back", silhouette: "#6e4f4f" });
  },
  "together-sunrise": (k) => {
    k.sky({ stops: ["#f0b9a2", C.peach, "#fde6c4"] });
    k.sun({ x: 0.5, y: 0.52, r: 90, color: "#fff4dc", glow: C.gold, glowSize: 6, glowAlpha: 0.5 });
    k.clouds({ y: 0.25, band: 0.1, n: 4, size: 1.4, color: "#f9dcc6", shade: C.rose, drift: 0.01 });
    k.ridge({ y: 0.6, amp: 0.02, freq: 2, color: "#c4a08e", shape: "soft" });
    k.ground({ y: 0.64, color: "#a4ad7c", far: "#cdbb8c", flowers: 50 });
    her(k, { x: 0.43, y: 0.72, h: 0.2, pose: "sit", facing: "back" });
    child(k, { x: 0.56, y: 0.72, h: 0.12, pose: "sit", facing: "back" });
    k.motes({ n: 20, y0: 0.4, y1: 0.66, color: "#fff2d8" });
  },
  "hill-sunrise": (k) => {
    k.sky({ stops: ["#f0b9a2", C.peach, "#fde6c4"] });
    k.sun({ x: 0.5, y: 0.5, r: 110, color: "#fff4dc", glow: C.gold, glowSize: 6, glowAlpha: 0.55 });
    k.rays({ x: 0.5, y: 0.5, angle: -90, spread: 160, n: 9, a: 0.14, width: 0.04 });
    k.ridge({ y: 0.6, amp: 0.05, freq: 1, color: "#c4a08e", shape: "soft" });
    k.ground({ y: 0.66, color: "#a4ad7c", far: "#cdbb8c", flowers: 50 });
    her(k, { x: 0.45, y: 0.64, h: 0.15, pose: "stand", facing: "back" });
    them(k, { x: 0.54, y: 0.64, h: 0.16, pose: "stand", facing: "back" });
    k.motes({ n: 20, y0: 0.4, y1: 0.66, color: "#fff2d8" });
  },

  "bench-spring": (k) => benchScene(k, { sky: ["#b9cbe0", "#e8d9e6"], ground: "#8fb07a", far: "#a9c08e", tree: { kind: "round", crown: "#efb8c6" }, leaves: "#f6cfda" }),
  "bench-summer": (k) => benchScene(k, { sky: ["#8fb6d9", "#f2e2c0"], ground: "#7ea55e", far: "#97b26c", tree: { kind: "round", crown: "#5f8a4a" }, sun: true }),
  "bench-autumn": (k) => benchScene(k, { sky: ["#c9a9a0", "#f1d0a6"], ground: "#a89060", far: "#b58f5c", tree: { kind: "autumn", crown: "#d77f3c" }, leaves: "#e09a4c" }),
  "bench-snow": (k) => benchScene(k, { sky: ["#6f7898", "#a9aec6"], ground: "#b9c0d2", far: "#9aa3bb", tree: { kind: "bare", crown: "#6b5a55" }, snow: true }),

  // ---- second batch ----
  "back-seat": (k) => {
    k.block({ x0: 0, y0: 0, x1: 1, y1: 1, color: "#262536" });
    const g = k.g, wx0 = 0.12, wy0 = 0.16, wx1 = 0.88, wy1 = 0.56;
    g.save();
    g.beginPath(); g.roundRect(k.X(wx0), k.Y(wy0), k.X(wx1) - k.X(wx0), k.Y(wy1) - k.Y(wy0), 60 * k.u); g.clip();
    k.sky({ stops: [C.ink, "#4b5574"] });
    k.city({ y: 0.5, h: 0.2, color: "#363c55", lit: true, litColor: C.gold, density: 0.3 });
    for (let i = 0; i < 4; i++) {
      const x = 1.2 - ((k.t * 0.45 + i * 0.35) % 1.4);
      k.glow({ x, y: 0.3, r: 0.12, color: C.gold, a: 0.6 });
    }
    k.rain({ n: 220, a: 0.85, slant: 0.4, length: 70 });
    g.restore();
    k.block({ x0: 0.06, y0: 0.56, x1: 0.94, y1: 0.6, color: "#3a3850" });
    child(k, { x: 0.5, y: 0.86, h: 0.36, pose: "sit", facing: "back", hair: "hood" });
    k.block({ x0: 0, y0: 0.8, x1: 1, y1: 1, color: "#30304a" });
  },
  "stairs-listening": (k) => {
    room(k, "#2f2d42", "#25233a", 0.86);
    k.block({ x0: 0.48, y0: 0.22, x1: 0.96, y1: 0.86, color: C.gold });
    k.glow({ x: 0.72, y: 0.55, r: 0.4, color: C.gold, a: 0.35 });
    k.person({ x: 0.58, y: 0.86, h: 0.34, pose: "point", silhouette: "#4a3530", flip: true });
    k.person({ x: 0.88, y: 0.86, h: 0.36, pose: "open", silhouette: "#4a3530" });
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const y = 0.4 + i * 0.065;
      k.block({ x0: 0, y0: y, x1: 0.08 + i * 0.06, y1: 1, color: k.mix("#3d3a52", "#2a283b", i / steps) });
      k.block({ x0: 0, y0: y, x1: 0.08 + i * 0.06, y1: y + 0.006, color: "#55516e" });
    }
    child(k, { x: 0.17, y: 0.53, h: 0.15, pose: "sit", facing: "front", rim: C.gold });
  },
  "phone-dark": (k) => {
    room(k, "#2c2b3e", "#3b3448", 0.42);
    windowFrame(k, 0.6, 0.06, 0.92, 0.36, "#4a5578");
    glassRain(k, 0.6, 0.06, 0.92, 0.36, 90);
    k.block({ x0: 0, y0: 0.42, x1: 1, y1: 1, color: "#4a3c42" });
    phone(k, 0.46, 0.6, 1.6, 0);
    mug(k, 0.74, 0.58, "#8d8aa3", 1.8);
    k.haze({ y: 0.45, h: 0.2, color: "#1e1d2c", a: 0.3 });
  },
  "phone-lights-up": (k) => {
    room(k, "#d9b8a6", "#c09a84", 0.42);
    windowFrame(k, 0.6, 0.06, 0.92, 0.36, C.peach, "#9a7468");
    k.sun({ x: 0.76, y: 0.26, r: 36, color: "#fff2d8", glow: C.gold, glowSize: 5, glowAlpha: 0.45 });
    k.block({ x0: 0, y0: 0.42, x1: 1, y1: 1, color: "#b98f78" });
    phone(k, 0.46, 0.6, 1.6, Math.min(1, 0.2 + k.p * 2));
    mug(k, 0.74, 0.58, "#f0e2d0", 1.8);
    k.heart({ x: 0.46, y: 0.46 - 0.03 * k.p, s: 0.18, color: C.rose });
  },
  "phone-glow": (k) => {
    room(k, "#2a2a3c", "#222132", 0.7);
    windowFrame(k, 0.55, 0.12, 0.9, 0.46, "#3f4a6c");
    glassRain(k, 0.55, 0.12, 0.9, 0.46, 110);
    k.glow({ x: 0.38, y: 0.62, r: 0.28, color: "#cfe0ff", a: 0.5 });
    her(k, { x: 0.38, y: 0.78, h: 0.3, pose: "hold", facing: "front", rim: "#cfe0ff" });
    k.block({ x0: 0.355, y0: 0.62, x1: 0.405, y1: 0.645, color: "#eef4ff" });
  },
  "kitchen-table": (k) => {
    room(k, "#4a4058", "#3a3246", 0.74);
    line(k, 0.5, 0, 0.5, 0.2, "#2a2533", 5);
    k.glow({ x: 0.5, y: 0.3, r: 0.5, color: C.gold, a: 0.45 });
    k.shape({ pts: [[0.42, 0.26], [0.58, 0.26], [0.54, 0.2], [0.46, 0.2]], color: "#f6d39a" });
    her(k, { x: 0.22, y: 0.74, h: 0.3, pose: "sit", facing: "front" });
    them(k, { x: 0.78, y: 0.74, h: 0.32, pose: "sit", facing: "front", flip: true });
    k.block({ x0: 0.12, y0: 0.6, x1: 0.88, y1: 0.63, color: "#7a5a46" });
    k.block({ x0: 0.15, y0: 0.63, x1: 0.17, y1: 0.76, color: "#5e4436" });
    k.block({ x0: 0.83, y0: 0.63, x1: 0.85, y1: 0.76, color: "#5e4436" });
    mug(k, 0.36, 0.6, "#e9e2d6");
    mug(k, 0.62, 0.6, "#9ec2c6");
  },
  "porch-light": (k) => {
    k.sky({ stops: ["#1e2240", C.ink, "#3d4566"] });
    k.stars({ n: 120, y1: 0.45 });
    k.ridge({ y: 0.66, amp: 0.02, freq: 2, color: "#252b44", shape: "bush" });
    k.house({ x: 0.5, y: 0.74, w: 0.6, h: 0.34, wall: "#3a3c56", roof: "#22243a", window: "#2c2f48", lit: false });
    k.block({ x0: 0.45, y0: 0.6, x1: 0.55, y1: 0.74, color: "#5a4a40" });
    k.glow({ x: 0.6, y: 0.6, r: 0.4, color: C.gold, a: 0.9 });
    k.block({ x0: 0.44, y0: 0.74, x1: 0.56, y1: 0.76, color: k.alpha(C.gold, 0.5) });
    k.sun({ x: 0.6, y: 0.58, r: 20, color: "#fff2d8", glow: C.gold, glowSize: 4, glowAlpha: 0.8 });
    k.motes({ n: 12, y0: 0.52, y1: 0.64, color: "#fff2d8" });
    k.ground({ y: 0.74, color: "#2b3446", far: "#323c50" });
  },
  "stars-roof": (k) => {
    k.sky({ stops: ["#141a36", "#27305a", "#4a4f7a"] });
    k.stars({ n: 260, y1: 0.6 });
    k.sun({ x: 0.75, y: 0.18, r: 46, color: "#f4f0e0", glow: "#c9d4ff", glowSize: 4, glowAlpha: 0.3 });
    k.city({ y: 0.72, h: 0.16, color: "#232845", lit: true, litColor: C.gold, density: 0.2 });
    k.shape({ pts: [[0, 0.7], [1, 0.62], [1, 1], [0, 1]], color: "#3a3550" });
    her(k, { x: 0.42, y: 0.69, h: 0.2, pose: "sit", facing: "back", rim: "#c9d4ff" });
    them(k, { x: 0.53, y: 0.68, h: 0.21, pose: "sit", facing: "back", rim: "#c9d4ff" });
  },
  "letter-desk": (k) => {
    room(k, "#e0c0aa", "#c49d86", 0.7);
    windowFrame(k, 0.25, 0.1, 0.75, 0.44, C.peach, "#9a7468");
    k.sun({ x: 0.5, y: 0.38, r: 46, color: "#fff2d8", glow: C.gold, glowSize: 6, glowAlpha: 0.5 });
    k.rays({ x: 0.5, y: 0.38, angle: 100, spread: 50, n: 5, a: 0.16, width: 0.05 });
    her(k, { x: 0.5, y: 0.8, h: 0.34, pose: "sit", facing: "back" });
    k.block({ x0: 0.15, y0: 0.6, x1: 0.85, y1: 0.63, color: "#8a6650" });
    k.shape({ pts: [[0.6, 0.6], [0.72, 0.6], [0.74, 0.585], [0.62, 0.585]], color: "#fff8ec" });
    k.block({ x0: 0.18, y0: 0.63, x1: 0.2, y1: 0.8, color: "#6e5040" });
    k.block({ x0: 0.8, y0: 0.63, x1: 0.82, y1: 0.8, color: "#6e5040" });
  },
  "swing-child": (k) => {
    k.sky({ stops: ["#f3c6a4", C.peach, "#fde6c4"] });
    k.sun({ x: 0.25, y: 0.5, r: 70, color: "#fff4dc", glow: C.gold, glowSize: 6, glowAlpha: 0.5 });
    k.ridge({ y: 0.62, amp: 0.02, freq: 2, color: "#c4a08e", shape: "bush" });
    k.ground({ y: 0.66, color: "#a4ad7c", far: "#cdbb8c", flowers: 50 });
    line(k, 0.25, 0.78, 0.32, 0.18, "#7a5a46", 16);
    line(k, 0.75, 0.78, 0.68, 0.18, "#7a5a46", 16);
    line(k, 0.3, 0.18, 0.7, 0.18, "#7a5a46", 18);
    const a = Math.sin(k.t * 2.2) * 0.45, len = 0.42;
    const sx = 0.5 + Math.sin(a) * len * 0.56, sy = 0.18 + Math.cos(a) * len;
    line(k, 0.46, 0.18, sx - 0.04, sy, "#5b4636", 5);
    line(k, 0.54, 0.18, sx + 0.04, sy, "#5b4636", 5);
    child(k, { x: sx, y: sy + 0.01, h: 0.17, pose: "sit", facing: "front" });
    k.block({ x0: sx - 0.06, y0: sy, x1: sx + 0.06, y1: sy + 0.012, color: "#5b4636" });
    k.motes({ n: 20, y0: 0.4, y1: 0.7, color: "#fff2d8" });
  },
  "beach-walk": (k) => {
    k.sky({ stops: ["#9cc3e0", "#cfe0e8", "#f6e6c8"] });
    k.sun({ x: 0.8, y: 0.22, r: 54, color: "#fff8e4", glow: C.gold, glowSize: 5, glowAlpha: 0.35 });
    k.clouds({ y: 0.15, band: 0.1, n: 4, size: 1.4, color: "#ffffff", shade: "#d6e2ee", drift: 0.02 });
    k.water({ y0: 0.46, y1: 0.6, color: "#7fb3c9", deep: "#5b93b0", glint: "#ffffff", glints: 40 });
    waves(k, 0.58, "#e9f3f5", 2, 10);
    k.block({ x0: 0, y0: 0.62, x1: 1, y1: 1, color: "#e6cfa6" });
    her(k, { x: 0.45, y: 0.76, h: 0.24, pose: "walk", facing: "back", dx: 0.02 });
    them(k, { x: 0.57, y: 0.76, h: 0.26, pose: "walk", facing: "back", dx: 0.02 });
  },
};
