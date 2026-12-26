// The paper figure from the Form app, on the web: 15 paper cards on pivots, seen from the side.
// It is drawn in a still pose and moves for a few repetitions when asked, then rests.
import {calm} from './second-wind-breeze.mjs';

// id, parent, joint, sign, pivot x, pivot y, tone, side, outline
const PARTS = [
  ['pelvis', -1, 'pelvis', 1, 0, 0, 'trousers', 'center', 'M-12 -8 L12 -8 C14 -2 13.5 6 9.5 10.5 L-10 10 C-14 4 -14.5 -2 -12 -8 Z'],
  ['torso', 0, 'spine', 1, 0, -6, 'shirt', 'center', 'M-11 -2 C-13.5 -20 -14 -44 -10 -58 C-4 -63.5 6 -63 10.5 -57 C14.5 -46 13 -24 11.5 -2 Z'],
  ['head', 1, 'neck', 1, 0, -56, 'skin', 'center', 'M-5 -53 L-4.5 -58.5 C-14.5 -61 -13.5 -82.5 0.5 -82 C12 -81.5 14 -71 12.5 -67 L14.5 -63.5 L11.5 -62 C10.5 -58.5 7 -57.5 4.5 -57.5 L5 -53 Z'],
  ['upperArmNear', 1, 'shoulderNear', -1, 0, -52, 'sleeve', 'near', 'M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z'],
  ['forearmNear', 3, 'elbowNear', -1, 0, -18, 'skin', 'near', 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z'],
  ['handNear', 4, 'wristNear', -1, 0, 12, 'skin', 'near', 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z'],
  ['upperArmFar', 1, 'shoulderFar', -1, 0, -52, 'shirt', 'far', 'M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z'],
  ['forearmFar', 6, 'elbowFar', -1, 0, -18, 'skin', 'far', 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z'],
  ['handFar', 7, 'wristFar', -1, 0, 12, 'skin', 'far', 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z'],
  ['thighNear', 0, 'hipNear', -1, 0, 2, 'trousers', 'near', 'M-9 -3 C-10.5 14 -8.5 34 -7 50 L7.5 50 C8.5 34 10.5 14 9.5 -3 Z'],
  ['shinNear', 9, 'kneeNear', 1, 0, 48, 'trousers', 'near', 'M-6.5 45.5 L7 45.5 C6.2 62 5.6 80 5.2 93 L-5 93 C-5.6 80 -6.2 62 -6.5 45.5 Z'],
  ['footNear', 10, 'ankleNear', -1, 0, 92, 'shoe', 'near', 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z'],
  ['thighFar', 0, 'hipFar', -1, 0, 2, 'trousers', 'far', 'M-9 -3 C-10.5 14 -8.5 34 -7 50 L7.5 50 C8.5 34 10.5 14 9.5 -3 Z'],
  ['shinFar', 12, 'kneeFar', 1, 0, 48, 'trousers', 'far', 'M-6.5 45.5 L7 45.5 C6.2 62 5.6 80 5.2 93 L-5 93 C-5.6 80 -6.2 62 -6.5 45.5 Z'],
  ['footFar', 13, 'ankleFar', -1, 0, 92, 'shoe', 'far', 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z']
];
const JOINTS = ['pelvis', 'spine', 'neck', 'shoulderNear', 'elbowNear', 'wristNear', 'shoulderFar', 'elbowFar', 'wristFar', 'hipNear', 'kneeNear', 'ankleNear', 'hipFar', 'kneeFar', 'ankleFar'];
const PAINT = [6, 7, 8, 12, 13, 14, 1, 2, 0, 9, 10, 11, 3, 4, 5];
const JOINT_OF = PARTS.map(part => JOINTS.indexOf(part[2]));
const TONES = {trousers: '#3f6256', shoe: '#3a1731'};
const FAR_TONES = {trousers: '#2f5547', shoe: '#2b1e2b'};

// Each movement: two key poses in the joint order above, the part that stays planted, and what the hands hold.
const FOOT = {part: 11, offset: [0, 0]};
export const MOVES = {
  squat: {anchor: FOOT, at: [104, 220], hold: 'goblet', ms: 2300, start: [0, 0, 0, 24, 142, 0, 22, 142, 0, 0, 0, 0, 0, 0, 0], end: [40, 5, -25, 40, 136, 0, 38, 136, 0, 115, 110, 35, 115, 110, 35]},
  row: {box: '10 74 220 164', anchor: FOOT, at: [96, 220], hold: 'near', ms: 1900, start: [64, 3, -22, 67, 4, 0, 74, 6, 0, 82, 30, 12, 82, 30, 12], end: [62, 2, -20, -18, 98, 0, 74, 6, 0, 80, 30, 12, 80, 30, 12]},
  press: {box: '10 104 220 134', anchor: {part: 0, offset: [-12, 0]}, at: [128, 212], hold: 'both', ms: 2100, start: [-90, 0, 8, 90, 4, 0, 86, 4, 0, 48, 104, -34, 40, 100, -30], end: [-90, 0, 8, 14, 78, 0, 10, 80, 0, 48, 104, -34, 40, 100, -30]},
  carry: {anchor: FOOT, at: [104, 220], hold: 'near', ms: 1500, walk: true, start: [2, 0, -2, 2, 2, 0, -16, 12, 0, 20, 6, -13, -18, 14, 16], end: [2, 0, -2, 3, 2, 0, 18, 12, 0, -18, 14, 16, 20, 6, -13]},
  // Lying on the back, one arm and the opposite leg reach away and come home again.
  deadbug: {box: '0 104 230 134', anchor: {part: 0, offset: [-12, 0]}, at: [128, 221], ms: 2600, start: [-90, 0, 4, 90, 4, 0, 86, 4, 0, 90, 90, 0, 86, 88, 0], end: [-90, 0, 4, 90, 4, 0, 158, 4, 0, 18, 12, 0, 86, 88, 0]},
  // Hands on hips, head up: the end of a session.
  proud: {anchor: FOOT, at: [104, 220], ms: 2400, start: [0, -2, -10, -44, 92, 0, -40, 90, 0, 2, 0, 2, -5, 0, 5], end: [0, -4, -16, -46, 94, 0, -42, 92, 0, 2, 0, 2, -5, 0, 5]},
  stand: {anchor: FOOT, at: [104, 220], ms: 1200, start: [0, 0, 0, 4, 2, 0, -3, 2, 0, 0, 0, 0, 0, 0, 0], end: [0, 0, 0, 4, 2, 0, -3, 2, 0, 0, 0, 0, 0, 0, 0]}
};

// Where the work is felt, as soft patches on the cards: [card, x, y, rx, ry].
const PLACES = {
  squat: [[9, 0, 20, 8.5, 20], [0, -4, 2, 9, 8]],
  row: [[1, -6, -40, 6.5, 19], [3, -1, -38, 5, 12]],
  press: [[1, 5, -46, 7, 11], [3, 1, -36, 5.5, 14]],
  carry: [[4, 0, -4, 4, 13], [1, 7, -22, 4.5, 14]],
  deadbug: [[1, 6, -22, 6, 15], [0, 6, 0, 5, 6]],
  proud: [],
  stand: []
};

const turn = (x, y, degrees) => { const angle = degrees * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle); return [x * cos - y * sin, x * sin + y * cos]; };
function solve(angles, anchor, at) {
  const out = [];
  PARTS.forEach(([, parent, , sign, px, py], index) => {
    const local = sign * angles[JOINT_OF[index]];
    if (parent < 0) { out.push([px, py, local]); return; }
    const from = out[parent], [dx, dy] = turn(px - PARTS[parent][4], py - PARTS[parent][5], from[2]);
    out.push([from[0] + dx, from[1] + dy, from[2] + local]);
  });
  const card = out[anchor.part], [ox, oy] = turn(...anchor.offset, card[2]), shift = [at[0] - card[0] - ox, at[1] - card[1] - oy];
  return out.map(([x, y, angle]) => [x + shift[0], y + shift[1], angle]);
}

const round = value => Math.round(value * 100) / 100;
function place(name, part) {
  const move = MOVES[name], angles = move.start.map((value, index) => value + (move.end[index] - value) * part);
  const solved = solve(angles, move.anchor, move.at);
  if (move.walk) { // Whichever foot is lower stands on the floor.
    const floor = Math.max(solved[11][1], solved[14][1]) - 220;
    const drift = 104 - solved[0][0];
    for (const card of solved) { card[1] -= floor; card[0] += drift; }
  }
  return solved.map(([x, y, angle], index) => `translate(${round(x)} ${round(y)}) rotate(${round(angle)}) translate(${-PARTS[index][4]} ${-PARTS[index][5]})`);
}

// Four people, one for each movement, so the session is not all one body. Tones: near, then far.
const TIED = 'M-8 -60C-17 -78 -7 -89 3 -87 12 -86 15 -78 12 -73 5 -78 -1 -74 -2 -66-3 -62-5 -60-8 -60ZM-10 -90.5A6.5 6.5 0 1 1 -10 -77.5 6.5 6.5 0 1 1 -10 -90.5Z';
const SHORT = 'M-8.5 -63C-16 -78 -7 -88 3 -86.5 11 -86 14.5 -80 12.5 -75.5 6 -79 1 -76 -.5 -70-2.5 -66-5 -63-8.5 -63Z';
const BOB = 'M-11 -54C-19 -72 -9 -90 3 -88 13 -87 15 -78 12 -73 5 -78 0 -74 -1 -66 0 -58-4 -53-11 -54Z';
const PEOPLE = {
  squat: {hair: TIED, tint: '#b9b0b8', skin: ['#cf9a74', '#b37f5b'], shirt: ['#7a4069', '#5b2a4e'], sleeve: ['#9a6089']},
  row: {hair: SHORT, tint: '#4a3a40', skin: ['#8a5a3c', '#734830'], shirt: ['#a8789a', '#8a5c7d'], sleeve: ['#c39db7']},
  press: {hair: SHORT, tint: '#c9c2c4', skin: ['#d9a883', '#bd8c69'], shirt: ['#5b2a4e', '#47203d'], sleeve: ['#7a4069']},
  carry: {hair: BOB, tint: '#7d4a2c', skin: ['#c98d63', '#ad7550'], shirt: ['#7a4069', '#5b2a4e'], sleeve: ['#9a6089']}
};
PEOPLE.stand = PEOPLE.proud = PEOPLE.squat;
PEOPLE.deadbug = PEOPLE.press;
const bell = (x, y, size) => `<g><rect x="${x - size}" y="${y - 3}" width="${size * 2}" height="6" rx="3" fill="#a8949f"/><rect x="${x - size}" y="${y - 9}" width="9" height="18" rx="4" fill="#3a1731"/><rect x="${x + size - 9}" y="${y - 9}" width="9" height="18" rx="4" fill="#3a1731"/></g>`;
const held = {
  goblet: {5: `<rect x="-9" y="12" width="18" height="12" rx="4" fill="#3a1731"/><rect x="-4" y="22" width="8" height="10" rx="3" fill="#a8949f"/><rect x="-9" y="30" width="18" height="12" rx="4" fill="#3a1731"/>`},
  near: {5: bell(0, 20, 17)},
  both: {5: bell(0, 20, 12), 8: bell(0, 20, 12)}
};

/** A figure as SVG, standing in the first pose of its movement. Decorative unless a title is given. */
export function figure(name, {title = '', ground = true, bare = false, box = MOVES[name].box ?? '10 34 220 204'} = {}) {
  const who = PEOPLE[name], spots = place(name, 0), props = bare ? {} : held[MOVES[name].hold] ?? {};
  const cards = PAINT.map(index => {
    const [, , , , , , tone, side, outline] = PARTS[index];
    const patches = PLACES[name].filter(([card]) => card === index).map(([, x, y, rx, ry]) => `<ellipse class="sw-felt" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#f0b84f"/>`).join('');
    return `<g data-card="${index}" transform="${spots[index]}">${side === 'far' ? props[index] ?? '' : ''}<path d="${outline}" fill="${who[tone]?.[side === 'far' ? 1 : 0] ?? (side === 'far' ? FAR_TONES : TONES)[tone]}"/>${index === 2 ? `<path d="${who.hair}" fill="${who.tint}"/>` : ''}${patches}${side === 'far' ? '' : props[index] ?? ''}</g>`;
  }).join('');
  const mat = ground ? '<path d="M22 224c40-5 150-6 196-1 8 1 8 9 0 10-50 4-150 4-196 0-8-1-8-8 0-9Z" fill="#86a394"/>' : '';
  return `<svg class="sw-figure" data-figure="${name}" viewBox="${box}" ${title ? `role="img" aria-label="${title}"` : 'aria-hidden="true" focusable="false"'}>${mat}${cards}</svg>`;
}

const playing = new WeakMap();
/** Moves a figure through its movement a few times, then rests. A new call takes over from the last one. */
export function play(svg, reps = 2) {
  const name = svg.dataset.figure, move = MOVES[name], cards = [...svg.querySelectorAll('[data-card]')];
  const draw = part => { const spots = place(name, part); for (const card of cards) card.setAttribute('transform', spots[Number(card.dataset.card)]); };
  const run = {};
  playing.set(svg, run);
  if (calm()) { draw(0); return; }
  const start = performance.now(), length = move.ms * reps;
  const tick = now => {
    if (playing.get(svg) !== run) return;
    const age = now - start;
    if (age >= length || !svg.isConnected) { draw(0); return; }
    draw((1 - Math.cos(age / move.ms * 2 * Math.PI)) / 2);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Draws one still moment of the movement, 0 to 1. */
export function hold(svg, part) { const spots = place(svg.dataset.figure, part); for (const card of svg.querySelectorAll('[data-card]')) card.setAttribute('transform', spots[Number(card.dataset.card)]); }
