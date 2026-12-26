import {DAYS, LONGEST, MOVES, gates, mark, planRow, strokes} from '../../public/variant-guide-demo.mjs';
import {figure} from '../../public/variant-guide-figures.mjs';

// The hands-on sample. Written on the server so it reads without a script; variations.mjs brings
// the data-demo hooks to life and variant-guide-demo.mjs adds the ink and the folds.
const tabs = [['workout', 'Workout'], ['plan', 'Plan'], ['progress', 'Progress'], ['today', 'Today'], ['coach', 'Coach']];
const history = [['Week 1', 2], ['Week 2', 3], ['Week 3', 2]];
// The answers live beside the questions, so the page reads the same with and without a script.
const questions = [
  ['plan', 'What is in this plan?', 'Three made-up sessions, on Monday, Wednesday and Friday. Each one has the same movements, with three sets of each.'],
  ['logging', 'What happens when I log a set?', 'The count and the pen strokes change on this page. No real workout is recorded, and nothing is sent to an account.'],
  ['privacy', 'Where does my data go?', 'Nowhere. Nothing you tap here is uploaded or written to browser storage. Reload the page and your changes are gone.']
];

/** A pen note beside the thing it explains: one arrow for a wide page, one for a narrow one. */
const note = (place, text, wide, narrow) => `<p class="demo-note demo-note-${place} g-hand"><span>${text}</span>${wide ? mark(wide, 'demo-note-arrow') : ''}${narrow ? mark(narrow, 'demo-note-arrow-narrow') : ''}</p>`;
const view = (id, open, head, body, after = '') => `<div class="demo-view" id="sample-${id}" role="tabpanel" aria-labelledby="sample-tab-${id}"${id === open ? '' : ' hidden'}><div class="demo-page"><div class="demo-head">${head}</div><div class="demo-body">${body}</div></div>${after}</div>`;

const today = `<div class="demo-choose"><div class="demo-days" role="group" aria-label="Training day">${DAYS.map((day, i) => `<button type="button" data-demo-day="${day}" aria-pressed="${i === 0}" aria-label="${day}">${day.slice(0, 3)}${mark('loop')}</button>`).join('')}</div>${note('beside', 'Pick a day to see what is in it.', 'back', 'up')}</div>
<div class="demo-session"><div class="demo-lineup">${MOVES.map(move => `<div data-tone="${move.tone}"><strong>${move.name}</strong><span>${move.target}</span>${figure(move.art, {equipment: 'dumbbells'})}</div>`).join('')}</div>
<div class="demo-session-words"><div><p class="demo-when" data-demo-day-title>Monday · strength</p><h4 data-demo-title>Full-body dumbbells</h4><p><span data-demo-duration>30</span> min, <span data-demo-movements>4</span> movements</p></div><button type="button" class="v-button" data-demo-open-workout>Open this session <span aria-hidden="true">→</span></button></div></div>`;

const plan = `<div class="demo-choose"><fieldset class="demo-lengths" data-demo-duration-select><legend>Session length</legend><div>${[20, 30, LONGEST].map(minutes => `<label><input type="radio" name="demo-minutes" value="${minutes}"${minutes === 30 ? ' checked' : ''}><span>${minutes} min${mark('loop')}</span></label>`).join('')}</div></fieldset>${note('beside', 'Pick a length and the week refolds to fit.', 'back', 'up')}</div>
<div class="demo-plan-list" data-demo-plan-list>${DAYS.map(day => planRow(day)).join('')}</div>
<p class="demo-small">Your changes stay on this page and are gone when it reloads.</p>`;

const workout = `<div class="demo-list" data-demo-exercises>${MOVES.map(move => `<div class="demo-exercise" data-tone="${move.tone}"><div class="demo-art" aria-hidden="true">${figure(move.art, {equipment: 'dumbbells'})}</div><div><strong>${move.name}</strong><span>${move.target}</span></div></div>`).join('')}</div>
<div class="demo-after"><p class="demo-left"><span data-demo-left>12 to go</span>${mark('line')}</p><button type="button" class="demo-turn" data-demo-open-progress>See progress <span aria-hidden="true">→</span></button></div>`;

const coach = `<div class="demo-ask">${note('above', 'Three questions, answered in plain words.', 'down', 'down')}<label class="demo-select-label">Choose a question<select data-demo-question>${questions.map(([value, question, answer]) => `<option value="${value}" data-answer="${answer}">${question}</option>`).join('')}</select></label><div class="demo-slips" role="radiogroup" aria-label="Choose a question" data-demo-slips hidden></div></div>
<div class="demo-answer"><h4 class="demo-asked">${questions[0][1]}</h4><p class="demo-response" data-demo-response aria-live="polite">${questions[0][2]}</p>${mark('line')}</div>`;

const progress = `${note('over', 'Each sheet of paper is one session.', 'drop', 'drop')}<ol class="demo-weeks" aria-label="Sessions a week, made-up numbers">${history.map(([week, count], i) => `<li style="--week:${i};--count:${count}"><span class="demo-week">${week}</span><strong>${count}<span class="demo-hush"> sessions</span></strong><div class="demo-stack" aria-hidden="true">${'<i></i>'.repeat(count)}</div></li>`).join('')}</ol>${mark('line', 'demo-ground')}`;

// The page beside the sheet: whatever helps with the open tab, over today's running count.
const side = `<div class="demo-side"><div class="demo-minis">
<div class="demo-mini demo-key"><p class="demo-key-title"><span class="demo-on-plan">In every session</span><span class="demo-on-progress">Logged just now</span></p><ul>${MOVES.map(move => `<li data-key="${move.name}" data-tone="${move.tone}"><i aria-hidden="true"></i><span class="demo-key-name">${move.name}${mark('line')}</span><span class="demo-key-target">${move.target}</span><span class="demo-key-count">${strokes()}<span data-key-count>0 of 3</span></span></li>`).join('')}</ul></div>
<div class="demo-mini demo-mini-week"><button type="button" class="demo-mini-title" data-demo-jump="plan">This week<span aria-hidden="true">→</span></button><ul>${DAYS.map((day, i) => `<li data-mini-day="${day}"${i ? '' : ' class="is-day"'}><span class="demo-mini-name">${day.slice(0, 3)}${mark('loop')}</span><span class="demo-mini-strip" aria-hidden="true"><span>${MOVES.map(move => `<i data-tone="${move.tone}"></i>`).join('')}</span></span><span class="demo-mini-time"><span data-demo-duration>30</span> min</span><span class="demo-mini-done">${mark('tick')}Done</span></li>`).join('')}</ul></div>
<div class="demo-mini demo-mini-past"><button type="button" class="demo-mini-title" data-demo-jump="progress">Past weeks<span aria-hidden="true">→</span></button><ol>${history.map(([week, count]) => `<li><span class="demo-mini-week-name">${week}</span><strong>${count}<span class="demo-hush"> sessions</span></strong><span class="demo-mini-stack" aria-hidden="true">${'<i></i>'.repeat(count)}</span></li>`).join('')}</ol></div></div>
<div class="demo-tally"><p class="demo-count"><span class="demo-number"><strong data-demo-count>0</strong>${mark('loop')}</span><span class="demo-of">of <span data-demo-total>12</span> sets logged</span></p>${gates()}</div></div>`;

/** The sample, open at the chosen tab: today, plan, workout, coach or progress. */
export const demo = ({open = 'workout'} = {}) => `<div id="demo" class="g-demo" data-open="${open}"><section class="demo-panel" aria-label="Interactive Form example" data-arrive>
<div class="demo-tabs" role="tablist" aria-label="Parts of the app">${tabs.map(([id, name]) => `<button type="button" role="tab" id="sample-tab-${id}" aria-controls="sample-${id}" aria-selected="${id === open}" tabindex="${id === open ? 0 : -1}" data-demo-tab="${id}"><span>${name}${mark('loop')}</span></button>`).join('')}</div>
<div class="demo-sheet">
${view('workout', open, '<h3 data-demo-title>Full-body dumbbells</h3><p>Made-up targets, just to try. This is not exercise instruction.</p>', workout, note('margin', 'One tap is one set. The pen keeps count.') + mark('sweep', 'demo-sweep'))}
${view('plan', open, '<h3>A week with room to adapt.</h3><p>A made-up week, not advice for you.<span class="demo-live"> Change how long the sessions are.</span></p>', plan)}
${view('progress', open, '<h3>See the work, clearly.</h3><p>Sessions a week. These numbers are made up. They are not results from customers.</p>', progress)}
${view('today', open, '<h3>Make room for movement.</h3><p>Look over a made-up plan<span class="demo-live">, then try logging a set</span>.</p>', today)}
${view('coach', open, '<h3>A clearer next step.</h3><p>Written examples. No AI, microphone or outside service is connected.</p>', coach)}
${side}
</div>
<div class="demo-foot"><p class="demo-status" role="status" aria-live="polite" data-demo-status>Made-up data. Nothing is uploaded or saved.</p><button type="button" class="demo-reset" data-demo-reset>Start over</button></div>
</section></div>`;
