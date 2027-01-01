import { targets, page, ruleFor, canRemoveBlock } from './model.mjs';
import { metricNames, measurement } from './numbers.mjs';
import { layoutPresets, iconIds, coachChips, densities, ranges, views, shortcuts, reportTypes } from './schema.mjs';
import { contrastPairs, themePresets, resolveUiTheme } from './theme.mjs';
import { escapeHtml as esc, icon, shortcutLabel, title, figure, pieceName } from './preview.mjs';

const sections = {
  home: 'Home', workouts: 'Workouts', reports: 'Reports', coach: 'Coach', plans: 'Plans',
  navigation: 'Tabs', theme: 'Look', appearance: 'Look', screens: 'Pages',
};
const note = text => `<p class="note">${text}</p>`;
const btn = (act, text, val = '', attrs = '') =>
  `<button type="button" data-act="${act}" data-val="${esc(val)}" ${attrs}>${text}</button>`;
const pressed = active => `aria-pressed="${active}"`;
const disabled = (condition, why) => condition ? `disabled title="${esc(why)}"` : '';
const select = (label, field, current, list, labels = {}) =>
  `<label>${esc(label)}<select data-field="${field}">${list.map(value =>
    `<option value="${esc(value)}" ${current === value ? 'selected' : ''}>${esc(labels[value] ?? title(value))}</option>`
  ).join('')}</select></label>`;
const toggle = (label, field, checked, value = '', attrs = '') =>
  `<label class="check"><input type="checkbox" data-field="${field}" value="${esc(value)}" ${checked ? 'checked' : ''} ${attrs}>${esc(label)}</label>`;
const checklist = (label, field, current, values, display = title) => `<fieldset><legend>${label}</legend>
  ${[...current, ...values.filter(value => !current.includes(value))].map(value =>
    toggle(display(value), field, current.includes(value), value,
      disabled(current.length === 1 && current[0] === value, 'Keep at least one item'))).join('')}</fieldset>`;

function shapes(current) {
  const paths = { compact: 'M3 8h18v8H3zM6 12h5', cards: 'M3 4h18v16H3zM7 9h6M7 14h10', chart: 'M4 20V11M11 20V5M18 20V8' };
  return '<div class="segments">' + Object.entries(paths).map(([key, d]) => btn('shape',
    `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" fill="none"><path d="${d}"/></svg>${key === 'cards' ? 'Card' : title(key)}`,
    key, pressed(key === current))).join('') + '</div>';
}

function blockFields({ type, settings: s }, v2) {
  switch (type) {
    case 'greeting': return toggle('Show illustration', 'showIllustration', s.showIllustration);
    case 'workout': return select('Default view', 'viewMode', s.viewMode, views) +
      select('Days in list', 'listDays', s.listDays, [7, 14, 28]);
    case 'report': return select('Range', 'range', s.range, ranges) +
      shapes(s.viewMode) +
      select('Reports shown', 'maxReports', s.maxReports, Array.from({ length: Math.min(v2 ? 8 : 4, s.reportTypes.length) }, (_, i) => i + 1)) +
      checklist('Metrics in display order', 'reportTypes', s.reportTypes, reportTypes, key => metricNames[key]) +
      '<p>Select metrics in the order you want them shown. Movement balance uses weekly data.</p>';
    case 'recent_workouts': return select('Workouts shown', 'count', s.count, [1, 2, 3, 4, 5]);
    case 'plan_summary': return toggle('Show movements', 'showMovements', s.showMovements);
    case 'coach_prompt': return select('Prompt style', 'style', s.style, ['banner', 'compact']);
    case 'shortcuts': return checklist('Quick links', 'items', s.items, shortcuts, shortcutLabel);
    default: return '<p>This block has no additional settings.</p>';
  }
}

function coachFields(coach) {
  return select('Default input', 'inputDefault', coach.inputDefault, ['text', 'voice']) +
    select('Conversation spacing', 'density', coach.density, ['theme', ...densities], { theme: 'Follow theme' }) +
    toggle('Show plan banner', 'showPlanBanner', coach.showPlanBanner) +
    toggle('Show quick prompts', 'showQuickChips', coach.showQuickChips) +
    checklist('Quick prompts', 'quickChips', coach.quickChips, coachChips);
}

const iconNames = { house: 'Home', activity: 'Pulse', timer: 'Stopwatch', 'calendar-days': 'Calendar with days', 'calendar-check': 'Calendar with check',
  'list-checks': 'Checklist', 'clipboard-list': 'Clipboard', 'message-circle': 'Speech bubble', 'chart-no-axes-combined': 'Chart',
  'trending-up': 'Rising line', zap: 'Lightning bolt', 'user-round': 'Person' };
function navigation(model) {
  const destinations = targets(model.draft);
  const { items } = model.draft.navigation;
  const unused = Object.keys(destinations).filter(key => !model.hasTab(key));
  const count = items.filter(item => destinations[item.destination].kind === 'screen').length;
  return `<p>Choose 2–6 tabs. Keep Home and one other screen. Leave labels blank to use defaults.</p>
    ${model.comfortWarning ? `<p class="warn">${model.comfortWarning}</p>` : ''}
    <div class="tab-list">${items.map(({ destination, label, icon: glyph }, index) => {
      const item = destinations[destination];
      const required = destination === 'home' || (count === 2 && item.kind === 'screen');
      const choices = destination === 'home' ? [] : unused.filter(key => !required || destinations[key].kind === 'screen');
      return `<fieldset data-index="${index}" data-id="${destination}">
        <legend>${index + 1} · ${esc(item.label)}</legend>
        <div class="row">
        ${btn('grip', icon('grip'), destination, `draggable="true" aria-label="Reorder ${esc(item.label)}"`)}
        ${btn('tab-move', icon('up'), -1, 'aria-label="Move up" ' + disabled(!index, 'First tab'))}
        ${btn('tab-move', icon('down'), 1, 'aria-label="Move down" ' + disabled(index === items.length - 1, 'Last tab'))}
        ${btn('tab-remove', 'Remove', destination, disabled(required, 'Keep Home and another screen'))}
        </div>
        ${select('Destination', 'destination', destination, [destination, ...choices], Object.fromEntries(Object.entries(destinations).map(([k, v]) => [k, v.label])))}
        <label>Label · up to 10 characters<input data-field="label" placeholder="${esc(item.label)}" value="${esc(label ?? '')}"></label>
        ${select('Icon', 'icon', glyph ?? '', ['', ...iconIds], { ...iconNames, '': 'Default · ' + (iconNames[item.icon] ?? title(item.icon)) })}
      </fieldset>`;
    }).join('')}</div>
    <div class="row">${unused.map(key => btn('add-tab', '+ ' + esc(destinations[key].label), key,
       disabled(items.length === 6, 'Remove a tab first'))).join('')}</div>`;
}

function themeFields(theme, friendly = true) {
  const resolved = resolveUiTheme(theme), pairs = contrastPairs(theme);
  const failures = pairs.filter(p => p.ratio < p.required);
  const colors = `<h3>Colors</h3><div class="swatches">${Object.entries(themePresets).map(([key, p]) =>
    btn('theme', `<i style="--a:${p.primary};--b:${p.accent}"></i>${esc(p.label)}`, key, pressed(key === theme.preset))
  ).join('')}</div>
    <h3>Custom colors</h3>
    ${Object.keys(theme.colors).map(key => `<div class="color-row">
      <label>${title(key)}<input type="color" data-field="color-${key}" value="${resolved[key]}"></label>
      <input data-field="hex-${key}" aria-label="${key} hex" value="${resolved[key]}" pattern="#[A-Fa-f0-9]{6}" maxlength="7">
      ${btn('clear-color', 'Clear', key, disabled(!theme.colors[key], 'Using preset color'))}
    </div>`).join('')}
    ${failures.length ? '<p class="bad">This text is hard to read.</p>' + btn('fix', 'Fix it') : '<p>Easy to read</p>'}`;
  return `${friendly ? colors : ''}
    ${select('Corners', 'corners', theme.corners, ['sharp', 'balanced', 'pill'])}
    ${select('Density', 'density', theme.density, densities)}
    ${select('Font scale', 'fontScale', theme.fontScale, ['standard', 'large', 'larger'])}`;
}

const isSample = flow => !['real', 'loading', 'error'].includes(flow.sample);
const stepNames = ['Look', 'Pages', 'Pieces', 'Try it'];
function look(model) {
  const { theme, appearance } = model.draft;
  // No client draws this figure yet, so choosing it would change nothing.
  const unavailable = value => value === 'anatomy' && appearance?.figure !== value ? 'disabled title="Not drawn yet"' : '';
  const choices = (label, key, content, current = appearance?.[key]) =>
    `<h3>${label}</h3><div class="${key === 'detail' ? 'segments' : 'tiles'}">${Object.entries(content).map(([value, html]) =>
      btn(key, html, value, pressed(current === value) + ' ' + unavailable(value))).join('')}</div>`;
  const version = name => `<span class="mini form-look" data-experience="${name}" data-form-theme="daylight">
    <b>Today</b>${icon('sun')}<i></i><i></i><em></em></span>${title(name)}${name === 'friendly' ? '' : '<small>Early version</small>'}`;
  return `<h2>Make it yours</h2>${appearance ?
    choices('Version', 'experience', { friendly: version('friendly'), muted: version('muted'), clinical: version('clinical') }) +
    choices('Figure', 'figure', { illustrated: figure(false) + 'Illustrated person', anatomy: figure(true) + 'Detailed 3D muscles<small>Coming soon</small>' }) +
    choices('Lettering', 'lettering', { casual: '<b class="casual">Good morning</b>Casual',
      formal: '<b class="formal">Good morning</b>Formal' }) +
    choices('Detail', 'detail', { basic: 'Basic', advanced: 'Advanced' }, model.detail) +
    note('How much detail the phone app shows. The website looks the same either way.') : ''}
    ${themeFields(theme, !appearance || appearance.experience === 'friendly')}
    ${appearance && appearance.experience !== 'friendly' && contrastPairs(theme).some(p => p.ratio < p.required)
      ? btn('fix', 'Fix hard-to-read Friendly colors') : ''}`;
}

function pages(model, ui) {
  const { draft } = model, all = targets(draft);
  const builtIn = ['home', 'workouts', 'reports', 'plans', 'coach'];
  if (draft.screens) builtIn.push('history');
  const open = key => btn('screen', icon(all[key].icon) + esc(all[key].label), key, pressed(ui.target.screen === key));
  return `<h2>Pages</h2><div class="page-grid">${builtIn.map(open).join('')}</div>
    ${draft.screens ? `<h3>Your pages</h3>${draft.screens.map(({ id, title, icon: glyph }, i) =>
      `<fieldset data-screen="screen:${id}"><legend>${open('screen:' + id)}</legend>
        <label>Page name<input data-field="page-title" value="${esc(title)}"></label>
        ${select('Icon', 'page-icon', glyph, iconIds, iconNames)}
        <div class="row">${btn('page-move', icon('up'), -1, 'aria-label="Move page up" ' + disabled(!i, 'First page'))}
        ${btn('page-move', icon('down'), 1, 'aria-label="Move page down" ' + disabled(i === draft.screens.length - 1, 'Last page'))}
        ${btn('delete-page', 'Delete page')}</div></fieldset>`).join('')}
      ${ui.newPage ? `<fieldset><legend>New page</legend>
        <label>Page name · 1–20 characters<input data-field="new-title" value="${esc(ui.newPage.title)}"></label>
        ${select('Icon', 'new-icon', ui.newPage.icon, iconIds, iconNames)}
        ${select('Start with', 'new-starter', ui.newPage.starter, ['blank', 'numbers', 'week'], { week: 'My week' })}
        ${btn('create-page', 'Create page') + btn('new-page', 'Cancel')}</fieldset>` :
        btn('new-page', '+ New page', '', disabled(draft.screens.length >= 4, 'Four custom pages maximum'))}` : ''}
    <h3>Tabs</h3>${navigation(model)}
    <h3>Start over</h3>${select('Layout preset', 'layout', ui.layout, Object.keys(layoutPresets), layoutPresets)}
    <div class="row">${btn('layout', 'Layout only') + btn('layout', 'Layout and theme', 'both')}
    ${btn('reset', 'Reset to default')}</div>${ui.canSignOut ? btn('sign-out', 'Sign out') : ''}`;
}

function pageChoices(config, include) {
  return Object.fromEntries(Object.entries(targets(config)).filter(([key]) => include(key)).map(([key, t]) => [key, t.label]));
}

export function renderInspector(model, { screen, id }) {
  const config = model.draft;
  if (screen === 'navigation') return navigation(model);
  if (screen === 'theme') return look(model);
  if (screen === 'coach') return coachFields(config.coach);
  const { blocks, session } = page(config, screen);
  const selected = blocks.find(block => block.id === id) ?? blocks[0];
  if (!selected) return '<p>Add a piece to finish this page.</p>';
  const index = blocks.indexOf(selected);
  const removable = canRemoveBlock(config, screen, selected);
  const destinations = pageChoices(config, key => {
    const rule = ruleFor(config, key);
    if (key === screen || !rule?.allowed[selected.type]) return false;
    const list = page(config, key).blocks;
    return list.length < (config.screens ? 16 : 10) && list.filter(b => b.type === selected.type).length < rule.allowed[selected.type];
  });
  return `${btn('pieces', '‹ Back')}<h2>This piece</h2>
    ${select('Piece', 'selected', selected.id, blocks.map(b => b.id),
      Object.fromEntries(blocks.map((b, i) => [b.id, `${i + 1} · ${pieceName(b)}${b.hidden ? ' (hidden)' : ''}`])))}
    <div class="row" data-id="${selected.id}" data-index="${index}" data-owner="${screen}">
      ${btn('move', 'Move up', -1, disabled(!index, 'First piece'))}
      ${btn('move', 'Move down', 1, disabled(index === blocks.length - 1, 'Last piece'))}
      ${btn('hide', selected.hidden ? 'Show' : 'Hide', '', disabled(!selected.hidden && !removable, 'Keep a visible piece'))}
      ${btn('remove', 'Remove', '', disabled(!removable, 'Required piece'))}
    </div>
    ${removable && Object.keys(destinations).length ? select('Move to another page', 'transfer', '', ['', ...Object.keys(destinations)], { '': 'Choose page', ...destinations }) : ''}
    ${selected.hidden ? note('This piece is hidden. Choose Show to see your changes.') : ''}
    ${blockFields(selected, !!config.screens)}
    ${session ? `<fieldset><legend>During a workout</legend>
      ${toggle('Show rest timer', 'showRestTimer', session.showRestTimer)}
      ${toggle('Show cues', 'showCues', session.showCues)}</fieldset>` : ''}
    <p>Drag the handle or press Space, use ↑ and ↓ to move, then Space to drop. Escape cancels.</p>`;
}

export function renderRail(model, { screen }) {
  const { draft, flow } = model, rule = ruleFor(draft, screen);
  const choices = pageChoices(draft, key => ruleFor(draft, key) || key === 'coach');
  const head = '<h2>Pieces</h2>' + select('Page', 'screen', screen, Object.keys(choices), choices);
  if (screen === 'coach') return head + coachFields(draft.coach);
  if (!rule) return head + '<p>Choose a page to edit.</p>';
  const { blocks } = page(draft, screen);
  const full = type => blocks.length >= (draft.screens ? 16 : 10) ||
    blocks.filter(b => b.type === type).length >= rule.allowed[type];
  const metrics = rule.allowed.report ? `<h3>Reports</h3>
    ${isSample(flow) ? '<p class="sample">Sample numbers, not yours</p>' : ''}
    ${full('report') ? '<p>Report limit reached. Remove a piece to add another.</p>' : ''}
    <div class="tray">${reportTypes.map(type => {
      const placed = blocks.some(b => b.type === 'report' && !b.hidden && b.settings.reportTypes.slice(0, b.settings.maxReports).includes(type));
      const { chart, display } = measurement(flow, type);
      return btn('metric', `<span>${metricNames[type]}</span><strong>${esc(display)}</strong>${chart}
        <small>${placed ? 'On ' + esc(choices[screen]) : '+ Add'}</small>`,
      type, `draggable="${!full('report')}" ${disabled(full('report'), 'Report limit reached')}`);
    }).join('')}</div>` : '';
  return head + metrics + `<h3>Other pieces</h3><div class="page-grid">${Object.keys(rule.allowed).filter(type => type !== 'report').map(type =>
    btn('add', '+ ' + title(type), type, disabled(full(type), 'Limit reached'))).join('')}</div>
    <h3>On this page</h3>${blocks.map(b => btn('inspect', esc(pieceName(b)) + (b.hidden ? ' · Hidden' : ''), b.id)).join('')}`;
}

export function renderPanel(model, ui) {
  const { step, target } = ui;
  if (step === 3) return `<h2>Try it</h2><p>Practice here. Workouts and prompts stay in this preview.</p>
    ${isSample(model.flow) ? select('Sample account', 'scenario', model.flow.sample,
      ['typical', 'new_account', 'long_names', 'loading_failed']) : ''}
    ${btn('mode', 'Keep editing', 'edit')} ${btn('tour', 'Take a tour', 1)}`;
  return `<nav class="tabs">${stepNames.slice(0, 3).map((name, i) => btn('step', name, i, pressed(i === step))).join('')}</nav>
    <div class="fields">${step === 0 ? look(model) : step === 1 ? pages(model, ui) :
      ui.inspect ? renderInspector(model, target) : renderRail(model, target)}</div>`;
}

export function renderHeader(model, sync, ui) {
  const { errors } = model, { status, conflict } = sync;
  const pending = status === 'saving';
  const state = model.resetting ? 'Resetting…' : pending ? 'Saving…' : model.dirty ? 'Unsaved changes' : 'All changes saved';
  const problems = errors.map(({ message }) => message.startsWith('contrast:') ? 'This text is hard to read. Fix it in Look.' : ({
    blank_page: 'Add a piece to each blank page before saving.', duplicate_label: 'Give each tab a different name.',
    label_format: 'Tab names can have up to 10 characters.', more_than_selected: 'Choose more reports.',
    movement_balance_weekly_only: 'Use Weekly for balance.',
  }[message] ?? 'Check your changes.'));
  return `<div class="bar">
    ${btn('exit', '‹ <span>Back to Form</span>', '', 'aria-label="Back to Form"')}
    <h1>Studio</h1><b class="mobile">${(ui.step ?? 0) + 1} of 4</b>
    ${btn('changes', state, '', 'class="status"')}
    ${btn('undo', icon('undo') + '<span>Undo</span>', '', 'aria-label="Undo" ' + disabled(!model.canUndo, 'Nothing to undo'))}
    ${btn('redo', icon('redo') + '<span>Redo</span>', '', 'aria-label="Redo" ' + disabled(!model.canRedo, 'Nothing to redo'))}
    <div class="segments surface">${surfaces(model.flow)}</div>
    ${btn('save', 'Save', '', 'class="save" ' + disabled(pending || conflict || errors.length || !model.dirty, 'No changes ready to save'))}
    </div>
    ${ui.panel === 'changes' ? `<section class="popover">${btn('close', 'Close')}<h2>Changes</h2>
      ${model.changes.map(change => `<div class="row"><span>${esc(change.id.replaceAll('.', ' › ').replaceAll('_', ' '))}</span>
        ${btn('revert', 'Revert', change.id)}</div>`).join('')}
      ${model.detailDirty ? btn('detail', 'Revert detail', model.savedDetail) : ''}
      ${!model.dirty ? 'You’re up to date.' : ''}</section>` : ''}
    ${problems.length ? `<p role="alert" class="bad">${[...new Set(problems)].join(' ')}</p>` : ''}
    ${ui.warning ? `<p class="bad" role="alert">${esc(ui.warning)}</p>` : ''}
    ${sync.storageError ? '<p class="bad">Draft storage unavailable. Save before leaving.</p>' : ''}
    ${conflict ? `<section class="warn"><b>A newer layout was saved.</b>
      Load saved to discard your layout edits, or combine and review before saving.
      ${sync.merge.conflicts.length ? 'Your version wins for ' + sync.merge.conflicts.map(key => sections[key]).join(', ') + '.' : ''}
      ${btn('load', 'Load saved')} ${btn('combine', 'Combine changes')}</section>` : ''}
    ${status === 'error' ? `<p class="bad" role="alert">${sync.detailError || 'Couldn’t save. Your draft is still here.'} ${btn('retry', 'Retry')}</p>` : ''}`;
}

const surfaces = flow => btn('surface', 'Phone', 'iphone', pressed(flow.surface === 'iphone')) +
  btn('surface', 'Web', 'web', pressed(flow.surface === 'web'));

export function renderToolbar({ flow }, ui) {
  const { sample, tourStep, tourMessage } = flow;
  const steps = ['Today', 'Log a set', 'Switch the view', 'Ask Coach'];
  return `<div class="toolbar"><div class="segments">
    ${btn('numbers', 'Your numbers', 'real', pressed(!isSample(flow)))}
    ${btn('numbers', 'Sample numbers', 'typical', pressed(isSample(flow)))}</div>
    ${btn('size', ui.actual ? 'Fit' : 'Expand', '', pressed(ui.actual))}
    ${btn('mode', flow.mode === 'edit' ? 'Try it' : 'Edit', flow.mode === 'edit' ? 'try_flow' : 'edit')}</div>
    ${isSample(flow) ? `<small class="sample">${ui.empty ? 'No workouts yet. ' : ''}Sample numbers, not yours</small>` : ''}
    ${sample === 'error' ? `<div role="alert">Couldn't load your numbers. ${btn('numbers', 'Try again', 'real')} ${btn('numbers', 'Use samples', 'typical')}</div>` : ''}
    ${tourStep ? `<div class="tour">${esc(tourMessage || steps[tourStep - 1])}
      ${btn('tour', 'Back', tourStep - 1, disabled(tourStep === 1, 'First step'))}
      ${btn('tour', tourStep === 4 ? 'Done' : 'Next', tourStep + 1)}${btn('tour', 'Exit', 0)}</div>` : ''}`;
}

export function mobileControls(model, ui) {
  return `<div class="mobile row">${btn('changes', model.dirty ? 'Unsaved changes' : 'All changes saved')}
    <div class="segments">${surfaces(model.flow)}</div></div>`;
}

export function footer(ui) {
  return btn('step', 'Back', ui.step - 1, disabled(ui.step === 0, 'First step')) +
    btn('step', ui.step === 3 ? 'Edit again' : 'Next', (ui.step + 1) % 4, 'class="save"');
}
