import {escapeHtml as esc} from '../shell.mjs';
import {addsUpPage, stepper, phone, fact, icons} from './kit.mjs';
import {WEEKS, hoursText, hoursShort} from '../../public/adds-up-model.mjs';
import {MOMENTS, SIZES, DAYS, MISSED, USUAL_DAYS, EXAMPLE, APP_WEEK, momentYear, momentSum, yearMinutes, weekText, keptText, awayText, missedText, missedNote, minutesBy, shareText, endTitle, endText,
  scaleFor, weeklyOf, keptByWeek, missedWeeks, bandsAtEnd, hourMarks, markText, spread, placedList, daysText, minutesText, appSums, weekSoFar, lightCss} from '../../public/adds-up-day-model.mjs';

const plan = EXAMPLE, year = yearMinutes(plan), scale = scaleFor(year), kept = keptByWeek(plan.missed), off = new Set(missedWeeks(plan.missed)), ticked = new Set(['breakfast']);
const at = (list, value) => ({atStart: value === list[0], atEnd: value === list.at(-1)});
const note = `<p class="mo-note" data-note hidden><span data-note-text></span><button type="button" class="au-undo" data-undo>${icons.undo}<span>Undo</span></button></p>`;

const moment = item => {
  const set = plan.placed[item.id], one = {...item, minutes: set?.minutes ?? item.suits, days: set?.days ?? USUAL_DAYS};
  return `<li class="mo mo-${item.id}" data-moment="${item.id}" data-state="${set ? 'placed' : 'empty'}" style="--at:${item.at};--size:${one.minutes};--tone:var(--t-${item.id})">
<span class="mo-clock" aria-hidden="true">${item.clock}</span><span class="mo-slice" data-slice></span>
<div class="mo-text" role="group" aria-labelledby="mo-${item.id}">
<div class="mo-head"><h3 id="mo-${item.id}"><span class="mo-time">${item.time}<span class="au-hide">. </span></span>${esc(item.name)}</h3><button type="button" class="mo-change" data-open aria-expanded="false" aria-label="Change ${esc(item.name)}">Change</button></div>
<p class="mo-says" data-says>${minutesText(one.minutes)}, ${daysText(one.days)}: <b>${hoursText(momentYear(one, plan.missed))}</b> in the year.</p>
<button type="button" class="mo-add" data-add>${icons.plus}<span>Add ${item.suits} minutes<span class="au-hide">, ${esc(item.name)}</span></span></button>
<div class="mo-edit"><div class="mo-steps">${stepper({field: `minutes:${item.id}`, label: `Minutes, ${item.name}`, value: minutesText(one.minutes), less: 'Shorter', more: 'Longer', ...at(SIZES, one.minutes)})}${stepper({field: `days:${item.id}`, label: `Days a week, ${item.name}`, value: daysText(one.days), less: 'Fewer days', more: 'More days', ...at(DAYS, one.days)})}</div>
<p class="mo-sum" data-sum>${esc(momentSum(one, plan.missed))}</p></div>
${note}
<div class="mo-more"><button type="button" data-move="-1" aria-label="Move earlier"><span class="mo-long">Move earlier</span><span class="mo-brief">Earlier</span></button><button type="button" data-move="1" aria-label="Move later"><span class="mo-long">Move later</span><span class="mo-brief">Later</span></button><button type="button" data-out>Remove</button></div>
</div></li>`;
};

/** One slender bar a week, as tall as the hours reached so far. The heights are worked out in the style sheet from these few numbers. */
const numbers = `--scale:${scale};${Object.entries(weeklyOf(plan)).map(([id, minutes]) => `--m-${id}:${minutes}`).join(';')};--l-${placedList(plan)[0].id}:transparent`;
const bands = MOMENTS.map(({id}) => `<b class="s-${id}"></b>`).join('');
const weeks = (kind = () => '') => Array.from({length: WEEKS}, (_, index) => index + 1).map(week => `<i class="wk${kind(week)}" data-week="${week}" style="--w:${week};--k:${kept[week]};--on:${off.has(week) ? 0 : 1}">${bands}</i>`).join('');
const marks = hourMarks(plan, scale), mark = [0, 1].map(index => {
  const one = marks[index];
  return `<span class="yr-mark" data-mark${one ? ` style="--mw:${one.week};--my:${one.share}"` : ' hidden'}>${one ? markText(one.hours) : ''}</span>`;
}).join('');
const ends = bandsAtEnd(plan, scale), on = ends.filter(one => one.on), tops = spread(on.map(one => one.middle), 0.12);
const labels = MOMENTS.map(item => {
  const index = on.findIndex(one => one.id === item.id), set = plan.placed[item.id];
  return `<li data-label="${item.id}"${set ? '' : ' hidden'} style="top:${index < 0 ? 100 : (tops[index] * 100).toFixed(2)}%"><span class="yr-name"><span class="yr-long">${esc(item.short)}</span><span class="yr-brief">${item.brief}</span></span> <span data-label-hours>${set ? hoursShort(momentYear({...item, ...set}, plan.missed)) : ''}</span></li>`;
}).join('');
const when = [[4, 'A month'], [26, 'Six months'], [52, 'A year']].map(([week, name]) => `<div style="--w:${week}"><dt>${name}</dt><dd data-by-week="${week}">${hoursShort(minutesBy(plan, week))}</dd></div>`).join('');

const yearPicture = `<div class="yr"><p class="yr-total" data-fit style="--len:${hoursText(year).length}"><strong data-total>${hoursText(year)}</strong> <span>in a year</span></p><p class="yr-sum"><span data-year-week>${weekText(plan)}</span> <span data-year-kept>${keptText(plan)}</span> <a class="yr-away" href="#missed-weeks" data-to-missed><span data-year-away>${awayText(plan)}</span><span class="au-hide"> Change the weeks missed</span></a></p>
<div class="yr-plot" data-plot data-numbers style="${numbers}"><div class="wks" role="img" aria-label="52 bars, one for each week. Each is as tall as the hours reached by then. A missed week has no bar.">${weeks()}</div><div class="yr-marks" aria-hidden="true">${mark}</div>
<svg class="yr-lead" data-lead viewBox="0 0 20 1000" preserveAspectRatio="none" aria-hidden="true">${MOMENTS.map(item => `<path data-lead-of="${item.id}"/>`).join('')}</svg>
<ul class="yr-labels" data-labels>${labels}</ul><p class="yr-empty" data-empty hidden>Nothing is placed yet. Add a session to see the year here.</p></div>
<dl class="yr-when">${when}</dl></div>`;

const missed = where => `<div class="off off-${where}" data-missed><div class="off-row"><p class="off-name">Weeks missed</p>${stepper({field: 'missed', label: 'Weeks missed', value: missedText(plan.missed), less: 'Fewer weeks missed', more: 'More weeks missed', ...at(MISSED, plan.missed)})}</div>
<p class="off-says" data-off-says>${missedNote(plan.missed)}</p>${note}</div>`;

const app = appSums(plan, ticked), check = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const extra = placedList(plan).map(one => `--e-${one.id}:${weekSoFar(one, ticked)}`).join(';');
const screen = `<div class="app">
<div class="app-block"><h3>Today</h3><ul class="app-today" data-app-today>${placedList(plan).map(one => `<li data-id="${one.id}"><button type="button" class="app-tick" data-tick="${one.id}" aria-pressed="${ticked.has(one.id)}"><span class="app-mark">${check}</span><span class="app-what"><span data-app-name>${esc(one.name)}</span><small>${minutesText(one.minutes)}</small></span></button></li>`).join('')}</ul><p class="app-note" role="status" data-app-note>Tap a session when it is done.</p></div>
<div class="app-block"><h3>This week</h3><p class="app-line" data-app-week>${app.week} of ${app.plannedWeek} minutes</p><div class="app-bar" aria-hidden="true"><i data-app-bar style="width:${app.week / app.plannedWeek * 100}%"></i></div></div>
<div class="app-block"><h3>Your year by week ${APP_WEEK}</h3><p class="app-line" data-app-year>${hoursText(app.year)}</p>
<div class="app-shape"><div class="wks" data-numbers data-app-shape role="img" aria-label="Your hours week by week so far, with the weeks still to come in a paler tone" style="${numbers};--scale:${year / 60};${extra}">${weeks(week => week === APP_WEEK ? ' is-now' : week > APP_WEEK ? ' is-ahead' : '')}</div></div></div></div>`;

const body = `<div class="light" aria-hidden="true"></div>
<div class="where" data-where style="--light:${lightCss}">
<div class="where-open"><h1>A few minutes a day, hours over a year</h1><p class="where-lede">Add a short session wherever one fits.<span class="where-drag"> Drag it to another time if you like.</span></p></div>
<section class="where-year" aria-labelledby="year-name" data-pinned><h2 class="au-hide" id="year-name">What the year comes to</h2>${yearPicture}${missed('side')}</section>
<section class="where-day" aria-labelledby="day-name"><h2 class="au-hide" id="day-name">An ordinary day</h2><div class="band" data-band aria-hidden="true"></div>
<p class="day-end day-up" style="--at:0"><span class="mo-text">Getting up, 6:30 AM</span></p>
<ol class="moments">${MOMENTS.map(moment).join('')}</ol>
<svg class="day-lead" data-day-lead aria-hidden="true">${MOMENTS.map(item => `<path data-lead-of="${item.id}"/>`).join('')}</svg>
<div class="day-end day-down" style="--at:16" data-day-end><p class="mo-text">Going to bed, 10:30 PM.<br><span data-share>${shareText(plan)}</span></p></div>
</section>
<div class="off-spot" id="missed-weeks">${missed('after')}</div>
</div>
<p class="au-hide" role="status" data-live></p>
<section class="after"><div class="after-in"><div class="after-words"><h2 data-end-title>${endTitle(plan)}</h2>
<p class="after-sum" data-end-text>${endText(plan)}</p>
${fact('chunks')}${fact('start')}</div>
<div class="after-app" id="phone"><p class="after-app-says">In the app, your plan is on the Progress page. Here it is a Thursday in week ${APP_WEEK}.</p>${phone({screen})}</div></div></section>`;

export const dayPage = () => addsUpPage({id: 'day', title: 'A few minutes a day, hours over a year', description: 'Place short sessions where they fit in an ordinary day and see how many hours they come to in a year.', themeColor: '#dbe9ee', body});
