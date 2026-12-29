// The app's screens as pure templates: state in, HTML out. The same functions draw the live app, the still pictures for people
// who prefer less motion, and the picture that remains when scripts do not run.
import {MOVE, MOVE_IDS, TIMES, PLACES, SORE, MEASURES, GROWN, SECTIONS, ASKS, PER_WEEK, amount, load, lower, setWord, clock, current, weeksOf, suggestions, lifted, minutesFor, isDone, doneSets, upNext} from './hf-model.mjs';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extra}><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
export const icon = {
  today: svg('<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10.5V19h12v-8.5"/>'), moves: svg('<circle cx="12" cy="5.4" r="2.1"/><path d="M12 8v6M7 9.5c3 1.4 7 1.4 10 0M12 14l-3 6M12 14l3 6"/>'),
  coach: svg('<path d="M5 6.5h14v9.5h-7.5L7.5 19.5V16H5z"/>'), progress: svg('<path d="M5 19v-6M10 19V9M15 19v-8M20 19V5"/>'), you: svg('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>'),
  down: svg('<path d="m7 10 5 5 5-5"/>'), right: svg('<path d="m10 7 5 5-5 5"/>'), undo: svg('<path d="M9 6 5 10l4 4M5.5 10H14a5 5 0 0 1 0 10h-3"/>'), minus: svg('<path d="M6 12h12"/>'), plus: svg('<path d="M6 12h12M12 6v12"/>'),
  up: svg('<path d="m7 14 5-5 5 5"/>'), send: svg('<path d="M12 19V6M6.5 11 12 5.5 17.5 11"/>'), left: svg('<path d="M14.5 7 9.5 12l5 5"/>'), turnL: svg('<path d="M5 12a7 4 0 1 0 7-4H8M10.5 5.5 8 8l2.5 2.5"/>'), turnR: svg('<path d="M19 12a7 4 0 1 1-7-4h4M13.5 5.5 16 8l-2.5 2.5"/>'),
};
const btn = (act, v, label, attrs = '') => `<button type="button" data-act="${act}"${v === undefined ? '' : ` data-v="${esc(v)}"`}${attrs ? ` ${attrs}` : ''}>${label}</button>`;
/** The place where the shared 3D person stands. A drawn-ahead picture shows until the live one arrives, or if it cannot. */
export const figure = (options, label, {cls = '', key = 'fig'} = {}) => `<div class="a-fig ${cls}" data-key="${key}" role="img" aria-label="${esc(label)}" data-fig="${esc(JSON.stringify(options))}"><div class="hf-poster hf-poster-${options.mode === 'rest' ? 'standing' : `${options.move}${options.bare ? ` hf-poster-${options.move}-bare` : ''}`}" data-key="poster"></div></div>`;
const undoButton = (act = 'undo', v) => btn(act, v, `${icon.undo}<span>Undo</span>`, 'class="a-undo"');
const amountLine = (x, s) => s.look === 'full' ? `${x.sets} × ${x.reps}, ${load(x, s.units)}, rest 90 s` : `${setWord(x.sets)} of ${x.reps}, ${load(x, s.units)}`;

/* ---------- Today ---------- */
const SAY = {minutes: s => `${s.ask.minutes} minutes`, place: s => PLACES[s.ask.place].at, sore: s => SORE[s.ask.sore].says};
const PANEL = {
  minutes: ['How many minutes do you have?', s => TIMES.map(t => [t, `${t}`, s.ask.minutes === t])],
  place: ['Where are you today?', s => Object.entries(PLACES).map(([id, p]) => [id, p.name, s.ask.place === id])],
  sore: ['Is anything sore?', s => Object.entries(SORE).map(([id, p]) => [id, p.name, s.ask.sore === id])],
};
const panel = s => { const [title, options] = PANEL[s.panel]; return `<div class="a-panel" data-key="panel-${s.panel}" role="group" aria-label="${title}"><p>${title}</p><div class="a-chips">${options(s).map(([v, label, on]) => btn(s.panel, v, esc(label), `class="a-chip" aria-pressed="${on}"`)).join('')}</div></div>`; };
const changed = s => `<div class="a-changed" data-key="changed-${s.change.kind}-${s.past.length}"><p>${esc(s.change.text)}</p>${s.change.kind === 'undo' ? '' : undoButton()}</div>`;
const row = (s, x, i) => { const on = s.picked === i, change = s.change?.rows[x.id], sets = doneSets(s, x.id); return `<li data-key="row-${x.id}" class="a-row${change ? ' is-changed' : ''}${on ? ' is-on' : ''}">${btn('pick', i, `<span class="a-row-name">${esc(x.name)}</span><span class="a-row-sets">${esc(amountLine(x, s))}</span>${change ? `<span class="a-row-change">${esc(change)}</span>` : ''}${sets ? `<span class="a-row-done">${sets >= x.sets ? `${setWord(sets)} done` : `${sets} of ${x.sets} sets done`}</span>` : ''}`, `class="a-row-main" aria-pressed="${on}"`)}${btn('open-move', x.id, icon.right, `class="a-icon" aria-label="See ${esc(lower(x.name))} up close"`)}</li>`; };
const finished = s => `<div class="a-changed is-finished" data-key="finished"><p><b>Done today.</b> ${setWord(s.session.logged.length)}, about ${minutesFor(s.session.logged.length)} minutes.</p></div>`;
const SECTION = {
  list: s => `<ul class="a-list">${s.plan.items.map((x, i) => row(s, x, i)).join('')}</ul>${s.change?.out.length ? `<p class="a-out" data-key="out">Not today: ${esc(s.change.out.map(lower).join(', '))}.</p>` : ''}`,
  week: s => { const n = weeksOf(s).at(-1).workouts, today = weeksOf(s).at(-1).today === 'done'; return s.look === 'full' ? `<p class="a-line"><b>This week</b> ${n} of ${PER_WEEK} workouts done, next Thursday</p>` : `<p class="a-line"><b>This week</b> ${today ? 'Sunday and today are done. Thursday is next.' : 'Sunday is done. After today, Thursday is next.'}</p>`; },
  coach: () => btn('go', 'coach', `<b>Something different today?</b> <span class="a-nowrap">Tell your coach${icon.right}</span>`, 'class="a-line a-line-link"'),
};
function today(s) {
  const at = s.plan.items[Math.min(s.picked, s.plan.items.length - 1)], going = s.session.on && s.session.phase !== 'done', done = isDone(s);
  return `<div class="a-hero${s.change ? ' is-brief' : ''}" data-key="hero">
    ${figure({move: at.id, mode: 'play', reps: 1, turnable: false, bare: s.ask.place === 'hotel'}, `A person doing a ${lower(at.name)}`)}
    <h2 data-key="title">${esc(s.plan.title)}</h2>
    <div class="a-say" data-key="say">${Object.keys(SAY).map(k => btn('panel', k, `<span>${esc(SAY[k](s))}</span>${icon.down}`, `aria-expanded="${s.panel === k}" class="${s.change?.kind.split('+').includes(k) ? 'is-changed' : ''}"`)).join('')}</div>
  </div>
  <div class="a-slot" data-key="slot" role="status">${s.panel ? panel(s) : s.change ? changed(s) : done ? finished(s) : ''}</div>
  ${s.order.filter(id => !s.hidden.includes(id)).map(id => `<section class="a-section" data-key="sec-${id}" aria-label="${SECTIONS[id]}">${SECTION[id](s)}</section>`).join('')}
  <div class="a-foot" data-key="foot">${done && !s.change ? btn('go', 'progress', 'See today in your progress', 'class="a-main"') : btn('start', undefined, done ? 'Start another workout' : going ? 'Carry on' : 'Start workout', 'class="a-main"')}</div>`;
}

/* ---------- Workout ---------- */
const stepper = (s, act, label, value, unit, step) => `<div class="a-step" role="group" aria-label="${label}">${btn(act, -step, icon.minus, `class="a-icon" aria-label="Less, ${label.toLowerCase()}"`)}<p><b>${value}</b><span>${unit}</span></p>${btn(act, step, icon.plus, `class="a-icon" aria-label="More, ${label.toLowerCase()}"`)}</div>`;
export const setLine = (x, units) => `${x.reps} ${x.reps === 1 ? 'rep' : 'reps'}${x.lb ? ` at ${load(x, units)}` : ''}`;
const saved = s => { const last = s.session.logged.at(-1); return last ? `<div class="a-saved" data-key="saved-${s.session.logged.length}" role="status"><p><b>${esc(last.name)}, set ${last.set}</b> ${esc(setLine(last, s.units))}</p>${undoButton('undo-log')}</div>` : ''; };
/** How far the light has come up: nothing at the start of a rest, all of it when you are ready. */
export const lightOf = n => Math.min(1, Math.max(0, 1 - n.left / Math.max(n.total, 1)));
const toCome = s => { const at = upNext(s), item = at && s.plan.items[at.move], last = item && s.session.logged.filter(x => x.id === item.id).at(-1); return !at ? {title: 'nothing more today', line: 'Every set is done.', button: 'Finish'} : last ? {title: `${item.id === s.session.logged.at(-1).id ? '' : `${item.name}, `}Set ${at.set} of ${item.sets}`.replace(', Set', ', set'), line: setLine({...item, reps: last.reps, lb: last.lb}, s.units), button: `Start set ${at.set}`} : {title: item.name, line: `${setWord(item.sets)}, ${setLine(item, s.units)}`, button: `Start ${lower(item.name)}`}; };
function workout(s) {
  const n = s.session, item = current(s);
  if (n.phase === 'done') {
    const moves = [...new Set(n.logged.map(x => x.id))], total = n.logged.reduce((t, x) => t + lifted(x), 0);
    return `<div class="a-done" data-key="done"><h2>${n.logged.length ? 'Today is done.' : 'Nothing logged yet.'}</h2>${figure({move: 'back-squat', mode: 'rest', turnable: false}, 'A person standing at ease')}<p class="a-done-line">${setWord(n.logged.length)}, ${moves.length} ${moves.length === 1 ? 'movement' : 'movements'}${total ? `, <b>${amount(total, s.units)} ${s.units}</b> lifted` : ''}</p>${saved(s)}</div><div class="a-foot" data-key="foot">${btn('go', 'progress', 'See it in your progress', 'class="a-main"')}</div>`;
  }
  if (n.phase === 'rest') {
    const next = toCome(s), ready = n.left <= 0;
    return `<div class="a-rest" data-key="rest" style="--light:${lightOf(n).toFixed(3)}"><div class="a-rest-top"><p>${ready ? 'Ready when you are' : 'Rest'}</p><p class="a-clock" role="timer" aria-label="${Math.ceil(n.left)} seconds of rest left">${clock(n.left)}</p></div>
      ${figure({move: item.id, mode: 'rest', tone: 'deep', turnable: false}, 'A person standing at ease, breathing')}
      <div class="a-next" data-key="next"><p><b>Next</b> ${esc(next.title)}</p><p>${esc(next.line)}</p></div>${saved(s)}
      <div class="a-foot a-foot-two" data-key="foot">${btn('more-rest', 15, '15 seconds more', `class="a-quiet"${n.left > 285 ? ' disabled' : ''}`)}${btn('next', undefined, esc(next.button), 'class="a-main"')}</div></div>`;
  }
  return `<div class="a-work" data-key="work"><div class="a-work-top"><p class="a-count">Set ${n.set} of ${item.sets}</p><h2>${esc(item.name)}</h2><p class="a-cue">${esc(item.cue)}</p></div>
    ${figure({move: item.id, mode: 'play', muscles: n.muscles, turnable: true, bare: s.ask.place === 'hotel'}, `A person doing a ${lower(item.name)}`)}
    ${btn('muscles', undefined, n.muscles ? 'Hide muscles' : 'Show muscles', `class="a-toggle" aria-pressed="${n.muscles}"`)}
    ${n.muscles ? `<p class="a-legend" data-key="legend"><span class="is-main">${esc(item.main.join(', '))}</span>${item.help.length ? `<span class="is-help">${esc(item.help.join(', '))}</span>` : ''}</p>` : ''}
    <div class="a-steps" data-key="steps">${stepper(s, 'reps', 'Reps', n.reps, 'reps', 1)}${item.lb ? stepper(s, 'lb', 'Weight', amount(n.lb, s.units), `${s.units}${item.each ? ' each' : ''}`, item.each ? 2.5 : 5) : ''}</div>
    <div class="a-foot" data-key="foot">${btn('log', undefined, `Log set ${n.set}`, 'class="a-main"')}</div></div>`;
}

/* ---------- Coach ---------- */
/** Only what changed is listed; what stays is one line. */
export const changeCard = (s, c, i) => { const {after, rows, out, depth, why} = c.card, same = after.items.filter(x => !rows[x.id]).map(x => lower(x.name)); return `<div class="a-card${c.undone ? ' is-undone' : ''}" data-key="card-${i}"><ul>${out.map(name => `<li class="is-out"><span>${esc(name)}</span><em>Not today</em></li>`).join('')}${after.items.filter(x => rows[x.id]).map(x => `<li class="is-in"><span>${esc(x.name)}</span><em>${esc(rows[x.id])}</em></li>`).join('')}</ul>
  ${same.length ? `<p class="a-same">Stays: ${esc(same.join(', '))}. About ${after.minutes} minutes in all.</p>` : `<p class="a-same">About ${after.minutes} minutes in all.</p>`}
  ${c.why ? `<p class="a-why" data-key="why">${esc(why)}</p>` : ''}
  <div class="a-card-foot">${c.undone ? '<p>Undone. Today is as it was.</p>' : depth === s.past.length ? undoButton('undo-card', i) : '<p>Changed again since.</p>'}${btn('why-card', i, c.why ? 'Hide why' : 'Why', `class="a-text" aria-expanded="${!!c.why}"`)}${btn('go', 'today', 'See today', 'class="a-text"')}</div></div>`; };
const coach = s => `<div class="a-chat" data-key="chat"><h2>Your coach</h2><div class="a-log" data-key="log" role="log" aria-live="polite"><p class="a-coach" data-key="hello">Today is a full-body day. Does that still suit you?</p>
    ${s.chat.map((c, i) => c.who === 'you' ? `<p class="a-you" data-key="c${i}">${esc(c.text)}</p>` : `<div class="a-coach" data-key="c${i}"><p>${esc(c.text)}</p>${c.card ? changeCard(s, c, i) : ''}</div>`).join('')}
    ${s.typing ? '<p class="a-coach a-typing" data-key="typing">Looking at today’s plan</p>' : ''}</div></div>
  <div class="a-foot a-ask" data-key="foot"><div class="a-chips">${suggestions(s).map(id => btn('ask', id, esc(ASKS[id]), `class="a-chip" data-key="ask-${id}"`)).join('')}</div>
    <form class="a-write" data-key="write"><label class="hf-sr" for="${s.uid ?? 'a'}-say">Write to your coach</label><input id="${s.uid ?? 'a'}-say" name="say" type="text" autocomplete="off" maxlength="120" placeholder="Write to your coach"><button type="submit" class="a-icon a-send" aria-label="Send">${icon.send}</button></form></div>`;

/* ---------- Moves: the person you can turn ---------- */
export const muscleList = s => { const m = MOVE[s.move], word = (x, cls) => btn('focus', x, esc(x), `class="a-muscle ${cls}" aria-pressed="${s.focus === x}"`); return `<div class="a-muscles" data-key="muscles"><p><span>Works hardest</span>${m.main.map(x => word(x, 'is-main')).join('')}</p>${m.help.length ? `<p><span>Helps</span>${m.help.map(x => word(x, 'is-help')).join('')}</p>` : ''}</div>`; };
export const movesFigure = (s, opts = {}) => figure({move: s.move, mode: 'play', muscles: true, focus: s.focus, turnable: true, ...opts}, `A person doing a ${lower(MOVE[s.move].name)}, with the working muscles colored. Drag, or use the turn buttons, to look from another side.`);
const moves = s => `<div class="a-moves" data-key="moves"><h2>${esc(MOVE[s.move].name)}</h2><p class="a-cue">${esc(MOVE[s.move].cue)}</p>${movesFigure(s)}
    <div class="a-turn" data-key="turn">${btn('turn', -0.7, icon.turnL, 'class="a-icon" aria-label="Turn left"')}<p>Drag to turn</p>${btn('turn', 0.7, icon.turnR, 'class="a-icon" aria-label="Turn right"')}</div>${muscleList(s)}
    <div class="a-pick" data-key="pick" role="group" aria-label="Choose a movement">${MOVE_IDS.map(id => btn('open-move', id, esc(MOVE[id].name), `class="a-chip" aria-pressed="${s.move === id}" data-key="m-${id}"`)).join('')}</div></div>`;

/* ---------- Progress ---------- */
const valueOf = (w, s) => s.measure === 'weight' ? `${amount(w.weight, s.units)} ${s.units}` : s.measure === 'minutes' ? `${w.minutes} minutes` : `${w.workouts} ${w.workouts === 1 ? 'workout' : 'workouts'}`;
export function chart(s, {big = false} = {}) {
  const weeks = weeksOf(s), top = Math.max(...weeks.map(w => w[s.measure]));
  return `<div class="a-chart${big ? ' is-big' : ''}" data-key="chart" role="group" aria-label="${MEASURES[s.measure]}, twelve example weeks" data-rove>${weeks.map((w, i) => btn('week', i, `<i style="--h:${(w[s.measure] / top).toFixed(3)}"></i><small>${i === 0 || i === 11 || (big && i % 3 === 0 && i < 10) ? (i === 11 ? 'Now' : esc(w.week)) : ''}</small>`, `data-key="w${i}" aria-pressed="${s.week === i}" tabindex="${s.week === i ? 0 : -1}" aria-label="Week of ${w.week}: ${valueOf(w, s)}"`)).join('')}</div>`;
}
export const measures = s => `<div class="a-seg" data-key="measures" role="group" aria-label="What to show">${Object.entries(MEASURES).map(([id, name]) => btn('measure', id, name, `aria-pressed="${s.measure === id}"`)).join('')}</div>`;
export function headline(s) {
  const weeks = weeksOf(s), w = weeks[s.week], now = s.week === 11, base = weeks[0];
  const more = s.measure === 'weight' ? w.weight - base.weight : s.measure === 'minutes' ? w.minutes - base.minutes : w.workouts - base.workouts;
  const unit = s.measure === 'weight' ? ` ${s.units}` : s.measure === 'minutes' ? ' minutes' : more === 1 ? ' workout' : ' workouts', gap = s.measure === 'weight' ? amount(Math.abs(more), s.units) : Math.abs(more);
  const line = now ? `${w.workouts === 1 ? 'One' : 'Two'} of three workouts done. ${w.today === 'done' ? 'Thursday is next.' : w.today ? 'Today is under way.' : 'Today is the second.'}` : s.week === 0 ? 'Where this example starts.' : w.travel ? 'A travel week. It dips, and the next one picks up again.' : more > 0 ? `${gap}${unit} more than the first week.` : more < 0 ? `${gap}${unit} less than the first week.` : 'The same as the first week.';
  return `<div class="a-head" data-key="head" role="status"><p>${now ? 'This week so far' : `Week of ${w.week}`}${w.today ? ', with today' : ''}</p><p class="a-big">${valueOf(w, s)}</p><p>${line}</p></div>`;
}
const progress = s => `<div class="a-progress" data-key="progress"><h2>What adds up</h2>${measures(s)}${headline(s)}${chart(s)}
    <div class="a-grown" data-key="grown"><p>Since October</p><ul>${GROWN.map(([id, from, to]) => `<li><span>${MOVE[id].name}</span><em>${amount(from, s.units)} to <b>${amount(to, s.units)} ${s.units}</b></em></li>`).join('')}</ul></div></div>`;

/* ---------- You: making it your own ---------- */
const option = (act, v, on, title, line, cls = '') => btn(act, v, `<b>${title}</b><span>${line}</span>`, `class="a-option ${cls}" aria-pressed="${on}"`);
const you = s => `<div class="a-you-screen" data-key="you"><h2>Your app, your way</h2>
    <div class="a-group" data-key="look"><p>How it speaks</p><div class="a-options">${option('look', 'plain', s.look === 'plain', 'Plain words', '3 sets of 10')}${option('look', 'full', s.look === 'full', 'Full detail', '3 × 10, rest 90 s')}</div></div>
    <div class="a-group" data-key="size"><p>Text size</p><div class="a-seg a-seg-size" role="group" aria-label="Text size">${[[1, 'Standard'], [1.12, 'Large'], [1.24, 'Largest']].map(([v, name]) => btn('size', v, name, `aria-pressed="${s.size === v}" style="--own:${v}"`)).join('')}</div></div>
    <div class="a-group" data-key="units"><p>Weights</p><div class="a-seg" role="group" aria-label="Weights">${[['lb', 'Pounds'], ['kg', 'Kilograms']].map(([v, name]) => btn('units', v, name, `aria-pressed="${s.units === v}"`)).join('')}</div></div>
    <div class="a-group" data-key="order"><p>What Today shows, in order</p><ul class="a-order">${s.order.map((id, i) => `<li data-key="o-${id}" class="${s.hidden.includes(id) ? 'is-hidden' : ''}">${btn('show', id, `<span>${SECTIONS[id]}</span><em>${s.hidden.includes(id) ? 'Hidden' : 'Shown'}</em>`, `class="a-show" aria-pressed="${!s.hidden.includes(id)}"`)}${btn('up', id, icon.up, `class="a-icon" aria-label="Move ${SECTIONS[id].toLowerCase()} up"${i === 0 ? ' disabled' : ''}`)}${btn('down', id, icon.down, `class="a-icon" aria-label="Move ${SECTIONS[id].toLowerCase()} down"${i === s.order.length - 1 ? ' disabled' : ''}`)}</li>`).join('')}</ul></div></div>
  <div class="a-foot" data-key="foot">${btn('go', 'today', 'See it on Today', 'class="a-main"')}</div>`;

const VIEW = {today, workout, coach, moves, progress, you};
const TABS = [['today', 'Today'], ['moves', 'Moves'], ['coach', 'Coach'], ['progress', 'Progress'], ['you', 'You']];
/** One whole screen of the app. */
export function screen(s) {
  const tab = s.screen === 'workout' ? 'today' : s.screen, rest = s.screen === 'workout' && s.session.phase === 'rest';
  return `<div class="a" data-key="a" data-look="${s.look}" data-screen="${s.screen}" data-phase="${s.screen === 'workout' ? s.session.phase : ''}" style="--t:${s.size}${rest ? `;--light:${lightOf(s.session).toFixed(3)}` : ''}">
  <div class="a-status" data-key="status" aria-hidden="true"><span>${esc(s.clock)}</span><span>Example</span></div>
  <div class="a-view" data-key="view-${s.screen}${s.screen === 'workout' ? `-${s.session.phase}` : ''}" data-scroll>${VIEW[s.screen](s)}</div>
  <nav class="a-tabs" data-key="tabs" aria-label="Example app">${TABS.map(([id, name]) => btn('go', id, `${icon[id]}<span>${name}</span>`, `${tab === id ? 'aria-current="page" ' : ''}data-key="t-${id}"`)).join('')}</nav></div>`;
}
/** A phone round a screen. `still` pictures cannot be used, so they are taken out of the reading and tab order. */
export const phone = (s, {still = false, id = ''} = {}) => `<div class="hf-phone${still ? ' is-still' : ''}"${id ? ` id="${id}"` : ''}><div class="hf-glass"${still ? ' inert' : ''} data-app>${screen(s)}</div></div>`;
