import {hoursText, planText, sessionsText} from './adds-up-model.mjs';
import {QUARTERS, QUARTER_WEEKS} from './adds-up-stack-model.mjs';

/** The small working Progress page: somebody's first month, and the year it is heading for. */
export const goalOf = state => state.often * 4;
export function phoneScreen(state) {
  const goal = goalOf(state), done = Math.min(state.done, goal), year = state.view === 'year', tall = 280;
  const quarter = state.often * QUARTER_WEEKS, columns = year ? QUARTERS : 1, each = year ? quarter : goal;
  const thick = year ? Math.min(state.minutes * .27, tall / each) : Math.max(1.6, Math.min(state.minutes, tall / each));
  const slab = i => `<i class="${[i === 0 ? 'is-first' : '', i >= done ? 'is-open' : ''].join(' ').trim()}" style="--h:${thick.toFixed(2)}px;--x:${((Math.sin(i * 12.9) * 43758.5 % 1) * (year ? 2 : 4)).toFixed(1)}px"></i>`;
  const piles = Array.from({length: columns}, (_, c) => `<span>${Array.from({length: each}, (_, i) => slab(c * each + i)).join('')}</span>`).join('');
  return `<div class="ph-tabs" role="group" aria-label="Show"><button type="button" data-view="month" aria-pressed="${!year}">First month</button><button type="button" data-view="year" aria-pressed="${year}">First year</button></div>
<p class="ph-total">${hoursText(done * state.minutes)}</p>
<p class="ph-note">${year ? `so far. ${planText(state)} comes to ${hoursText(state.often * 52 * state.minutes)}.` : `so far, ${done} of ${sessionsText(goal)}`}</p>
<div class="ph-pile${year ? ' is-year' : ''}" aria-hidden="true">${piles}</div>
<p class="ph-key"><span class="st-swatch" aria-hidden="true"></span>The first one, ${state.minutes} minutes</p>
<p class="ph-act"><button type="button" class="ph-add" data-add${done >= goal ? ' aria-disabled="true"' : ''}>${done >= goal ? 'First month complete' : 'Add a session'}</button><button type="button" class="ph-undo" data-take${state.added ? '' : ' hidden'}>Undo</button></p>
<p class="au-hide" role="status">${state.added ? `Added. ${done} of ${sessionsText(goal)}, ${hoursText(done * state.minutes)} so far.` : ''}</p>`;
}
