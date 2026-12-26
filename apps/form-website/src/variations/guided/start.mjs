import { kit } from '../../variation-kit.mjs';
import { BELL, GROUND, describe, landscape, ridge, stand } from '../../../public/variant-guided-start.mjs';

const number = value => Number(value.toFixed(2));

// Each choice shows its own session in small, at one shared scale, so the three can be compared at a glance.
const small = session => {
  const land = landscape(session);
  return `<span class="guided-mini" style="--end:${number(land.end)}"><svg viewBox="0 0 1000 290" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="guided-mini-ground" d="M-4000 230H5000V320H-4000z"/><g transform="translate(0 -110)">${land.hills.filter(hill => hill.m).map((hill, i) => `<g class="guided-mini-rise" style="--i:${i}"><path d="${BELL}" transform="${stand(hill)}"/></g>`).join('')}</g></svg><b><i>${land.total}<small> min</small></i></b></span>`;
};
const pebble = ({id, state, title, text}) => `<button type="button" class="guided-day guided-day-${id}" ${kit.preset(state)} aria-pressed="false">${small(kit.session(state))}<span class="guided-day-words"><strong>${title}</strong> <span>${text}</span></span><svg class="guided-start-tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6.5 12.5 4 4 7.5-9"/></svg></button>`;

const flower = (at, size, tone, up = 0) => `<svg class="guided-start-flower" viewBox="0 0 24 40" style="--at:${at};--size:${size}px;--tone:var(--g-${tone});--up:${up}" aria-hidden="true" focusable="false"><path class="guided-start-stem" d="M12 39c0-9 1-15 0-23m0 14c3-1 6-3 7-6"/><g><circle cx="12" cy="6" r="4.6"/><circle cx="17.7" cy="10.2" r="4.6"/><circle cx="15.5" cy="16.9" r="4.6"/><circle cx="8.5" cy="16.9" r="4.6"/><circle cx="6.3" cy="10.2" r="4.6"/></g><circle class="guided-start-eye" cx="12" cy="11.8" r="3"/></svg>`;

const far = `<svg class="guided-start-far" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><path class="guided-start-far-back" d="M0 520V236c120-74 214-92 330-30 96 52 170 40 268-18C742 102 868 60 1008 128c92 46 150 58 232 18 82-40 138-46 200-24v398z"/><path class="guided-start-far-front" d="M0 520V372c96-58 208-78 338-34 120 40 214 44 330-10 150-70 276-84 414-20 124 56 230 44 358-26v238z"/></svg>`;
const cloud = name => `<svg class="guided-start-cloud guided-start-cloud-${name}" viewBox="0 0 180 64" aria-hidden="true" focusable="false"><path d="M28 62a24 24 0 0 1-2-47.9A38 38 0 0 1 96 18a26 26 0 0 1 40 6 19.5 19.5 0 1 1 16 38z"/></svg>`;

export function startSection({ session, days }) {
  const land = landscape(session);
  const steps = Array.from({length: 181}, (_, i) => i * 100 / 180);
  const outline = `M${steps.map(x => `${number(x * 10)} ${number((100 - GROUND - ridge(land.hills, x)) * 4)}`).join('L')}`;
  return `<section class="guided-start" aria-labelledby="guided-heading">
  ${far}${cloud('one')}${cloud('two')}
  <div class="guided-start-open">
    <h1 id="guided-heading"><span class="guided-start-line">Start where</span> <span class="guided-start-line">you are<span class="guided-start-stop"><span class="guided-start-unseen">.</span><span class="guided-start-ball" aria-hidden="true"><i></i></span></span></span></h1>
    <div class="guided-start-hello"><p class="guided-lede">Some days, you have a little less time. Some days, you just need a place to begin.</p><p class="guided-start-what">Form is a strength and movement app in development.</p></div>
    <div class="guided-start-ask">
      <h2 id="guided-question">What is today like?</h2>
      <div class="guided-days" role="group" aria-labelledby="guided-question" aria-describedby="guided-made-up">${days.map(pebble).join('')}</div>
      <p class="guided-small" id="guided-made-up">Made-up examples. No personal information needed.</p>
    </div>
  </div>
  <div class="guided-start-land" role="img" aria-label="${describe(session)}" data-key="${JSON.stringify([session.mode, session.minutes, session.equipment]).replaceAll('"', '&quot;')}" data-back="0" data-sign="false" data-scale="35">
    <svg class="guided-start-usual" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${outline}"/></svg>
    <svg class="guided-start-hills" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="guided-start-meadow" d="M-10 400V340H1010V400z"/>${land.hills.map((hill, i) => `<g class="guided-start-rise" style="--i:${i}"><path class="guided-start-hill" d="${BELL}" transform="${stand(hill)}"/></g>`).join('')}</svg>
    ${land.hills.map((hill, i) => `<div class="guided-start-part" style="--i:${i};--x:${number(hill.x)};--w:${number(hill.w)};--h:${number(hill.h)};--s:${hill.m ? 1 : 0};--lift:0;--need:${hill.m ? number(hill.need) : 0}"><b>${hill.m}</b><span class="guided-start-name"><i><span>${hill.name}</span></i></span></div>`).join('')}
    <div class="guided-start-flowers">${flower(59.5, 27, 'coral')}${flower(62, 40, 'ball', 1)}${flower(66, 25, 'lake')}${flower(79, 33, 'ball')}${flower(82.5, 42, 'coral', 1)}${flower(89, 28, 'lake')}${flower(94.5, 36, 'ball', 1)}</div>
    <svg class="guided-start-ripples" viewBox="0 0 300 26" aria-hidden="true" focusable="false"><path d="M4 9c7-5 13-5 20 0s13 5 20 0 13-5 20 0M112 19c6-4 11-4 17 0s11 4 17 0M196 8c7-5 13-5 20 0s13 5 20 0M262 20c6-4 11-4 17 0s11 4 17 0"/></svg>
    <p class="guided-start-back"><b>15 min</b> given back</p>
    <div class="guided-start-sign"><p><span>Carry</span><span>Friday</span></p></div>
    <div class="guided-start-flag" style="--end:${number(land.end)}"><p><b>${land.total}</b> min</p></div>
    <svg class="guided-start-front" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 80V34C150 12 290 14 452 30s300 22 470 4 340-24 518-2v48z"/></svg>
  </div>
  <div class="guided-start-onward"><a class="guided-start-go" href="#guided-walk"><span class="guided-start-go-usual">Walk through a usual day</span><span class="guided-start-go-picked">Walk through it</span><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 3.5v12m-5-5 5 5 5-5"/></svg></a><button type="button" class="guided-start-home" data-reset><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7.5 4.5 3.5 8.5l4 4M4 8.5h7.5a4.5 4.5 0 0 1 0 9H8"/></svg>Usual day</button></div>
</section>`;
}
