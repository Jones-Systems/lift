// Turns the content into sections. The build writes the usual page with these, and the browser uses
// the same functions when an answer shapes a section, so both always match.
import {CONTENT, FIGURES, PARTS, answerOf} from './content.mjs';
import {DAYS, NORMAL, sessionAt, weekOf} from './model.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, mark => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[mark]));
const button = (attrs, label, kind = '') => `<button type="button" class="w-btn${kind ? ` w-btn-${kind}` : ''}" ${attrs}>${label}</button>`;
const choices = (name, legend, options, value) => `<div class="w-choice" role="group" aria-label="${esc(legend)}">${options.map(([id, label]) => `<button type="button" data-do="${name}" data-value="${esc(id)}" aria-pressed="${id === value}">${esc(label)}</button>`).join('')}</div>`;
/** One line that says what changed, with Undo beside it. It keeps its place when it is empty. */
export const changeLine = (text = '', undo = true) => `<p class="w-change"${text ? '' : ' data-empty'}><span data-part="say">${esc(text)}</span>${text && undo ? '<button type="button" class="w-undo" data-do="undo">Undo</button>' : ''}</p>`;

const fewer = {Four: 'Three', Three: 'Two', Two: 'One'};
const shorter = detail => detail.replace(/^(Four|Three|Two) (set|length)s/, (all, count, thing) => `${fewer[count]} ${thing}${fewer[count] === 'One' ? '' : 's'}`);

export const parts = {
  sessionRows(session, minutes) {
    return sessionAt(session, minutes).rows.map(row => {
      const tag = {less: `was ${row.usual}`, more: `was ${row.usual}`, out: 'left out today', added: 'added'}[row.state];
      return `<li data-state="${row.state}"><span class="w-move"><strong>${esc(row.name)}</strong><span>${esc(row.state === 'less' ? shorter(row.detail) : row.detail)}</span></span><span class="w-min">${row.minutes ? `<b>${row.minutes}</b> min` : ''}${tag ? `<i>${tag}</i>` : ''}</span></li>`;
    }).join('');
  },
  why: (session, minutes) => minutes === 35 ? 'This is the whole session. Choose a different length to see what form would keep.' : session.why[minutes],

  appBody(app, state) {
    const load = state.load ? `${state.load} ${app.unit}` : 'Body weight';
    const step = (what, label, value, less, more, canLess) => `<div class="w-step"><span class="w-step-name">${label}</span><button type="button" data-do="step" data-value="${what}:-1" aria-label="${less}"${canLess ? '' : ' disabled'}>−</button><output>${value}</output><button type="button" data-do="step" data-value="${what}:1" aria-label="${more}">+</button></div>`;
    if (state.tab === 'why') return `<div class="p-body"><p class="p-kicker">Why this is in your plan</p><p class="p-why">${esc(app.why)}</p><p class="p-kicker">What to do</p><p class="p-cue">${esc(app.cue)}</p>${button('data-do="tab" data-value="set"', 'Back to the set', 'main')}</div>`;
    if (state.tab === 'today') return `<div class="p-body"><p class="p-kicker">Today</p><h3 class="p-title">${esc(app.session)}</h3><ol class="p-list">${CONTENT.day[state.variant].moves.filter(move => move[2][1]).map(([name, , times]) => `<li${name === app.move ? ' aria-current="step"' : ''}><span>${esc(name)}</span><span>${times[1]} min</span></li>`).join('')}</ol>${button('data-do="tab" data-value="set"', `Open ${esc(app.move)}`, 'main')}</div>`;
    if (state.check) return `<div class="p-body"><p class="p-kicker">${esc(app.move)}</p><h3 class="p-title">${state.check === 'fresh' ? 'Stopped for today.' : esc(app.check.ask)}</h3>${state.check === 'ask'
      ? `<div class="p-act p-ask">${button('data-do="check" data-value="known"', 'A soreness I know', 'quiet')}${button('data-do="check" data-value="fresh"', 'It is new or getting worse', 'quiet')}${button('data-do="check" data-value="none"', 'Nothing, go back', 'quiet')}</div>`
      : `<p class="p-why">${esc(app.check[state.check])}</p>${button('data-do="check" data-value="none"', state.check === 'fresh' ? 'Undo, back to the set' : 'Back to the set', 'main')}`}</div>`;
    const done = state.sets.length, all = done >= app.sets;
    return `<div class="p-body"><p class="p-kicker">${esc(app.step)} in ${esc(app.session)}</p><h3 class="p-title">${esc(app.move)}</h3>${figure(app.figure)}<p class="p-cue">${esc(app.cue)}</p>${app.check && !all ? '<button type="button" class="p-check" data-do="check" data-value="ask">Something does not feel right</button>' : ''}${all
      ? `<p class="p-done">All ${app.sets} sets recorded.</p>`
      : `<div class="p-steps">${step('load', 'Weight', load, 'Less weight', 'More weight', state.load > 0)}${step('reps', 'Reps', state.reps, 'Fewer reps', 'More reps', state.reps > 1)}</div>`}<ol class="p-sets" aria-label="Sets">${Array.from({length: app.sets}, (_, index) => { const set = state.sets[index]; return `<li${set ? ' data-done' : index === done ? ' aria-current="step"' : ''}><span>Set ${index + 1}</span><span>${set ? `${set.reps} reps, ${set.load ? `${set.load} ${app.unit}` : 'body weight'}` : index === done ? 'Now' : 'Later'}</span></li>`; }).join('')}</ol><div class="p-act">${all ? '' : button('data-do="record"', `Record set ${done + 1}`, 'main')}${done ? button('data-do="undo"', `Undo set ${done}`, 'quiet') : ''}</div></div>`;
  },
  appTabs: tab => [['today', 'Today'], ['set', 'Set'], ['why', 'Why']].map(([id, label]) => `<button type="button" data-do="tab" data-value="${id}" aria-pressed="${id === tab}">${label}</button>`).join(''),

  talkLog(coach, state) {
    const topic = coach.talk[state.topic];
    const line = (who, text) => `<div class="t-line t-${who}"><dt>${who === 'you' ? 'You' : 'Coach'}</dt><dd>${esc(text)}</dd></div>`;
    let html = line('you', topic.say) + line('coach', topic.reply), change = topic.change;
    if (topic.ask) {
      if (state.answer === null) return `<dl class="t-log">${html}</dl><div class="t-ask" role="group" aria-label="Your answer">${topic.ask.map((ask, index) => `<button type="button" data-do="reply" data-value="${index}">${esc(ask.say)}</button>`).join('')}</div>`;
      const ask = topic.ask[state.answer];
      html += line('you', ask.say) + line('coach', ask.reply); change = ask.change;
    }
    const again = topic.ask ? '<button type="button" class="w-undo" data-do="reply" data-value="none">Answer differently</button>' : '';
    if (!change) return `<dl class="t-log">${html}</dl>${again ? `<p class="t-again">${again}</p>` : ''}`;
    return `<dl class="t-log">${html}</dl><div class="t-change" data-state="${state.applied ? 'applied' : 'open'}"><p class="t-now"><span>${state.applied ? 'Before' : 'Now'}</span>${esc(change[0])}</p><p class="t-next"><span>${state.applied ? 'Changed to' : 'Would become'}</span>${esc(change[1])}</p><div class="t-act">${state.applied ? '<p class="t-said">Your plan has changed.</p>' + button('data-do="undo"', 'Undo', 'quiet') : button('data-do="apply"', 'Make this change', 'main') + again}</div></div>`;
  },
  weekRow: (days, moved) => days.map((session, day) => `<li class="d-day"${session ? ' data-on' : ''}${moved?.to === day ? ' data-moved' : ''}><span class="d-name">${DAYS[day]}</span>${session ? `<span class="d-what">${esc(session)}</span><button type="button" data-do="move" data-value="${day}" aria-label="Move ${esc(session)} from ${DAYS[day]}">Move</button>` : `<span class="d-free">${moved?.from === day ? 'Now free' : 'Free'}</span>`}</li>`).join(''),

  chart(view) {
    if (view.words) return `<ol class="r-words" aria-label="${esc(view.tab)}, oldest first">${view.points.map((point, index) => `<li style="--h:${Math.round(point / 3 * 100)}%"><span class="r-when">${index === view.points.length - 1 ? 'Last session' : `Session ${index + 1}`}</span><span class="r-line" aria-hidden="true"></span><span class="r-value">${esc(view.words[index])}</span></li>`).join('')}</ol><p class="r-note">${esc(view.note)}</p>`;
    const top = Math.max(...view.points); // Measured from zero, so the heights compare honestly.
    return `<ol class="r-chart" aria-label="${esc(view.tab)}, oldest first">${view.points.map((point, index) => `<li style="--h:${Math.round(point / top * 100)}%"><span class="r-bar" aria-hidden="true"></span><span class="r-value">${point}<small> ${esc(view.unit)}</small></span></li>`).join('')}</ol><p class="r-note">${esc(view.note)}</p>`;
  }
};

/** The movement itself. It stands still at its clearest moment until it is played. */
const figure = id => `<div class="p-figure"><div class="p-person" data-figure="${id}" role="img" aria-label="${esc(FIGURES[id])}"></div><button type="button" data-do="play">See it move</button></div>`;

export const startState = {
  day: () => ({minutes: 35, past: []}),
  app: variant => { const app = CONTENT.app[variant]; return {tab: 'set', load: app.load, reps: app.reps, sets: [], check: null, variant}; },
  coach: () => ({topic: 0, answer: null, applied: false}),
  week: variant => ({count: CONTENT.week[variant].count, days: weekOf(CONTENT.week[variant], CONTENT.week[variant].count), moved: null, past: []}),
  record: () => ({view: 0}),
  care: () => ({}),
  end: () => ({})
};

const head = (content, level = 2) => `<div class="w-head"><h${level} tabindex="-1">${esc(content.title)}</h${level}>${content.text ? `<p>${esc(content.text)}</p>` : ''}</div>`;

const bodies = {
  day: c => `${head(c)}<div class="day-set"><p class="w-label">How long do you have?</p>${choices('minutes', 'How long do you have?', [[20, '20 min'], [35, '35 min'], [45, '45 min']], 35)}<div data-part="change">${changeLine()}</div></div><div class="day-plan"><div class="day-top"><h3>${esc(c.name)}</h3><p>${esc(c.with)}</p><p class="day-total"><b data-part="total">35</b> min</p></div><ol class="day-list" data-part="rows">${parts.sessionRows(c, 35)}</ol><p class="day-why" data-part="why">${esc(parts.why(c, 35))}</p></div>`,
  app: (c, variant) => `${head(c)}<div class="phone" role="group" aria-label="The form app, with example data"><div class="phone-screen"><div class="p-tabs" role="group" aria-label="Screens" data-part="tabs">${parts.appTabs('set')}</div><div data-part="app">${parts.appBody(c, startState.app(variant))}</div></div></div><p class="w-aside">Try it: change the weight, record a set, then undo it. The numbers are examples.</p>`,
  coach: c => `${head(c)}<div class="talk"><p class="w-label">Say one of these</p><div class="t-topics" role="group" aria-label="Say one of these" data-part="topics">${c.talk.map((topic, index) => `<button type="button" data-do="topic" data-value="${index}" aria-pressed="${index === 0}">${esc(topic.say)}</button>`).join('')}</div><div class="t-panel" data-part="talk" aria-live="polite">${parts.talkLog(c, startState.coach())}</div><p class="w-aside">A written example. No voice, account or AI is connected on this page.</p></div>`,
  week: (c, variant) => `${head(c)}<div class="week"><div class="week-set"><p class="w-label">Days a week</p>${choices('count', 'Days a week', [[2, 'Two'], [3, 'Three'], [4, 'Four']], c.count)}</div><ol class="week-days" data-part="days">${parts.weekRow(startState.week(variant).days)}</ol><div data-part="change">${changeLine()}</div></div>`,
  record: c => `${head(c)}<div class="record"><div class="w-choice" role="group" aria-label="What to look at" data-part="views">${c.views.map((view, index) => `<button type="button" data-do="view" data-value="${index}" aria-pressed="${index === 0}">${esc(view.tab)}</button>`).join('')}</div><div data-part="chart" aria-live="polite">${parts.chart(c.views[0])}</div><p class="w-aside">Example numbers, not anyone’s results.</p></div>`,
  care: c => `${head(c)}<div class="asks">${c.asks.map(([ask, answer], index) => `<details${index === 0 ? ' open' : ''}><summary>${esc(ask)}</summary><p>${esc(answer)}</p></details>`).join('')}</div>`,
  end: (c, variant) => `${head(c)}<p class="end-act"><a class="w-btn w-btn-main" href="#app">Try the app screen</a><button type="button" class="w-btn w-btn-quiet w-js" data-ask>${variant === NORMAL ? 'Fit this page to me' : 'Change my answer'}</button></p>`
};

/** Everything inside one section. */
export function sectionBody(topic, variant = NORMAL) {
  return bodies[topic](CONTENT[topic][variant], variant);
}
/** What comes next on the page, by name and by its present title. The first section stands above the question. */
export const nextList = (order, titleOf) => order.slice(1, 5).map(id => `<li><a href="#${id}"><b>${esc(PARTS[id])}</b><span>${esc(titleOf(id))}</span></a></li>`);
/** Stands at the top of the first section an answer shaped, so the change is named where it starts.
    `now` is the answer the page has today: after a later change, the line tells what the parts after it are. */
export function fitLine(answer, now = answer, undo = false) {
  const about = id => id && id !== 'looking' ? `about <strong>${esc(answerOf(id).about)}</strong>` : '';
  const same = (about(answer) || 'usual') === (about(now) || 'usual');
  const text = same ? about(answer) ? `From here on, this page is ${about(answer)}.` : 'From here on, this is the usual page.' : `The parts after this one are ${about(now) ? `now ${about(now)}` : 'the usual page again'}.`;
  return `<div class="w-fit" data-fit><p>${text}</p><p class="w-fit-act">${!same && undo ? '<button type="button" data-line-undo>Undo</button>' : ''}<button type="button" data-ask>${about(now) ? 'Change' : 'Fit it to me'}</button>${about(now) ? '<button type="button" data-usual>Show the usual page</button>' : ''}</p></div>`;
}
export {esc};
