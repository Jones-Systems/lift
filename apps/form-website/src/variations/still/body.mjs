import {escapeHtml as esc} from '../../shell.mjs';
import {BASE, buildSession} from '../../../public/session-model.mjs';

// Movements come from the shared fictional session, so this section can never drift from it.
const block = (state, id) => buildSession({...BASE, ...state}).blocks.find(item => item.id === id).name;
const strength = [['legs', 'Legs', block({}, 'squat')], ['back', 'Back', block({}, 'pull')], ['chest', 'Chest and arms', block({}, 'push')]];
const quiet = [['spine', 'Spine', block({mode: 'calm'}, 'spine')], ['hips', 'Hips', block({mode: 'calm'}, 'hips')], ['shoulders', 'Shoulders', block({mode: 'calm'}, 'shoulders')]];

const side = (name, title, parts) => `<div class="st-body-side st-body-${name}"><h3>${title}</h3><ul>${parts.map(([id, label, movement]) => `<li><button type="button" class="st-bodypart" data-bodypart="${id}" aria-pressed="${id === 'spine'}"><i aria-hidden="true"></i><strong>${esc(label)}</strong><span>${esc(movement)}</span></button></li>`).join('')}</ul></div>`;

/** One petal-shaped limb, hanging down from its joint at 0,0. */
const limb = (length, width) => `M0 -9C${width} ${length * .08} ${width * .72} ${length * .72} 0 ${length + 9}C${-width * .72} ${length * .72} ${-width} ${length * .08} 0 -9Z`;
const arm = name => `<g class="f-arm f-arm-${name}"><path class="f-skin" d="${limb(78, 21)}"/><path class="f-lit f-lit-chest" d="${limb(68, 14)}"/><g transform="translate(0 76)"><g class="f-fore"><path class="f-skin" d="${limb(70, 16)}"/><circle class="f-hand" cy="76" r="8"/></g></g></g>`;
const leg = `<g class="f-thigh"><path class="f-skin" d="${limb(104, 30)}"/><path class="f-lit f-lit-legs" d="${limb(98, 24)}"/><g transform="translate(0 104)"><g class="f-shin"><path class="f-skin f-foot" d="M-7 92C-9 104 6 112 24 110C27 104 10 100 7 90Z"/><path class="f-skin" d="${limb(96, 21)}"/><path class="f-lit f-lit-legs" d="${limb(84, 14)}"/></g></g></g>`;
// Each limb is drawn once and mirrored, so a pose is written for one side and both sides follow.
const both = (x, y, draw) => `<g transform="translate(${180 + x} ${y})">${draw('right')}</g><g transform="translate(${180 - x} ${y}) scale(-1 1)">${draw('left')}</g>`;

const figure = `<svg class="st-figure" viewBox="0 -44 360 548" aria-hidden="true" focusable="false">
  <defs><linearGradient id="st-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".45" stop-color="#e3eee2"/><stop offset="1" stop-color="#9fc4b1"/></linearGradient><radialGradient id="st-head" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fdf3dc"/><stop offset="1" stop-color="#f1cf9c"/></radialGradient></defs>
  <ellipse class="f-ground" cx="180" cy="484" rx="118" ry="13"/>
  <g class="f-body">
    ${both(21, 272, () => leg)}
    <g class="f-hips"><g class="f-upper">
      ${both(47, 126, arm)}
      <path class="f-skin" d="M180 104C214 104 238 112 236 132C233 172 208 188 208 218C208 244 222 256 216 280C200 300 160 300 144 280C138 256 152 244 152 218C152 188 127 172 124 132C122 112 146 104 180 104Z"/>
      <path class="f-lit f-lit-back" d="M132 128C150 150 210 150 228 128C230 168 204 186 200 216C190 226 170 226 160 216C156 186 130 168 132 128Z"/>
      <path class="f-lit f-lit-chest" d="M180 130C208 116 234 124 229 146C222 170 197 172 180 160C163 172 138 170 131 146C126 124 152 116 180 130Z"/>
      <g class="f-lit f-lit-spine">${[0, 1, 2, 3, 4, 5, 6].map(step => `<circle cx="180" cy="${118 + step * 24}" r="${7.5 - Math.abs(step - 3) * .5}"/>`).join('')}</g>
      <g class="f-lit f-lit-shoulders"><circle cx="133" cy="126" r="17"/><circle cx="227" cy="126" r="17"/></g>
      <g class="f-lit f-lit-hips"><circle cx="155" cy="264" r="17"/><circle cx="205" cy="264" r="17"/></g>
      <g class="f-head"><circle cx="180" cy="66" r="29" fill="url(#st-head)"/></g>
    </g></g>
  </g>
</svg>`;

/** What a week can look after, body part by body part. Every part is readable before anything is tapped. */
export const bodySection = () => `<section class="st-body" aria-labelledby="st-body-title"><div class="v-container st-body-grid" data-body data-show="spine">
      <header class="st-body-head"><h2 id="st-body-title">All of you gets a turn.</h2><p>Strength days build. Quieter days loosen. Tap a part and watch it move.</p></header>
      ${side('strength', 'On a strength day', strength)}
      <div class="st-body-figure">${figure}</div>
      ${side('quiet', 'On a quieter day', quiet)}
      <p class="st-fine">Movements from the fictional example. Not exercise instruction.</p>
    </div></section>`;
