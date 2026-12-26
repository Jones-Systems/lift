import {escapeHtml, safeHref} from '../../shell.mjs';
import {bird, paper} from '../../../public/second-wind-pages.mjs';

// Small flat pictures in the same hand as the room at the top of the page. A group with
// data-sway="turn x y" leans about that point while a gust passes, and hangs still otherwise.
// Hyphenated words in a title stay on one line.
export const whole = title => escapeHtml(title).replace(/\w+-\w+/g, word => `<span class="sw-whole">${word}</span>`);
export const shadow = (x, y, rx, ry = 7) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#3f1c36" opacity=".15"/>`;
export const leaf = (x, y, turn, fill, size = 1) => `<ellipse cx="${x}" cy="${y}" rx="${12 * size}" ry="${17 * size}" transform="rotate(${turn} ${x} ${y})" fill="${fill}"/>`;
export const sway = (turn, x, y, inner) => `<g data-sway="${turn} ${x} ${y}">${inner}</g>`;
export const put = (x, y, size, inner, turn = 0) => `<g transform="translate(${x} ${y}) scale(${size}) rotate(${turn})">${inner}</g>`;
export const dumbbell = (x, y, size = 1, turn = 0) => put(x, y, size, '<rect x="-66" y="-44" width="132" height="14" rx="7" fill="#3f1c36"/><rect x="-92" y="-74" width="36" height="74" rx="13" fill="#5b2a4e"/><rect x="56" y="-74" width="36" height="74" rx="13" fill="#5b2a4e"/><rect x="-114" y="-62" width="24" height="50" rx="10" fill="#7a4069"/><rect x="90" y="-62" width="24" height="50" rx="10" fill="#7a4069"/>', turn);
export const mug = (x, y, size = 1, fill = '#fffdf8') => put(x, y, size, `<path d="M26-34h12a15 15 0 0 1 0 30H24" fill="none" stroke="${fill}" stroke-width="8"/><path d="M-32-48h64v32a18 18 0 0 1-18 18h-28a18 18 0 0 1-18-18z" fill="${fill}"/><path d="M-32-30h64v8h-64z" fill="#e0a33b"/><g data-sway="16 0 -52" fill="none" stroke="#fffdf8" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M-12-62c-9-12 8-18 0-32"/><path d="M11-64c-8-11 8-17 1-29"/></g>`);
export const shoe = (x, y, size = 1, fill = '#7a4069', trim = '#e0a33b') => put(x, y, size, `<path d="M-60-12C-64-34-56-58-42-60c7-1 9 8 20 8 9 0 10-8 18-6 10 14 26 24 44 28 15 4 22 11 21 20z" fill="${fill}"/><path d="M-59-26c14 6 24 5 33 1l-2 15h-32z" fill="${trim}"/><path d="M-6-42l13-10M4-34l13-10M15-27l12-9" stroke="#fffdf8" stroke-width="4.5" stroke-linecap="round"/><path d="M-62-14H60a8 8 0 0 1 0 14H-56a7 7 0 0 1-6-7z" fill="#fffdf8"/>`);
export const pot = (x, y, size = 1, fill = '#5b2a4e') => put(x, y, size, `<path d="M-42-114h84l-12 100a14 14 0 0 1-14 12h-32a14 14 0 0 1-14-12z" fill="${fill}"/><path d="M-48-114h96" stroke="#3f1c36" stroke-width="11" stroke-linecap="round"/>`);
export const sprig = (x, y, size = 1, turn = 0, mood = 9) => `<g transform="translate(${x} ${y}) scale(${size}) rotate(${turn})"><g data-sway="${mood} 0 0"><path d="M0 0C-4-50 4-96 20-142M1-52c-16-9-24-20-28-36M4-84c14-5 24-14 30-26" fill="none" stroke="#3f6256" stroke-width="4" stroke-linecap="round"/>${leaf(22, -156, 18, '#5f7f73')}${leaf(-30, -98, -34, '#3f6256')}${leaf(-10, -118, -28, '#7f9a8c')}${leaf(40, -120, 52, '#5f7f73')}${leaf(20, -70, 66, '#86a394', .85)}${leaf(-20, -56, -66, '#7f9a8c', .85)}</g></g>`;
const lines = (x, y, widths, gap = 15, fill = '#dcc7a5') => widths.map((width, index) => `<rect x="${x}" y="${y + index * gap}" width="${width}" height="6" rx="3" fill="${fill}"/>`).join('');
const words = (x, y, widths) => widths.map((width, index) => `<rect x="${x + widths.slice(0, index).reduce((sum, value) => sum + value + 7, 0)}" y="${y - 7}" width="${width}" height="6" rx="3"/>`).join('');
const mark = (x, y) => `<text x="${x}" y="${y}" font-family="Young Serif, Georgia, serif" font-size="27">?</text>`;
const blob = {
  a: 'M44 176C28 82 122 20 232 30s212 14 214 128-88 158-214 154S58 262 44 176Z',
  b: 'M34 150C44 58 150 34 252 24s198 50 194 140-70 150-192 152S24 246 34 150Z',
  c: 'M58 120C96 34 204 18 300 34s164 86 140 172-110 116-222 108S20 206 58 120Z'
};

/** The honey underline. Past the words it lifts into a breath of breeze, always above the line of text that follows. */
export const swash = '<svg class="sw-swash" viewBox="0 0 900 150" aria-hidden="true" focusable="false"><path class="sw-swash-under" pathLength="1" d="M5 44C72 34 150 31 236 33.5S356 38 395 42"/><path class="sw-swash-run" pathLength="1" d="M330 37C396 41 440 38 478 26S548-4 604-12"/></svg>';

const drawings = {
  // A week planned on paper, with one block caught by the wind.
  'a-movement-week-that-fits': `<path d="${blob.a}" fill="#f8e7c4"/><circle cx="366" cy="104" r="66" fill="#f3c768" opacity=".4"/><circle cx="366" cy="104" r="44" fill="#e0a33b"/>${shadow(214, 300, 142, 9)}
<g transform="rotate(-4 214 180)"><path d="M88 74h252a14 14 0 0 1 14 14v186a14 14 0 0 1-14 14H88a14 14 0 0 1-14-14V88a14 14 0 0 1 14-14z" fill="#e9d6b6" transform="translate(9 9)"/><rect x="74" y="66" width="280" height="222" rx="14" fill="#fffdf8"/><path d="M88 66h252a14 14 0 0 1 14 14v28H74V80a14 14 0 0 1 14-14z" fill="#5b2a4e"/><g fill="#e0a33b"><rect x="136" y="50" width="12" height="32" rx="6"/><rect x="280" y="50" width="12" height="32" rx="6"/></g>
${[0, 1, 2, 3, 4, 5, 6].map(day => `<circle cx="${101 + day * 37.6}" cy="126" r="4" fill="#cdb896"/>`).join('')}<g><rect x="86" y="140" width="30" height="58" rx="10" fill="#7a4069"/><rect x="161" y="140" width="30" height="42" rx="10" fill="#5f7f73"/><rect x="236" y="140" width="30" height="58" rx="10" fill="#7a4069"/><rect x="312" y="140" width="30" height="30" rx="10" fill="#e0a33b"/></g><g><rect x="86" y="216" width="30" height="34" rx="10" fill="#a8789a"/><rect x="162.500" y="217.500" width="27" height="39" rx="10" fill="none" stroke="#86a394" stroke-width="3" stroke-dasharray="6 6"/><rect x="199" y="216" width="30" height="42" rx="10" fill="#5f7f73"/><rect x="274" y="216" width="30" height="34" rx="10" fill="#a8789a"/></g></g>
<g data-drift="40 -26 26"><path d="M352 212c14-2 20-14 34-14" fill="none" stroke="#cf9026" stroke-width="3" stroke-linecap="round"/><rect x="394" y="158" width="32" height="44" rx="11" fill="#5f7f73" transform="rotate(24 410 180)"/></g>${mug(404, 306, .8, '#7a4069')}`,

  // A clinician's note on a clipboard, and shoes that can wait until it says so.
  'a-clearance-note-is-not-a-training-program': `<path d="${blob.b}" fill="#dde9e2"/>${shadow(180, 304, 96, 8)}<g transform="rotate(-6 180 180)"><rect x="100" y="52" width="168" height="240" rx="20" fill="#5b2a4e"/><rect x="114" y="76" width="140" height="202" rx="8" fill="#fffdf8"/><path d="M150 44h68a10 10 0 0 1 10 10v22a8 8 0 0 1-8 8h-72a8 8 0 0 1-8-8V54a10 10 0 0 1 10-10z" fill="#e0a33b"/><circle cx="184" cy="58" r="6" fill="#5b2a4e"/>
<circle cx="138" cy="116" r="12" fill="#5f7f73"/><path d="M132 116l5 5 8-9" fill="none" stroke="#fffdf8" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>${lines(160, 106, [78, 60])}${lines(128, 144, [110, 92])}<rect x="126" y="180" width="116" height="58" rx="12" fill="#f8e7c4"/><rect x="126" y="180" width="8" height="58" rx="4" fill="#e0a33b"/>${lines(146, 194, [82, 64], 17, '#cf9f4c')}<path d="M196 258c8-12 13-10 13-2s8-10 12-5 6 5 12 0" fill="none" stroke="#7a4069" stroke-width="3" stroke-linecap="round"/></g>
${shadow(362, 300, 84, 7)}${shoe(334, 288, .9, '#a8789a', '#f1e2eb')}${shoe(376, 300, 1)}${sprig(418, 258, .72, 12)}`,

  // A folded map: a morning, a walk, a cup of something, and no finish time.
  'a-routine-map-without-a-weight-promise': `<path d="${blob.c}" fill="#f1e2eb"/>${shadow(240, 306, 160, 9)}<g><path d="M64 104l88-24v190l-88 24z" fill="#fffdf8"/><path d="M152 80l88 24v190l-88-24z" fill="#f3e5cf"/><path d="M240 104l88-24v190l-88 24z" fill="#fffdf8"/><path d="M328 80l88 24v190l-88-24z" fill="#f3e5cf"/></g>
<path d="M64 190c30-26 62-12 88-24 34-16 50 14 88 8v52c-34 16-58-10-88 4s-60 0-88 22z" fill="#cfe0d8"/><path d="M328 80l88 24v52c-26 14-56-2-88 4z" fill="#dde9e2"/><path d="M240 250c30-18 50-2 88-18v38l-88 24z" fill="#f8e7c4"/>
<path d="M96 256c30-34 52 0 80-32s20-66 58-70 34 54 74 44 26-68 66-70" fill="none" stroke="#e0a33b" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 15"/>
<path d="M96 256c-16-20-24-30-24-44a24 24 0 0 1 48 0c0 14-8 24-24 44z" fill="#7a4069"/><circle cx="96" cy="211" r="9" fill="#fffdf8"/><g><path d="M182 196l20-18 20 18v26h-40z" fill="#5b2a4e"/><path d="M197 222v-14a5 5 0 0 1 10 0v14z" fill="#e0a33b"/></g><g><rect x="293" y="186" width="6" height="26" fill="#3f6256"/><circle cx="296" cy="176" r="19" fill="#5f7f73"/><circle cx="308" cy="186" r="12" fill="#86a394"/></g>
<path d="M374 132V70" stroke="#5b2a4e" stroke-width="6" stroke-linecap="round"/>${sway(12, 374, 72, '<path d="M374 68c18-10 30 8 52-2v30c-22 10-34-8-52 2z" fill="#e0a33b"/>')}`,

  // Which way in? An entrance with a level threshold, a ramp and a rail to hold.
  'ask-about-access-before-a-visit': `<path d="${blob.b}" fill="#f8e7c4"/>${shadow(238, 304, 196, 8)}<path d="M122 74h262v226H122z" fill="#fffdf8"/><path d="M356 74h28v226h-28z" fill="#eedcc2"/><path d="M110 58h286v17H110z" fill="#5b2a4e"/>
<rect x="138" y="128" width="46" height="74" rx="3" fill="#dcc7a5"/><rect x="143" y="133" width="36" height="64" fill="#dde9e2"/><path d="M143 176l36-32v18l-36 32z" fill="#fffdf8" opacity=".7"/>
<path d="M204 132h132v152H204z" fill="#5b2a4e"/><path d="M212 141h54v143h-54zM274 141h54v143h-54z" fill="#cfe0d8"/><path d="M212 226l54-52v30l-54 52zM274 208l54-52v18l-54 52z" fill="#fffdf8" opacity=".7"/><path d="M259 196v48M281 196v48" stroke="#e0a33b" stroke-width="5" stroke-linecap="round"/><path d="M188 114h164v13H188z" fill="#7a4069"/>
<rect x="340" y="188" width="24" height="32" rx="5" fill="#5f7f73"/><circle cx="352" cy="204" r="6" fill="#fffdf8"/>
<path d="M34 304l170-20h134v20z" fill="#dcc7a5"/><path d="M34 304l170-20v20z" fill="#cdb896"/><path d="M338 294h28v10h-28z" fill="#cdb896"/>
<path d="M52 256l152-20h26M52 276l152-20M52 256v45M128 246v47M204 236v48" fill="none" stroke="#3f6256" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${shadow(414, 304, 34, 6)}${pot(414, 304, .5)}${sprig(414, 250, .72, 6)}`,

  // Questions first: a notebook with a few written down, and the pen still beside it.
  'before-your-first-strength-plan': `<path d="${blob.a}" fill="#f8e7c4"/>${shadow(238, 304, 178, 10)}<g transform="rotate(-4 238 190)"><path d="M62 92h352a10 10 0 0 1 10 10v186a10 10 0 0 1-10 10H62a10 10 0 0 1-10-10V102a10 10 0 0 1 10-10z" fill="#5b2a4e"/><path d="M64 82c64-15 126-11 174 11v196c-48-19-110-21-174-8z" fill="#fffdf8"/>${sway(2, 238, 280, '<path d="M412 82c-64-15-126-11-174 11v196c48-19 110-21 174-8z" fill="#fff9ec"/>')}<path d="M238 93v196c-6-3-12-5-18-6V86c6 2 12 4 18 7z" fill="#eadcc3"/><path d="M238 93v196c4-2 8-3 12-4V88c-4 1-8 3-12 5z" fill="#efe3cd"/>
<g fill="#5b2a4e">${words(86, 134, [30, 18, 34])}${words(86, 186, [20, 38, 26])}${words(86, 238, [34, 28])}${words(282, 134, [24, 40])}</g><g fill="#7a4069">${mark(184, 138)}${mark(188, 190)}${mark(162, 242)}${mark(360, 138)}</g><g fill="#e4d6bd">${words(86, 156, [92])}${words(86, 208, [104])}${words(86, 260, [70])}${words(282, 156, [96])}${words(282, 186, [82])}${words(282, 208, [58])}</g></g>
<path d="M239 270l9-1c1 14 0 24-2 34l-6-7-5 7c3-10 4-20 4-33z" fill="#e0a33b"/>${shadow(352, 282, 64, 6)}<g transform="translate(346 236) rotate(-32)"><rect x="-74" y="-9" width="128" height="18" rx="9" fill="#5f7f73"/><rect x="-74" y="-9" width="40" height="18" rx="9" fill="#3f6256"/><rect x="26" y="-9" width="9" height="18" fill="#e0a33b"/><path d="M52-9l30 9-30 9z" fill="#eedcc2"/><path d="M71-3.300L82 0 71 3.300z" fill="#3f1c36"/></g>`,

  // Instructions kept where they can be read: a tabbed folder and a pair of reading glasses.
  'keep-your-discharge-instructions-readable': `<path d="${blob.c}" fill="#f8e7c4"/>${shadow(226, 304, 150, 9)}<path d="M92 116a14 14 0 0 1 14-14h60l18 20h154a14 14 0 0 1 14 14v156H92z" fill="#5b2a4e"/>${sway(5, 220, 280, `<g transform="rotate(-5 220 190)"><rect x="118" y="52" width="190" height="230" rx="8" fill="#fffdf8"/><rect x="138" y="76" width="112" height="13" rx="6" fill="#5b2a4e"/>${lines(138, 104, [148, 130, 140], 18)}</g>`)}<g fill="#e0a33b"><path d="M352 150h22a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-22z"/><path d="M352 196h22a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-22z" fill="#5f7f73"/><path d="M352 242h22a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-22z" fill="#a8789a"/></g>
<path d="M72 180a14 14 0 0 1 14-15h252a14 14 0 0 1 14 14l-6 110a14 14 0 0 1-14 13H96a14 14 0 0 1-14-13z" fill="#7a4069"/><rect x="108" y="194" width="92" height="30" rx="8" fill="#f1e2eb"/>
<g transform="rotate(-7 300 262)" fill="none" stroke="#3f1c36" stroke-width="9" stroke-linecap="round"><g fill="#fffdf8" fill-opacity=".72"><path d="M212 240h66c4 0 6 4 5 9-3 26-14 42-38 42s-35-16-38-42c-1-5 1-9 5-9z"/><path d="M314 240h66c4 0 6 4 5 9-3 26-14 42-38 42s-35-16-38-42c-1-5 1-9 5-9z"/></g><path d="M283 252c8-8 18-8 26 0M385 246l34-8"/></g>`,

  // Stepping stones across still water. One is missing, and the way across is still there.
  'review-your-week-without-chasing-a-streak': `<path d="${blob.b}" fill="#eef1e4"/><circle cx="330" cy="92" r="34" fill="#f3c768" opacity=".8"/><path d="M36 150c50-34 118-24 176-34s150-34 230-2c5 14 6 30 6 44-60-8-132 4-204 6S96 164 34 172c0-8 0-15 2-22z" fill="#86a394"/><path d="M36 160c60-18 120-10 184-16s150-20 228-2v18c-62-8-132 4-204 6S96 164 34 172z" fill="#5f7f73"/>
<path d="M34 170c62-10 140-4 210-6s142-14 204-6c0 74-44 126-194 144S28 254 34 170Z" fill="#b8d0c8"/><g fill="none" stroke="#fffdf8" stroke-width="4" stroke-linecap="round" opacity=".8"><path d="M78 200h44M366 214h50M300 262h38M204 184h30M56 226h22M388 184h26"/></g>
${[[124, 266, 1.250], [196, 238, 1.040], [252, 214, .84], [344, 184, .58], [374, 171, .45]].map(([x, y, size], index) => put(x, y, size, `<path d="M-46 6C-44 20-16 25 8 24s42-8 40-20z" fill="#8d8577"/><path d="M-46 3C-44-11-18-17 6-16s44 7 43 18S24 17 0 17-48 14-46 3Z" fill="${index % 2 ? '#cbc3b2' : '#d8d0bf'}"/><path d="M-34 4C-20-6 8-10 34-4 20-14-24-14-34 4Z" fill="#fffdf8" opacity=".35"/>`)).join('')}<g fill="none" stroke="#fffdf8" stroke-width="3"><ellipse cx="302" cy="198" rx="10" ry="3.500"/><ellipse cx="302" cy="198" rx="21" ry="7.500" opacity=".6"/></g>
${sway(5, 66, 272, '<path d="M60 276c-2-40-8-68-18-96M66 276c0-48 4-82 12-112M71 276c3-34 12-58 26-78M56 276c-6-22-16-40-30-52" fill="none" stroke="#3f6256" stroke-width="5" stroke-linecap="round"/>')}${sway(5, 416, 166, '<path d="M412 168c-1-20-4-34-9-46M417 168c1-24 5-40 10-54M422 168c3-16 8-26 15-34" fill="none" stroke="#3f6256" stroke-width="4" stroke-linecap="round"/>')}`
};

/** The picture that belongs to an article. Decoration beside the title, so it stays out of the reading order. */
export const picture = slug => `<svg class="sw-picture" viewBox="0 0 480 340" aria-hidden="true" focusable="false">${drawings[slug] ?? `<path d="${blob.a}" fill="#dde9e2"/>${sprig(230, 270, 1.300)}`}</svg>`;

/** The paper itself: a sheet whose free corner is always a little dog-eared. Lift says how far it is turned up at rest. Drawn to size in the browser. */
export function sheetPaper(width, height, tone = '#fffdf8', lift = 0) {
  const {page, flap, shade} = paper(width, height, lift);
  return `<svg class="sw-paper" data-paper="${lift}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="sw-paper-shadow" d="${page}" fill="#4a1f3f"/><path data-part="page" d="${page}" fill="${tone}"/><path data-part="shade" d="${shade}" fill="#4a1f3f" opacity=".13"/><path data-part="flap" d="${flap}" fill="#ecd9b8"/></svg>`;
}


const birds = Array.from({length: 3}, (_, index) => `<path d="${bird(index, 1)}"/>`).join('');
const layer = (name, inner, box = '0 0 1440 900') => `<svg class="sw-dawn-${name}" viewBox="${box}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${inner}</svg>`;
const ridge = 'M0 668C150 612 330 604 500 652S820 700 980 664 1290 590 1440 640V900H0Z';
const slope = 'M0 742C190 690 380 700 560 734S860 722 1010 700 1300 706 1440 760V900H0Z';
const meadow = 'M0 806C220 760 420 770 640 806S1120 838 1440 786V900H0Z';
/** Two kinds of tree: a broad one with an open, uneven crown, and a slender one that bends more. */
export const tree = (x, y, size, turn) => put(x, y, size, `<path d="M-5 3C-3-16-3-30-4-46L-19-68l4-3 14 15 2-26h4l0 26 13-17 4 3L6-42C5-26 5-12 8 3Z" fill="#3f5a4c"/>${sway(turn, 0, -24, '<path d="M-52-58C-60-70-50-86-38-88-30-108-8-116 8-110 26-116 42-104 46-92 60-86 64-68 54-58 44-46 26-52 16-46 0-40-12-46-22-48-34-46-46-48-52-58Z" fill="#527567"/><path d="M-46-62C-50-72-42-82-32-84-24-100-8-106 4-102 14-104 20-98 18-90 8-88 6-78-6-76-12-66-30-70-34-62-40-58-44-58-46-62Z" fill="#668779"/>')}`);
export const poplar = (x, y, size, turn) => put(x, y, size, `<path d="M-3 3V-30h6V3Z" fill="#3f5a4c"/>${sway(turn, 0, -14, '<path d="M1-154C12-134 20-108 21-82 22-56 18-28 4-18-2-14-10-16-14-24-22-42-21-70-17-94-13-118-7-138 1-154Z" fill="#527567"/><path d="M1-154C-7-138-13-118-17-94-21-70-22-42-14-24-6-44-6-70-4-94-3-116-1-136 1-154Z" fill="#668779"/>')}`);
// The house the day began in, seen from outside: the arched window, a door to walk in by, and the washing.
const cottage = `<g><g transform="translate(-14 0)"><path d="M948 620h15v-26h-15z" fill="#a8789a"/><path d="M945 591h21v6h-21z" fill="#5b2a4e"/><path d="M868 714v-66h112v66z" fill="#f3e6cf"/><path d="M858 653l18-47h98l17 47z" fill="#7a4069"/><path d="M858 653h133v6H858z" fill="#5b2a4e"/><path d="M792 714v-74l42-44 42 44v74z" fill="#fffdf8"/><path d="M864 628l12 12v74h-12z" fill="#eedcc2"/><path d="M783 650l51-54 51 54" fill="none" stroke="#5b2a4e" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M819 694v-32a15 15 0 0 1 30 0v32z" fill="#f0b84f"/><path d="M834 647v47M819 671h30" stroke="#fffdf8" stroke-width="3"/><path d="M814 696h40" stroke="#dcc7a5" stroke-width="5" stroke-linecap="round"/>
<path d="M890 714v-50h28v50z" fill="#dcc7a5"/><path d="M893.500 714v-46.500h21V714z" fill="#2f5547"/><path d="M898 672h12v13h-12z" fill="#f0b84f"/><circle cx="911" cy="694" r="1.800" fill="#f0b84f"/><path d="M884 715h40" stroke="#dcc7a5" stroke-width="6" stroke-linecap="round"/>
<path d="M938 672h28v24h-28z" fill="#f0b84f"/><path d="M952 672v24M938 684h28" stroke="#fffdf8" stroke-width="3"/><path d="M938 672h28v24h-28z" fill="none" stroke="#fffdf8" stroke-width="4"/></g>
<path d="M966 658c52 20 112 20 168 2" fill="none" stroke="#3f6256" stroke-width="2.500"/><path d="M1134 712v-56" stroke="#3f6256" stroke-width="6" stroke-linecap="round"/>${[[992, 667, 24, 32, '#fffdf8'], [1024, 671, 20, 22, '#7a4069'], [1054, 673, 24, 34, '#fffdf8'], [1088, 670, 20, 24, '#e0a33b']].map(([x, y, w, h, fill], index) => sway(-26 - index * 4, x + w / 2, y, `<path d="M${x} ${y}h${w}l2 ${h}h-${w}z" fill="${fill}"/>`)).join('')}</g>`;

const dawn = `<div class="sw-dawn-scene" aria-hidden="true">
      ${layer('glow', '<circle cx="720" cy="620" r="520" fill="#f3c768" opacity=".16"/><circle cx="720" cy="620" r="384" fill="#f3c768" opacity=".28"/><circle cx="720" cy="620" r="276" fill="#efb954" opacity=".38"/>')}
      ${layer('sun', '<circle cx="720" cy="620" r="194" fill="#e0a33b"/>')}
      <div class="sw-dawn-dusk"></div>
      ${layer('birds', `<g fill="#5b2a4e">${birds}</g>`)}
      ${layer('land', `<path d="${ridge}" fill="#b3c8ba"/><path d="${slope}" fill="#86a394"/><path d="M877 716h30c-6 34-82 42-114 76s-42 66-32 108H648c0-58 40-96 114-128 54-23 110-26 115-56z" fill="#f3e6cf"/>${cottage}${poplar(452, 716, .92, 5)}${poplar(484, 720, .74, 6)}${tree(556, 728, 1.020, 3)}${tree(1236, 722, .96, 3)}${poplar(1306, 728, .86, 5)}${tree(180, 708, 1.050, 3)}${poplar(262, 706, .8, 5)}<path d="${meadow}" fill="#5f7f73"/><path d="M0 868C300 828 620 850 860 868S1260 878 1440 850V900H0Z" fill="#2f5547"/>${sprig(1000, 850, .62, 8)}${sprig(1034, 856, .46, 22)}${sprig(424, 846, .58, -4)}${sprig(110, 852, .7, 10)}${sprig(1330, 852, .7, -2)}`)}
      ${layer('shade', `<path d="${ridge}" fill="#4a1f3f"/>`)}
    </div>`;

export function ending({articles = []}) {
  const stories = articles.map(item => ({slug: item.slug, href: escapeHtml(safeHref(item.href)), title: whole(item.title), description: escapeHtml(item.description)}));
  // The planning article opens the pile when it is there. It is the easiest one to pick up.
  const first = Math.max(0, stories.findIndex(story => story.slug === 'a-movement-week-that-fits'));
  const pile = stories.length ? [stories[first], ...stories.filter((_, index) => index !== first)] : [];
  const sizes = [[690, 640], [500, 260], [500, 260]], tones = ['#fffdf8', '#f6f8f1', '#fff6e0'];
  return `<section class="sw-journal v-container" data-sw-pages aria-labelledby="sw-journal-title">
      <header class="sw-section-head sw-section-head-row"><div data-arrive><p class="sw-kicker">The Form journal</p><h2 id="sw-journal-title">Reading for the way back.</h2></div><a class="sw-link" href="/variations/second-wind/journal/">All articles</a></header>
      <div class="sw-pile">${pile.map((story, index) => `<article class="sw-sheet${index ? '' : ' sw-sheet-lead'}" data-arrive${index ? '' : '="gust"'}>${sheetPaper(...sizes[index % 3], tones[index % 3])}${picture(story.slug)}<div class="sw-sheet-copy"><h3><a href="${story.href}">${story.title}</a></h3><p>${story.description}</p><span class="sw-sheet-more">Read the article</span></div></article>`).join('')}</div>
    </section>

    <section class="sw-dawn" aria-labelledby="sw-closing-title">
      ${dawn}
      <div class="sw-dawn-copy v-container"><h2 id="sw-closing-title" data-arrive>Begin again, <em>at your own pace.${swash}</em></h2><p>No account is needed to look around. Real memberships are not open yet.</p><a class="v-button" href="#adapt">Try the 20-minute day</a></div>
    </section>`;
}
