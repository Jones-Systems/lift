import {addsUpPage, oftenStepper, minutesStepper, stepper, changeLine, phone, fact} from './kit.mjs';
import {PERIODS, weeksText} from '../../public/adds-up-model.mjs';
import {EXAMPLE, QUARTER_NAMES, slabs, stackSvg, words} from '../../public/adds-up-stack-model.mjs';
import {phoneScreen} from '../../public/adds-up-stack-phone.mjs';

const say = words(EXAMPLE);
const tabs = Object.values(PERIODS).map(period => `<button type="button" data-period="${period.id}" aria-pressed="${period.id === EXAMPLE.period}"><span>${period.label}</span><strong data-say="${period.id}">${say[period.id]}</strong></button>`).join('');

const body = `<div class="st-lay">
<div class="st-top"><h1>See what a small week adds up to</h1></div>
<div class="st-stage" data-stage>
<div class="st-picture"><canvas data-scene aria-hidden="true"></canvas><div class="st-still" data-still>${stackSvg(EXAMPLE, 'year')}</div>
<div class="st-tags" aria-hidden="true" data-tags>${QUARTER_NAMES.map(name => `<span class="st-tag"><b></b><i>${name}</i></span>`).join('')}</div></div>
<p class="st-piece"><span class="st-swatch" aria-hidden="true"></span><span data-say="piece">${say.piece}</span></p>
<div class="st-tabs" role="group" aria-label="How long to look at">${tabs}</div>
</div>
<div class="st-panels">
<section class="st-panel st-first" aria-label="Your week">
<div class="st-ask"><p><span>How often</span> ${oftenStepper(EXAMPLE.often)}</p><p><span>How long</span> ${minutesStepper(EXAMPLE.minutes)}</p></div>
${changeLine('Change either one and the stack follows.')}
<p class="st-result" data-say="result">${say.result}</p>
<p class="st-sum" data-say="sum">${say.sum}</p>
<p class="st-compare" data-say="compare">${say.compare}</p>
</section>
<section class="st-panel" id="missed-weeks" aria-labelledby="st-missed">
<h2 id="st-missed">Missed weeks are normal</h2>
<p>There will be colds, visitors, trips, and weeks when nothing goes to plan. Take some out and see what is left.</p>
<p>${stepper({field: 'missed', label: 'Weeks missed in the year', value: 'no weeks missed', less: 'Fewer weeks missed', more: 'More weeks missed', atStart: true})}</p>
${changeLine('')}
<p class="st-strong" data-say="missed">${say.missed}</p>
${fact('pause')}
</section>
<section class="st-panel" id="weight" aria-labelledby="st-lifts">
<h2 id="st-lifts">The same year, counted in weight lifted</h2>
<p>If each lift is</p>
<p>${stepper({field: 'pounds', label: 'Weight for each lift', value: `${EXAMPLE.pounds} pounds`, less: 'Lighter', more: 'Heavier'})}</p>
${changeLine('')}
<p class="st-result" data-say="lifted">${say.lifted}</p>
<p class="st-sum"><span data-say="sets">${say.sets}</span>.<br><span data-say="lifts">${say.lifts}</span>.</p>
<p>This counts one set every three minutes, rests included, and ten lifts in a set. Your own sessions will differ.</p>
</section>
<section class="st-panel" id="visits" aria-labelledby="st-visits">
<h2 id="st-visits">Ten visits, or <span data-say="sessions">${say.sessions}</span></h2>
${fact('rehab')}
<p>A session with form is not a therapy appointment and does not replace one. What it adds is time spent moving, week after week, long after the appointments have ended.</p>
${fact('start')}
</section>
</div>
</div>
<section class="st-end au-wrap" aria-labelledby="st-end">
<div class="st-end-words"><h2 id="st-end">In the app, every session stays in the stack</h2>
<p>This is someone’s first month, with the first session at the bottom, where it stays. Add a session on the phone and see it land. The paler pieces are still to come.</p>
<p class="st-strong"><span data-say="plan"></span></p>
<p><a class="st-back" href="#main">Change my week</a></p></div>
<div data-phone id="phone">${phone({screen: phoneScreen({...EXAMPLE, done: 5, view: 'month'})})}</div>
</section>`;

export const stackPage = () => addsUpPage({
  id: 'stack', title: 'What a small week adds up to', themeColor: '#ece3d0', body,
  description: `Two 30-minute sessions a week is 104 sessions and 52 hours in a year. Set your own week and see ${weeksText(52)} stack up.`,
});
