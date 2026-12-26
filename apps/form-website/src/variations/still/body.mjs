import {escapeHtml as esc} from '../../shell.mjs';
import {BASE, buildSession} from '../../../public/session-model.mjs';

// Movements come from the shared fictional session, so this section can never drift from it.
const block = (state, id) => buildSession({...BASE, ...state}).blocks.find(item => item.id === id).name;
const strength = [['legs', 'Legs', block({}, 'squat')], ['back', 'Back', block({}, 'pull')], ['chest', 'Chest and arms', block({}, 'push')]];
const quiet = [['spine', 'Spine', block({mode: 'calm'}, 'spine')], ['hips', 'Hips', block({mode: 'calm'}, 'hips')], ['shoulders', 'Shoulders', block({mode: 'calm'}, 'shoulders')]];

const side = (name, title, parts) => `<div class="st-body-side st-body-${name}"><h3>${title}</h3><ul>${parts.map(([id, label, movement]) => `<li><button type="button" class="st-bodypart" data-bodypart="${id}" aria-pressed="${id === 'spine'}"><i aria-hidden="true"></i><strong>${esc(label)}</strong><span>${esc(movement)}</span></button></li>`).join('')}</ul></div>`;

/** One petal-shaped limb, hanging down from its joint at 0,0. */
const limb = (length, width) => `M0 -11C${width * .95} -11 ${width * .92} ${length * .55} ${width * .46} ${length + 1}C${width * .36} ${length + 11} ${-width * .36} ${length + 11} ${-width * .46} ${length + 1}C${-width * .92} ${length * .55} ${-width * .95} -11 0 -11Z`;
const arm = name => `<g class="f-arm f-arm-${name}"><path class="f-skin" d="${limb(78, 21)}"/><path class="f-lit f-lit-chest" d="${limb(68, 14)}"/><g transform="translate(0 76)"><g class="f-fore"><path class="f-skin" d="${limb(70, 16)}"/><circle class="f-hand" cy="76" r="8"/></g></g></g>`;
const leg = `<g class="f-thigh"><path class="f-skin" d="${limb(104, 30)}"/><path class="f-lit f-lit-legs" d="${limb(100, 23)}"/><g transform="translate(0 104)"><g class="f-shin"><path class="f-skin f-foot" d="M-9 92C-11 106 4 113 24 111C30 108 26 100 9 92Z"/><path class="f-skin" d="${limb(96, 21)}"/><path class="f-lit f-lit-legs" d="${limb(88, 14)}"/></g></g></g>`;
// Each limb is drawn once and mirrored, so a pose is written for one side and both sides follow.
const both = (x, y, draw) => `<g transform="translate(${180 + x} ${y})">${draw('right')}</g><g transform="translate(${180 - x} ${y}) scale(-1 1)">${draw('left')}</g>`;

const figure = `<svg class="st-figure" viewBox="0 -44 360 548" aria-hidden="true" focusable="false">
  <defs><linearGradient id="st-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".45" stop-color="#e3eee2"/><stop offset="1" stop-color="#9fc4b1"/></linearGradient><radialGradient id="st-head" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fdf3dc"/><stop offset="1" stop-color="#f1cf9c"/></radialGradient></defs>
  <ellipse class="f-ground" cx="180" cy="484" rx="118" ry="13"/>
  <g class="f-body">
    ${both(21, 272, () => leg)}
    <g class="f-hips"><g class="f-upper">
      ${both(41, 126, arm)}
      <path class="f-skin" d="M180 103C212 103 231 112 229 133C227 168 210 188 211 218C212 244 221 256 216 280C200 300 160 300 144 280C139 256 148 244 149 218C150 188 133 168 131 133C129 112 148 103 180 103Z"/>
      <path class="f-lit f-lit-back" d="M139 130C155 148 205 148 221 130C221 166 203 186 201 216C190 226 170 226 159 216C157 186 139 166 139 130Z"/>
      <path class="f-lit f-lit-chest" d="M180 130C204 118 226 126 221 146C215 168 196 171 180 160C164 171 145 168 139 146C134 126 156 118 180 130Z"/>
      <g class="f-lit f-lit-spine">${[0, 1, 2, 3, 4, 5, 6].map(step => `<circle cx="180" cy="${118 + step * 24}" r="${7.5 - Math.abs(step - 3) * .5}"/>`).join('')}</g>
      <g class="f-lit f-lit-shoulders"><circle cx="139" cy="126" r="17"/><circle cx="221" cy="126" r="17"/></g>
      <g class="f-lit f-lit-hips"><circle cx="155" cy="264" r="17"/><circle cx="205" cy="264" r="17"/></g>
      <g class="f-head"><circle cx="180" cy="66" r="29" fill="url(#st-head)"/></g>
    </g></g>
  </g>
</svg>`;

/** What a week can look after, body part by body part. Every part is readable before anything is tapped. */
export const bodySection = () => `<section class="st-body" aria-labelledby="st-body-title"><div class="v-container st-body-grid" data-body data-show="spine">
      <header class="st-body-head"><h2 id="st-body-title">The whole body, part by part.</h2><p>Strength days build. Quieter days loosen. Choose a part to see how it moves.</p></header>
      ${side('strength', 'On a strength day', strength)}
      <div class="st-body-figure">${figure}</div>
      ${side('quiet', 'On a quieter day', quiet)}
      <p class="st-fine">Movements from the fictional example. Not exercise instruction.</p>
    </div></section>`;
