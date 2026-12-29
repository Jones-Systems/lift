// The example day, the set log and the example week, drawn once for the static page and again in the browser.
// Every value is fictional. Nothing is stored or sent.
import {BASE, EQUIPMENT, buildSession, normalize} from './session-model.mjs';

export const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const undoIcon = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><path d="M7.5 4.5 3.5 8.5l4 4M4 8.5h7.5a4.5 4.5 0 0 1 0 9H8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const undoButton = (attributes, label = 'Undo') => `<button type="button" class="sw-undo" ${attributes}>${undoIcon}<span>${label}</span></button>`;

/* The plan. Every part keeps its row, so a change can be seen where it happens. */
const ORDER = {strength: ['warmup', 'squat', 'pull', 'push', 'single', 'carry', 'mobility', 'cooldown'], calm: ['settle', 'spine', 'hips', 'shoulders', 'rest']};
const LONGEST = 8;
// A stair walk is counted in flights. Names keep their hyphen on one line.
const detailOf = block => block.name === 'Stair walk' ? block.detail.replace('lengths', 'flights') : block.detail;
const whole = text => String(text).replace(/-/g, '\u2011');
const plainBase = new Map(buildSession(BASE).blocks.map(block => [block.id, block]));

function noteFor(block) {
  if (!block) return '';
  if (block.change === 'moved') return 'Friday';
  if (block.change === 'added') return 'Added';
  const before = plainBase.get(block.id)?.minutes;
  return block.minutes < before ? `was ${before}` : '';
}

export function planParts(input) {
  const session = buildSession(input), byId = new Map(session.blocks.map(block => [block.id, block]));
  return [...ORDER.strength, ...ORDER.calm].map(id => {
    const block = byId.get(id);
    return {id, on: Boolean(block), minutes: block?.minutes ?? 0, name: whole(block?.name ?? ''), detail: block ? detailOf(block) : '', change: block?.change ?? 'absent', note: noteFor(block), share: (block?.minutes ?? 0) / LONGEST};
  });
}

export const planRows = input => planParts(input).map(part => `<li class="sw-row" data-part="${part.id}" data-on="${part.on}" data-change="${part.change}"${part.on ? '' : ' aria-hidden="true"'} style="--share:${part.share}"><div class="sw-row-in"><span class="sw-row-min"><b>${part.minutes || '–'}</b></span><span class="sw-row-text"><strong>${esc(part.name)}</strong><span>${esc(part.detail)}</span></span><span class="sw-row-note">${esc(part.note)}</span><i class="sw-row-bar" aria-hidden="true"></i></div></li>`).join('');

/** One sentence on what just changed, against the 35-minute day with dumbbells. */
export function changeLine(input) {
  const state = normalize(input), kit = EQUIPMENT[state.equipment];
  if (state.mode === 'calm') return `${state.minutes} minutes of mobility and breath. Strength moves to Thursday.`;
  const time = {20: `Three main lifts kept. The ${kit.carry.toLowerCase()} moves to Friday.`, 35: 'The whole session, as planned.', 50: `The extra time goes to ${kit.single.toLowerCase()}s and mobility.`}[state.minutes];
  if (state.equipment === BASE.equipment) return time;
  const swap = state.equipment === 'gym' ? 'Machine and cable versions.' : 'Bodyweight versions.';
  return state.minutes === 35 ? `${swap} The same pattern, order and time.` : `${swap} ${time}`;
}

/** What a shorter day gives back. It stands in the room the plan no longer takes. */
export const backLine = input => { const back = BASE.minutes - normalize(input).minutes; return back > 0 ? `${back} minutes back to your day` : ''; };

/** What happened to one part of the day, said on the part itself. */
function pieceNote(part) {
  if (part.change === 'added') return `Added. ${part.detail}`;
  const before = plainBase.get(part.id); if (!before) return part.detail;
  const sets = [before.detail, part.detail].map(text => Number(/^(\d+) sets/.exec(text)?.[1]));
  const said = [];
  if (sets[1] < sets[0]) said.push(`${sets[1]} sets, not ${sets[0]}`);
  else if (part.minutes !== before.minutes) said.push(`${Math.abs(part.minutes - before.minutes)} min ${part.minutes < before.minutes ? 'shorter' : 'longer'}`);
  if (part.name !== whole(before.name)) said.push(`In place of the ${before.name.toLowerCase()}`);
  return said.length ? whole(said.join('. ')) : part.detail;
}

/** The words on the wide timeline. They use the same widths as the shared bar under them. */
export const bandNames = input => {
  const session = buildSession(input), parts = planParts(input), scale = session.mode === 'calm' ? 30 : 50;
  const back = session.mode === 'strength' ? Math.max(0, BASE.minutes - session.minutes) : 0;
  const moved = parts.find(part => part.change === 'moved');
  const shown = parts.filter(part => ORDER[session.mode].includes(part.id));
  return [...shown.map(part => ({...part, name: part.name.replace(/^(Warm|Cool)\u2011/, '$1 '), note: pieceNote(part)})), {id: 'back', minutes: back, name: 'minutes back to your day', note: moved ? `The ${moved.name.toLowerCase()} waits for Friday.` : ''}, {id: 'free', minutes: scale - session.minutes - back, name: ''}]
    .map(part => `<li data-band="${part.id}"${part.note && part.note === part.detail ? ' data-same' : ''}${part.minutes && part.name ? '' : ' aria-hidden="true"'} style="flex-grow:${part.minutes}">${part.minutes && part.name ? `<b>${part.minutes}</b><strong>${esc(part.name)}</strong><span>${esc(part.note)}</span>` : ''}</li>`).join('');
};

/* The set log. */
export const LIFTS = [
  {id: 'squat', name: 'Goblet squat', works: 'Legs and hips', like: 'Like getting up from a chair', sets: 3, count: 8, unit: 'reps', kg: 12},
  {id: 'pull', name: 'One-arm row', works: 'Back', like: 'Like starting a lawn mower', sets: 3, count: 10, unit: 'reps', kg: 10},
  {id: 'push', name: 'Floor press', works: 'Chest and arms', like: 'Like pushing a heavy door open', sets: 3, count: 8, unit: 'reps', kg: 10},
  {id: 'carry', name: 'Suitcase carry', works: 'Grip and core', like: 'Like a full shopping bag in one hand', sets: 3, count: 1, unit: 'lengths', kg: 16}
];
export const TOTAL_SETS = LIFTS.reduce((sum, lift) => sum + lift.sets, 0);
export const amount = (count, unit) => `${count} ${count === 1 ? unit.replace(/s$/, '') : unit}`;

/** The sets still to come, as planned. */
export const plannedSets = (lift, from = 0) => Array.from({length: lift.sets - from}, (_, index) => `<li data-planned><span>Set ${from + index + 1}</span><strong>${amount(lift.count, lift.unit)}</strong><span>${lift.kg} kg</span><em>planned</em></li>`).join('');

export const liftList = (logged = [], at = 'squat') => LIFTS.map(lift => {
  const done = logged.filter(set => set.id === lift.id).length;
  return `<li><button type="button" class="sw-lift" data-lift="${lift.id}" aria-pressed="${lift.id === at}"><span class="sw-lift-name">${lift.name}</span><span class="sw-lift-like">${lift.works}. ${lift.like}.</span><span class="sw-marks" role="img" aria-label="${done} of ${lift.sets} sets logged">${Array.from({length: lift.sets}, (_, index) => `<i data-on="${index < done}"></i>`).join('')}</span></button></li>`;
}).join('');

/* The week. */
export const WEEK = {
  plan: {says: 'Three strength days, with a rest day between each.', days: {mon: ['done', 35], wed: ['strength', 35], fri: ['strength', 35]}},
  short: {says: 'Wednesday keeps its three main lifts. The carry is the easiest piece to move, so it goes to Friday.', days: {mon: ['done', 35], wed: ['strength', 20], fri: ['strength', 35, 5]}},
  calm: {says: 'Wednesday turns to mobility and breath. Strength moves to Thursday, and Friday’s session to Saturday, so a rest day still falls between them.', days: {mon: ['done', 35], wed: ['calm', 20], thu: ['strength', 35], sat: ['strength', 35]}}
};
export const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
export const dayFacts = (week, id) => {
  const [kind = 'rest', minutes = 0, extra = 0] = WEEK[week].days[id] ?? [];
  const kindName = {done: 'Done', strength: 'Strength', calm: 'Mobility', rest: 'Rest'}[kind];
  const name = DAYS.find(day => day[0] === id)[1];
  const text = {
    done: `${name} is done: ${minutes} minutes of full\u2011body strength.`,
    rest: `${name} is a rest day${id === 'thu' && week === 'plan' ? ', with room if Wednesday needs it' : ''}.`,
    calm: `${name} is a calmer day: ${minutes} minutes of mobility and breath, in the same slot.`,
    strength: week === 'calm' && id === 'thu' ? 'Thursday now holds Wednesday’s strength session, all 35 minutes of it.'
      : id === 'sat' ? 'Saturday now holds Friday’s session, 35 minutes of full\u2011body strength.'
      : extra ? `Friday picks up the carry from Wednesday: ${minutes} minutes, and ${extra} more for the carry.`
      : `${name} is ${minutes} minutes of full\u2011body strength.`
  }[kind];
  return {id, name, kind, kindName, minutes, extra, total: minutes + extra, text};
};
export const weekDays = (week = 'plan', at = 'wed') => DAYS.map(([id]) => {
  const day = dayFacts(week, id);
  return `<li><button type="button" class="sw-day" data-day="${id}" data-kind="${day.kind}" aria-pressed="${id === at}" style="--min:${day.minutes};--extra:${day.extra}"><span class="sw-day-min"><b>${day.total || ''}</b>${day.total ? '<small> min</small>' : ''}</span><span class="sw-day-stack" aria-hidden="true"><i class="sw-day-extra"></i><i class="sw-day-main"></i></span><span class="sw-day-name"><span class="sw-long">${day.name}</span><span class="sw-short" aria-hidden="true">${day.name.slice(0, 3)}</span></span><span class="sw-day-kind">${day.kindName}</span></button></li>`;
}).join('');
