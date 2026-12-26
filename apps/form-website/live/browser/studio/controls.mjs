import { destinations, screenRules, layoutPresets, iconIds, coachChips, densities, ranges, views, shortcuts, reportTypes } from './schema.mjs';
import { contrastPairs, themePresets, resolveUiTheme } from './theme.mjs';
import { escapeHtml as esc, icon, shortcutLabel, title } from './preview.mjs';

const sections = {
  home: 'Home', workouts: 'Workouts', reports: 'Reports', coach: 'Coach', plans: 'Plans',
  navigation: 'Bottom Nav', theme: 'Theme & Style',
};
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

function blockFields({ type, settings: s }) {
  switch (type) {
    case 'greeting': return toggle('Show illustration', 'showIllustration', s.showIllustration);
    case 'workout': return select('Default view', 'viewMode', s.viewMode, views) +
      select('Days in list', 'listDays', s.listDays, [7, 14, 28]);
    case 'report': return select('Range', 'range', s.range, ranges) +
      select('Display', 'viewMode', s.viewMode, ['cards', 'chart', 'compact']) +
      select('Reports shown', 'maxReports', s.maxReports, [1, 2, 3, 4]) +
      checklist('Metrics in display order', 'reportTypes', s.reportTypes, reportTypes) +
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

function navigation(model) {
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
        <legend>${index + 1} · ${esc(title(destination))}</legend>
        <div class="row">
        ${btn('grip', icon('grip'), destination, `draggable="true" aria-label="Reorder ${item.label}"`)}
        ${btn('tab-move', icon('up'), -1, 'aria-label="Move up" ' + disabled(!index, 'First tab'))}
        ${btn('tab-move', icon('down'), 1, 'aria-label="Move down" ' + disabled(index === items.length - 1, 'Last tab'))}
        ${btn('tab-remove', 'Remove', destination, disabled(required, 'Keep Home and another screen'))}
        </div>
        ${select('Destination', 'destination', destination, [destination, ...choices])}
        <label>Label · up to 10 characters<input data-field="label" placeholder="${item.label}" value="${esc(label ?? '')}"></label>
        ${select('Icon', 'icon', glyph ?? '', ['', ...iconIds], { '': 'Default · ' + item.icon })}
      </fieldset>`;
    }).join('')}</div>
    ${btn('add-tab', '+ Add tab', unused[0], disabled(items.length === 6, 'Six tabs maximum'))}`;
}

function themeFields(theme) {
  const resolved = resolveUiTheme(theme), pairs = contrastPairs(theme);
  const failures = pairs.filter(p => p.ratio < p.required);
  return `<div class="swatches">${Object.entries(themePresets).map(([key, p]) =>
    btn('theme', `<i style="--a:${p.primary};--b:${p.accent}"></i>${esc(p.label)}`, key, pressed(key === theme.preset))
  ).join('')}</div>
    <h3>Custom colors</h3>
    ${Object.keys(theme.colors).map(key => `<div class="color-row">
      <label>${title(key)}<input type="color" data-field="color-${key}" value="${resolved[key]}"></label>
      <input data-field="hex-${key}" aria-label="${key} hex" value="${resolved[key]}" pattern="#[A-Fa-f0-9]{6}" maxlength="7">
      ${btn('clear-color', 'Clear', key, disabled(!theme.colors[key], 'Using preset color'))}
    </div>`).join('')}
    <details ${failures.length ? 'open' : ''}><summary>WCAG AA · ${pairs.length - failures.length}/${pairs.length} pass</summary>
      ${pairs.map(pair => `<p class="pair ${failures.includes(pair) ? 'bad' : ''}"><span>${pair.label}</span>
        <b>${failures.includes(pair) ? 'Fail ' : ''}${pair.ratio.toFixed(2)} / ${pair.required}</b></p>`).join('')}
    </details>
    ${failures.length ? btn('fix', 'Use closest readable color') : ''}
    ${select('Corners', 'corners', theme.corners, ['sharp', 'balanced', 'pill'])}
    ${select('Density', 'density', theme.density, densities)}
    ${select('Font scale', 'fontScale', theme.fontScale, ['standard', 'large', 'larger'])}`;
}

export function renderInspector(model, { screen, id }) {
  const config = model.draft;
  const head = `<small>Inspector</small><h2>${esc(sections[screen])}</h2>`;
  if (screen === 'navigation') return head + navigation(model);
  if (screen === 'theme') return head + themeFields(config.theme);
  if (screen === 'coach') return head + coachFields(config.coach);
  const { blocks, session } = config[screen];
  const selected = blocks.find(block => block.id === id) ?? blocks[0];
  return head + (session ? `<fieldset><legend>During a workout</legend>
    ${toggle('Show rest timer', 'showRestTimer', session.showRestTimer)}
    ${toggle('Show cues', 'showCues', session.showCues)}</fieldset>` : '') +
    select('Block', 'selected', selected.id, blocks.map(b => b.id),
      Object.fromEntries(blocks.map((b, i) => [b.id, `${i + 1} · ${title(b.type)}${b.hidden ? ' (hidden)' : ''}`]))) +
    blockFields(selected) +
    '<p>Drag the handle or press Space, use ↑ and ↓ to move, then Space to drop. Escape cancels.</p>';
}

export function renderRail(model, target) {
  const screen = target.screen, rule = screenRules[screen];
  const links = Object.entries(sections).map(([key, name]) => btn('screen',
    icon(destinations[key]?.icon ?? (key === 'theme' ? 'sun' : 'list')) + esc(name), key, pressed(screen === key))).join('');
  const library = rule ? Object.entries(rule.allowed).map(([type, limit]) => {
    const used = model.draft[screen].blocks.filter(b => b.type === type).length;
    return btn('add', `<span>+ ${title(type)}</span><small>${used}/${limit}</small>`, type, disabled(used >= limit, 'Limit reached'));
  }).join('') : '';
  return `<small>Screens</small><nav aria-label="Edit screen">${links}</nav>
    ${rule ? `<details class="library" open><summary>Add block</summary>${library}</details>` : ''}`;
}

const messages = {
  duplicate_label: 'Give each tab a different name.', label_format: 'Use up to 10 characters with no outer spaces.',
  more_than_selected: 'Select more metrics or show fewer reports.',
  movement_balance_weekly_only: 'Use Weekly or remove Movement balance.',
  config_too_large: 'This layout exceeds 16 KiB. Shorten labels or remove a block.',
};

export function renderHeader(model, sync, ui) {
  const { changes, errors } = model, { status, conflict } = sync;
  const pending = status === 'saving';
  const state = model.resetting ? 'Resetting… Editing is paused' :
    pending ? 'Syncing…' : conflict ? 'Review changes' : status === 'error' ? 'Sync failed' :
    model.dirty ? 'Unsaved changes' : model.saved.derived ? 'Form defaults' : 'Saved to your account';
  const problems = errors.map(({ path, message }) => {
    const name = path[0] === 'theme' ? 'Check color contrast in Theme & Style.' : messages[message] ?? message;
    const location = path[1] === 'blocks' ? ` · block ${path[2] + 1}` : path[1] === 'items' && path.length > 2 ? ` · tab ${path[2] + 1}` : '';
    return `${sections[path[0]] ?? 'Layout'}${location} — ${name}`;
  });
  return `<div class="bar">
    <h1>Form Studio</h1>
    ${btn('layouts', 'Layouts', '', `aria-expanded="${ui.panel === 'layouts'}"`)}
    <div class="row">${btn('undo', icon('undo') + ' Undo', '', disabled(!model.canUndo, 'Nothing to undo'))}
    ${btn('redo', icon('redo') + ' Redo', '', disabled(!model.canRedo, 'Nothing to redo'))}</div>
    ${btn('changes', `${changes.length} change${changes.length === 1 ? '' : 's'}`, '', `aria-expanded="${ui.panel === 'changes'}"`)}
    ${btn('reset', 'Reset to default', '', disabled(pending || conflict, 'Finish syncing first'))}
    <span class="status">${state} · rev ${model.saved.revision}</span>
    ${btn('save', 'Save &amp; Sync to Form App', '', 'class="save" ' +
      disabled(pending || conflict || errors.length || !model.dirty, errors.length ? 'Fix the fields below' : 'No changes ready to save'))}
    </div>
    ${ui.panel === 'layouts' ? `<section class="popover">
       ${select('Layout preset', 'layout', ui.layout, Object.keys(layoutPresets), layoutPresets)}
       <div class="row">${btn('layout', 'Layout only')}${btn('layout', 'Layout and theme', 'both')}${btn('close', 'Close')}</div></section>` : ''}
    ${ui.panel === 'changes' ? `<section class="popover"><h2>Unsaved changes</h2>
      ${changes.map(change => `<div class="change"><span>${esc(change.id.replaceAll('.', ' › ').replaceAll('_', ' '))} · ${change.kind}</span>
        ${btn('revert', 'Revert', change.id)}</div>`).join('') || '<p>You’re up to date.</p>'}${btn('close', 'Close')}</section>` : ''}
    ${problems.length ? `<p role="alert" class="bad">${[...new Set(problems)].map(esc).join(' ')}</p>` : ''}
    ${conflict ? `<section class="warn"><h2>A newer layout was saved · rev ${conflict.revision}</h2>
      <p>Load saved to discard this draft. Combine changes to keep your edits and review before saving.
      ${sync.merge.conflicts.length ? 'Your version wins for ' + sync.merge.conflicts.map(key => sections[key]).join(', ') + '.' : ''}</p>
      ${btn('load', 'Load saved')} ${btn('combine', 'Combine changes')}</section>` : ''}
    ${status === 'error' ? `<p class="bad" role="alert">Couldn’t sync. Your draft is still here. ${btn('retry', 'Retry')}</p>` : ''}`;
}

export function renderToolbar({ flow }, ui) {
  const { surface, mode, sample, tourStep, tourMessage } = flow;
  const steps = ['Home', 'Log 1 set', 'Switch report or calendar view', 'Ask Coach'];
  return `<div class="toolbar">
    <div class="row">${btn('surface', 'iPhone', 'iphone', pressed(surface === 'iphone'))}
      ${btn('surface', 'Web', 'web', pressed(surface === 'web'))}
      ${btn('size', ui.actual ? 'Fit' : 'Actual size', '', pressed(ui.actual))}</div>
    <div class="row">${btn('mode', 'Edit', 'edit', pressed(mode === 'edit'))}
      ${btn('mode', 'Try Flow', 'try_flow', pressed(mode === 'try_flow'))}</div>
    ${select('Sample', 'sample', sample, ['typical', 'new_account', 'long_names', 'loading_failed'])}
    ${tourStep ? '' : btn('tour', 'Preview My Flow →', 1)}
    </div>
    ${tourStep ? `<section class="tour"><b>${tourStep}/4 · ${steps[tourStep - 1]}</b>
      ${tourMessage ? `<p>${esc(tourMessage)}</p>` : ''}
      <div class="row">${btn('tour', 'Back', tourStep - 1, disabled(tourStep === 1, 'First step'))}
        ${btn('tour', tourStep === 4 ? 'Done' : 'Next', tourStep + 1)}${btn('tour', 'Exit', 0)}</div></section>` : ''}`;
}
