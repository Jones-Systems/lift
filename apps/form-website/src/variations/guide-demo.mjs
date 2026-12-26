import {DAYS, LONGEST, MOVES, dressing, gates, mark} from '../../public/variant-guide-demo.mjs';
import {figure} from '../../public/variant-guide-figures.mjs';

// The hands-on sample. Written on the server so it reads without a script; variations.mjs brings
// the data-demo hooks to life and variant-guide-demo.mjs adds the ink and the folds.
const tabs = [['workout', 'Workout'], ['plan', 'Plan'], ['progress', 'Progress'], ['today', 'Today'], ['coach', 'Coach']];
const history = [['Week 1', 2], ['Week 2', 3], ['Week 3', 2]];
const answer = 'This fictional week contains three example sessions. Use the Plan tab to change their sample duration, or the Workout tab to explore the movement list.';

const note = (text, arrow = 'bend') => `<p class="demo-note g-hand"><span>${text}</span>${mark(arrow, 'demo-note-arrow')}${mark('down', 'demo-note-arrow-narrow')}</p>`;
const view = (id, open, head, body, words, arrow) => `<div class="demo-view" id="sample-${id}" role="tabpanel" aria-labelledby="sample-tab-${id}"${id === open ? '' : ' hidden'}><div class="demo-page"><div class="demo-head">${head}</div><div class="demo-body">${body}</div></div>${note(words, arrow)}</div>`;

const today = `<div class="demo-days" role="group" aria-label="Sample training day">${DAYS.map((day, i) => `<button type="button" data-demo-day="${day}" aria-pressed="${i === 0}" aria-label="${day}">${day.slice(0, 3)}${mark('loop')}</button>`).join('')}</div>
<div class="demo-session"><div class="demo-lineup">${MOVES.map(move => `<div data-tone="${move.tone}"><strong>${move.name}</strong><span>${move.target}</span>${figure(move.art, {equipment: 'dumbbells'})}</div>`).join('')}</div>
<div class="demo-session-words"><div><p class="demo-when" data-demo-day-title>Monday · strength</p><h4 data-demo-title>Full-body dumbbells</h4><p><span data-demo-duration>30</span> min, <span data-demo-movements>4</span> movements. A made-up example.</p></div><button type="button" class="v-button" data-demo-open-workout>Open this session <span aria-hidden="true">→</span></button></div></div>`;

const plan = `<fieldset class="demo-lengths" data-demo-duration-select><legend>Session length</legend><div>${[20, 30, LONGEST].map(minutes => `<label><input type="radio" name="demo-minutes" value="${minutes}"${minutes === 30 ? ' checked' : ''}><span>${minutes} min${mark('loop')}</span></label>`).join('')}</div></fieldset>
<div class="demo-plan-list" data-demo-plan-list>${DAYS.map(day => `<div class="demo-plan-row"><strong>${day}</strong><span>30 min · 4 sample movements</span></div>`).join('')}</div>
<p class="demo-small">This is an example, not advice made for you. Your changes stay on this page and are gone when it reloads.</p>`;

const workout = `<div class="demo-list" data-demo-exercises>${MOVES.map(move => `<div class="demo-exercise" data-tone="${move.tone}"><div class="demo-art" aria-hidden="true">${figure(move.art, {equipment: 'dumbbells'})}</div><div><strong>${move.name}</strong><span>${move.target}</span></div></div>`).join('')}</div>
<div class="demo-after"><p class="demo-left g-hand"><i class="demo-left-swipe" aria-hidden="true"></i><span data-demo-left>12 to go</span></p><button type="button" class="demo-turn" data-demo-open-progress>See sample progress <span aria-hidden="true">→</span></button></div>`;

const coach = `<div class="demo-ask"><label class="demo-select-label">Choose a sample question<select data-demo-question><option value="plan">What is in this sample plan?</option><option value="logging">How does sample logging work?</option><option value="privacy">Where does my demo data go?</option></select></label><div class="demo-slips" role="radiogroup" aria-label="Choose a sample question" data-demo-slips hidden></div></div>
<div class="demo-answer"><p class="demo-response" data-demo-response aria-live="polite">${answer}</p>${mark('line')}</div>`;

const progress = `<ol class="demo-weeks" aria-label="Made-up session history">${history.map(([week, count], i) => `<li style="--week:${i};--count:${count}"><span class="demo-week">${week}</span><strong>${count}<span class="demo-hush"> sample sessions</span></strong><div class="demo-stack" aria-hidden="true">${'<i></i>'.repeat(count)}</div></li>`).join('')}</ol>${mark('line', 'demo-ground')}
<p class="demo-small">Sessions a week. These numbers are made up. They are not results from customers.</p>`;

// The page beside the sheet: the week and the weeks before it, always in sight, over today's tally.
const side = `<div class="demo-side"><div class="demo-minis">
<div class="demo-mini demo-mini-week"><button type="button" class="demo-mini-title" data-demo-jump="plan">This sample week<span aria-hidden="true">→</span></button><ul>${DAYS.map((day, i) => `<li data-mini-day="${day}"${i ? '' : ' class="is-day"'}><span class="demo-mini-name">${day.slice(0, 3)}${mark('loop')}</span><span class="demo-mini-strip" aria-hidden="true"><span>${MOVES.map(move => `<i data-tone="${move.tone}"></i>`).join('')}</span></span><span class="demo-mini-time"><span data-demo-duration>30</span> min</span></li>`).join('')}</ul></div>
<div class="demo-mini demo-mini-past"><button type="button" class="demo-mini-title" data-demo-jump="progress">Past sample weeks<span aria-hidden="true">→</span></button><ol>${history.map(([week, count]) => `<li><span class="demo-mini-week-name">${week}</span><strong>${count}<span class="demo-hush"> sample sessions</span></strong><span class="demo-mini-stack" aria-hidden="true">${'<i></i>'.repeat(count)}</span></li>`).join('')}</ol></div></div>
<div class="demo-tally"><p class="demo-count"><span class="demo-number"><strong data-demo-count>0</strong>${mark('loop')}</span><span class="demo-of">of <span data-demo-total>12</span> sample sets logged</span></p>${gates()}</div></div>`;

/** The sample, open at the chosen tab: today, plan, workout, coach or progress. */
export const demo = ({open = 'workout'} = {}) => `<div id="demo" class="g-demo" data-open="${open}"><section class="demo-panel" aria-label="Interactive Form example" data-arrive>
<div class="demo-tabs" role="tablist" aria-label="Sample workspace">${tabs.map(([id, name]) => `<button type="button" role="tab" id="sample-tab-${id}" aria-controls="sample-${id}" aria-selected="${id === open}" tabindex="${id === open ? 0 : -1}" data-demo-tab="${id}"><span>${name}${mark('loop')}</span></button>`).join('')}</div>
<div class="demo-sheet">
${view('workout', open, '<h3 data-demo-title>Full-body dumbbells</h3><p>Just to try. The targets are made up, and this is not exercise instruction.</p>', workout, 'One tap is one set. The pen keeps count.', 'sweep')}
${view('plan', open, '<h3>A week with room to adapt.</h3><p>Change how long the sample sessions are.</p>', plan, 'Each strip is one session. Pick fewer minutes and watch it fold up.')}
${view('progress', open, '<h3>See the work, clearly.</h3><p>A made-up history, with the sets you log here kept apart.</p>', progress, 'This paper is <span class="demo-keep">made-up</span> history. The pen is you, just now.')}
${view('today', open, '<h3>Make room for movement.</h3><p>Look over a made-up plan, then try logging a set.</p>', today, 'One sample day, and everything in it.')}
${view('coach', open, '<h3>A clearer next step.</h3><p>These are written examples. No AI, microphone or outside service is connected.</p>', coach, 'Three questions about this sample, answered in plain words.')}
${side}
</div>
<div class="demo-foot"><p class="demo-status" role="status" aria-live="polite" data-demo-status>Made-up data. Nothing is uploaded or saved.</p><button type="button" class="demo-reset" data-demo-reset>Start the sample over</button></div>
</section></div>`;
