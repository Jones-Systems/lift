import { validUiConfig, v2SchemaId } from '../customization.mjs';
import { createBlock, defaultUiConfig, destinations, layoutConfig, ranges, screenRules, validateUiConfig, views } from './schema.mjs';
import { contrastFailures, suggestReadableColor, themePresets } from './theme.mjs';

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// API responses may order object fields differently. Array order is meaningful.
export function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => same(a[key], b[key]));
}

export function mergeConflictingConfigs(base, mine, theirs) {
  const config = structuredClone(theirs), conflicts = [];
  for (const section of Object.keys(base)) {
    if (same(mine[section], base[section]) || same(mine[section], theirs[section])) continue;
    if (!same(theirs[section], base[section])) conflicts.push(section);
    config[section] = structuredClone(mine[section]);
  }
  // Tabs and custom pages reference each other. Never combine them into dangling links.
  if (config.screens && !editable(config) && editable(mine)) {
    for (const key of ['screens', 'navigation']) {
      if (!same(config[key], mine[key]) && !conflicts.includes(key)) conflicts.push(key);
      config[key] = structuredClone(mine[key]);
    }
  }
  return { config, conflicts };
}

function diff(base, draft) {
  const changes = [];
  function visit(before, after, path, locate) {
    if (same(before, after)) return;
    const id = path.join('.');
    if (Array.isArray(before) && (path.at(-1) === 'blocks' || id === 'navigation.items')) {
      const key = id === 'navigation.items' ? 'destination' : 'id';
      const oldKeys = before.map(item => item[key]), keys = after.map(item => item[key]);
      const get = (list, k) => list.find(item => item[key] === k);
      const removed = oldKeys.filter(k => !keys.includes(k));
      const added = keys.filter(k => !oldKeys.includes(k));
      // Treat destination replacements as a single change, including at the two- and six-tab limits.
      const replacements = new Map();
      if (key === 'destination' && oldKeys.length === keys.length) {
        removed.forEach((k, index) => replacements.set(k, added[index]));
      }
      for (const [index, k] of oldKeys.entries()) {
        const entry = get(after, k);
        const changeId = id + '.' + k;
        if (replacements.has(k) || (entry && entry.type !== before[index].type)) {
          changes.push({ id: changeId, kind: 'replaced', revert(config) {
            const list = locate(config);
            list[list.indexOf(get(list, replacements.get(k) ?? k))] = structuredClone(before[index]);
          } });
        } else if (!entry) {
          changes.push({ id: changeId, kind: 'removed',
            revert: config => locate(config).splice(index, 0, structuredClone(before[index])) });
        } else visit(before[index], entry, [...path, k], config => get(locate(config), k));
      }
      for (const [index, k] of keys.entries()) {
        if (!replacements.size && !oldKeys.includes(k)) changes.push({ id: id + '.' + k, kind: 'added',
          revert: config => locate(config).splice(index, 1) });
      }
      const common = oldKeys.filter(k => keys.includes(k));
      if (!same(common, keys.filter(k => oldKeys.includes(k)))) {
        changes.push({ id, kind: 'reordered', revert(config) {
          const list = locate(config), ordered = common.map(k => get(list, k));
          let i = 0;
          list.forEach((item, index) => { if (common.includes(item[key])) list[index] = ordered[i++]; });
        } });
      }
    } else if (before && typeof before === 'object' && !Array.isArray(before)) {
      for (const key of Object.keys(before)) {
        const value = before[key], next = after[key];
        if (value && typeof value === 'object' && (!Array.isArray(value) || key === 'blocks' || id === 'navigation')) {
          visit(value, next, [...path, key], config => locate(config)[key]);
        } else if (!same(value, next)) {
          changes.push({ id: [...path, key].join('.'), kind: 'changed', before: value, after: next,
            revert(config) { locate(config)[key] = value; } });
        }
      }

    }
  }
  visit(base, draft, [], config => config);
  return changes;
}

function move(list, from, to) {
  if (list?.[from] && list[to]) list.splice(to, 0, list.splice(from, 1)[0]);
}

export function createFlow(config, surface = 'iphone', sample = 'typical') {
  return {
    surface, mode: 'edit', sample, currentScreen: 'home', overlay: null,
    workoutState: { status: 'idle', reps: 8, weight: 20, sets: [], restSeconds: 0 },
    reportRangeOverrides: {}, calendarViewOverrides: {},
    coachState: { input: config.coach.inputDefault, prompt: '' }, tourStep: null, tourMessage: '',
  };
}

export function page(config, screen) {
  return screen?.startsWith('screen:') ? config.screens?.find(item => 'screen:' + item.id === screen) : config[screen];
}

export function targets(config) {
  if (!config.screens) return destinations;
  const result = { ...destinations, history: { label: 'History', kind: 'screen', icon: 'calendar-check' } };
  for (const { id, title, icon } of config.screens) result['screen:' + id] = { kind: 'screen', label: title, icon };
  return result;
}

export function ruleFor(config, key) {
  const rule = screenRules[key];
  if (!config.screens) return rule;
  if (key === 'home' || key === 'reports')
    return { ...rule, allowed: { ...rule.allowed, report: key === 'home' ? 6 : 12 } };
  if (key.startsWith('screen:') && page(config, key)) return { locked: [], allowed: {
    report: 8, totals: 1, by_movement: 1, recent_workouts: 1, trends_link: 1, workout: 2,
    plan_summary: 1, coach_prompt: 1, shortcuts: 1,
  } };
  return rule;
}

export function canRemoveBlock(config, screen, block) {
  return !ruleFor(config, screen).locked.includes(block.type) &&
    page(config, screen).blocks.some(item => item.id !== block.id && !item.hidden);
}

// A blank starter and low-contrast color edits are local-only until corrected.
// Validate all other fields with the same contract as the shell, including on restore.
export function draftIssues(config) {
  if (config?.schema !== v2SchemaId) return validateUiConfig(config);
  if (validUiConfig(config)) return [];
  const issues = [], check = structuredClone(config);
  for (const item of check.screens) {
    if (item.blocks?.length === 0) {
      issues.push({ path: ['screens'], message: 'blank_page' });
      item.blocks.push(createBlock('totals'));
    }
  }
  const themeErrors = validateUiConfig({ ...defaultUiConfig(), theme: check.theme });
  if (themeErrors.length && themeErrors.every(e => e.message.startsWith('contrast:'))) {
    issues.push(...themeErrors);
    check.theme = defaultUiConfig().theme;
  }
  if (!validUiConfig(check)) issues.push({ path: [], message: 'invalid_layout' });
  return issues;
}

function editable(config) {
  return !draftIssues(config).some(({ message }) => !message.startsWith('contrast:') &&
    !['label_format', 'duplicate_label', 'more_than_selected', 'movement_balance_weekly_only', 'blank_page'].includes(message));
}

export function metricBlock(metric, id = metric) {
  const block = createBlock('report', id);
  Object.assign(block.settings, { reportTypes: [metric], maxReports: 1 });
  return block;
}

export class StudioModel {
  #undo = [];
  #redo = [];
  #saved;
  #draft;
  #draftVersion = 0;
  resetting = false;
  constructor(envelope = { revision: 0, config: defaultUiConfig() }, detail = 'basic') {
    this.detail = this.savedDetail = detail;
    this.acceptSaved(envelope);
    this.flow = createFlow(this.draft);
  }

  get saved() { return this.#saved; }
  get draft() { return this.#draft; }
  get draftVersion() { return this.#draftVersion; }
  get layoutDirty() { return !same(this.draft, this.saved.config); }
  get detailDirty() { return this.detail !== this.savedDetail; }
  get dirty() { return this.layoutDirty || this.detailDirty; }
  get changes() { return diff(this.saved.config, this.draft); }
  get canUndo() { return !this.resetting && !!this.#undo.length; }
  get canRedo() { return !this.resetting && !!this.#redo.length; }
  get errors() { return draftIssues(this.draft); }
  get comfortWarning() {
    return this.draft.navigation.items.length === 6 ? 'Six tabs can feel crowded. Try shorter labels or fewer tabs.' : '';
  }

  #setDraft(draft) {
    this.#draft = freeze(draft);
    this.#draftVersion++;
  }

  acceptSaved(envelope, draft = envelope.config) {
    if (this.resetting) return false;
    if (!Number.isSafeInteger(envelope.revision) || envelope.revision < 0 || !validUiConfig(envelope.config) || draft.schema !== envelope.config.schema || !editable(draft)) {
      throw new Error('Invalid customization response');
    }
    this.#saved = freeze(structuredClone(envelope));
    this.#setDraft(structuredClone(draft));
    this.#undo = [];
    this.#redo = [];
  }

  #edit(change, detail = this.detail) {
    if (this.resetting) return false;
    const next = structuredClone(this.draft);
    change(next);
    if ((same(next, this.draft) && detail === this.detail) || !editable(next)) return false;
    this.#undo.push({ config: this.draft, detail: this.detail });
    this.detail = detail;
    if (this.#undo.length > 50) this.#undo.shift();
    this.#redo = [];
    this.#setDraft(next);
    return true;
  }

  undo() {
    if (!this.canUndo) return false;
    this.#redo.push({ config: this.draft, detail: this.detail });
    const previous = this.#undo.pop();
    this.detail = previous.detail;
    this.#setDraft(previous.config);
    return true;
  }
  redo() {
    if (!this.canRedo) return false;
    this.#undo.push({ config: this.draft, detail: this.detail });
    const previous = this.#redo.pop();
    this.detail = previous.detail;
    this.#setDraft(previous.config);
    return true;
  }
  revertChange(id) {
    const change = this.changes.find(item => item.id === id);
    return !!change && this.#edit(change.revert);
  }

  #nextBlockId(screen, type) {
    let id = type, n = 1;
    const blocks = page(this.draft, screen).blocks;
    while (blocks.some(block => block.id === id)) id = type.slice(0, 36) + '-' + ++n;
    return id;
  }
  addBlock(screen, type) {
    if (!Object.hasOwn(ruleFor(this.draft, screen)?.allowed ?? {}, type)) return false;
    const id = this.#nextBlockId(screen, type);
    return this.#edit(config => page(config, screen).blocks.push(createBlock(type, id))) && id;
  }
  addMetric(screen, metric, index = page(this.draft, screen).blocks.length) {
    const id = this.#nextBlockId(screen, metric);
    return this.#edit(c => page(c, screen).blocks.splice(index, 0, metricBlock(metric, id))) && id;
  }
  transfer(screen, id, to) {
    const block = page(this.draft, screen)?.blocks?.find(item => item.id === id);
    if (!block || !canRemoveBlock(this.draft, screen, block) || to === screen || !ruleFor(this.draft, to)?.allowed[block.type]) return false;
    const next = this.#nextBlockId(to, id);
    return this.#edit(c => {
      const source = page(c, screen);
      source.blocks = source.blocks.filter(item => item.id !== id);
      page(c, to).blocks.push({ ...structuredClone(block), id: next });
    }) && next;
  }
  setDetail(value) {
    return ['basic', 'advanced'].includes(value) && this.#edit(() => {}, value);
  }
  setLook(key, value) {
    return !!this.draft.appearance && this.#edit(c => { c.appearance[key] = value; });
  }
  addScreen(title, icon, starter) {
    if (!this.draft.screens || this.draft.screens.length >= 4) return false;
    const id = 's_' + crypto.randomUUID().replaceAll('-', '').slice(0, 16);
    const blocks = {
      blank: [],
      numbers: ['workouts_completed', 'confirmed_sets', 'volume'].map(metric => metricBlock(metric)),
      week: [createBlock('workout'), metricBlock('streak'), createBlock('recent_workouts')],
    }[starter];
    return Array.isArray(blocks) && this.#edit(c => c.screens.push({ id, title: title.trim(), icon, blocks })) && 'screen:' + id;
  }
  updateScreen(screen, patch) {
    return screen.startsWith('screen:') && this.#edit(c => Object.assign(page(c, screen), patch));
  }
  moveScreen(index, to) { return this.#edit(c => move(c.screens, index, to)); }
  deleteScreen(screen) {
    if (!screen.startsWith('screen:') || !page(this.draft, screen)) return false;
    return this.#edit(c => {
      c.screens = c.screens.filter(item => 'screen:' + item.id !== screen);
      const items = c.navigation.items = c.navigation.items.filter(item => item.destination !== screen);
      const choices = targets(c);
      if (items.filter(item => choices[item.destination].kind === 'screen').length < 2) {
        const used = new Set(items.map(i => (i.label ?? choices[i.destination].label).normalize('NFC').toLowerCase()));
        const tab = { destination: 'reports', label: null, icon: null };
        for (let n = 2; used.has((tab.label ?? choices.reports.label).toLowerCase()); n++) tab.label = 'Progress ' + n;
        items.push(tab);
      }
    });
  }
  removeBlock(screen, id) {
    const block = page(this.draft, screen).blocks.find(b => b.id === id);
    if (!block || !canRemoveBlock(this.draft, screen, block)) return false;
    return this.#edit(c => { page(c, screen).blocks = page(c, screen).blocks.filter(block => block.id !== id); });
  }
  setHidden(screen, id, hidden) {
    return this.#edit(c => {
      const block = page(c, screen).blocks.find(item => item.id === id);
      if (block) block.hidden = hidden;
    });
  }
  moveBlock(screen, id, index) {
    return this.#edit(c => {
      const list = page(c, screen).blocks;
      move(list, list.findIndex(block => block.id === id), index);
    });
  }
  updateSettings(screen, id, patch) {
    return this.#edit(c => {
      const block = page(c, screen).blocks.find(item => item.id === id);
      if (block) Object.assign(block.settings, structuredClone(patch));
    });
  }
  updateSession(patch) { return this.#edit(c => Object.assign(c.workouts.session, patch)); }
  updateCoach(patch) { return this.#edit(c => Object.assign(c.coach, structuredClone(patch))); }
  addTab(destination) {
    return this.#edit(c => c.navigation.items.push({ destination, label: null, icon: null }));
  }
  removeTab(index) {
    return this.#edit(c => { if (c.navigation.items[index]) c.navigation.items.splice(index, 1); });
  }
  moveTab(from, to) { return this.#edit(c => move(c.navigation.items, from, to)); }
  updateTab(index, patch) {
    return this.#edit(c => { if (c.navigation.items[index]) Object.assign(c.navigation.items[index], patch); });
  }
  updateTheme({ colors, ...patch }) {
    return this.#edit(c => {
      Object.assign(c.theme, patch);
      Object.assign(c.theme.colors, colors);
    });
  }
  applyTheme(preset) {
    if (!Object.hasOwn(themePresets, preset)) return false;
    return this.updateTheme({ preset, colors: defaultUiConfig().theme.colors });
  }
  fixContrast() {
    return this.#edit(({ theme }) => {
      for (const field of ['paper', 'surface', 'primary', 'accent']) {
        if (contrastFailures(theme).some(pair => pair.field === field)) {
          theme.colors[field] = suggestReadableColor(theme, field);
        }
      }
    });
  }
  applyLayout(name, includeTheme = false) {
    const layout = layoutConfig(name, this.saved.config.home.blocks.some(b => b.type === 'report' && !b.hidden) ? 'advanced' : 'basic');
    return this.#edit(c => Object.assign(c, layout, { schema: c.schema, theme: includeTheme ? layout.theme : c.theme }));
  }

  setMode(mode) {
    this.flow.mode = mode;
    this.flow.tourStep = null;
    this.flow.tourMessage = '';
    this.flow.overlay = null;
    this.flow.coachState.input = this.draft.coach.inputDefault;
    if (mode === 'try_flow' && !this.hasTab(this.flow.currentScreen)) this.flow.currentScreen = 'home';
  }
  hasTab(destination) { return this.draft.navigation.items.some(tab => tab.destination === destination); }
  navigate(destination) {
    if (!this.hasTab(destination)) return false;
    if (targets(this.draft)[destination].kind === 'action') this.flow.overlay = destination;
    else {
      this.flow.overlay = null;
      this.flow.currentScreen = destination;
      if (destination === 'coach') this.flow.coachState.input = this.draft.coach.inputDefault;
    }
    return true;
  }
  back() { this.flow.overlay = null; }
  startWorkout() {
    if (this.flow.workoutState.status !== 'active') {
      this.flow.workoutState = { ...createFlow(this.draft).workoutState, status: 'active',
        ...(this.flow.numbers ? { weight: 0, reps: 1 } : {}) };
    }
    this.flow.overlay = 'session';
  }
  adjustSet(field, by) {
    const w = this.flow.workoutState;
    if (w.status === 'active' && ['reps', 'weight'].includes(field)) {
      w[field] = Math.max(field === 'reps' ? 1 : 0, w[field] + by);
    }
  }
  logSet() {
    const w = this.flow.workoutState;
    if (w.status !== 'active') return;
    w.sets.push({ reps: w.reps, weight: w.weight });
    w.restSeconds = this.draft.workouts.session.showRestTimer ? 60 : 0;
  }
  finishWorkout() {
    const w = this.flow.workoutState;
    if (w.status !== 'active') return;
    w.status = 'finished';
    w.restSeconds = 0;
  }
  askCoach(prompt) { this.flow.coachState.prompt = prompt.trim().slice(0, 240); }

  setView(screen, id, value) {
    const block = page(this.draft, screen)?.blocks?.find(item => item.id === id);
    const key = screen + ':' + id;
    if (block?.type === 'report' && ranges.includes(value)) this.flow.reportRangeOverrides[key] = value;
    else if ((block?.type === 'workout' || screen === 'calendar') && views.includes(value)) this.flow.calendarViewOverrides[key] = value;
    else return false;
    return true;
  }
  useView(screen, id) {
    const key = screen + ':' + id, { reportRangeOverrides, calendarViewOverrides } = this.flow;
    const block = page(this.draft, screen)?.blocks?.find(item => item.id === id);
    if (screen === 'calendar' && calendarViewOverrides[key]) {
      // Calendar is an action, so a layout with no visible workouts needs a Home card to store its view.
      const ok = this.#edit(config => {
        let card = config.home.blocks.find(item => item.type === 'workout' && item.hidden);
        if (!card) {
          card = createBlock('workout', this.#nextBlockId('home', 'workout'));
          config.home.blocks.push(card);
        }
        card.hidden = false;
        card.settings.viewMode = calendarViewOverrides[key];
      });
      if (ok) delete calendarViewOverrides[key];
      return ok;
    }
    const report = block?.type === 'report';
    const overrides = report ? reportRangeOverrides : calendarViewOverrides;
    if (!overrides[key] || block?.hidden) return false;
    const ok = this.updateSettings(screen, id, report ? { range: overrides[key] } : { viewMode: overrides[key] });
    if (ok) delete overrides[key];
    return ok;
  }

  tour(step) {
    const flow = this.flow;
    if (step === 1 && !flow.tourStep) this.setMode('try_flow');
    flow.tourStep = step >= 1 && step <= 4 ? step : null;
    flow.tourMessage = '';
    flow.overlay = null;
    if (!flow.tourStep) return;
    let dest = ['home', 'workouts', 'reports', 'coach'][step - 1];
    if (step === 3 && !this.hasTab(dest) && this.hasTab('calendar')) dest = 'calendar';
    if (step === 3 && dest === 'reports' && this.hasTab(dest) && !this.draft.reports.blocks.some(b => b.type === 'report' && !b.hidden)) {
      if (this.hasTab('calendar')) dest = 'calendar';
      else if (this.draft.home.blocks.some(b => ['workout', 'report'].includes(b.type) && !b.hidden)) dest = 'home';
      else flow.tourMessage = 'No view switcher on these screens. Add a report or workout block to try it.';
    }
    if (!this.navigate(dest)) {
      flow.tourMessage = destinations[dest].label + ' is missing from your tabs. Skip this step or add it in Tabs.';
    } else if (step === 2) this.startWorkout();
  }
}
