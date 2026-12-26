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
const bubble = (x, y, size, fill, inner) => put(x, y, size, `<path d="M-46-6C-46-34-26-50 2-50S50-34 50-6 30 38 2 38c-8 0-15-1-21-3l-20 14 3-24C-42 17-46 6-46-6z" fill="${fill}"/>${inner}`);
const asks = fill => `<text x="2" y="17" text-anchor="middle" font-family="Young Serif, Georgia, serif" font-size="60" fill="${fill}">?</text>`;
const blob = {
  a: 'M44 176C28 82 122 20 232 30s212 14 214 128-88 158-214 154S58 262 44 176Z',
  b: 'M34 150C44 58 150 34 252 24s198 50 194 140-70 150-192 152S24 246 34 150Z',
  c: 'M58 120C96 34 204 18 300 34s164 86 140 172-110 116-222 108S20 206 58 120Z'
};

/** The honey underline. It runs on past the words and becomes the breeze. */
export const swash = '<svg class="sw-swash" viewBox="0 0 900 150" aria-hidden="true" focusable="false"><path class="sw-swash-under" pathLength="1" d="M5 44C72 34 150 31 236 33.5S356 38 395 42"/><path class="sw-swash-run" pathLength="1" d="M300 39c96 3 170 30 262 24s150-60 204-44c40 12 30 62-8 60s-32-52 12-66 96-8 128 2"/><path class="sw-swash-run sw-swash-low" pathLength="1" d="M60 58c128-10 236-4 330 6s190 36 300 34 130-12 170-14"/></svg>';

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

  // Which way in? A friendly entrance with a ramp, and a question for the people who run it.
  'ask-about-access-before-a-visit': `<path d="${blob.b}" fill="#f8e7c4"/>${shadow(232, 302, 190, 8)}<path d="M150 116a14 14 0 0 1 14-14h176a14 14 0 0 1 14 14v184H150z" fill="#fffdf8"/><path d="M334 102h6a14 14 0 0 1 14 14v184h-20z" fill="#eedcc2"/><path d="M206 300v-94a46 46 0 0 1 92 0v94z" fill="#5b2a4e"/><path d="M252 162v138" stroke="#3f1c36" stroke-width="4"/><circle cx="242" cy="238" r="5" fill="#e0a33b"/><circle cx="262" cy="238" r="5" fill="#e0a33b"/>
<g><path d="M176 120h152l14 34H162z" fill="#7a4069"/><path d="M201 120h26l-1 34h-32zM252 120h25l9 34h-34zM303 120h25l14 34h-32z" fill="#fffdf8"/><path d="M162 154a15 15 0 0 0 30 0 15 15 0 0 0 30 0 15 15 0 0 0 30 0 15 15 0 0 0 30 0 15 15 0 0 0 30 0 15 15 0 0 0 30 0z" fill="#e0a33b"/></g>
<path d="M36 302l170-30v30z" fill="#86a394"/><path d="M206 272h100v30H206z" fill="#5f7f73"/><path d="M52 266l154-28M52 266v32M130 252v34M206 238v34" fill="none" stroke="#3f6256" stroke-width="7" stroke-linecap="round"/>${pot(392, 304, .5)}${sprig(392, 250, .62, 4)}${bubble(398, 82, .84, '#5f7f73', asks('#fffdf8'))}`,

  // Questions first, weights second.
  'before-your-first-strength-plan': `<path d="${blob.a}" fill="#f8e7c4"/><path d="M196 226h160l58 78H92z" fill="#ffe9b4" opacity=".8"/>${shadow(150, 302, 66, 8)}${shadow(326, 302, 106, 8)}
<g><path d="M118 206c-8-46 8-66 32-66s40 20 32 66" fill="none" stroke="#5b2a4e" stroke-width="17"/><path d="M150 186c40 0 62 28 62 60 0 26-12 44-24 52h-76c-12-8-24-26-24-52 0-32 22-60 62-60z" fill="#7a4069"/><path d="M108 226c8-14 20-20 34-21" fill="none" stroke="#a8789a" stroke-width="8" stroke-linecap="round"/></g>${dumbbell(326, 300, .82)}
<g data-drift="20 -16 6">${bubble(222, 104, 1.050, '#5b2a4e', asks('#f8e7c4'))}</g><g data-drift="34 -10 -8">${bubble(328, 150, .74, '#fffdf8', '<g fill="#e0a33b"><circle cx="-18" cy="-6" r="8"/><circle cx="4" cy="-6" r="8"/><circle cx="26" cy="-6" r="8"/></g>')}</g><g data-drift="44 -26 10">${bubble(396, 78, .86, '#5f7f73', asks('#fffdf8'))}</g>`,

  // Instructions kept where they can be read: a tabbed folder and a pair of reading glasses.
  'keep-your-discharge-instructions-readable': `<path d="${blob.c}" fill="#f8e7c4"/>${shadow(226, 304, 150, 9)}<path d="M92 116a14 14 0 0 1 14-14h60l18 20h154a14 14 0 0 1 14 14v156H92z" fill="#5b2a4e"/>${sway(5, 220, 280, `<g transform="rotate(-5 220 190)"><rect x="118" y="52" width="190" height="230" rx="8" fill="#fffdf8"/><rect x="138" y="76" width="112" height="13" rx="6" fill="#5b2a4e"/>${lines(138, 104, [148, 130, 140], 18)}</g>`)}<g fill="#e0a33b"><path d="M352 150h22a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-22z"/><path d="M352 196h22a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-22z" fill="#5f7f73"/><path d="M352 242h22a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-22z" fill="#a8789a"/></g>
<path d="M72 180a14 14 0 0 1 14-15h252a14 14 0 0 1 14 14l-6 110a14 14 0 0 1-14 13H96a14 14 0 0 1-14-13z" fill="#7a4069"/><rect x="108" y="194" width="92" height="30" rx="8" fill="#f1e2eb"/>
<g transform="rotate(-7 300 262)" fill="none" stroke="#3f1c36" stroke-width="9" stroke-linecap="round"><g fill="#fffdf8" fill-opacity=".72"><path d="M212 240h66c4 0 6 4 5 9-3 26-14 42-38 42s-35-16-38-42c-1-5 1-9 5-9z"/><path d="M314 240h66c4 0 6 4 5 9-3 26-14 42-38 42s-35-16-38-42c-1-5 1-9 5-9z"/></g><path d="M283 252c8-8 18-8 26 0M385 246l34-8"/></g>`,

  // Stepping stones: one missing, and the bird crosses anyway.
  'review-your-week-without-chasing-a-streak': `<path d="${blob.b}" fill="#cfe0d8"/><circle cx="350" cy="92" r="58" fill="#f3c768" opacity=".45"/><circle cx="350" cy="92" r="38" fill="#e0a33b"/><g fill="none" stroke="#fffdf8" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M84 160h44M330 176h52M196 262h40M112 236h22M398 224h20M210 148h26"/></g>
${[[92, 276, 40, '#5b2a4e', '#7a4069'], [156, 230, 33, '#3f6256', '#5f7f73'], [220, 202, 36, '#5b2a4e', '#7a4069'], [330, 220, 38, '#5b2a4e', '#7a4069'], [384, 262, 30, '#3f6256', '#5f7f73'], [318, 284, 36, '#5b2a4e', '#a8789a']].map(([x, y, r, side, top]) => `<ellipse cx="${x}" cy="${y + 11}" rx="${r}" ry="${r * .42}" fill="${side}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .42}" fill="${top}"/>`).join('')}<g fill="none" stroke="#fffdf8" stroke-width="4"><ellipse cx="276" cy="216" rx="12" ry="4.500"/><ellipse cx="276" cy="216" rx="23" ry="9" opacity=".6"/></g>
<g data-drift="30 -34 -12"><path d="M190 182c-6-24 10-42 32-42 10 0 17 6 21 13l15 3-13 9c0 22-14 32-30 32-9 0-20-4-25-15z" fill="#fffdf8"/><path d="M176 176c10-22 30-24 46-12-2 18-18 26-46 12z" fill="#e0a33b"/><circle cx="231" cy="156" r="3.500" fill="#3f1c36"/><path d="M210 196v8M220 196v8" stroke="#3f1c36" stroke-width="3.500" stroke-linecap="round"/></g>${sway(9, 62, 252, '<path d="M62 252c-2-40-10-66-20-92M68 252c2-44 8-74 18-104M56 252c-8-24-18-40-30-52" fill="none" stroke="#5f7f73" stroke-width="6" stroke-linecap="round"/><path d="M88 134l-7 32" stroke="#7a4069" stroke-width="12" stroke-linecap="round"/><path d="M39 148l6 26" stroke="#7a4069" stroke-width="10" stroke-linecap="round"/>')}`
};

/** The picture that belongs to an article. Decoration beside the title, so it stays out of the reading order. */
export const picture = slug => `<svg class="sw-picture" viewBox="0 0 480 340" aria-hidden="true" focusable="false">${drawings[slug] ?? `<path d="${blob.a}" fill="#dde9e2"/>${sprig(230, 270, 1.300)}`}</svg>`;

/** The paper itself: a sheet whose free corner is always a little dog-eared. Lift says how far it is turned up at rest. Drawn to size in the browser. */
export function sheetPaper(width, height, tone = '#fffdf8', lift = 0) {
  const {page, flap, shade} = paper(width, height, lift);
  return `<svg class="sw-paper" data-paper="${lift}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="sw-paper-shadow" d="${page}" fill="#4a1f3f"/><path data-part="page" d="${page}" fill="${tone}"/><path data-part="shade" d="${shade}" fill="#4a1f3f" opacity=".13"/><path data-part="flap" d="${flap}" fill="#ecd9b8"/></svg>`;
}


const birds = Array.from({length: 5}, (_, index) => `<path d="${bird(index, 1)}"/>`).join('');
const layer = (name, inner, box = '0 0 1440 900') => `<svg class="sw-dawn-${name}" viewBox="${box}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${inner}</svg>`;
const ridge = 'M0 668C150 612 330 604 500 652S820 700 980 664 1290 590 1440 640V900H0Z';
const slope = 'M0 742C190 690 380 700 560 734S860 722 1010 700 1300 706 1440 760V900H0Z';
const meadow = 'M0 806C220 760 420 770 640 806S1120 838 1440 786V900H0Z';
const tree = (x, y, size, turn) => put(x, y, size, `<path d="M0 0V-60" stroke="#3f6256" stroke-width="7" stroke-linecap="round"/>${sway(turn, 0, -20, '<path d="M0-22C-34-24-40-66-22-92-12-112 14-112 24-92 40-64 34-24 0-22Z" fill="#5f7f73"/><path d="M2-24C26-28 34-62 22-90 14-60 14-40 2-24Z" fill="#3f6256"/>')}`);
// The room from the top of the page, seen from outside: the same arched window, the same washing.
const cottage = `<g><path d="M868 700v-74l58-44 58 44v78z" fill="#fffdf8"/><path d="M948 598l36 28v78h-30z" fill="#eedcc2"/><path d="M852 634l74-58 74 58" fill="none" stroke="#7a4069" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M906 700v-44a19 19 0 0 1 38 0v44z" fill="#e0a33b"/><path d="M906 700v-44a19 19 0 0 1 12-17c2 20-1 42-12 61z" fill="#fffdf8"/><path d="M925 638v62M906 668h38" stroke="#fffdf8" stroke-width="3"/><path d="M984 640c60 24 118 26 176 4" fill="none" stroke="#3f6256" stroke-width="2.500"/><path d="M1160 706v-68" stroke="#3f6256" stroke-width="6" stroke-linecap="round"/>${[[1012, 649, 26, 34, '#fffdf8'], [1046, 656, 22, 24, '#7a4069'], [1076, 659, 26, 36, '#fffdf8'], [1110, 657, 22, 26, '#e0a33b']].map(([x, y, w, h, fill], index) => sway(-26 - index * 4, x + w / 2, y, `<path d="M${x} ${y}h${w}l2 ${h}h-${w}z" fill="${fill}"/>`)).join('')}</g>`;

const dawn = `<div class="sw-dawn-scene" aria-hidden="true">
      ${layer('glow', '<circle cx="720" cy="620" r="520" fill="#f3c768" opacity=".16"/><circle cx="720" cy="620" r="384" fill="#f3c768" opacity=".28"/><circle cx="720" cy="620" r="276" fill="#efb954" opacity=".38"/>')}
      ${layer('sun', '<circle cx="720" cy="620" r="194" fill="#e0a33b"/>')}
      <div class="sw-dawn-dusk"></div>
      ${layer('birds', `<g fill="none" stroke="#5b2a4e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${birds}</g>`)}
      ${layer('land', `<path d="${ridge}" fill="#b3c8ba"/><path d="${slope}" fill="#86a394"/><path d="M916 702c-10 40-90 44-120 84s-40 70-30 114h-120c0-60 40-100 116-134 52-22 108-30 114-64z" fill="#f3e6cf"/>${cottage}${tree(520, 722, 1.150, 7)}${tree(470, 716, .8, 9)}${tree(1230, 722, .9, 8)}${tree(196, 706, 1, 8)}<path d="${meadow}" fill="#5f7f73"/><path d="M0 868C300 828 620 850 860 868S1260 878 1440 850V900H0Z" fill="#2f5547"/>${sprig(1000, 850, .62, 8)}${sprig(1034, 856, .46, 22)}${sprig(424, 846, .58, -4)}${sprig(110, 852, .7, 10)}${sprig(1330, 852, .7, -2)}`)}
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
