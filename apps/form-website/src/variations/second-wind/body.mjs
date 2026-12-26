import {BASE} from '../../../public/session-model.mjs';
import {figure} from '../../../public/second-wind-figure.mjs';
import {phone, screens} from '../../../public/second-wind-app.mjs';

// The four movements of the example session, and the part of the body each one works.
const parts = [
  ['squat', 'squat', 'Legs and hips', 'Goblet squat', 'Like getting up from a chair.'],
  ['pull', 'row', 'Back', 'One-arm row', 'Like starting a lawn mower.'],
  ['push', 'press', 'Chest and arms', 'Floor press', 'Like pushing a heavy door open.'],
  ['carry', 'carry', 'Grip and core', 'Suitcase carry', 'Like a full shopping bag in one hand.']
];

export const body = () => `<section class="sw-body" data-sw-body aria-labelledby="sw-body-title"><div class="v-container">
      <header class="sw-section-head" data-arrive="gust"><h2 id="sw-body-title">One session, your whole body.</h2><p>Four movements, one example session. Gold marks where each one works. Pick one, and the app beside it follows.</p></header>
      <div class="sw-body-field">
        <span class="sw-body-sun" aria-hidden="true"></span>
        <ul class="sw-body-parts">${parts.map(([id, move, part, name, like], index) => `<li><button type="button" class="sw-body-part" data-body-part="${id}" aria-pressed="${index === 0}">${figure(move, {ground: false, box: '4 34 232 204'})}<strong>${part}</strong><span>${name}</span><small>${like}</small></button></li>`).join('')}</ul>
        <div class="sw-body-app">${phone(screens.workout(BASE, {move: 'squat', done: 1, live: true}), {label: 'The Workout screen of the app for the chosen movement'})}</div>
      </div>
      <p class="sw-fine"><span data-body-note>The 35-minute session, with dumbbells.</span> A fictional example, not exercise instruction.</p>
    </div></section>`;
