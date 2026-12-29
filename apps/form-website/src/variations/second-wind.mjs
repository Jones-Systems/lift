import {escapeHtml, safeHref} from '../shell.mjs';
import {kit} from '../variation-kit.mjs';
import {BASE, buildSession, views} from '../../public/session-model.mjs';
import {LIFTS, TOTAL_SETS, bandNames, liftList, plannedSets, undoButton, weekDays, WEEK, dayFacts} from '../../public/second-wind-plan.mjs';
import {planPanel} from './second-wind/panel.mjs';
import {plainSample, summaryOf} from './second-wind/summaries.mjs';

const base = '/variations/second-wind/';
const first = LIFTS[0], today = buildSession(BASE);

// Before dawn: the promise on one side, a plan that already works on the other.
const opening = `<section class="sw-dawn" aria-labelledby="sw-title"><div class="v-container sw-dawn-grid">
  <div class="sw-dawn-copy">
    <h1 id="sw-title">Strength has a&nbsp;second wind.</h1>
    <p class="sw-lede">Maybe you lifted years ago. Maybe you always meant to start. Form is being built to meet you where you are today, and to tell you why whenever the plan changes.</p>
    <div class="sw-actions"><span class="sw-swap">${kit.shortcut()}<button type="button" class="k-shortcut sw-swap-back" data-set-minutes="35">Back to 35 minutes</button></span><a class="sw-link" href="${base}how-it-works/">How Form works</a></div>
    <p class="sw-fine">In development. The plan shown here is a fictional example. Not exercise instruction or a personal plan.</p>
  </div>
  ${planPanel()}
</div></section>`;

// Morning: the same plan laid out along the hour, with each reason on the part it explains.
const column = (key, label, attribute = '') => `<section class="k-col k-${key}"><h3><span${attribute}>${label}</span></h3><ul data-view="${key}">${views.list(today[key])}</ul></section>`;
const reasons = `<section class="sw-reasons" aria-labelledby="sw-reasons-title"><div class="v-container">
  <header class="sw-head sw-reasons-head"><h2 id="sw-reasons-title">When the day changes, you see what happened to the plan.</h2>
    <div class="sw-reasons-controls">${kit.equipment({legend: 'What you have to hand'})}${kit.minutes({legend: 'Time today'})}</div></header>
  <div class="sw-reasons-now"><p class="k-status" data-status>Today’s example is 35 minutes with dumbbells. Nothing you change is saved.</p><div>${kit.undo({label: 'Undo the last change'})}${kit.reset({label: 'Reset the example'}).replace('data-reset', 'data-reset aria-disabled="true"')}</div></div>
</div>
<div class="sw-hour">${kit.timeline({both: true})}<ol class="sw-hour-names" data-bands aria-label="The session, part by part, in minutes">${bandNames(BASE)}</ol><p class="sw-key" aria-hidden="true"><span>Warm-up, cool-down</span><span>Main lifts</span><span>Carry</span></p></div>
<div class="v-container sw-ledger">${column('why', 'Why')}<details><summary>Everything that was kept and changed</summary><div>${column('kept', 'Kept')}${column('trimmed', today.label, ' data-view="trimmed-label"')}</div></details></div>
</section>`;

// Midday: recording a set, with the thumb-sized controls the app is built around.
const stepper = (kind, label, value, unit, less, more) => `<div class="sw-step" data-step="${kind}"><p id="sw-step-${kind}">${label}</p><div role="group" aria-labelledby="sw-step-${kind}"><button type="button" data-step-by="-1" aria-label="${less}">−</button><output><b>${value}</b>${unit ? `<small>${unit}</small>` : ''}</output><button type="button" data-step-by="1" aria-label="${more}">+</button></div></div>`;
const log = `<section class="sw-log" aria-labelledby="sw-log-title" data-log><div class="v-container sw-log-grid">
  <div class="sw-log-copy"><header class="sw-head"><h2 id="sw-log-title">Write down what you did, not what you were supposed to do.</h2><p>If eight became six, log six.<span class="sw-live"> Choose a movement and try it.</span></p></header>
    <ul class="sw-lifts" data-lifts>${liftList()}</ul></div>
  <div class="sw-card sw-log-card" aria-label="Log a set">
    <div class="sw-log-top"><h3 data-log-name>${first.name}</h3><p data-log-turn>Set 1 of ${first.sets}</p></div>
    <p class="sw-log-like" data-log-like>${first.works}. ${first.like}.</p>
    <p class="sw-log-target" data-log-target>Planned: ${first.count} reps at ${first.kg} kg</p>
    <div class="sw-steps">${stepper('count', 'Reps', first.count, '', 'One less', 'One more')}${stepper('kg', 'Weight, kg', first.kg, '', 'Lighter', 'Heavier')}</div>
    <button type="button" class="sw-main-button" data-log-add>Log set 1</button>
    <ol class="sw-sets" data-sets aria-label="Sets">${plannedSets(first)}</ol>
    <div class="sw-tally"><div><p role="status" aria-live="polite" data-log-status><b>0</b> of ${TOTAL_SETS} sets logged</p>${undoButton('data-log-undo aria-disabled="true" aria-label="Undo the last set"')}</div><i aria-hidden="true"><i data-tally></i></i></div>
    <p class="sw-fine">A fictional session. Nothing is saved or sent.</p>
  </div>
</div></section>`;

// Late afternoon: seven days, and what a change on Wednesday does to the others.
const week = `<section class="sw-week" aria-labelledby="sw-week-title" data-week="plan"><div class="v-container">
  <div class="sw-week-top"><header class="sw-head"><h2 id="sw-week-title">“My week changed. Can my plan change too?”</h2><p>Yes. Say what changed, and you will see what stayed, what moved and the reason for each.</p></header>
    <div class="sw-week-asks" role="group" aria-label="What changed on Wednesday"><button type="button" data-ask="short" aria-pressed="false">I have less time on Wednesday</button><button type="button" data-ask="calm" aria-pressed="false">I want a calmer Wednesday</button></div></div>
  <ol class="sw-days" data-days>${weekDays()}</ol>
  <p class="sw-week-key" aria-hidden="true"><span>Done</span><span>Strength</span><span>Mobility</span></p>
  <div class="sw-week-say"><div aria-live="polite"><p class="sw-week-why" data-week-why>${WEEK.plan.says}</p><p data-week-day>${dayFacts('plan', 'wed').text}</p></div>${undoButton('data-week-undo hidden', 'Undo')}</div>
  <p class="sw-fine">An illustrative week with written examples. No live coach or AI is connected on this page.</p>
</div></section>`;

const starts = [
  ['everyday-strength', 'After a long break', 'It has been months, or years. See how a shorter session, different equipment or a changed week could still make sense.'],
  ['movement-after-weight-loss', 'After weight loss', 'When a lot has changed, an old plan can feel out of date. Explore a new routine and better questions. No weight or clinical results are promised.'],
  ['returning-to-movement', 'After illness or injury', 'Your clinician’s guidance comes first. Form does not replace care or judge readiness. It is being built to keep clearance notes and their context clear.']
];
const starting = `<section class="sw-starts" aria-labelledby="sw-starts-title"><div class="v-container">
  <header class="sw-head"><h2 id="sw-starts-title">Where are you coming back from?</h2></header>
  <ul>${starts.map(([id, name, text]) => `<li><h3><a href="${base}use-cases/${id}/">${name}</a></h3><p>${text}</p></li>`).join('')}</ul>
</div></section>`;

const tour = demo => `<section class="sw-tour" aria-labelledby="sw-tour-title"><div class="v-container sw-tour-grid">
  <header class="sw-head"><h2 id="sw-tour-title">Look around the rest of the app.</h2><p>A separate example, so its days differ from the week above. Pick a day, change the length, mark sets and see them in Progress.</p></header>
  <div id="demo">${plainSample(demo)}</div>
</div></section>`;

const reading = articles => `<section class="sw-reading" aria-labelledby="sw-reading-title"><div class="v-container">
  <header class="sw-head sw-head-row"><h2 id="sw-reading-title">Reading for the way back.</h2><a class="sw-link" href="${base}journal/">All articles</a></header>
  <div class="sw-reading-list">${articles.map(story => `<article><h3><a href="${escapeHtml(safeHref(story.href))}">${escapeHtml(story.title)}</a></h3><p>${escapeHtml(summaryOf(story))}</p></article>`).join('')}</div>
</div></section>`;

const closing = `<section class="sw-dusk" aria-labelledby="sw-dusk-title"><div class="v-container"><h2 id="sw-dusk-title">Begin again, at your own pace.</h2><p>No account is needed to look around. Real memberships are not open yet.</p><a class="sw-main-button" href="#plan">Try the 20-minute day</a></div></section>`;

/** One day of light: before dawn, morning, midday, late afternoon, dusk. Colour and type only. */
export function renderVariant({demo, articles = []}) {
  return `<div class="sw-page"><div ${kit.scope()} data-plan-scope>${opening}${reasons}</div>${log}${week}${starting}${tour(demo)}${reading(articles)}${closing}</div>`;
}
