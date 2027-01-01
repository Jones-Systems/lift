import { metricNames, reading } from './numbers.mjs';
import { buildCalendarGrid, dayStatus } from '../training/calendar.mjs';
import { dayLabel } from '../training/charts.mjs';
import { ranges, views, webShortcuts } from './schema.mjs';
import { createFlow, page, ruleFor, targets } from './model.mjs';
import { resolveUiTheme } from './theme.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = value => String(value).replace(/[&<>"']/g, c => entities[c]);
const labels = {
  '90d': '13 weeks', today_card: 'Today', calendar_week: 'Week', calendar_month: 'Month',
  shorter_today: 'Shorter today', swap_movement: 'Swap a movement', explain_plan: 'Explain my plan', log_help: 'Help me log a set',
};
// The website's Coach words these prompts its own way.
const webPrompts = { shorter_today: 'Shorten today', swap_movement: 'Swap an exercise', log_help: 'Help me log' };
export const title = value => labels[value] ?? String(value).replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
export const shortcutLabel = id => Object.hasOwn(webShortcuts, id) ? webShortcuts[id] : title(id) + ' (mobile only)';

const paths = {
  grip: 'M8 5h.5M15 5h.5M8 12h.5M15 12h.5M8 19h.5M15 19h.5',
  up: 'M12 20V4m-7 7 7-7 7 7', down: 'M12 4v16m-7-7 7 7 7-7',
  undo: 'M10 5 4 11l6 6M4 11h9a7 7 0 0 1 7 7', redo: 'M14 5l6 6-6 6M20 11h-9a7 7 0 0 0-7 7',
  house: 'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  sun: 'M12 7a5 5 0 1 0 .01 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  dumbbell: 'M3 8v8M6 5v14M18 5v14M21 8v8M6 12h12',
  activity: 'M2 12h5l3-9 4 18 3-9h5', timer: 'M12 6a8 8 0 1 0 .01 0 M10 2h4M12 10v4l3 1',
  calendar: 'M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  'list-checks': 'M3 6l2 2 3-4M11 6h10M3 16l2 2 3-4M11 16h10',
  'clipboard-list': 'M8 5H4v16h16V5h-4M8 3h8v4H8ZM9 12h6m-6 4h6',
  'message-circle': 'M6 19 3 21l1-5a9 9 0 1 1 2 3Z',
  sparkles: 'M9 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM18 2v6m-3-3h6m-2 11v6m-3-3h6',
  'chart-no-axes-combined': 'M3 15l6-7 5 4 7-9M5 20v-2m5 2v-7m5 7v-4m5 4v-9',
  'trending-up': 'M3 18l7-7 4 4 7-9M14 6h7v7',
  target: 'M12 2a10 10 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0M12 12h.1',
  star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',
  heart: 'M12 21 3 12C-2 4 8 1 12 7 16 1 26 4 21 12Z', zap: 'M13 2 3 14h8l-1 8 11-13h-9Z',
  'user-round': 'M12 3a4 4 0 1 0 .01 0M4 21a8 7 0 0 1 16 0',
};
paths['calendar-days'] = paths.calendar + 'M8 14h1m5 0h1m-7 3h1m5 0h1';
paths['calendar-check'] = paths.calendar + 'M9 15l2 2 4-4';

export const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"
 fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] ?? paths.house}"/></svg>`;

const button = (action, text, value = '', attrs = '') =>
  `<button type="button" data-act="${action}" data-val="${escapeHtml(value)}" ${attrs}>${text}</button>`;

function switcher(values, current, original, edit) {
  if (edit) return `<small>${escapeHtml(title(current))}</small>`;
  return `<div class="switch">${values.map(value => button('view', title(value), value,
    `aria-pressed="${current === value}"`)).join('')}</div>${current !== original ? button('use', 'Use this view') : ''}`;
}

export const pieceName = block => block.type === 'report' && block.settings.maxReports === 1
  ? metricNames[block.settings.reportTypes[0]] : title(block.type);

export function figure(anatomy) {
  return `<svg class="figure" viewBox="0 0 120 100" aria-hidden="true">
    <circle cx="62" cy="49" r="44" fill="var(--form-glow-sun)"/>
    <ellipse cx="60" cy="92" rx="53" ry="4" fill="var(--form-art-mat)"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M51 53L28 63 18 87M54 53L75 71 99 86" stroke="var(--form-art-trousers)" stroke-width="12"/>
      <path d="M17 89H9M100 88h9" stroke="var(--form-art-shoe)" stroke-width="7"/>
      <path d="M56 31L35 39 13 30M61 30L81 26 96 9" stroke="var(--form-art-skin)" stroke-width="7"/>
      <path d="M44 34L53 31 70 29" stroke="var(--form-art-shirt)" stroke-width="13"/>
      <path d="M58 34L51 49" stroke="var(--form-art-shirt)" stroke-width="21"/>
      <path d="M60 22L58 27" stroke="var(--form-art-skin)" stroke-width="7"/>
      <circle cx="62" cy="16" r="9" fill="var(--form-art-skin)"/>
      <path d="M55 18Q52 5 68 10L62 12 56 12Z" stroke="var(--form-art-shoe)" stroke-width="6"/>
      ${anatomy ? `<g stroke="var(--form-error)" stroke-width="6">
        <path d="M51 34l6 3 7-5M51 41l-3 7M57 42l-3 7M45 55l-14 7M59 56l13 12M22 71l-3 10M84 76l10 7M40 37l-6 1M75 27l6-1"/>
      </g>` : ''}
    </g></svg>`;
}

const sessions = ['Full body A', 'Upper body', 'Lower body', 'Core & carry', 'Full body B'];
const longSession = 'Full-body strength with single-leg balance and shoulder stability';
const planLine = plan => `${plan.minutes} min · ${plan.items.length} movement${plan.items.length === 1 ? '' : 's'}`;
const startButton = ({ flow, edit }) => button('start', flow.workoutState.status === 'active' ? 'Resume workout' :
  edit ? 'Start workout' : 'Try a workout', '', 'class="primary"');

function days(dates, { today, entries }, list) {
  const month = new Date(today).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const rows = dates.map(date => ({ date, items: entries.filter(item => item.date === date) }));
  if (list) return `<h3>${month}</h3><div class="day-list">${rows.map(({ date, items }) => {
    const label = dayLabel(date, { weekday: 'short', month: 'short', day: 'numeric' });
    return `<p><b>${label}</b> ${items.map(item => dayStatus(item, today) + ' · ' + escapeHtml(item.planName)).join(', ') || dayStatus(null, today)}</p>`;
  }).join('')}</div>`;
  return `<h3>${month}</h3><div class="days">${[...'MTWTFSS'].map(day => `<small>${day}</small>`).join('')}
    ${rows.map(({ date, items }) => `<span class="${items.some(item => item.status !== 'skipped') ? 'planned' : ''}" ${date === today ? 'aria-current="date"' : ''}>${Number(date.slice(-2))}
      <small>${items.length ? items.map(item => dayStatus(item, today)[0]).join('') : '–'}</small></span>`).join('')}</div>`;
}
const sampleDay = () => new Date().toISOString().slice(0, 10);
// Samples train on Monday, Wednesday and Friday.
const sampleEntries = dates => dates.filter(date => [1, 3, 5].includes(new Date(date).getUTCDay()))
  .map((date, i) => ({ date, planName: sessions[i % sessions.length], status: date < sampleDay() ? 'done' : 'planned' }));

// The same choice Form makes: an open workout, then today's plan, then the first saved plan.
function nextWorkout(numbers) {
  if (numbers.active) return { label: '', plan: numbers.active.planSnapshot, active: true };
  const planned = numbers.days.find(day => day.date === numbers.date && day.status === 'planned');
  const plan = numbers.plans.find(item => item.id === planned?.planId) ?? numbers.plans[0];
  return plan && { label: planned?.planId === plan.id ? 'Today’s workout' : 'Available plan', plan };
}

function workoutCard(context) {
  const { flow, sample } = context;
  if (sample === 'real') {
    const next = nextWorkout(flow.numbers);
    if (!next) return '<h3>No plan yet</h3><p>Create a plan to see it here.</p>';
    return `${next.label ? `<small>${next.label}</small>` : ''}<h3>${escapeHtml(next.plan.name)}</h3>
      ${next.active ? '<p>Workout in progress</p>' : `<p>${planLine(next.plan)}</p>`}${startButton(context)}`;
  }
  const empty = sample === 'new_account';
  return `<h3>${empty ? 'Your first workout' : sample === 'long_names' ? longSession : sessions[0]}</h3>
    <p>35 min · 4 movements</p>${startButton(context)}`;
}

function workout({ settings, id }, context) {
  const { screen, flow, edit, sample } = context;
  const view = (!edit && flow.calendarViewOverrides[screen + ':' + id]) || settings.viewMode;
  const switches = switcher(views, view, settings.viewMode, edit);
  if (view === 'today_card') return switches + workoutCard(context);
  if (sample === 'new_account') return switches + '<p>No workouts scheduled yet.</p>';
  const today = sample === 'real' ? flow.numbers.date : sampleDay();
  const dates = buildCalendarGrid(today, view, settings.listDays);
  return switches + days(dates, { today, entries: sample === 'real' ? flow.numbers.days : sampleEntries(dates) }, view === 'list');
}

function report({ settings, id }, { screen, flow, edit, sample }) {
  const range = (!edit && flow.reportRangeOverrides[screen + ':' + id]) || settings.range;
  const choices = settings.reportTypes.includes('movement_balance') ? ['weekly'] : ranges;
  if (sample === 'new_account') return '<p>Log your first set to see progress.</p>';
  const stats = settings.reportTypes.slice(0, settings.maxReports).map(type =>
    `<article>${reading(flow, type, { range, viewMode: settings.viewMode }, flow.surface === 'web' ? 640 : 320)}</article>`);
  return `${switcher(choices, range, settings.range, edit)}<div class="stats ${escapeHtml(settings.viewMode)}">${stats.join('')}</div>`;
}

// The website always opens Today with this panel. Its greeting piece only changes the heading and picture.
function todayLead(config, { flow, sample, name }) {
  const visible = config.home.blocks.filter(block => !block.hidden);
  const greeting = visible.find(block => block.type === 'greeting');
  const picture = '<svg class="lead-figure" viewBox="0 0 80 56" aria-hidden="true"><circle cx="41" cy="28" r="26" fill="var(--form-glow-sun)"/><path d="M15 17L38 31L63 16M38 31L42 43H62M42 43L17 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="5"/><circle cx="38" cy="17" r="6" fill="currentColor"/></svg>';
  const state = sample === 'real' ? flow.numbers.today : { kind: sample === 'new_account' ? 'new' : 'training', plan: { name: sessions[0] } };
  const [title, note = ''] = {
    new: () => ['Your first plan takes about 3 minutes'],
    rest: () => ['Rest day.' + (state.next ? ` Next: ${state.next.planName}, ${dayLabel(state.next.date, { weekday: 'long' })}` : '')],
    active: () => [state.session.planSnapshot.name, state.next ? `Set ${state.number} of ${state.total}` : 'All planned sets logged'],
    finished: () => [state.session.planSnapshot.name + ' · Finished'],
    returning: () => [state.plan.name, 'Good to see you. Pick up where you left off, or start lighter.'],
    training: () => [state.plan.name],
  }[state.kind]();
  const today = sample === 'real' ? flow.numbers.date : sampleDay();
  return `<section class="card lead"><div class="greeting"><h2>${greeting && name ? 'Welcome, ' + escapeHtml(name) : 'Today'}</h2>
    ${greeting?.settings.showIllustration ? picture : ''}</div>
    <h3>${escapeHtml(title)}</h3>${note ? `<p>${escapeHtml(note)}</p>` : ''}
    <p>${dayLabel(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
    ${button('start', 'Try a workout', '', 'class="primary"')}</section>`;
}

function blockContent(block, context) {
  const { sample, flow } = context, { settings } = block;
  const empty = sample === 'new_account';
  const web = flow.surface === 'web';
  if (sample === 'real') {
    const { recent, totals, movements, plans, names, checks } = flow.numbers, [plan] = plans;
    switch (block.type) {
      case 'recent_workouts': return '<h3>Recent workouts</h3>' + (recent.slice(0, settings.count).map(s => '<p>' + escapeHtml(s) + '</p>').join('') || '<p>No workouts yet</p>');
      case 'totals': return totals;
      case 'by_movement': return movements;
      case 'form_checks': return '<h3>Form checks</h3><p>' + (checks == null ? 'Form checks are unavailable here. Open the mobile app to check your results.' :
        checks ? checks + (checks === 1 ? ' saved form check' : ' saved form checks') : 'No form checks yet. Save one in the app to see it here.') + '</p>';
      case 'plan_summary': {
        if (!plan) return '<h3>No plan yet</h3>' + button('open', 'View plans', 'plans');
        const shown = nextWorkout({ ...flow.numbers, active: null }).plan;
        return `<small>Plan</small><h3>${escapeHtml(shown.name)}</h3><p>${planLine(shown)}</p>
          ${settings.showMovements ? shown.items.map(item => '<p>' + escapeHtml(names.get(item.exerciseId) ?? item.exerciseId) + '</p>').join('') : ''}${button('open', 'View plans', 'plans')}`;
      }
      case 'plan_list': return '<h3>Your plans</h3>' + (plans.map(item => `<p>${escapeHtml(item.name)} · ${planLine(item)}</p>`).join('') || '<p>No plan yet.</p>') +
        startButton(context);
    }
  }
  switch (block.type) {
    case 'greeting': return `<div class="greeting"><div><small>${sample === 'long_names' ? longSession : 'Today'}</small><h2>${web ? 'Welcome' + (context.name ? ', ' + escapeHtml(context.name) : '') : 'Good morning'}</h2></div>
      ${settings.showIllustration ? figure(!web && context.config.appearance?.figure === 'anatomy') : ''}</div>`;
    case 'workout': return workout(block, context);
    case 'workout_start': return workoutCard(context);
    case 'report': return report(block, context);
    case 'recent_workouts': return `<h3>Recent workouts</h3>${empty ? '<p>No sessions yet.</p>' :
      sessions.slice(0, settings.count).map((name, i) => `<p>${name} · ${i ? (i * 2 + 1) + ' days ago' : 'Yesterday'}</p>`).join('')}`;
    case 'plan_summary': return `<h3>Strength foundations</h3><p>Week 3 of 8 · 3 days a week</p>
      ${settings.showMovements ? '<p>Squat, press, row and carry</p>' : ''}${button('open', 'View plans', 'plans')}`;
    case 'coach_prompt': return `${settings.style === 'banner' ? '<h3>How did training feel?</h3>' : ''}${button('open', 'Ask Coach', 'coach')}`;
    case 'shortcuts': {
      const items = settings.items.filter(item => !web || Object.hasOwn(webShortcuts, item));
      if (!items.length) return '<p>These links are in the phone app only. Add Plans, Exercises or Calendar to show links here.</p>';
      return `<div class="links">${items.map(item => button('open', escapeHtml(shortcutLabel(item)), item)).join('')}</div>`;
    }
    case 'totals': return `<h3>All time</h3><p>${empty ? 'No training logged yet.' : '36 workouts · 287 sets'}</p>`;
    case 'by_movement': return `<h3>By movement</h3><p>${empty ? 'No sets yet.' : 'Squat 12 · Pull 10 · Press 8'}</p>`;
    case 'trends_link': return button('open', 'Explore trends', 'trends');
    case 'form_checks': return '<h3>Form checks</h3><p>No checks waiting.</p>';
    case 'plan_list': return `<h3>Your plans</h3><p>${empty ? 'No plan yet.' : 'Strength foundations · Week 3'}</p>${startButton(context)}`;
  }
}

/** The website keeps today's workout and greeting at the top of Today, whatever the saved order. */
export const leads = (block, { config, screen }) => screen === 'home' && (block.type === 'greeting' ||
  block === config.home.blocks.find(item => item.type === 'workout' && item.settings.viewMode === 'today_card' && (!item.hidden || item === block)));

function renderBlock(block, index, context) {
  const { id, type, hidden } = block;
  const { edit, screen, config, selectedTarget } = context;
  if (hidden && !edit) return '';
  const content = blockContent(block, context), key = escapeHtml(id);
  if (!edit) return `<section class="card" data-id="${key}">${content}</section>`;
  const locked = ruleFor(config, screen).locked.includes(type);
  const selected = selectedTarget?.id === id && selectedTarget.screen === screen;
  const name = escapeHtml(pieceName(block));
  return `<section class="edit-block ${selected ? 'selected' : ''}" data-id="${key}" data-index="${index}" data-act="select">
    <div class="tools">
      ${button('grip', icon('grip'), id, `draggable="true" aria-label="Reorder ${name}" title="Space to pick up, arrows to move"`)}
      ${button('select', name, id, `aria-pressed="${selected}"`)}
      ${locked ? '<small>Locked</small>' : ''}
      ${button('move', icon('up'), -1, `aria-label="Move up" title="Move up" ${index ? '' : 'disabled'}`)}
      ${button('move', icon('down'), 1, `aria-label="Move down" title="Move down" ${index === page(config, screen).blocks.length - 1 ? 'disabled' : ''}`)}
    </div>
    ${hidden ? `<p>Hidden${type === 'workout' && leads(block, context) ? ' in the phone app. The website still opens with today’s workout.' : ' · Select to show'}</p>` : `<div class="card" inert>${content}</div>`}
  </section>`;
}

function renderCoach(config, flow, edit) {
  const coach = config.coach, input = edit ? coach.inputDefault : flow.coachState.input;
  const prompt = flow.coachState.prompt;
  return `<div class="card" ${edit ? 'data-act="inspect-coach"' : ''}><h3>What’s on your mind?</h3>
    <div ${edit ? 'inert' : ''}>
    ${coach.showPlanBanner ? (flow.numbers ? '<p class="banner">' + (flow.numbers.plans[0] ? 'Using ' + escapeHtml(flow.numbers.plans[0].name) : 'No plan yet') + '</p>' : '<p class="banner">Using Strength foundations</p>') : ''}
    ${coach.showQuickChips ? `<div class="links">${coach.quickChips.map(chip => {
      const label = (flow.surface === 'web' && webPrompts[chip]) || title(chip);
      return button('ask', label, label);
    }).join('')}</div>` : `<div class="links">${button('ask', 'Plan actions', 'Plan actions')}</div>`}
    ${prompt ? `<p class="banner">${escapeHtml(prompt)}</p><p>Let’s look at your next session together. You can adjust the plan before you start.</p>` : ''}
    <div class="switch">${['text', 'voice'].map(key => button('input', title(key), key, `aria-pressed="${key === input}"`)).join('')}</div>
    ${input === 'text' ? '<label>Try a prompt<input data-prompt maxlength="240" placeholder="Can we do a shorter session?"></label>' :
      '<p>Sample voice prompt · Microphone off</p>'}
    ${button('ask', input === 'text' ? 'Ask Coach' : 'Try sample voice prompt', '', 'class="primary"')}
    </div></div>`;
}

function session(flow, { showRestTimer, showCues }) {
  const w = flow.workoutState, unit = flow.numbers?.unit ?? 'kg';
  if (w.status === 'finished') return `<section class="card"><h2>Workout complete</h2><p>${w.sets.length} sets logged in preview</p>${button('back', 'Done')}</section>`;
  const stepper = (key, unit, amount) => `<div class="stepper">
    ${button('adjust', '−', key + ':' + -amount, `aria-label="Decrease ${key}"`)}
    <strong>${w[key]} ${unit}</strong>${button('adjust', '+', key + ':' + amount, `aria-label="Increase ${key}"`)}</div>`;
  return `<section class="card"><small>Practice only · Nothing logged</small><h2>Goblet squat</h2>${showCues ? '<p>Sample cue · Steady tempo</p>' : ''}
    ${stepper('reps', 'reps', 1)}${stepper('weight', unit, 2.5)}
    ${button('log', 'Log set', '', 'class="primary"')}
    ${showRestTimer && w.restSeconds ? `<p class="banner">Rest · <span data-rest>${w.restSeconds}</span>s ${button('skip-rest', 'Skip')}</p>` : ''}
    ${w.sets.map((set, i) => `<p>Set ${i + 1} · ${set.reps} reps × ${set.weight} ${unit}</p>`).join('')}
    ${button('finish', 'Finish workout')}</section>`;
}

function renderScreen(context) {
  const { config, screen, flow, edit, sample } = context;
  if (sample === 'loading' || sample === 'error') return '<p>' + (sample === 'loading' ? 'Loading your numbers…' : 'Choose numbers above.') + '</p>';
  if (sample === 'loading_failed') return `<section class="card"><h3>Couldn’t load this screen</h3>${button('retry-sample', 'Try again')}</section>`;
  if (screen === 'session') return session(flow, config.workouts.session);
  if (screen === 'coach') return renderCoach(config, flow, edit);
  if (screen === 'calendar') {
    const block = ['home', 'workouts', 'plans'].flatMap(key => config[key].blocks
      .filter(b => b.type === 'workout' && !b.hidden).map(item => ({ screen: key, item })))[0];
    const item = block?.item ?? { id: 'calendar', settings: { listDays: 7, viewMode: 'calendar_month' } };
    return `<section class="card" data-id="${escapeHtml(item.id)}" data-owner="${block?.screen ?? 'calendar'}">
      ${block ? '' : '<small>Use this view will show a workout card on Home.</small>'}
      ${workout(item, { ...context, screen: block?.screen ?? 'calendar' })}</section>`;
  }
  if (screen === 'history') return blockContent({ type: 'recent_workouts', settings: { count: 5 } }, context);
  if (page(config, screen)?.blocks) {
    const lead = screen === 'home' && flow.surface === 'web' && !edit;
    const pinned = lead && page(config, screen).blocks.find(b => !b.hidden && b.type === 'workout' && b.settings.viewMode === 'today_card');
    return (lead ? todayLead(config, context) : '') + page(config, screen).blocks.map((b, i) =>
      lead && (b === pinned || b.type === 'greeting') ? '' : renderBlock(b, i, context)).join('') +
      (edit ? button('library', '+ Add piece', '', 'class="add"') : '');
  }
  const info = {
    profile: 'Your account', exercises: 'Goblet squat · Dumbbell press · Row · Carry',
    trends: '3 workouts this week · 2 records', activity: '4 active days this week',
    community: 'Training group · 3 members', body: 'No measurements logged',
  };
  if (flow.numbers) return `<div class="card">${escapeHtml(title(screen))}</div>`;
  return `<div class="card">${escapeHtml(info[screen] ?? 'Sample data')}</div>`;
}

export function renderPreview({ config, resolvedTheme = resolveUiTheme(config.theme), flow = createFlow(config),
  surface = flow.surface, mode = flow.mode, selectedTarget, detail = 'basic', sample = flow.sample, name = '' }) {
  const edit = mode === 'edit', web = surface === 'web';
  const screen = flow.overlay ?? flow.currentScreen;
  const density = screen === 'coach' && config.coach.density !== 'theme' ? config.coach.density : config.theme.density;
  const vars = Object.entries(resolvedTheme).filter(([key, color]) => /^[a-zA-Z]+$/.test(key) && /^#[a-f0-9]{6}$/.test(color))
    .map(([key, color]) => `--${key}:${color}`).join(';');
  const nav = config.navigation.items.map(({ destination, label, icon: custom }) => {
    const item = targets(config)[destination];
    const active = flow.currentScreen === destination;
    return button('tab', icon(custom ?? item.icon) + `<span>${escapeHtml(label ?? item.label)}</span>`, destination,
      active ? 'aria-current="page"' : '');
  }).join('');
  const content = renderScreen({ config, flow, screen, edit, sample, selectedTarget, name });
  const { experience = 'friendly', figure = 'illustrated', lettering = 'casual' } = config.appearance ?? {};
  return `<div data-experience="${experience}" data-figure="${figure}" data-lettering="${lettering}" data-detail="${detail}" class="device ${web ? 'web' : 'iphone'} ${escapeHtml(config.theme.corners)} ${escapeHtml(density)} ${escapeHtml(config.theme.fontScale)} form-look" style="${experience === 'friendly' ? vars : ''}">
    <div class="canvas">
      <header>${flow.overlay && !edit ? button('back', '‹ Back') : '<strong>form<span>.</span></strong>'}
        <span>${escapeHtml(targets(config)[screen]?.label ?? title(screen))}${detail === 'advanced' && !web ? ' · Advanced' : ''}</span></header>
      <div class="stack" tabindex="0" aria-label="Preview content">${content}</div>
    </div>
    <nav aria-label="Form tabs">${web ? '<strong>form.</strong>' : ''}${nav}</nav>
  </div>`;
}
