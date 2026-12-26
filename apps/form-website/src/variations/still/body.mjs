import {escapeHtml as esc} from '../../shell.mjs';
import {BASE, buildSession} from '../../../public/session-model.mjs';
import {MOVES, shapes} from '../../../public/still-figure.mjs';

// Movements come from the shared fictional session, so this section can never drift from it.
const block = (state, id) => buildSession({...BASE, ...state}).blocks.find(item => item.id === id).name;
const strength = [['legs', 'Legs', block({}, 'squat')], ['back', 'Back', block({}, 'pull')], ['chest', 'Chest and arms', block({}, 'push')]];
const quiet = [['spine', 'Spine', block({mode: 'calm'}, 'spine')], ['hips', 'Hips', block({mode: 'calm'}, 'hips')], ['shoulders', 'Shoulders', block({mode: 'calm'}, 'shoulders')]];
const FIRST = 'legs';

const side = (name, title, parts) => `<div class="st-body-side st-body-${name}"><h3>${title}</h3><ul>${parts.map(([id, label, movement]) => `<li><button type="button" class="st-bodypart" data-bodypart="${id}" aria-pressed="${id === FIRST}"><strong>${esc(label)}</strong><span>${esc(movement)}</span></button></li>`).join('')}</ul></div>`;

const start = shapes(FIRST, MOVES[FIRST].b);
const path = (name, cls) => `<path data-draw="${name}" class="${cls}" d="${start[name]}"/>`;
const light = index => { const spot = start.glow[index] ?? {cx: 0, cy: 0, r: 0}; return `<circle data-glow cx="${spot.cx}" cy="${spot.cy}" r="${spot.r}" fill="url(#st-f-glow)"/>`; };

/** One adult in profile. The drawing is complete here; the browser only moves it. */
const figure = `<svg class="st-figure" viewBox="0 -36 330 412" aria-hidden="true" focusable="false">
  <defs><radialGradient id="st-f-glow"><stop offset="0" stop-color="var(--lit)" stop-opacity=".98"/><stop offset=".5" stop-color="var(--lit)" stop-opacity=".78"/><stop offset="1" stop-color="var(--lit)" stop-opacity="0"/></radialGradient>
  <clipPath id="st-f-body"><path data-draw="legs" d="${start.legs}"/><path data-draw="torso" d="${start.torso}"/></clipPath>
  <clipPath id="st-f-sleeve"><path data-draw="sleeve" d="${start.sleeve}"/><path data-draw="arm" d="${start.arm}"/></clipPath></defs>
  <ellipse class="f-ground" cx="160" cy="354" rx="150" ry="9"/>
  <g class="f-prop f-wall"><path d="M233 -30V348"/></g>
  <g class="f-prop f-chair"><path d="M256 170V348M256 172c5 24 5 48 2 84M258 256h54M310 256V348M258 206h1"/></g>
  <g class="f-prop f-bench"><path d="M208 262h100M220 262V348M296 262V348"/></g>
  ${path('farArm', 'f-far')}${path('farLeg', 'f-far')}
  ${path('neck', 'f-skin')}${path('shoe', 'f-shoe')}${path('legs', 'f-legs')}${path('torso', 'f-top')}
  <g data-draw="head" transform="${start.head}"><path class="f-skin" d="M-15 1C-17 -14 -8 -22 2 -22C12 -22 17 -14 16 -6C16 -3 20 2 20 4C20 6 17 6 16 7C16 14 13 20 6 21C-4 22 -14 14 -15 1Z"/><path class="f-hair" d="M15 -10C6 -14 4 -11 1 -5C0 1 -3 3 -5 8C-7 14 -11 15 -15 10C-21 -2 -20 -17 -8 -23C2 -28 15 -23 15 -10Z"/></g>
  <g clip-path="url(#st-f-body)">${light(0)}${light(1)}${light(2)}</g>
  <g data-draw="weight" transform="${start.weight}"><g class="f-weight"><path d="M-3 -14h6v28h-6z"/><rect x="-12" y="-24" width="24" height="12" rx="4"/><rect x="-12" y="12" width="24" height="12" rx="4"/></g><circle class="f-weight-end" r="13"/></g>
  ${path('arm', 'f-skin')}${path('sleeve', 'f-top f-sleeve')}
  <g clip-path="url(#st-f-sleeve)" class="f-sleeve-light">${light(0)}${light(1)}</g>
</svg>`;

/** What a week can look after, body part by body part. Every part is readable before anything is tapped. */
export const bodySection = () => `<section class="st-body" aria-labelledby="st-body-title"><div class="v-container st-body-grid" data-body data-show="${FIRST}">
      <header class="st-body-head"><h2 id="st-body-title">The whole body, part by part.</h2><p>Strength days build. Quieter days loosen. Choose a part to see how it moves.</p></header>
      ${side('strength', 'On a strength day', strength)}
      <div class="st-body-figure">${figure}</div>
      ${side('quiet', 'On a quieter day', quiet)}
      <p class="st-fine">Movements from the fictional example. Not exercise instruction.</p>
    </div></section>`;
