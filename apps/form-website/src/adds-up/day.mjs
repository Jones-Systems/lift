import {escapeHtml as esc} from '../shell.mjs';
import {addsUpPage, stepper, changeLine, phone, fact, icons} from './kit.mjs';
import {hoursText, hoursShort} from '../../public/adds-up-model.mjs';
import {MOMENTS, SIZES, DAYS, MISSED, USUAL_DAYS, EXAMPLE, VIEW_BOX, APP_WEEK, momentYear, momentSum, yearMinutes, yearSum, missedText,
  minutesBy, shareText, compareText, scaleFor, shape, weeklyOf, keptByWeek, missedWeeks, spread, placedList, daysText, minutesText, appSums} from '../../public/adds-up-day-model.mjs';

const plan = EXAMPLE, year = yearMinutes(plan), scale = scaleFor(year), kept = keptByWeek(plan.missed);
const at = (list, value) => ({atStart: value === list[0], atEnd: value === list.at(-1)});

const moment = item => {
  const set = plan.placed[item.id], one = {...item, minutes: set?.minutes ?? item.suits, days: set?.days ?? USUAL_DAYS};
  return `<li class="mo mo-${item.id}" data-moment="${item.id}" data-state="${set ? 'placed' : 'empty'}" style="--at:${item.at};--size:${one.minutes};--tone:var(--t-${item.id})">
<span class="mo-clock" aria-hidden="true">${item.clock}</span><span class="mo-slice" data-slice></span>
<div class="mo-text" role="group" aria-labelledby="mo-${item.id}">
<div class="mo-head"><h3 id="mo-${item.id}"><span class="au-hide">${item.time}. </span>${esc(item.name)}</h3><button type="button" class="mo-change" data-open aria-expanded="false" aria-label="Change ${esc(item.name)}">Change</button></div>
<p class="mo-says" data-says>${minutesText(one.minutes)}, ${daysText(one.days)}: <b>${hoursText(momentYear(one, plan.missed))}</b> in the year.</p>
<button type="button" class="mo-add" data-add>${icons.plus}<span>Add ${item.suits} minutes<span class="au-hide">, ${esc(item.name)}</span></span></button>
<div class="mo-edit"><div class="mo-steps">${stepper({field: `minutes:${item.id}`, label: `Minutes, ${item.name}`, value: minutesText(one.minutes), less: 'Shorter', more: 'Longer', ...at(SIZES, one.minutes)})}${stepper({field: `days:${item.id}`, label: `Days a week, ${item.name}`, value: daysText(one.days), less: 'Fewer days', more: 'More days', ...at(DAYS, one.days)})}</div>
<p class="mo-sum" data-sum>${esc(momentSum(one, plan.missed))}</p></div>
<p class="mo-note" data-note hidden><span data-note-text></span><button type="button" class="au-undo" data-undo>${icons.undo}<span>Undo</span></button></p>
<div class="mo-more"><button type="button" data-move="-1">Move earlier</button><button type="button" data-move="1">Move later</button><button type="button" data-out>Take out</button></div>
</div></li>`;
};

const picture = shape(weeklyOf(plan), kept, scale);
const marks = [0, 1, 2].map(i => `<span class="yr-mark" style="top:${(i / 3 * 100).toFixed(2)}%"><i data-mark="${i}">${scale * (3 - i) / 3} hours</i></span>`).join('');
const layers = `<g data-layers>${picture.layers.map(({id, area, edge}) => `<g data-layer="${id}" style="--tone:var(--t-${id})"><path class="yr-area" d="${area}"/><path class="yr-edge" d="${edge}"/></g>`).join('')}</g>`;
const off = new Set(missedWeeks(plan.missed));
const mask = `<mask id="yr-off" maskUnits="userSpaceOnUse" x="0" y="0" width="1040" height="1000"><rect width="1040" height="1000" fill="#fff"/><g data-off>${missedWeeks(12).map(week => `<rect data-week="${week}" x="${(week - 1) * 20}" y="0" width="20" height="1000" fill="#000" opacity="${off.has(week) ? .62 : 0}"/>`).join('')}</g></mask>`;
const on = picture.layers.filter(layer => layer.on), tops = spread(on.map(layer => layer.middle), 0.17);
const labels = MOMENTS.map(item => {
  const index = on.findIndex(layer => layer.id === item.id), set = plan.placed[item.id];
  return `<li data-label="${item.id}"${set ? '' : ' hidden'} style="top:${index < 0 ? 100 : (tops[index] * 100).toFixed(2)}%;--tone:var(--t-${item.id})"><span class="yr-name"><span class="yr-long">${esc(item.name)}</span><span class="yr-brief">${item.brief}</span></span> <span data-label-hours>${set ? hoursShort(momentYear({...item, ...set}, plan.missed)) : ''}</span></li>`;
}).join('');

const yearPicture = `<div class="yr">
<p class="yr-total"><strong data-total>${hoursText(year)}</strong> <span>in a year</span></p>
<p class="yr-sum" data-year-sum>${yearSum(plan)}</p>
<div class="yr-plot" data-plot><div class="yr-frame"><div class="yr-marks" aria-hidden="true">${marks}</div>
<svg class="yr-shape" data-shape viewBox="${VIEW_BOX}" preserveAspectRatio="none" role="img" aria-label="Hours building up over 52 weeks, one band for each moment of the day">${`<defs>${mask}</defs>`}<g mask="url(#yr-off)">${layers}</g></svg></div>
<svg class="yr-lead" data-lead viewBox="0 0 20 1000" preserveAspectRatio="none" aria-hidden="true">${MOMENTS.map(item => { const index = on.findIndex(layer => layer.id === item.id); return `<path data-lead-of="${item.id}" d="${index < 0 ? '' : `M2 ${on[index].middle * 1000}C12 ${on[index].middle * 1000} 8 ${tops[index] * 1000} 18 ${tops[index] * 1000}`}"/>`; }).join('')}</svg>
<ul class="yr-labels" data-labels>${labels}</ul></div>
<dl class="yr-when"><div style="--x:${4 / 52}"><dt>A month</dt><dd data-by-week="4">${hoursShort(minutesBy(plan, 4))}</dd></div><div style="--x:.5"><dt>Six months</dt><dd data-by-week="26">${hoursShort(minutesBy(plan, 26))}</dd></div><div style="--x:1"><dt>A year</dt><dd data-by-week="52">${hoursShort(year)}</dd></div></dl>
</div>`;

const missed = where => `<div class="off off-${where}" data-missed><div class="off-row"><p class="off-name">Weeks missed</p>${stepper({field: 'missed', label: 'Weeks missed', value: missedText(plan.missed), less: 'Fewer weeks missed', more: 'More weeks missed', ...at(MISSED, plan.missed)})}</div>
<p class="off-says" data-off-says>Missed weeks are normal. The year waits at the paler lines, then goes on climbing.</p>
<p class="mo-note" data-note hidden><span data-note-text></span><button type="button" class="au-undo" data-undo>${icons.undo}<span>Undo</span></button></p></div>`;

const app = appSums(plan, new Set(['breakfast']));
const soFar = shape(weeklyOf(plan), kept.slice(0, APP_WEEK + 1), scale);
const screen = `<div class="app">
<div class="app-block"><h3>Today</h3><ul class="app-today" data-app-today>${placedList(plan).map(one => `<li><button type="button" class="app-tick" data-tick="${one.id}" aria-pressed="${one.id === 'breakfast'}"><span class="app-mark">${'<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</span><span class="app-what">${esc(one.name)}<small>${minutesText(one.minutes)}</small></span></button></li>`).join('')}</ul><p class="app-note" role="status" data-app-note>Tap a session when it is done.</p></div>
<div class="app-block"><h3>This week</h3><p class="app-line"><b data-app-week>${hoursText(app.week)}</b> <span data-app-of>of ${hoursText(app.plannedWeek)}</span></p><div class="app-bar" aria-hidden="true"><i data-app-bar style="width:${app.week / app.plannedWeek * 100}%"></i></div></div>
<div class="app-block"><h3>Your year so far</h3><p class="app-line"><b data-app-year>${hoursText(app.year)}</b> <span>by week ${APP_WEEK}</span></p>
<svg class="app-shape" data-app-shape viewBox="${VIEW_BOX}" preserveAspectRatio="none" role="img" aria-label="Your hours so far, with the rest of the year still to come"><path class="app-ahead" data-app-ahead d="${picture.outline}L1040 1000L0 1000Z"/><g data-app-layers>${soFar.layers.map(({id, area, edge}) => `<g data-layer="${id}" style="--tone:var(--d-${id})"><path class="yr-area" d="${area}"/><path class="yr-edge" d="${edge}"/></g>`).join('')}</g></svg>
<p class="app-ends"><span>Week 1</span><span>Week 52</span></p></div></div>`;

const body = `<div class="light" aria-hidden="true"></div>
<div class="where">
<div class="where-open"><h1>A few minutes in the day, hours in the year</h1><p class="where-lede">Add a short session wherever one fits. <span data-share>${shareText(plan)}</span></p></div>
<section class="where-year" aria-label="What the year comes to">${yearPicture}${missed('side')}</section>
<section class="where-day" aria-label="An ordinary day" data-day><div class="band" aria-hidden="true"></div>
<p class="day-end day-up" style="--at:0"><span class="mo-text">Getting up, 6:30 AM</span></p>
<ol class="moments">${MOMENTS.map(moment).join('')}</ol>
<svg class="day-lead" data-day-lead aria-hidden="true">${MOMENTS.map(item => `<path data-lead-of="${item.id}" style="--tone:var(--t-${item.id})"/>`).join('')}</svg>
<div class="day-end day-down" style="--at:16" data-day-end><p class="mo-text">Going to bed, 10:30 PM.<br><span data-share>${shareText(plan)}</span></p></div>
</section>
${missed('after')}
</div>
<p class="au-hide" role="status" data-live></p>
<section class="after" data-after><div class="after-in"><div class="after-words"><h2><span data-total>${hoursText(year)}</span>, a few minutes at a time</h2>
<p class="after-sum"><span data-year-sum>${yearSum(plan)}</span> = <span data-total>${hoursText(year)}</span>. <span data-compare>${`That is ${compareText(year)}.`}</span></p>
${fact('bouts')}${fact('start')}</div>
<div class="after-app"><p class="after-app-says">In the app, the same plan sits on your Progress page.</p>${phone({screen})}</div></div></section>`;

export const dayPage = () => addsUpPage({id: 'day', title: 'A few minutes in the day, hours in the year', description: 'Place short sessions where they fit in an ordinary day and see how many hours they come to in a year.', themeColor: '#dbe9ee', body});
