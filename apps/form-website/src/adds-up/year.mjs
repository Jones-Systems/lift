import {addsUpPage, changeLine, fact, icons, minutesStepper, oftenStepper, phone} from './kit.mjs';
import {MONTHS, MONTH_DAYS, dateOf, hoursText, yearDays} from '../../public/adds-up-model.mjs';
import {APP_DAY, EXAMPLE, FIRST, LAST, SPAN, TALL, appMonth, appPaths, appYear, dateHtml, lineTotal, linePaths, monthEnd, monthSessions, monthWords, offHtml, runningAt, wordsFor, yearOf} from '../../public/adds-up-year.mjs';

const state = EXAMPLE, days = yearDays(state), year = yearOf(state), words = wordsFor(state);
const out = (name, tag = 'span', attributes = '') => `<${tag}${attributes} data-out="${name}">${words[name]}</${tag}>`;

const drawing = (paths, extra = '') => `<svg viewBox="0 0 ${SPAN} ${TALL}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="p-dots" d="${paths.dots}"/><path class="p-passed" d="${paths.passed}"/><path class="p-ahead" d="${paths.ahead}"/><path class="p-done" d="${paths.done}"/>${extra}</svg>`;

/* The finished example year stands in the page itself, so it is there without the script. */
const line = (name, month) => `<li class="yr-line is-done"><button type="button" class="yr-month"><span class="yr-long">${name}</span><span class="yr-short">${name.slice(0, 3)}</span></button><div class="yr-days">${drawing(linePaths(month, {...year, lit: () => 1, half: 3.4, lift: 5}), '<path class="p-warm-1" d=""/><path class="p-warm-2" d=""/><path class="p-warm-3" d=""/><path class="p-mark" d=""/>')}<div class="yr-offs">${offHtml(month, state.away)}</div></div><p class="yr-total">${lineTotal(runningAt(days, monthEnd(month)))}</p></li>`;

const appLine = month => {
  const own = appMonth(state, month, days), ahead = monthEnd(month) - MONTH_DAYS[month] >= APP_DAY;
  return `<li><button type="button" data-app-month="${month}" aria-pressed="${month === 7}" aria-label="${own.title}, ${own.note}, ${own.total}"><span class="app-name">${MONTHS[month].slice(0, 3)}</span><span class="app-own" data-app-own>${lineTotal(monthSessions(days, month, ahead ? LAST : APP_DAY) * state.minutes)}</span>${drawing(appPaths(state, month, {half: 3, year}))}</button></li>`;
};
const august = appMonth(state, 7, days);
const app = `<div class="yr-app"><div class="app-head"><h3 data-app-title>${august.title}</h3><p><strong data-app-total>${august.total}</strong><span data-app-note>${august.note}</span></p></div><div class="app-big">${drawing(appPaths(state, 7, {half: 2, year}))}<div class="app-offs">${offHtml(7, state.away)}</div></div><p class="app-ends" aria-hidden="true"><span data-app-first>Aug 1</span><span data-app-last>Aug 31</span></p><div class="app-year"><h3>The year</h3><p data-app-year>${appYear(days)}</p></div><ol class="app-lines">${MONTHS.map((_, month) => appLine(month)).join('')}</ol></div>`;

const body = `<div class="yr"><div class="yr-light" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<section class="yr-track" aria-labelledby="yr-title"><div class="yr-scene">
<div class="yr-open"><h1 id="yr-title">A year of short sessions</h1><p>Each line is one session.<span class="yr-taller"> Taller means longer.</span></p><p class="yr-live"><span class="yr-fill">Scroll to fill it in.</span> <span>Tap a week to take it off.</span></p></div>
<div class="yr-plan">
<div class="yr-say"><span>How often</span>${oftenStepper(state.often)}<span>How long</span>${minutesStepper(state.minutes)}</div>
<div class="yr-sum"><p class="yr-result">${out('result', 'strong')} ${out('resultRest')}</p>${out('sum', 'p')}${out('rest', 'p', ' class="yr-rest"')}<div class="yr-undo">${changeLine()}</div></div>
</div>
<div class="yr-page"><p class="yr-key">Adds up to</p><ol class="yr-lines">${MONTHS.map(line).join('')}</ol>
<div class="yr-week" role="group" aria-label="One week" hidden><p class="yr-week-name" data-week-name></p><p data-week-text></p><div><button type="button" class="yr-main" data-week-change>${icons.undo}<span data-week-label>Take this week off</span></button><button type="button" class="yr-quiet" data-week-close>Close</button></div></div></div>
<div class="yr-move"><p class="yr-when"><span data-date>${dateHtml(LAST - 1)}</span><span data-sofar>${hoursText(runningAt(days, LAST))} so far</span></p><button type="button" class="yr-quiet" data-week-toggle>Take this week off</button><input class="yr-slider" type="range" min="${FIRST}" max="364" step="7" value="364" aria-label="Day of the year" aria-valuetext="December 31"><button type="button" class="yr-quiet" data-whole>Show the whole year</button></div>
<div class="au-hide"><h2>The year in words</h2><ol class="yr-words">${monthWords(state, days).map(text => `<li>${text}</li>`).join('')}</ol></div>
</div></section>
<section class="yr-end"><div class="yr-close"><h2>${out('end')}</h2><p class="yr-hand">${out('endSessions')}${out('endHours')}</p><div class="yr-missed" id="missed-weeks"><h3>When you miss a week</h3>${out('endRest', 'p')}${fact('pause')}</div><div class="yr-compare"><h3>What that time compares to</h3>${out('visits', 'p')}${fact('rehab')}</div></div>
<div class="yr-phone" id="phone"><h2>The same year in the app</h2><p>Here it is ${dateOf(APP_DAY - 1).text}.<span class="yr-live"> Tap a month to see it up close.</span></p>${phone({screen: app})}</div></section></div>`;

export const yearPage = () => addsUpPage({id: 'year', title: 'A year of short sessions', description: 'A whole year on one page. See what a few short sessions a week come to, with weeks off counted honestly.', themeColor: '#eaf1f3', body});
