import {hoursText, sessionsText} from './adds-up-model.mjs';
import {slabs, stacksFor, words} from './adds-up-stack-model.mjs';

/** The small working Progress page: somebody's first month, and the year it is heading for. */
export const goalOf = state => state.often * 4;
export const startOf = state => Math.max(1, Math.round(goalOf(state) * .6));
export function phoneScreen(state) {
  const goal = goalOf(state), done = Math.min(goal, startOf(state) + (state.added ?? 0)), year = state.view === 'year', tall = 280;
  const piles = year ? slabs(state, 'year').slice(0, stacksFor(state)) : [goal], tallest = Math.max(...piles);
  const thick = year ? Math.min(state.minutes * .27, tall / tallest) : Math.max(1.6, Math.min(state.minutes, tall / tallest));
  let at = 0;
  const slab = () => { const i = at++; return `<i class="${[i === 0 ? 'is-first' : '', i >= done ? 'is-open' : ''].join(' ').trim()}" style="--h:${thick.toFixed(2)}px;--x:${((Math.sin(i * 12.9) * 43758.5 % 1) * (year ? 2 : 4)).toFixed(1)}px"></i>`; };
  return `<div class="ph-tabs" role="group" aria-label="Show"><button type="button" data-view="month" aria-pressed="${!year}">First month</button><button type="button" data-view="year" aria-pressed="${year}">First year</button></div>
<p class="ph-total">${hoursText(done * state.minutes)}</p>
<p class="ph-note">${year ? `so far. ${words(state).plan}` : `so far, ${done} of ${sessionsText(goal)}`}</p>
<div class="ph-pile${year ? ' is-year' : ''}" style="--piles:${piles.length}" aria-hidden="true">${piles.map(amount => `<span>${Array.from({length: amount}, slab).join('')}</span>`).join('')}</div>
<p class="ph-key"><span class="st-swatch" aria-hidden="true"></span>The first one, ${state.minutes} minutes</p>
<p class="ph-act"><button type="button" class="ph-add" data-add${done >= goal ? ' aria-disabled="true"' : ''}>${done >= goal ? 'First month complete' : 'Add a session'}</button><button type="button" class="ph-undo" data-take${state.added > 0 ? '' : ' hidden'}>Undo</button></p>`;
}
