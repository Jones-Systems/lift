import { destinations, ranges, screenRules, views, webShortcuts } from './schema.mjs';
import { canRemoveBlock, createFlow } from './model.mjs';
import { resolveUiTheme } from './theme.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = value => String(value).replace(/[&<>"']/g, c => entities[c]);
const labels = {
  '90d': '13 weeks', today_card: 'Today', calendar_week: 'Week', calendar_month: 'Month',
  shorter_today: 'Shorter today', swap_movement: 'Swap a movement', explain_plan: 'Explain my plan', log_help: 'Help me log a set',
};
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

const sessions = ['Full body A', 'Upper body', 'Lower body', 'Core & carry', 'Full body B'];
const longSession = 'Full-body strength with single-leg balance and shoulder stability';

function workout({ settings, id }, { screen, flow, edit, sample }) {
  const view = (!edit && flow.calendarViewOverrides[screen + ':' + id]) || settings.viewMode;
  const session = sample === 'long_names' ? longSession : sessions[0];
  let content = '';
  if (view.startsWith('calendar')) {
    const days = view === 'calendar_week' ? 7 : 30;
    content = `<div class="days">${[...'MTWTFSS'].map(day => `<small>${day}</small>`).join('')}
      ${Array.from({ length: days }, (_, i) => `<span class="${i % 3 === 1 ? 'planned' : ''}">${i + 1}</span>`).join('')}</div>`;
  } else if (view === 'list') {
    content = `<p>Next ${settings.listDays} days</p>${Array.from({ length: settings.listDays / 7 * 2 }, (_, i) =>
      `<p>Day ${i * 3 + 1} · ${sessions[i % sessions.length]}</p>`).join('')}`;
  }
  return `${switcher(views, view, settings.viewMode, edit)}
    ${sample === 'new_account' ? '<p>No workouts scheduled yet.</p>' : content}
    <h3>${sample === 'new_account' ? 'Your first workout' : session}</h3>
    <p>4 movements · 35 min</p>${button('start', flow.workoutState.status === 'active' ? 'Resume workout' : 'Start workout', '', 'class="primary"')}`;
}

function report({ settings, id }, { screen, flow, edit, sample }) {
  const range = (!edit && flow.reportRangeOverrides[screen + ':' + id]) || settings.range;
  const factor = { weekly: 1, monthly: 4, '90d': 13 }[range];
  const values = { workouts_completed: 3, confirmed_sets: 24, repetitions: 192, volume: 3840, estimated_strength: 48,
    personal_records: 2, movement_balance: 5, streak: 3 };
  const stats = settings.reportTypes.slice(0, settings.maxReports).map(type => {
    const value = ['movement_balance', 'estimated_strength', 'streak'].includes(type) ? values[type] : values[type] * factor;
    return `<div><strong>${value}</strong> ${title(type)}</div>`;
  });
  const bars = Array.from({ length: range === '90d' ? 13 : range === 'monthly' ? 4 : 7 },
    (_, i) => `<i style="--bar:${25 + (i * 31 % 75)}%"></i>`).join('');
  return `<h3>Training summary</h3>${switcher(ranges, range, settings.range, edit)}
    ${sample === 'new_account' ? '<p>Log your first set to see progress.</p>' :
      `<div class="stats ${escapeHtml(settings.viewMode)}">${stats.join('')}</div>
      ${settings.viewMode === 'chart' ? `<div class="bars" aria-hidden="true">${bars}</div>` : ''}`}`;
}

function blockContent(block, context) {
  const { sample, flow } = context, { settings } = block;
  const empty = sample === 'new_account';
  switch (block.type) {
    case 'greeting': return `<div class="greeting"><div><small>Monday · Week 3</small><h2>Hello, ${sample === 'long_names' ? 'Alexandria-Rose' : 'Alex'}</h2></div>
      ${settings.showIllustration ? `<span class="sun">${icon('sun')}</span>` : ''}</div>`;
    case 'workout': return workout(block, context);
    case 'workout_start': return `<h3>${sample === 'long_names' ? longSession : 'Today’s session'}</h3><p>Squat · Press · Row · Carry</p>
      ${button('start', flow.workoutState.status === 'active' ? 'Resume workout' : 'Start workout', '', 'class="primary"')}`;
    case 'report': return report(block, context);
    case 'recent_workouts': return `<h3>Recent workouts</h3>${empty ? '<p>No sessions yet.</p>' :
      sessions.slice(0, settings.count).map((name, i) => `<p>${name} · ${i * 2 + 1} days ago</p>`).join('')}`;
    case 'plan_summary': return `<h3>Strength foundations</h3><p>Week 3 of 8 · 3 days a week</p>
      ${settings.showMovements ? '<p>Squat, press, row and carry</p>' : ''}${button('open', 'View plan', 'plans')}`;
    case 'coach_prompt': return `${settings.style === 'banner' ? '<h3>How are you feeling today?</h3>' : ''}${button('open', 'Ask Coach', 'coach')}`;
    case 'shortcuts': return `<div class="links">${settings.items.map(item => button('open', escapeHtml(shortcutLabel(item)), item)).join('')}</div>`;
    case 'totals': return `<h3>All time</h3><p>${empty ? 'No training logged yet.' : '36 workouts · 287 sets'}</p>`;
    case 'by_movement': return `<h3>By movement</h3><p>${empty ? 'No sets yet.' : 'Squat 12 · Pull 10 · Press 8'}</p>`;
    case 'trends_link': return button('open', 'Trends and records →', 'trends');
    case 'form_checks': return '<h3>Form checks</h3><p>No checks waiting.</p>';
    case 'plan_list': return `<h3>Your plans</h3><p>${empty ? 'No plan yet.' : 'Strength foundations · Week 3'}</p>${button('start', 'Try a workout')}`;
  }
}

function renderBlock(block, index, context) {
  const { id, type, hidden } = block;
  const { edit, screen, config, selectedTarget } = context;
  if (hidden && !edit) return '';
  const content = blockContent(block, context), key = escapeHtml(id);
  if (!edit) return `<section class="card" data-id="${key}">${content}</section>`;
  const locked = screenRules[screen].locked.includes(type), removable = canRemoveBlock(config, screen, block);
  const selected = selectedTarget?.id === id && selectedTarget.screen === screen;
  const name = escapeHtml(title(type));
  return `<section class="edit-block ${selected ? 'selected' : ''}" data-id="${key}" data-index="${index}" data-act="select">
    <div class="tools">
      ${button('grip', icon('grip'), id, `draggable="true" aria-label="Reorder ${name}" title="Space to pick up, arrows to move"`)}
      ${button('select', `<b>${index + 1}</b> ${name}`, id, `aria-pressed="${selected}"`)}
      ${locked ? '<small>Locked</small>' : ''}
      ${button('move', icon('up'), -1, `aria-label="Move up" title="Move up" ${index ? '' : 'disabled'}`)}
      ${button('move', icon('down'), 1, `aria-label="Move down" title="Move down" ${index === config[screen].blocks.length - 1 ? 'disabled' : ''}`)}
      ${locked ? '' : button('hide', hidden ? 'Show' : 'Hide', id, removable || hidden ? '' : 'disabled title="Keep one visible block"') +
        button('remove', 'Remove', id, removable ? '' : 'disabled title="Keep one visible block"')}
    </div>
    ${hidden ? '<p>Hidden in Try Flow</p>' : `<div class="card" inert>${content}</div>`}
  </section>`;
}

function renderCoach(config, flow, edit) {
  const coach = config.coach, input = edit ? coach.inputDefault : flow.coachState.input;
  const prompt = flow.coachState.prompt;
  return `<div class="card" ${edit ? 'data-act="inspect-coach"' : ''}><h3>What’s on your mind?</h3>
    <div ${edit ? 'inert' : ''}>
    ${coach.showPlanBanner ? '<p class="banner">Strength foundations · Week 3</p>' : ''}
    ${coach.showQuickChips ? `<div class="links">${coach.quickChips.map(chip => button('ask', title(chip), title(chip))).join('')}</div>` : ''}
    ${prompt ? `<p class="banner">${escapeHtml(prompt)}</p><p>Let’s look at your next session together. You can adjust the plan before you start.</p>` : ''}
    <div class="switch">${['text', 'voice'].map(key => button('input', title(key), key, `aria-pressed="${key === input}"`)).join('')}</div>
    ${input === 'text' ? '<label>Try a prompt<input data-prompt maxlength="240" placeholder="Can we do a shorter session?"></label>' :
      '<p>Sample voice prompt · Microphone off</p>'}
    ${button('ask', input === 'text' ? 'Ask Coach' : 'Try sample voice prompt', '', 'class="primary"')}
    </div></div>`;
}

function session(flow, { showRestTimer, showCues }) {
  const w = flow.workoutState;
  if (w.status === 'finished') return `<section class="card"><h2>Workout complete</h2><p>${w.sets.length} sets logged in preview</p>${button('back', 'Done')}</section>`;
  const stepper = (key, unit, amount) => `<div class="stepper">
    ${button('adjust', '−', key + ':' + -amount, `aria-label="Decrease ${key}"`)}
    <strong>${w[key]} ${unit}</strong>${button('adjust', '+', key + ':' + amount, `aria-label="Increase ${key}"`)}</div>`;
  return `<section class="card"><h2>Goblet squat</h2>${showCues ? '<p>Sample cue · Steady tempo</p>' : ''}
    ${stepper('reps', 'reps', 1)}${stepper('weight', 'kg', 2.5)}
    ${button('log', 'Log set', '', 'class="primary"')}
    ${showRestTimer && w.restSeconds ? `<p class="banner">Rest · <span data-rest>${w.restSeconds}</span>s ${button('skip-rest', 'Skip')}</p>` : ''}
    ${w.sets.map((set, i) => `<p>Set ${i + 1} · ${set.reps} reps × ${set.weight} kg</p>`).join('')}
    ${button('finish', 'Finish workout')}</section>`;
}

function renderScreen(context) {
  const { config, screen, flow, edit, sample } = context;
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
  if (config[screen]?.blocks) {
    return config[screen].blocks.map((b, i) => renderBlock(b, i, context)).join('') +
      (edit ? button('library', '+ Add block', '', 'class="add"') : '');
  }
  const info = {
    profile: 'Alex · Sample account', exercises: 'Goblet squat · Dumbbell press · Row · Carry',
    trends: '3 workouts this week · 2 records', activity: '4 active days this week',
    community: 'Training group · 3 members', body: 'No measurements logged',
  };
  return `<div class="card">${escapeHtml(info[screen] ?? 'Sample data')}</div>`;
}

export function renderPreview({ config, resolvedTheme = resolveUiTheme(config.theme), flow = createFlow(config),
  surface = flow.surface, mode = flow.mode, selectedTarget, sample = flow.sample }) {
  const edit = mode === 'edit', web = surface === 'web';
  const screen = flow.overlay ?? flow.currentScreen;
  const density = screen === 'coach' && config.coach.density !== 'theme' ? config.coach.density : config.theme.density;
  const vars = Object.entries(resolvedTheme).filter(([key, color]) => /^[a-zA-Z]+$/.test(key) && /^#[a-f0-9]{6}$/.test(color))
    .map(([key, color]) => `--${key}:${color}`).join(';');
  const nav = config.navigation.items.map(({ destination, label, icon: custom }) => {
    const item = destinations[destination];
    const active = flow.currentScreen === destination;
    return button('tab', icon(custom ?? item.icon) + `<span>${escapeHtml(label ?? item.label)}</span>`, destination,
      active ? 'aria-current="page"' : '');
  }).join('');
  const content = renderScreen({ config, flow, screen, edit, sample, selectedTarget });
  return `<div class="device ${web ? 'web' : 'iphone'} ${escapeHtml(config.theme.corners)} ${escapeHtml(density)} ${escapeHtml(config.theme.fontScale)}" style="${vars}">
    <div class="canvas">
      <header>${flow.overlay && !edit ? button('back', '‹ Back') : '<strong>form<span>.</span></strong>'}
        <span>${escapeHtml(title(screen))}</span></header>
      <div class="stack" tabindex="0" aria-label="Preview content">${content}</div>
    </div>
    <nav aria-label="Form tabs">${web ? '<strong>form.</strong>' : ''}${nav}</nav>
  </div>`;
}
