// Our own quiz mascots, drawn as SVG so every card can give them a new face.
//   mascot({ species: "bear" | "bunny" | "frog", gender: "f" | "m", face: FACES[n] }) -> <svg> string
// Flat fills with the quiz's ink outline; she wears a bow, he wears a beanie.
const INK = "#2B2140";
const SW = 8;
export const FACES = ["happy", "hearts", "side", "shock", "sleepy", "smug"];

const PAL = {
  bear: { body: "#B98563", belly: "#F4DEC6", inner: "#8E5F42", cheek: "#F49A9A" },
  bunny: { body: "#FFF7EE", belly: "#FFFFFF", inner: "#F7B6C2", cheek: "#F7A1AE" },
  frog: { body: "#9BD47A", belly: "#E6F5C9", inner: "#7DBA5C", cheek: "#F49A9A" },
};

// face drawn around (0,0); s scales the eye spacing
function face(kind, s, cheek, ey = -6) {
  const ex = 34 * s, o = `stroke="${INK}" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  const eye = (x) => {
    if (kind === "happy") return `<path d="M${x - 12} ${ey + 4} Q${x} ${ey - 12} ${x + 12} ${ey + 4}" ${o}/>`;
    if (kind === "hearts") return `<path transform="translate(${x} ${ey}) scale(.9)" d="M0 12 C-4 6 -16 2 -16 -6 C-16 -14 -6 -17 0 -10 C6 -17 16 -14 16 -6 C16 2 4 6 0 12 Z" fill="#E5476A" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
    if (kind === "side") return `<path d="M${x - 14} ${ey - 2} L${x + 14} ${ey - 2}" ${o}/><circle cx="${x + 7}" cy="${ey + 6}" r="6" fill="${INK}"/>`;
    if (kind === "shock") return `<circle cx="${x}" cy="${ey}" r="14" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="${x}" cy="${ey}" r="5" fill="${INK}"/>`;
    if (kind === "sleepy") return `<path d="M${x - 12} ${ey} Q${x} ${ey + 10} ${x + 12} ${ey}" ${o}/>`;
    if (kind === "smug") return `<path d="M${x - 12} ${ey + 2} Q${x} ${ey - 8} ${x + 12} ${ey + 2}" ${o}/>`;
    return `<circle cx="${x}" cy="${ey}" r="8" fill="${INK}"/>`;
  };
  const mouth = {
    happy: `<path d="M-12 22 Q0 34 12 22" ${o}/>`,
    hearts: `<path d="M-14 20 Q0 40 14 20 Z" fill="#E5476A" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`,
    side: `<path d="M-10 26 L10 24" ${o}/>`,
    shock: `<ellipse cx="0" cy="28" rx="9" ry="12" fill="${INK}"/>`,
    sleepy: `<path d="M-6 26 Q0 30 6 26" ${o}/>`,
    smug: `<path d="M-12 24 Q4 32 14 20" ${o}/>`,
  }[kind];
  const extra = kind === "shock" ? `<path d="M${ex + 30} -40 C${ex + 22} -26 ${ex + 24} -16 ${ex + 32} -16 C${ex + 40} -16 ${ex + 42} -26 ${ex + 30} -40 Z" fill="#8FD0FF" stroke="${INK}" stroke-width="5"/>`
    : kind === "sleepy" ? `<text x="${ex + 26}" y="-34" font-family="Fredoka" font-weight="700" font-size="34" fill="${INK}">z</text>` : "";
  return `<ellipse cx="${-ex - 14}" cy="16" rx="16" ry="10" fill="${cheek}" opacity=".85"/><ellipse cx="${ex + 14}" cy="16" rx="16" ry="10" fill="${cheek}" opacity=".85"/>${eye(-ex)}${eye(ex)}${mouth}${extra}`;
}

const bow = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0 L-34 -20 Q-44 0 -34 20 Z M0 0 L34 -20 Q44 0 34 20 Z" fill="#FF8FAB" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle r="10" fill="#FF8FAB" stroke="${INK}" stroke-width="6"/></g>`;
const beanie = (y, w) => `<path d="M${-w} ${y} Q${-w} ${y - 78} 0 ${y - 80} Q${w} ${y - 78} ${w} ${y} Z" fill="#6FA8DC" stroke="${INK}" stroke-width="${SW}" stroke-linejoin="round"/><rect x="${-w - 8}" y="${y - 16}" width="${2 * w + 16}" height="30" rx="14" fill="#4F86C6" stroke="${INK}" stroke-width="${SW}"/><circle cx="0" cy="${y - 88}" r="16" fill="#FFF7EE" stroke="${INK}" stroke-width="6"/>`;

const species = {
  bear(p, g) {
    return `<path d="M-74 90 Q-84 204 -40 210 L40 210 Q84 204 74 90" fill="${p.body}" stroke="${INK}" stroke-width="${SW}" stroke-linejoin="round"/>
      <ellipse cx="0" cy="175" rx="34" ry="34" fill="${p.belly}"/>
      <circle cx="-78" cy="-60" r="22" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/><circle cx="78" cy="-60" r="22" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/>
      <circle cx="-78" cy="-60" r="9" fill="${p.inner}"/><circle cx="78" cy="-60" r="9" fill="${p.inner}"/>
      <ellipse cx="0" cy="10" rx="110" ry="104" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/>
      <ellipse cx="0" cy="40" rx="70" ry="52" fill="${p.belly}"/>
      <ellipse cx="0" cy="12" rx="13" ry="9" fill="${INK}"/>
      <path d="M-62 168 Q-40 150 -24 160" fill="none" stroke="${INK}" stroke-width="${SW}" stroke-linecap="round"/><path d="M62 168 Q40 150 24 160" fill="none" stroke="${INK}" stroke-width="${SW}" stroke-linecap="round"/>
      ${g === "f" ? bow(64, -86, 20) : beanie(-56, 90)}`;
  },
  bunny(p, g) {
    const ear = (x, r) => `<g transform="translate(${x} -70) rotate(${r})"><ellipse cx="0" cy="-70" rx="30" ry="78" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/><ellipse cx="0" cy="-66" rx="14" ry="56" fill="${p.inner}"/></g>`;
    return `${g === "m" ? "" : ""}${ear(-44, -10)}${ear(44, 12)}
      <path d="M-76 90 Q-86 204 -40 210 L40 210 Q86 204 76 90" fill="${p.body}" stroke="${INK}" stroke-width="${SW}" stroke-linejoin="round"/>
      <ellipse cx="0" cy="175" rx="32" ry="30" fill="${p.inner}" opacity=".35"/>
      <ellipse cx="0" cy="14" rx="112" ry="100" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/>
      <path d="M-8 10 L8 10 L0 20 Z" fill="${p.inner}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-62 168 Q-40 150 -24 160" fill="none" stroke="${INK}" stroke-width="${SW}" stroke-linecap="round"/><path d="M62 168 Q40 150 24 160" fill="none" stroke="${INK}" stroke-width="${SW}" stroke-linecap="round"/>
      ${g === "f" ? bow(78, -96, 24) : beanie(-48, 92)}`;
  },
  frog(p, g) {
    const eyeBump = (x) => `<circle cx="${x}" cy="-70" r="40" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/>`;
    return `<path d="M-80 86 Q-90 204 -40 210 L40 210 Q90 204 80 86" fill="${p.body}" stroke="${INK}" stroke-width="${SW}" stroke-linejoin="round"/>
      <ellipse cx="0" cy="172" rx="38" ry="32" fill="${p.belly}"/>
      ${g === "m" ? "" : eyeBump(-60) + eyeBump(60)}
      <ellipse cx="0" cy="10" rx="124" ry="96" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/>
      ${g === "m" ? `<circle cx="-60" cy="-62" r="40" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/><circle cx="60" cy="-62" r="40" fill="${p.body}" stroke="${INK}" stroke-width="${SW}"/><path d="M-96 -50 L96 -50" stroke="${p.body}" stroke-width="22"/>` : ""}
      <path d="M-62 168 Q-40 150 -24 160" fill="none" stroke="${INK}" stroke-width="${SW}" stroke-linecap="round"/><path d="M62 168 Q40 150 24 160" fill="none" stroke="${INK}" stroke-width="${SW}" stroke-linecap="round"/>
      ${g === "f" ? bow(92, -96, 22) : `<path d="M-60 -96 Q-60 -136 0 -138 Q60 -136 60 -96 Z" fill="#6FA8DC" stroke="${INK}" stroke-width="${SW}" stroke-linejoin="round"/><path d="M40 -100 Q100 -104 112 -90 Q90 -84 50 -90 Z" fill="#4F86C6" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>`}`;
  },
};

export function mascot({ species: sp, gender = "f", face: f = "happy", size = 300, style }) {
  if (style === "deadpan") return deadpan(gender, f, size);
  const p = PAL[sp];
  // frog eyes sit in the bumps on top of the head
  return `<svg width="${size}" height="${Math.round(size * 460 / 300)}" viewBox="-150 -240 300 460" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="0" cy="210" rx="96" ry="14" fill="${INK}" opacity=".14"/>
    ${species[sp](p, gender)}
    ${sp === "frog" ? face(f, 60 / 34, p.cheek, -66) : face(f, 1, p.cheek)}</svg>`;
}

// ---------- deadpan style ----------
// The grown-up version for the night theme: thin dark lines, off-white bodies, no bows or blush,
// tiny flat faces. She has a small coral clip on one ear, he wears a slate knit beanie.
// Face names match the cute style, so a quiz can switch style without new faces:
// happy = soft smile, hearts = closed eyes + faint blush, side = side-eye, shock = blank stare + sweat,
// sleepy = half-lidded, smug = half-lidded smirk
const DL = "#1E1B24", DW = 4.5, DBODY = "#F3EEE6", DINNER = "#E8D8D0";
function deadpan(g, f, size) {
  const ln = `stroke="${DL}" stroke-width="${DW}" stroke-linecap="round" stroke-linejoin="round"`;
  const ear = (x, tilt) => `<g transform="translate(${x} -60) rotate(${tilt})"><path d="M-16 0 C-26 -80 -18 -146 0 -146 C18 -146 26 -80 16 0" fill="${DBODY}" ${ln}/><path d="M-6 -16 C-10 -70 -6 -118 0 -122 C6 -118 10 -70 6 -16" fill="${DINNER}"/></g>`;
  const lid = (x) => `<path d="M${x - 11} -5 L${x + 11} -5" ${ln} fill="none"/>`;
  const dot = (x, dx = 0, dy = 0) => `<ellipse cx="${x + dx}" cy="${1 + dy}" rx="4" ry="6" fill="${DL}"/>`;
  const arc = (x) => `<path d="M${x - 9} 2 Q${x} -7 ${x + 9} 2" fill="none" ${ln}/>`;
  const eyes = {
    happy: dot(-30) + dot(30),
    hearts: arc(-30) + arc(30),
    side: lid(-30) + lid(30) + dot(-30, 5, 4) + dot(30, 5, 4),
    shock: `<circle cx="-30" cy="0" r="3.5" fill="${DL}"/><circle cx="30" cy="0" r="3.5" fill="${DL}"/>`,
    sleepy: lid(-30) + lid(30) + dot(-30, 0, 5) + dot(30, 0, 5),
    smug: lid(-30) + lid(30) + dot(-30, 0, 4) + dot(30, 0, 4),
  }[f] || dot(-30) + dot(30);
  const mouth = {
    happy: `<path d="M-6 22 Q0 27 6 22" fill="none" ${ln}/>`,
    hearts: `<path d="M-6 22 Q0 27 6 22" fill="none" ${ln}/>`,
    side: `<path d="M-8 23 L8 23" fill="none" ${ln}/>`,
    shock: `<ellipse cx="0" cy="24" rx="4" ry="5" fill="${DL}"/>`,
    sleepy: `<path d="M-6 23 L6 23" fill="none" ${ln}/>`,
    smug: `<path d="M-8 24 Q2 26 10 19" fill="none" ${ln}/>`,
  }[f] || "";
  const extra = f === "hearts" ? `<ellipse cx="-50" cy="16" rx="12" ry="6" fill="#E8826B" opacity=".35"/><ellipse cx="50" cy="16" rx="12" ry="6" fill="#E8826B" opacity=".35"/>`
    : f === "shock" ? `<path d="M60 -32 C54 -20 56 -12 62 -12 C68 -12 70 -20 60 -32 Z" fill="#9FB4D0" stroke="${DL}" stroke-width="3"/>` : "";
  const clip = `<rect x="-6" y="-4" width="28" height="9" rx="4.5" transform="translate(-44 -112) rotate(-20)" fill="#E8826B" stroke="${DL}" stroke-width="3.5"/>`;
  const beanie = `<path d="M-76 -40 C-76 -106 76 -106 76 -40 Z" fill="#5E6B85" ${ln}/><path d="M-82 -40 L82 -40" stroke="${DL}" stroke-width="${DW + 2}" stroke-linecap="round"/>
    <path d="M-50 -54 L-50 -80 M-18 -54 L-18 -90 M14 -54 L14 -90 M46 -54 L46 -80" stroke="${DL}" stroke-width="2.5" opacity=".45" stroke-linecap="round"/>`;
  return `<svg width="${size}" height="${Math.round(size * 460 / 300)}" viewBox="-150 -240 300 460" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="0" cy="204" rx="70" ry="9" fill="#000" opacity=".28"/>
    ${g === "f" ? ear(-34, -10) + ear(34, 14) : ear(-30, -4) + ear(30, 6)}
    <path d="M-56 66 C-66 150 -52 198 -34 200 L34 200 C52 198 66 150 56 66" fill="${DBODY}" ${ln}/>
    <path d="M-46 132 C-32 140 -24 140 -14 132 M46 132 C32 140 24 140 14 132" fill="none" ${ln}/>
    <ellipse cx="0" cy="10" rx="94" ry="80" fill="${DBODY}" stroke="${DL}" stroke-width="${DW}"/>
    ${g === "m" ? beanie : ""}
    <ellipse cx="0" cy="12" rx="5" ry="3.5" fill="${DINNER}" stroke="${DL}" stroke-width="2.5"/>
    ${extra}<g class="eyes">${eyes}</g>${mouth}${g === "f" ? clip : ""}</svg>`;
}
