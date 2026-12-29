// The working plan. It sits in the opening of the home page and on the inner pages that need it.
import {kit} from '../../variation-kit.mjs';
import {BASE, buildSession} from '../../../public/session-model.mjs';
import {changeLine, planRows, undoButton} from '../../../public/second-wind-plan.mjs';

export function planPanel({state = BASE, legend = 'How long do you have?', equipment = false, mode = false} = {}) {
  const session = buildSession(state);
  return `<div class="sw-card sw-plan" id="plan" role="group" aria-label="Example plan for Wednesday">
  <div class="sw-plan-top"><div><p data-view="day">${session.day}</p><h2 data-view="title">${session.title}</h2></div><p class="sw-plan-total"><b data-plan-total>${session.minutes}</b> min</p></div>
  <div class="sw-plan-controls">${kit.minutes({legend, state})}${mode ? kit.mode() : ''}${equipment ? kit.equipment({legend: 'What you have to hand'}) : ''}</div>
  <div class="sw-plan-change"><p aria-live="polite" data-plan-change>${changeLine(state)}</p>${undoButton('data-undo aria-disabled="true"')}</div>
  <ol class="sw-rows" data-plan-rows>${planRows(state)}</ol>
</div>`;
}
