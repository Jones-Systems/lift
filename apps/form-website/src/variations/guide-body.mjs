// What each movement works, body part by body part: one large annotated drawing and four paper tabs.
import {figure} from '../../public/variant-guide-figures.mjs';
import {arrows, PARTS, picture, spot} from '../../public/variant-guide-body.mjs';
import {pen} from '../../public/variant-guide-pen.mjs';

const moves = [
  ['squat', 'Goblet squat', 'thighs and hips'],
  ['pull', 'One-arm row', 'upper back and arms'],
  ['push', 'Floor press', 'chest, shoulders and arms'],
  ['carry', 'Suitcase carry', 'grip, shoulders and middle']
];
const names = Object.fromEntries(moves.map(([id, name]) => [id, name.toLowerCase()]));
const ring = '<svg class="gb-ring" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M34 5C66 1 108 3 115 16c6 13-27 22-61 22C24 38 3 31 5 19 7 8 38 3 72 5"/></svg>';

const note = ([id, [word, ...by]]) => `<li data-note="${id}" style="${spot('all', id)}"><span class="gb-word">${word}</span> <span class="gb-dabs" aria-hidden="true">${by.map(move => `<i data-by="${move}"></i>`).join('')}</span><span class="gb-sr">: ${by.map(move => names[move]).join(' and ')}</span></li>`;
const tab = ([id, name, works]) => `<button type="button" class="gb-tab" data-move="${id}" aria-pressed="false"><span class="gb-tab-art">${figure(id, {equipment: 'dumbbells', hair: 'curls'})}</span><span class="gb-tab-words"><strong><span>${name}${ring}</span></strong> <span>${works}</span></span></button>`;

export const bodyParts = () => `<section id="guide-body" class="g-body" aria-labelledby="guide-body-title">
  <div class="gb-head"><h2 id="guide-body-title">Which movement works ${pen.underline('which part?')}</h2><p>The four main movements in the sample session, on one drawing. Pick one and she will show you.</p></div>
  <div class="gb-leaflet" data-body data-show="all" data-arrive>
    <div class="gb-sheet"></div>
    <div class="gb-stage">
      <div class="gb-figure">${picture('all')}</div>
      ${arrows('all', 'wide')}${arrows('all', 'narrow')}
      <ul class="gb-notes">${Object.entries(PARTS).map(note).join('')}</ul>
    </div>
    <div class="gb-tabs" role="group" aria-label="Show a movement on the drawing">${moves.map(tab).join('')}</div>
    <div class="gb-foot"><p class="gb-line-now" data-now>Each colour is one movement. The highlighter shows the parts it works.</p><button type="button" class="gb-all" data-move="all" aria-pressed="true">Show all four together</button></div>
  </div>
  <p class="gb-small">General information about the sample movements, in everyday words. It is not exercise instruction.</p>
</section>`;
