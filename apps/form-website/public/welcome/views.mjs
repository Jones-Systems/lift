// Turns the content into sections. The build writes the usual page with these, and the browser uses
// the same functions when an answer shapes a section, so both always match.
import {CONTENT, FIGURES, PARTS, STOPPED, answerOf} from './content.mjs';
import {DAYS, NORMAL, screenOf, sessionAt, weekOf} from './model.mjs';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

const esc = value => String(value ?? '').replace(/[&<>"']/g, mark => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[mark]));
const button = (attrs, label, kind = '') => `<button type="button" class="w-btn${kind ? ` w-btn-${kind}` : ''}" ${attrs}>${label}</button>`;
const choices = (name, legend, options, value) => `<div class="w-choice" role="group" aria-label="${esc(legend)}">${options.map(([id, label]) => `<button type="button" data-do="${name}" data-value="${esc(id)}" aria-pressed="${id === value}">${esc(label)}</button>`).join('')}</div>`;
/** One line that says what changed, with Undo beside it. It keeps its place when it is empty. */
export const changeLine = (text = '', undo = true) => `<p class="w-change"${text ? '' : ' data-empty'}><span data-part="say">${esc(text)}</span>${text && undo ? '<button type="button" class="w-undo" data-do="undo">Undo</button>' : ''}</p>`;

/** Where an accepted change also shows. */
const also = {app: 'Changed, also in the app screen.', week: 'Changed, also in your week.', day: 'Changed, also in your day.'};

export const parts = {
  sessionRows(session, minutes) {
    return sessionAt(session, minutes).rows.map(row => {
      const tag = {less: `was ${row.usual}`, more: `was ${row.usual}`, out: 'left out today', added: 'added'}[row.state];
      return `<li data-state="${row.state}"><span class="w-move"><strong>${esc(row.name)}</strong><span>${esc(row.detail)}</span></span><span class="w-min">${row.minutes ? `<b>${row.minutes}</b> min` : ''}${tag ? `<i>${tag}</i>` : ''}</span></li>`;
    }).join('');
  },
  why: (session, minutes) => minutes === 35 ? 'This is the whole session. Choose a different length to see what form would keep.' : session.why[minutes],

  /** `app` is the screen as the plan stands. Without one it is worked out from the usual example. */
  appBody(content, state, app = screenOf(content, CONTENT.day[state.variant], state.minutes)) {
    const step = (what, label, value, less, more, canLess, canMore = true) => `<div class="w-step"><button type="button" data-do="step" data-value="${what}:-1" aria-label="${less}"${canLess ? '' : ' disabled'}>−</button><p><span>${label}</span><output>${value}</output></p><button type="button" data-do="step" data-value="${what}:1" aria-label="${more}"${canMore ? '' : ' disabled'}>+</button></div>`;
    const top = (kicker, title) => `<p class="p-kicker">${esc(kicker)}</p><h3 class="p-title">${esc(title)}</h3>`;
    const back = label => button('data-do="tab" data-value="set"', label, 'main');
    if (state.tab === 'why') return `<div class="p-body">${top('Why this is in your plan', app.move)}${figure(app.figure)}<p class="p-why">${esc(app.why)}</p>${back('Back to the set')}</div>`;
    if (state.tab === 'today') {
      const stopped = state.check === 'fresh', from = app.rows.findIndex(row => row.name === app.move);
      return `<div class="p-body">${top(stopped ? 'Stopped for today' : `Today, ${app.total} minutes`, app.session)}<ol class="p-list">${app.rows.map((row, at) => `<li${row.name === app.move && !stopped ? ' aria-current="step"' : ''}><span>${esc(row.name)}</span><span>${stopped && at >= from ? 'left out' : `${row.minutes} min`}</span></li>`).join('')}</ol>${stopped ? button('data-do="tab" data-value="set"', 'Why it stopped', 'quiet') : back(`Open ${esc(app.move)}`)}</div>`;
    }
    const again = label => button('data-do="check" data-value="none"', label, 'main');
    if (state.check === 'ask') return `<div class="p-body">${top(app.move, app.check.ask)}<div class="p-ask">${button('data-do="check" data-value="known"', 'A soreness I know', 'quiet')}${button('data-do="check" data-value="fresh"', 'It is new or getting worse', 'quiet')}${button('data-do="check" data-value="none"', 'Nothing, go back', 'quiet')}</div>${figure(app.figure)}</div>`;
    if (state.check === 'known') return `<div class="p-body">${top(app.move, 'Keep it smaller.')}<p class="p-why">${esc(app.check.known)}</p>${again('Back to the set')}${figure(app.figure)}</div>`;
    if (state.check === 'fresh') {
      const moves = app.rows.map(row => row.name), left = moves.slice(moves.indexOf(app.move));
      return `<div class="p-body">${top(app.move, 'Stopped for today.')}<p class="p-why">${esc(state.told ? STOPPED : app.check.fresh)}</p>${button('data-do="check" data-value="none"', 'I tapped this by mistake', 'quiet')}<p class="p-kicker p-left">Left out today</p><ol class="p-list">${left.map(name => `<li><span>${esc(name)}</span></li>`).join('')}</ol></div>`;
    }
    const done = state.sets.length, all = done >= app.sets, amount = set => set.load ? `${set.reps} × ${set.load} ${app.unit}` : plural(set.reps, 'rep');
    return `<div class="p-body">${top(`${app.step} in ${app.session}`, app.move)}${figure(app.figure)}<p class="p-cue">${esc(app.cue)}</p>${app.check ? `<button type="button" class="p-check" data-do="check" data-value="ask"${all ? ' disabled' : ''}>Something does not feel right</button>` : ''}<div class="p-steps">${step('load', 'Weight', state.load ? `${state.load} ${app.unit}` : 'None', 'Less weight', 'More weight', state.load > 0, app.inc > 0)}${step('reps', 'Reps', state.reps, 'Fewer reps', 'More reps', state.reps > 1)}</div><ol class="p-sets" aria-label="Sets">${Array.from({length: Math.max(app.sets, done)}, (_, index) => { const set = state.sets[index]; return `<li${set ? ' data-done' : index === done ? ' aria-current="step"' : ''}><span>Set ${index + 1}</span> <span>${set ? amount(set) : index === done ? 'Now' : 'Later'}</span></li>`; }).join('')}</ol>${all
      ? `<p class="p-done">${done === 1 ? 'The set is recorded.' : `All ${done} sets recorded.`}</p>`
      : button('data-do="record"', `Record set ${done + 1}`, 'main')}<p class="p-last"><span>${done ? `Set ${done} recorded.` : 'Nothing recorded yet.'}</span>${done ? '<button type="button" class="w-undo" data-do="undo">Undo</button>' : ''}</p></div>`;
  },
  appTabs: tab => [['today', 'Today'], ['set', 'Set'], ['why', 'Why']].map(([id, label]) => `<button type="button" data-do="tab" data-value="${id}" aria-pressed="${id === tab}">${label}</button>`).join(''),

  /** `move` is the session that would change its day, for the exchange about a day that falls through. */
  talkLog(coach, state) {
    const topic = coach.talk[state.topic], {move} = state, idle = topic.away !== undefined && !move;
    const line = (who, text) => `<div class="t-line t-${who}"><dt>${who === 'you' ? 'You' : 'Coach'}</dt><dd>${esc(text)}</dd></div>`;
    let html = line('you', topic.say) + line('coach', idle ? topic.clear : topic.reply), change = move ? [`${move.session} on ${DAYS[move.from]}`, `${move.session} on ${DAYS[move.to]}`] : topic.change;
    if (topic.ask) {
      if (state.answer === null) return `<dl class="t-log">${html}</dl><div class="t-ask" role="group" aria-label="Your answer">${topic.ask.map((ask, index) => `<button type="button" data-do="reply" data-value="${index}">${esc(ask.say)}</button>`).join('')}</div>`;
      const ask = topic.ask[state.answer];
      html += line('you', ask.say) + line('coach', ask.reply); change = ask.change;
    }
    const again = topic.ask ? '<button type="button" class="w-undo" data-do="reply" data-value="none">Answer differently</button>' : '';
    if (!change) return `<dl class="t-log">${html}</dl>${again ? `<p class="t-again">${topic.ask[state.answer].stops && state.also ? '<span>The app screen has stopped too.</span>' : ''}${again}</p>` : ''}`;
    return `<dl class="t-log">${html}</dl><div class="t-change" data-state="${state.applied ? 'applied' : 'open'}"><p class="t-now"><span>${state.applied ? 'Before' : 'Now'}</span>${esc(change[0])}</p><p class="t-next"><span>${state.applied ? 'Changed to' : 'Would become'}</span>${esc(change[1])}</p><div class="t-act">${state.applied ? `<p class="t-said">${also[state.also] ?? 'Changed in this example.'}</p>` + button('data-do="undo"', 'Undo', 'quiet') : button('data-do="apply"', 'Make this change', 'main') + again}</div></div>`;
  },
  /** While a session is picked up, the free days offer themselves. Afterwards the new day says where it came from. */
  weekRow: (days, {moved = null, picked = null, names = {}, notes = {}} = {}) => days.map((planned, day) => {
    const session = planned && (names[planned] ?? planned), note = notes[planned];
    const name = DAYS[day], small = text => `<small>${text}</small>`;
    const act = (what, label, spoken) => `<button type="button" data-do="${what}" data-value="${day}" aria-label="${esc(spoken)}">${label}</button>`;
    const here = moved?.to === day, up = picked === day;
    const body = session
      ? `<span class="d-what">${esc(session)}${up ? small('Choose a free day') : here || note ? small([here && `from ${DAYS[moved.from]}`, note].filter(Boolean).join(', ')) : ''}</span>${up ? act('stay', 'Cancel', `Leave ${session} on ${name}`) : here ? act('undo', 'Undo', `Put ${session} back on ${DAYS[moved.from]}`) : picked === null ? act('pick', 'Move', `Move ${session} from ${name}`) : ''}`
      : `<span class="d-free">Free</span>${picked === null ? '' : act('to', 'Move here', `Move ${names[days[picked]] ?? days[picked]} to ${name}`)}`;
    return `<li class="d-day"${session ? ' data-on' : ''}${here ? ' data-moved' : ''}${up ? ' data-picked' : ''}><span class="d-name">${name.slice(0, 3)}<span class="d-rest">${name.slice(3)}</span></span>${body}</li>`;
  }).join(''),
  /** What the app screen on this page has recorded, movement by movement. `same` is false once the two parts show different examples. */
  recorded(list, same = true) {
    const all = list.map(({move, sets}) => `${plural(sets.length, 'set')} of ${move.replace(/^(?!Romanian)[A-Z]/, mark => mark.toLowerCase())}`).join(' and ');
    if (!all) return 'Record a set on the app screen, and it is counted here.';
    return same ? `From the app screen on this page: ${all}, just now.` : `The app screen further up belongs to an earlier example. There you recorded ${all}.`;
  },

  /** `today` is the top weight recorded on this page. It takes the last place, and the oldest one leaves. */
  chart(usual, today = 0) {
    const view = today ? {...usual, points: [...usual.points.slice(1), today], note: `${usual.note} The last one is from this page.`} : usual;
    if (view.words) return `<ol class="r-words" aria-label="${esc(view.tab)}, oldest first">${view.points.map((point, index) => `<li style="--h:${Math.round(point / 3 * 100)}%"><span class="r-when">${index === view.points.length - 1 ? 'Last session' : `Session ${index + 1}`}</span><span class="r-line" aria-hidden="true"></span><span class="r-value">${esc(view.words[index])}</span></li>`).join('')}</ol><p class="r-note">${esc(view.note)}</p>`;
    const top = Math.max(...view.points); // Measured from zero, so the heights compare honestly.
    return `<ol class="r-chart" aria-label="${esc(view.tab)}, oldest first">${view.points.map((point, index) => `<li style="--h:${Math.round(point / top * 100)}%"><span class="r-bar" aria-hidden="true"></span><span class="r-value">${point}<small${index === view.points.length - 1 ? '' : ' class="w-hidden"'}> ${esc(view.unit)}</small></span></li>`).join('')}</ol><p class="r-note">${esc(view.note)}</p>`;
  }
};

/** The movement itself. It stands still at its clearest moment until it is played. */
const figure = id => `<div class="p-figure"><div class="p-person" data-figure="${id}" role="img" aria-label="${esc(FIGURES[id])}"></div><button type="button" data-do="play">See it move</button></div>`;

export const startState = {
  day: () => ({minutes: 35, past: [], said: ''}),
  app: variant => { const app = CONTENT.app[variant]; return {tab: 'set', load: app.load, reps: app.reps, sets: [], check: null, variant, move: app.move, base: app.load, kept: {}}; },
  coach: () => ({topic: 0, answers: {}, accepted: {}}),
  week: variant => ({count: CONTENT.week[variant].count, days: weekOf(CONTENT.week[variant], CONTENT.week[variant].count), moved: null, picked: null, past: [], said: ''}),
  record: () => ({view: 0}),
  care: () => ({}),
  end: () => ({})
};

const head = (content, level = 2) => `<div class="w-head"><h${level} tabindex="-1">${esc(content.title)}</h${level}>${content.text ? `<p>${esc(content.text)}</p>` : ''}</div>`;

const bodies = {
  day: c => `${head(c)}<div class="day-set"><p class="w-label">How long do you have?</p>${choices('minutes', 'How long do you have?', [[20, '20 min'], [35, '35 min'], [45, '45 min']], 35)}<div data-part="change">${changeLine()}</div></div><div class="day-plan"><div class="day-top"><h3>${esc(c.name)}</h3><p data-part="with">${esc(c.with)}</p><p class="day-total"><b data-part="total">35</b> min</p></div><ol class="day-list" data-part="rows">${parts.sessionRows(c, 35)}</ol><p class="day-why" data-part="why">${esc(parts.why(c, 35))}</p></div>`,
  app: (c, variant) => `${head(c)}<div class="phone" id="screen" role="group" tabindex="-1" aria-label="The form app, with example data"><div class="phone-screen"><div class="p-tabs" role="group" aria-label="Screens" data-part="tabs">${parts.appTabs('set')}</div><div data-part="app">${parts.appBody(c, startState.app(variant))}</div></div></div><p class="w-aside">Try it: change the weight, record a set, then undo it. The numbers are examples.</p>`,
  coach: c => `${head(c)}<div class="talk"><p class="w-label">Say one of these</p><div class="t-topics" role="group" aria-label="Say one of these" data-part="topics">${c.talk.map((topic, index) => `<button type="button" data-do="topic" data-value="${index}" aria-pressed="${index === 0}">${esc(topic.say)}</button>`).join('')}</div><div class="t-panel" data-part="talk" aria-live="polite">${parts.talkLog(c, {topic: 0, answer: null, applied: false})}</div><p class="w-aside">A written example. No voice, account or AI is connected on this page.</p></div>`,
  week: (c, variant) => `${head(c)}<div class="week"><div class="week-set"><p class="w-label">Days a week</p>${choices('count', 'Days a week', [[2, 'Two'], [3, 'Three'], [4, 'Four']], c.count)}<div data-part="change">${changeLine()}</div></div><ol class="week-days" data-part="days">${parts.weekRow(startState.week(variant).days)}</ol></div>`,
  record: c => `${head(c)}<div class="record"><div class="w-choice" role="group" aria-label="What to look at" data-part="views">${c.views.map((view, index) => `<button type="button" data-do="view" data-value="${index}" aria-pressed="${index === 0}">${esc(view.tab)}</button>`).join('')}</div><div data-part="chart">${parts.chart(c.views[0])}</div><p class="w-aside">Example numbers, not anyone’s results. <span data-part="recorded">${parts.recorded([])}</span></p></div>`,
  care: c => `${head(c)}<div class="asks">${c.asks.map(([ask, answer], index) => `<details${index === 0 ? ' open' : ''}><summary>${esc(ask)}</summary><p>${esc(answer)}</p></details>`).join('')}</div>`,
  end: (c, variant) => `${head(c)}<p class="end-act"><a class="w-btn w-btn-main" href="#screen">Try the app screen</a><button type="button" class="w-btn w-btn-quiet w-js" data-ask>${variant === NORMAL ? 'Fit this page to me' : 'Change my answer'}</button></p>`
};

/** Everything inside one section. */
export function sectionBody(topic, variant = NORMAL) {
  return bodies[topic](CONTENT[topic][variant], variant);
}
/** What comes next on the page, by name and by its present title. */
export const nextList = (order, titleOf) => order.slice(0, 4).map(id => `<li><a href="#${id}"><b>${esc(PARTS[id])}</b><span>${esc(titleOf(id))}</span></a></li>`);
/** Stands at the top of the first section an answer shaped, so the change is named where it starts.
    `now` is the answer the page has today: after a later change, the line tells what the parts after it are. */
export function fitLine(answer, now = answer, undo = false) {
  const about = id => id && id !== 'looking' ? `about <strong>${esc(answerOf(id).about)}</strong>` : '';
  const same = (about(answer) || 'usual') === (about(now) || 'usual');
  const text = same ? about(answer) ? `From here on, this page is ${about(answer)}, with an example plan to match.` : 'From here on, this is the usual page.' : `The parts after this one are ${about(now) ? `now ${about(now)}` : 'the usual page again'}.`;
  return `<div class="w-fit" data-fit><p>${text}</p><p class="w-fit-act">${!same && undo ? '<button type="button" data-line-undo>Undo</button>' : ''}<button type="button" data-ask>${about(now) ? 'Change' : 'Fit it to me'}</button>${about(now) ? '<button type="button" data-usual>Show the usual page</button>' : ''}</p></div>`;
}
export {esc};
