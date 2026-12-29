import {MONTHS, hoursText, sessionsText} from './adds-up-model.mjs';
import {QUARTER_WEEKS} from './adds-up-stack-model.mjs';

/** The small working Progress page: this month's sessions as one stack, or the year so far. */
export const goalOf = state => state.often * 4;
export function phoneScreen(state) {
  const goal = goalOf(state), done = Math.min(state.done, goal), before = state.often * QUARTER_WEEKS, year = state.view === 'year';
  const sessions = year ? before + done : done, thick = Math.max(3, Math.min(26, state.minutes * .62, 268 / goal));
  const slab = (i, extra = '') => `<i class="${i === 0 ? 'is-first' : ''}${extra}" style="--h:${thick.toFixed(1)}px;--x:${((Math.sin(i * 12.9) * 43758.5 % 1) * 4).toFixed(1)}px"></i>`;
  const pile = Array.from({length: goal}, (_, i) => slab(i, i >= done ? ' is-open' : '')).join('');
  const per = Math.max(.6, Math.min(state.minutes * .16, 250 / Math.max(before, 1)));
  const yearPile = (amount, first) => `<span>${Array.from({length: amount}, (_, i) => `<i class="${first && i === 0 ? 'is-first' : ''}" style="--h:${per.toFixed(2)}px;--x:${((Math.sin(i * 12.9) * 43758.5 % 1) * 2).toFixed(1)}px"></i>`).join('')}</span>`;
  return `<div class="ph-tabs" role="group" aria-label="Show"><button type="button" data-view="month" aria-pressed="${!year}">This month</button><button type="button" data-view="year" aria-pressed="${year}">This year</button></div>
<p class="ph-total">${hoursText(sessions * state.minutes)}</p>
<p class="ph-note">${year ? `${sessionsText(sessions)} since January` : `${done} of ${goal} sessions in ${MONTHS[3]}`}</p>
<div class="ph-pile${year ? ' is-year' : ''}" aria-hidden="true">${year ? yearPile(before, true) + yearPile(done, false) : `<span>${pile}</span>`}</div>
<p class="ph-act"><button type="button" class="ph-add" data-add${done >= goal ? ' aria-disabled="true"' : ''}>${done >= goal ? 'This month is complete' : 'Add a session'}</button><button type="button" class="ph-undo" data-take${state.added ? '' : ' hidden'}>Undo</button></p>
<p class="au-hide" role="status">${state.added ? `Added. ${done} of ${goal} sessions, ${hoursText(done * state.minutes)} this month.` : ''}</p>`;
}
