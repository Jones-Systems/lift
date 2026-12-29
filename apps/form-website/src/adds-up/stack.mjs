import {addsUpPage, oftenStepper, minutesStepper, stepper, changeLine, phone, fact} from './kit.mjs';
import {PERIODS} from '../../public/adds-up-model.mjs';
import {EXAMPLE, keep, slabs, stackNames, stackSvg, tight, words} from '../../public/adds-up-stack-model.mjs';
import {phoneScreen} from '../../public/adds-up-stack-phone.mjs';

const say = words(EXAMPLE), counts = slabs(EXAMPLE, 'year');
const tabs = Object.values(PERIODS).map(period => `<button type="button" data-period="${period.id}" aria-pressed="${period.id === EXAMPLE.period}"><span>${period.label}</span><strong data-say="${period.id}">${say[period.id]}</strong></button>`).join('');

const body = `<div class="st-lay">
<div class="st-top"><h1>Short sessions add up</h1></div>
<div class="st-stage" data-stage>
<div class="st-picture"><canvas data-scene aria-hidden="true"></canvas><div class="st-still" data-still>${stackSvg(EXAMPLE, 'year')}</div>
<div class="st-tags" aria-hidden="true"><p class="st-mark" data-mark><span></span></p>${Array.from({length: 12}, (_, i) => `<span class="st-tag"><b>${counts[i] ? tight(counts[i] * EXAMPLE.minutes) : ''}</b><i>${stackNames(EXAMPLE)[i] ?? ''}</i></span>`).join('')}</div></div>
<p class="st-piece"><span><i class="st-swatch" aria-hidden="true"></i>First session<span class="st-more">, <span data-say="minutes">${say.minutes}</span></span></span><span><i class="st-swatch is-month" aria-hidden="true"></i>First month<span class="st-more">, <span data-say="month">${say.month}</span></span></span></p>
<div class="st-tabs" role="group" aria-label="How long to look at">${tabs}</div>
</div>
<div class="st-panels">
<section class="st-panel st-first" aria-label="Your week">
<div class="st-ask"><p><span>How often</span>${oftenStepper(EXAMPLE.often)}</p><p><span>How long</span>${minutesStepper(EXAMPLE.minutes)}</p></div>
${changeLine('Set a week of movement to suit you.', 'often minutes')}
<p class="st-result" data-say="result">${say.result}</p>
<p class="st-sum" data-say="sum">${say.sum}</p>
<p class="st-compare" data-say="compare">${keep(say.compare)}</p>
</section>
<section class="st-panel" id="missed-weeks" aria-labelledby="st-missed">
<h2 id="st-missed">Missed weeks are normal</h2>
<p>There will be colds, visitors, trips, and weeks when nothing goes to plan. Take some out and see what is left.</p>
<p class="st-one">${stepper({field: 'missed', label: 'Weeks missed in the year', value: 'no weeks missed', less: 'Fewer weeks missed', more: 'More weeks missed', atStart: true})}</p>
${changeLine('', 'missed')}
<p class="st-strong" data-say="missed">${say.missed}</p>
${fact('pause')}
</section>
</div>
</div>
<div class="st-after au-wrap">
<section class="st-weight" id="weight" aria-labelledby="st-lifts">
<h2 id="st-lifts">The weight you would lift in that year</h2>
<p>If each lift in those sessions is</p>
<p class="st-one">${stepper({field: 'pounds', label: 'Weight for each lift', value: `${EXAMPLE.pounds} pounds`, less: 'Lighter', more: 'Heavier'})}</p>
${changeLine('', 'pounds')}
<p class="st-result" data-say="lifted">${say.lifted}</p>
<p class="st-sum"><span data-say="sets">${say.sets}</span>.<br><span data-say="lifts">${say.lifts}</span>.</p>
<p>This counts one set every three minutes, rests included, and ten lifts in a set. Your own sessions will differ.</p>
</section>
<section class="st-visits" id="visits" aria-labelledby="st-visits">
<h2 id="st-visits">After the last visit</h2>
${fact('rehab')}
<p>A session with form is not a therapy appointment and does not replace one. What it adds is time spent moving, week after week, once the appointments have ended.</p>
${fact('start')}
</section>
</div>
<section class="st-end au-wrap" aria-labelledby="st-end">
<div class="st-end-words"><h2 id="st-end">In the app, every session stays in the stack</h2>
<p>This is someone’s first month, with the first session at the bottom, where it stays. Add a session on the phone and see it land. The outlined pieces are still to come.</p>
<p class="st-strong" data-say="plan">${say.plan}</p>
<p><a class="st-back" href="#main">Change my week</a></p></div>
<div id="phone">${phone({screen: `<div data-phone-body>${phoneScreen({...EXAMPLE, added: 0, view: 'month'})}</div><p class="au-hide" role="status" data-phone-said></p>`})}</div>
</section>`;

export const stackPage = () => addsUpPage({
  id: 'stack', title: 'Short sessions add up', themeColor: '#ece3d0', body,
  description: 'Two 30-minute sessions a week come to 104 sessions and 52 hours in a year. Set your own week and see it stack up.',
});
