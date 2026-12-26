import { kit } from '../../variation-kit.mjs';
import { BELL, GROUND, describe, label, landscape, list, ridge, stand } from '../../../public/variant-guided-start.mjs';

const number = value => Number(value.toFixed(2));

// One hill: its own colour, light from the upper left and, on the large land, a fine line under the ridge as on a walking map.
const light = '<defs><linearGradient id="guided-start-light" x1=".25" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".36"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#14262e" stop-opacity=".08"/></linearGradient><linearGradient id="guided-start-line" x1=".05" y1=".5" x2=".95" y2=".6"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".3" stop-color="#fff" stop-opacity=".75"/><stop offset=".85" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
const hills = (land, line = '') => land.hills.map((hill, i) => `<g class="guided-start-rise" style="--i:${i}"><g class="guided-start-hill" transform="${stand(hill)}"><path d="${BELL}"/><path fill="url(#guided-start-light)" d="${BELL}"/>${line}</g></g>`).join('');

const contour = '<path class="guided-start-contour" stroke="url(#guided-start-line)" d="M-.585 0C-.413 0-.43-.87 0-.87S.413 0 .585 0"/>';

// Each choice shows its own session in small, at one shared scale, so the three can be compared at a glance.
const small = session => {
  const land = landscape(session);
  return `<span class="guided-mini" style="--end:${number(land.end)}"><svg viewBox="0 0 1000 264" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="guided-start-meadow" d="M-2000 230H1000V264H-2000z"/><g transform="translate(0 -110)">${hills(land)}</g></svg><b><i>${land.total}<small> min</small></i></b></span>`;
};
const choice = ({id, state, title, text}) => `<button type="button" class="guided-day guided-day-${id}" ${kit.preset(state)} aria-pressed="false">${small(kit.session(state))}<span class="guided-day-words"><strong>${title}</strong> <span>${text}</span></span><svg class="guided-start-tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m7 12.5 3.5 3.5 6.5-7.5"/></svg></button>`;

// A few meadow grasses, bending the same way.
const blades = ['M20 48C20 34 21 20 27 5M18 48C17 36 15 27 9 18M22 48C24 38 28 30 35 25M19 48C19 38 19 30 17 21M16 48C13 41 9 37 4 34', 'M19 48C19 32 22 18 30 9M17 48C16 34 16 22 19 10M21 48C23 40 27 34 33 31M15 48C13 40 10 34 5 30'];
const seeds = ['M27 5l-1.9 6M9 18l2.3 4', 'M30 9l-3.3 5M19 10l-.8 6'];
const grass = (at, size, kind = 0) => `<svg class="guided-start-grass" viewBox="0 0 40 48" style="--at:${at};--size:${size}px" aria-hidden="true" focusable="false"><path d="${blades[kind]}"/><path class="guided-start-seed" d="${seeds[kind]}"/></svg>`;

const stops = name => `<linearGradient id="guided-start-${name}" x1="0" y1="0" x2="0" y2="1"><stop class="guided-start-${name}" offset="0"/><stop class="guided-start-${name}" offset=".9" stop-opacity="0"/></linearGradient>`;
const far = `<svg class="guided-start-far" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><defs>${stops('mist-back')}${stops('mist-front')}</defs><path fill="url(#guided-start-mist-back)" d="M0 520V206c132-66 232-84 356-22 104 52 176 40 282-26C752 86 872 42 1012 108c96 46 156 56 236 20 78-36 130-42 192-24v416z"/><path fill="url(#guided-start-mist-front)" d="M0 520V356c100-58 214-78 346-34 124 42 220 44 338-10 152-70 280-84 416-18 122 58 216 46 340-24v250z"/><path class="guided-start-far-line" d="M0 232c134-66 234-82 354-22 106 52 180 40 286-26 112-70 230-114 368-48 98 48 160 58 242 22 76-34 128-40 190-24M0 384c102-56 214-74 344-32 126 42 224 44 342-10 150-68 276-82 410-16 124 60 220 48 344-20"/></svg>`;

export function startSection({ session, days }) {
  const land = landscape(session);
  const steps = Array.from({length: 181}, (_, i) => i * 100 / 180);
  const outline = `M${steps.map(x => `${number(x * 10)} ${number((100 - GROUND - ridge(land.hills, x)) * 4)}`).join('L')}`;
  return `<section class="guided-start" aria-labelledby="guided-heading">
  ${far}
  <div class="guided-start-open">
    <h1 id="guided-heading"><span class="guided-start-line">Start where</span> <span class="guided-start-line">you are<span class="guided-start-stop"><span class="guided-start-unseen">.</span><span class="guided-start-ball" aria-hidden="true"><i></i></span></span></span></h1>
    <div class="guided-start-hello"><p class="guided-lede">Some days, you have a little less time. Some days, you just need a place to begin.</p><p class="guided-start-what">Form is a strength and movement app in development.</p></div>
    <div class="guided-start-ask">
      <h2 id="guided-question">What is today like?</h2>
      <div class="guided-days" role="group" aria-labelledby="guided-question" aria-describedby="guided-made-up">${days.map(choice).join('')}</div>
      <p class="guided-small" id="guided-made-up">Made-up examples. Nothing is saved.</p>
    </div>
  </div>
  <div class="guided-start-land" role="img" aria-label="${describe(session)}" data-key="${JSON.stringify([session.mode, session.minutes, session.equipment]).replaceAll('"', '&quot;')}" data-free="0" data-sign="false" data-scale="35">
    <svg class="guided-start-usual" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${outline}"/></svg>
    <svg class="guided-start-hills" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">${light}<path class="guided-start-meadow" d="M-10 400V340H1010V400z"/>${hills(land, contour)}</svg>
    <i class="guided-start-shade"></i>
    ${land.hills.map((hill, i) => `<div class="guided-start-part" style="--i:${i};--x:${number(hill.x)};--w:${number(hill.w)};--h:${number(hill.h)};--s:${hill.m ? 1 : 0};--lift:0;--need:${number(hill.need)}"><b>${hill.m}</b><span class="guided-start-name"><span>${label(hill.name)}</span></span></div>`).join('')}
    ${grass(59.5, 44)}${grass(63, 30, 1)}${grass(88, 34, 1)}${grass(94, 48)}
    <svg class="guided-start-ripples" viewBox="0 0 300 26" aria-hidden="true" focusable="false"><path d="M4 9c7-5 13-5 20 0s13 5 20 0 13-5 20 0M112 19c6-4 11-4 17 0s11 4 17 0M196 8c7-5 13-5 20 0s13 5 20 0M262 20c6-4 11-4 17 0s11 4 17 0"/></svg>
    <p class="guided-start-free">15 minutes free</p>
    <div class="guided-start-sign"><p><span>Suitcase carry</span> <span>moved to Friday</span></p></div>
    <div class="guided-start-flag" style="--end:${number(land.end)}"><p><b>${land.total}</b> min</p></div>
    <svg class="guided-start-front" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 80V34C150 12 290 14 452 30s300 22 470 4 340-24 518-2v48z"/></svg>
  </div>
  <p class="guided-start-list" aria-hidden="true">${label(list(land))}.</p>
  <div class="guided-start-onward"><a class="guided-start-go" href="#guided-walk"><span class="guided-start-go-usual">Walk through a usual day</span><span class="guided-start-go-picked">Walk through it</span><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 3.5v12m-5-5 5 5 5-5"/></svg></a><button type="button" class="guided-start-home" data-reset><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M7.5 4.5 3.5 8.5l4 4M4 8.5h7.5a4.5 4.5 0 0 1 0 9H8"/></svg>Usual day</button></div>
</section>`;
}
