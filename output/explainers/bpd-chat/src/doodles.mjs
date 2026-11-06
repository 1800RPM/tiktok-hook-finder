// Ballpoint notebook doodles for the "notebook" quiz look (since 2026-11-06): the poster (a girl with a
// messy bun, left) and her person (right): a girl with long hair and bangs, or a boy with a fringe.
//   doodle({ who: "me" | "girl" | "boy", face }) -> <svg> string, 330 x 680
// Faces: happy, hearts, side, shock, sleepy, smug, teary. The eyes sit in <g class="eyes"> so the
// template can blink them. The paths are drawn in the mockup's page coordinates
// (output/explainers/mockups/quiz-new/nb-a-spiral.html) and shifted into the figure's box.
const INK = "#24317A", PAPER = "#FCFCF7", PINK = "#FFA6C8", TEAR = "#5FA6E8";

function face(name, cx, cy) {
  const e1 = cx - 36, e2 = cx + 36, ey = cy - 6;
  const dot = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>`;
  const blush = `<ellipse cx="${e1 - 22}" cy="${cy + 30}" rx="18" ry="10" fill="${PINK}" stroke="none" opacity=".75"/><ellipse cx="${e2 + 22}" cy="${cy + 30}" rx="18" ry="10" fill="${PINK}" stroke="none" opacity=".75"/>`;
  let eyes = "", rest = "";
  switch (name) {
    case "hearts":
      eyes = `<path d="M${e1 - 14} ${ey + 4} q14 -16 28 0 M${e2 - 14} ${ey + 4} q14 -16 28 0"/>`;
      rest = `${blush}<path d="M${cx - 24} ${cy + 36} q24 22 48 0"/>`;
      break;
    case "side":
      eyes = `<path d="M${e1 - 16} ${ey - 8} h32 M${e2 - 16} ${ey - 8} h32"/>${dot(e1 + 8, ey + 3)}${dot(e2 + 8, ey + 3)}`;
      rest = `<path d="M${cx - 6} ${cy + 46} h30"/>`;
      break;
    case "shock":
      eyes = `<circle cx="${e1}" cy="${ey}" r="13"/><circle cx="${e2}" cy="${ey}" r="13"/>${dot(e1, ey, 4)}${dot(e2, ey, 4)}`;
      rest = `<ellipse cx="${cx}" cy="${cy + 48}" rx="9" ry="11"/><path d="M${cx + 84} ${cy - 66} q-13 19 0 28 q13 -9 0 -28z" fill="${TEAR}" stroke="none"/>`;
      break;
    case "sleepy":
      eyes = `<path d="M${e1 - 14} ${ey} h28 M${e2 - 14} ${ey} h28"/><path d="M${e1 - 12} ${ey} q12 11 24 0z M${e2 - 12} ${ey} q12 11 24 0z" fill="${INK}"/>`;
      rest = `<path d="M${cx - 10} ${cy + 46} q10 6 20 0"/><path d="M${cx + 86} ${cy - 96} h18 l-18 20 h18" stroke-width="4" opacity=".6"/>`;
      break;
    case "smug":
      eyes = `<path d="M${e1 - 16} ${ey - 4} h32 M${e2 - 16} ${ey - 4} h32"/>${dot(e1, ey + 5)}${dot(e2, ey + 5)}`;
      rest = `<path d="M${e2 - 16} ${ey - 30} q16 -12 32 -2"/><path d="M${cx - 16} ${cy + 44} q22 8 38 -12"/>`;
      break;
    case "teary":
      eyes = `<path d="M${e1 - 15} ${ey + 2} q15 -12 30 0 M${e2 - 15} ${ey + 2} q15 -12 30 0"/>`;
      rest = `<path d="M${e1 - 6} ${ey + 14} c-6 30 6 40 -2 70 M${e2 + 6} ${ey + 14} c6 28 -6 44 2 70" stroke="${TEAR}" stroke-width="6"/>${blush}<path d="M${cx - 16} ${cy + 54} q16 -14 32 0"/>`;
      break;
    default: // happy
      eyes = `${dot(e1, ey)}${dot(e2, ey)}`;
      rest = `${blush}<path d="M${cx - 20} ${cy + 40} q20 18 40 0"/>`;
  }
  return `<g class="eyes">${eyes}</g>${rest}`;
}

const HEAD_L = "M332 1240 c-70 0 -110 50 -108 110 c2 70 50 112 110 110 c66 -2 106 -50 104 -112 c-2 -62 -46 -108 -106 -108z";
const HEAD_R = "M760 1240 c-66 0 -106 48 -104 108 c2 66 48 110 106 108 c64 -2 104 -48 102 -110 c-2 -60 -44 -106 -104 -106z";

function me(f) {
  // she holds up a tissue when she's teary, otherwise both arms hang loose
  const arms = f === "teary"
    ? `<path d="M300 1550 l-62 76 M342 1550 l60 -60"/><path d="M402 1490 l14 -30 l26 10 l-10 28z" fill="${PAPER}"/>`
    : `<path d="M300 1550 l-62 76 M352 1550 l62 76"/>`;
  return `<path d="M294 1232 c-30 -40 30 -70 50 -40 c30 -20 60 30 20 50 c-20 10 -50 6 -70 -10z M304 1222 c20 10 30 -6 40 10" fill="${PAPER}"/>
<path d="${HEAD_L}" fill="${PAPER}"/>
<path d="M234 1320 c10 -50 40 -70 98 -76 c58 4 90 30 100 72 M252 1280 c20 -6 30 -24 34 -34 M400 1262 c-4 20 6 34 20 40"/>
<path d="M332 1460 l-6 40"/><path d="M326 1500 l-70 230 l170 0 l-90 -230z" fill="${PAPER}"/>${arms}
<path d="M292 1730 l-10 80 M352 1730 l10 80"/>${face(f, 331, 1350)}`;
}

function girl(f) {
  return `<path d="M656 1340 c-10 -100 60 -130 110 -126 c70 4 110 60 98 140 M660 1350 c-14 80 -20 160 -10 220 M862 1354 c14 80 20 160 8 220 M680 1300 c-10 50 -16 110 -18 170 M842 1300 c10 50 16 110 16 170"/>
<path d="${HEAD_R}" fill="${PAPER}"/>
<path d="M664 1300 c20 -40 70 -60 110 -50 c-10 14 -6 30 6 36 c10 -20 40 -30 78 6"/>
<path d="M760 1456 l0 40"/><path d="M760 1496 l-70 234 l140 0z" fill="${PAPER}"/>
<path d="M700 1570 c40 20 80 20 120 0 M710 1550 c30 30 70 30 100 0"/>
<path d="M730 1730 l-10 80 M790 1730 l10 80"/>${face(f, 760, 1352)}`;
}

function boy(f) {
  return `<path d="${HEAD_R}" fill="${PAPER}"/>
<path d="M660 1322 c-6 -66 40 -108 100 -108 c62 0 104 42 100 106 c-28 -24 -56 -34 -66 -58 c-22 30 -62 40 -84 28 c-10 20 -30 32 -50 32z" fill="${INK}"/>
<path d="M760 1456 v30"/><path d="M700 1486 h120 l16 220 h-152z" fill="${PAPER}"/>
<path d="M740 1486 l20 30 l20 -30 M700 1500 l-34 150 M820 1500 l34 150"/>
<path d="M724 1706 l-6 104 M796 1706 l6 104"/>${face(f, 760, 1352)}`;
}

export function doodle({ who = "me", face: f = "happy" } = {}) {
  const body = who === "me" ? me(f) : who === "boy" ? boy(f) : girl(f);
  const dx = who === "me" ? -172 : -596;
  return `<svg width="330" height="680" viewBox="0 0 330 680" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><g filter="url(#boil)" transform="translate(${dx} -1160)">${body}</g></svg>`;
}
