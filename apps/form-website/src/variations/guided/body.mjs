import { EQUIPMENT } from '../../../public/session-model.mjs';
import { FLOOR, LIT, LOOP, place, pose, stillTime } from '../../../public/variant-guided-body.mjs';

// The figure is Form's own. Card outlines and paint order are copied from the app's paper figure
// (apps/form/src/features/shared/figure/rig.ts); the hair, the collar and the colours are added here.
const arm = ['M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z', 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z', 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z'];
const leg = ['M-9 -3 C-10.5 14 -8.5 34 -7 50 L7.5 50 C8.5 34 10.5 14 9.5 -3 Z', 'M-6.5 45.5 L7 45.5 C6.2 62 5.6 80 5.2 93 L-5 93 C-5.6 80 -6.2 62 -6.5 45.5 Z', 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z'];
const PATHS = ['M-12 -8 L12 -8 C14 -2 13.5 6 9.5 10.5 L-10 10 C-14 4 -14.5 -2 -12 -8 Z',
  'M-11 -2 C-13.5 -20 -14 -44 -10 -58 C-4 -63.5 6 -63 10.5 -57 C14.5 -46 13 -24 11.5 -2 Z',
  'M-5 -53 L-4.5 -58.5 C-14.5 -61 -13.5 -82.5 0.5 -82 C12 -81.5 14 -71 12.5 -67 L14.5 -63.5 L11.5 -62 C10.5 -58.5 7 -57.5 4.5 -57.5 L5 -53 Z',
  ...arm, ...arm, ...leg, ...leg];
const tones = ['legs', 'top', 'skin', 'top', 'top', 'skin', 'top', 'top', 'skin', 'legs', 'legs', 'shoe', 'legs', 'legs', 'shoe'];
const back = [6, 7, 8, 12, 13, 14, 1, 2, 0, 9, 10, 11], front = [3, 4, 5];
const extras = {
  2: '<path class="guided-body-hair" d="M11.2 -75.4 C10 -83.4 1.5 -86.4 -5.6 -83.6 C-14.4 -80.2 -16.4 -69 -12.2 -61.4 C-10.6 -58.4 -7 -57.6 -5.2 -58.8 C-5.8 -61.6 -4.4 -63.4 -4.6 -65.6 C-5.2 -68.6 -3.4 -71.2 -.8 -71 C1 -70.8 1.6 -69.4 1.8 -66.8 C3.4 -67.2 4 -69.4 3.8 -71.8 C6.4 -72.2 9.6 -73 11.2 -75.4 Z"/><path class="guided-body-ear" d="M-3.4 -68.4 C-3 -70.8 .4 -70.4 .2 -67.6 C0 -65.8 -1.4 -64.2 -2.4 -64.6 C-3.2 -65 -3.6 -66.6 -3.4 -68.4 Z"/>',
  1: '<path class="guided-body-seam" d="M-5.4 -59.4 C-2 -56.6 4 -56.6 7 -59.2"/>'
};
const weight = '<rect x="-12" y="-2" width="24" height="4" rx="1.6"/><rect x="-18" y="-7.5" width="8" height="15" rx="2.6"/><rect x="10" y="-7.5" width="8" height="15" rx="2.6"/>';
const bench = '<path class="guided-body-bench-leg" d="M8 -45H13.5V0H8zM52.5 -45H58V0H52.5z"/><rect class="guided-body-bench-top" y="-50" width="66" height="6.5" rx="2.2"/>';

/** The figure standing in `state`, with one area lit. Cards carry their number so the script can turn them. */
export function figure(state, area) {
  const where = place(state), card = i => `<g data-card="${i}" class="guided-body-${tones[i]}${LIT[area].includes(i) ? ' is-lit' : ''}" transform="${where[i]}"><path d="${PATHS[i]}"/>${extras[i] ?? ''}</g>`;
  const part = (i, name, body) => `<g data-card="${i}" class="guided-body-${name}" transform="${where[i]}">${body}</g>`;
  return `${part(16, 'bench', bench)}${part(17, 'bench', bench)}${back.map(card).join('')}${part(15, 'bell', weight)}${front.map(card).join('')}`;
}

const {dumbbells, gym, bodyweight} = EQUIPMENT, low = name => name.toLowerCase();
const choices = id => `${dumbbells[id]}, ${low(gym[id])} or ${low(bodyweight[id])}`;
// Every exercise name here comes from the shared session examples: the strength day by equipment,
// the hinge drill from its warm-up, and the reaches and hip circles from the calmer day.
const areas = [
  ['lower', 'Lower body', choices('squat'), dumbbells.squat, 'with a dumbbell'],
  ['pull', 'Pull', choices('pull'), dumbbells.pull, 'with a dumbbell'],
  ['push', 'Push', choices('push'), bodyweight.push, 'with no equipment'],
  ['carry', 'Carry', choices('carry'), dumbbells.carry, 'with a dumbbell'],
  ['hips', 'Hips', 'Hinge drill, or hip circles on a calmer day', 'Hinge drill', 'in the warm-up'],
  ['shoulders', 'Shoulders', 'Wall slides and reaches on a calmer day', 'Reaches', 'on a calmer day']
];
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6.5 12.5 4 4 7.5-9"/></svg>';
const choice = ([id, name, all, shows, how], i) => `<button type="button" data-area="${id}" data-shows="${shows}" data-how="${how}" aria-pressed="${!i}"><strong>${name}</strong> <span>${all}</span>${tick}</button>`;

// One soft hill with fine contour lines, and two pale ridges far behind it.
const bell = 'C150 296 170 0 400 0S650 296 800 300Z';
const contours = '<path d="M96 291C176 262 210 34 404 30S600 236 652 268"/><path d="M150 284C218 244 250 70 408 64 500 62 540 118 566 168"/><path d="M212 270C262 214 306 104 404 100 440 99 466 110 486 130M588 206C604 232 622 252 646 270"/>';
const hill = `<svg class="guided-body-hill" viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 300${bell}"/><g>${contours}</g></svg>`;
const ridges = '<svg class="guided-body-ridges" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 400V210C150 128 270 116 420 168S690 262 830 190 1080 40 1230 70 1390 150 1440 176V400Z"/><path d="M0 400V318C160 262 330 250 520 300S860 372 1010 300 1290 180 1440 226V400Z"/></svg>';
// The land of the walk runs out softly above, and the path under the figure ends in the same soft line.
const edge = (name, d) => `<svg class="guided-body-edge guided-body-${name}" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
const above = edge('above', 'M0 0H1440V16C1290 2 1130 8 940 30S560 62 330 46 90 22 0 34Z'), below = edge('below', 'M0 60V52C190 62 360 54 590 34S1010 2 1190 8 1370 28 1440 22V60Z');
// Grass and small stones on the path. They repeat every four steps, so a walk can start again unseen.
const blade = ([x, lean, tall]) => `M${x} ${FLOOR + .8}q${(lean * .15).toFixed(1)} ${(-tall * .6).toFixed(1)} ${lean} ${-tall}`;
const grass = (x, size) => [[-1.6, -4, 5], [-.8, -1.8, 8], [0, .8, 10], [.8, 3.4, 7], [1.5, 5, 4]].map(([dx, lean, tall]) => blade([x + dx * size, +(lean * size).toFixed(1), tall * size])).join('');
const strip = `<g id="guided-body-strip"><path d="${grass(13, .82)}${grass(22, .5)}${grass(66, .56)}${grass(109, .95)}${grass(118, .6)}${grass(147, .44)}"/><ellipse class="guided-body-stone" cx="44" cy="232.4" rx="5" ry="1.3"/><ellipse class="guided-body-stone" cx="53" cy="233.4" rx="2.4" ry=".8"/><ellipse class="guided-body-stone" cx="131" cy="234" rx="4" ry="1.1"/><path d="M78 235.2q11 -1.4 25 0M2 238q8 -1.2 17 0"/></g>`;
const ground = where => `<g class="guided-body-ground" data-card="18" transform="${where}">${strip}${[-4, -3, -2, -1, 1, 2, 3, 4].map(i => `<use href="#guided-body-strip" x="${i * LOOP}"/>`).join('')}</g>`;

export function bodySection() {
  const state = pose('lower', stillTime('lower'));
  return `<section class="guided-body" id="guided-body" aria-labelledby="guided-body-heading" data-area="lower" data-body>
${above}<div class="guided-wrap">
  <div class="guided-body-head"><h2 id="guided-body-heading"><span>The whole body,</span> <span>part by part</span></h2><p class="guided-lede">With dumbbells, in a gym or with no equipment, there is an exercise for each area. <span class="guided-body-live">Choose an area to see one.</span></p></div>
  <div class="guided-body-scene">
    ${ridges}${hill}
    <svg class="guided-body-figure" viewBox="0 0 240 250" aria-hidden="true" focusable="false"><path class="guided-body-earth" d="M-900 ${FLOOR}H1200V1600H-900Z"/>${ground(place(state)[18])}${figure(state, 'lower')}</svg>
    <i data-body-mark></i>
    <p class="guided-body-now" role="status" data-body-now><strong>${areas[0][3]}</strong> <span>${areas[0][4]}</span></p>
  </div>
  <div class="guided-body-areas" role="group" aria-label="Areas of the body">${areas.map(choice).join('')}</div>
  <p class="guided-small guided-body-note">An illustration, not exercise instruction.</p>
</div>${below}
</section>`;
}
