import { StudioModel, createFlow, page, ruleFor, targets } from './model.mjs';
import { renderPreview, pieceName } from './preview.mjs';
import { renderHeader, renderPanel, renderToolbar, mobileControls, footer } from './controls.mjs';
import { createCustomizationSync } from '../customization.mjs';
import { createReportDataAdapter } from '../training/pieces.mjs';
import { loadNumbers } from './numbers.mjs';
import { createStudioSync, draftStorage } from './sync.mjs';
export { createStudioSync };

const boundExits = new WeakSet();

function installRoot(element, base, filename) {
  const root = element.attachShadow({ mode: 'open' });
  for (const file of ['tokens.css', 'app-look.css', filename]) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL(file, new URL(String(base).replace(/\/?$/, '/'), document.baseURI)).href;
    root.append(css);
  }
  return root;
}

function updateField(model, ui, input) {
  const { field } = input.dataset;
  const { screen, id } = ui.target;
  const { draft, flow } = model;
  let value = input.type === 'checkbox' ? input.checked : input.value;
  if (field === 'scenario') {
    model.flow = { ...createFlow(draft, flow.surface, value), currentScreen: flow.currentScreen, mode: flow.mode,
      overlay: flow.overlay === 'session' ? null : flow.overlay };
    return;
  }
  if (field === 'layout') { ui.layout = value; return; }
  if (field.startsWith('new-')) { ui.newPage[field.slice(4)] = value; return; }
  if (field === 'selected') { ui.target.id = value; return; }
  if (field.startsWith('page-')) {
    const key = input.closest('[data-screen]').dataset.screen;
    const patch = field === 'page-title' ? { title: value.trim() } : { icon: value };
    if (!model.updateScreen(key, patch) && page(draft, key).title !== value.trim())
      ui.warning = 'Choose a unique page name with 1–20 characters.';
    return;
  }
  if (['destination', 'label', 'icon'].includes(field)) {
    const index = Number(input.closest('[data-index]').dataset.index);
    if (!model.updateTab(index, { [field]: value || null }) && draft.navigation.items[index][field] !== (value || null))
      ui.warning = 'Use a different tab name, up to 10 characters.';
    return;
  }
  if (ui.step === 0) {
    if (field.includes('-')) {
      if (!/^#[0-9a-f]{6}$/i.test(value)) return input.reportValidity();
      model.updateTheme({ colors: { [field.split('-')[1]]: value.toLowerCase() } });
    } else model.updateTheme({ [field]: value });
    return;
  }
  if (['showRestTimer', 'showCues'].includes(field)) return model.updateSession({ [field]: value });
  if (['count', 'maxReports', 'listDays'].includes(field)) value = Number(value);
  if (['quickChips', 'items', 'reportTypes'].includes(field)) {
    const settings = screen === 'coach' ? draft.coach : page(draft, screen).blocks.find(b => b.id === id).settings;
    const list = settings[field];
    value = input.checked ? [...list, input.value] : list.filter(item => item !== input.value);
  }
  if (screen === 'coach') model.updateCoach({ [field]: value });
  else {
    const patch = { [field]: value };
    if (field === 'reportTypes') {
      const settings = page(draft, screen).blocks.find(b => b.id === id).settings;
      patch.maxReports = Math.min(settings.maxReports, value.length);
      if (value.includes('movement_balance')) patch.range = 'weekly';
    }
    if (!model.updateSettings(screen, id, patch)) ui.warning = 'Balance uses weekly numbers.';
  }
}

function previewAction(model, action, value, screen, id, root) {
  const { flow } = model;
  switch (action) {
    case 'tab': model.navigate(value); break;
    case 'open':
      if (value === 'coach') flow.coachState.input = model.draft.coach.inputDefault;
      flow.overlay = value;
      break;
    case 'back': model.back(); break;
    case 'start': model.startWorkout(); break;
    case 'adjust': {
      const [field, amount] = value.split(':');
      model.adjustSet(field, Number(amount));
      break;
    }
    case 'log': model.logSet(); return 'Set logged in preview.';
    case 'finish': model.finishWorkout(); return 'Sample workout complete.';
    case 'skip-rest': flow.workoutState.restSeconds = 0; break;
    case 'view': model.setView(screen, id, value); break;
    case 'use': return model.useView(screen, id) ? 'View added to your draft.' : 'Choose a different view first.';
    case 'ask': model.askCoach(value || root.querySelector('[data-prompt]')?.value || 'Can we do a shorter session?'); break;
    case 'input': flow.coachState.input = value; break;
    case 'retry-sample': flow.sample = 'typical'; break;
  }
}

function focusKey(element) {
  if (!element) return '';
  const { act, val, field } = element.dataset;
  return [element.closest('[data-screen]')?.dataset.screen, element.closest('[data-id]')?.dataset.id, act, val, field, element.type === 'checkbox' ? element.value : ''].join('|');
}

export async function mountStudio(container, context = {}) {
  const { api = context.transport, transport = api, savedEnvelope, customization, onSaved, signal: parent, preferences,
    me, reportData, navigate, stylesBaseUrl = new URL('../styles/', import.meta.url) } = context;
  const customizationSync = context.customizationSync ?? (api?.generation && createCustomizationSync(api));
  const storage = draftStorage(me?.accountId ?? context.account?.accountId);
  const controller = new AbortController(), { signal } = controller;
  const host = document.createElement('div');
  host.setAttribute('data-studio', '');
  const root = installRoot(host, stylesBaseUrl, 'studio.css');
  container.replaceChildren(host);
  const destroy = () => { controller.abort(); host.remove(); };
  if (parent?.aborted) { destroy(); return; }
  parent?.addEventListener('abort', destroy, { once: true, signal });
  const live = document.createElement('div');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.textContent = 'Loading your layout…';
  root.append(live);
  let model;
  try {
    const envelope = savedEnvelope ?? customization ?? customizationSync?.current ??
      await (customizationSync ? customizationSync.load({ signal }) : transport.getUiCustomization
        ? transport.getUiCustomization() : transport.get('/v1/me/ui-customization', { signal }));
    if (signal.aborted) return;
    model = new StudioModel(envelope, preferences?.appMode);
    if (customizationSync && customizationSync.serverSupportsV2 !== !!model.draft.screens)
      throw new Error('Incompatible layout');
  } catch {
    if (!signal.aborted) {
      live.textContent = 'Couldn’t load your layout. ';
      const retry = document.createElement('button');
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => {
        destroy();
        void mountStudio(container, context);
      }, { once: true });
      live.append(retry);
    }
    return { destroy };
  }
  live.className = 'sr';
  live.textContent = '';
  const exit = document.querySelector('#exit');
  const ui = { canSignOut: !!exit, step: 0, inspect: false, panel: null, layout: 'form_default', target: { screen: 'home' }, actual: false };
  const sync = createStudioSync(model, { transport, onSaved, onChange: render, signal, customizationSync, preferences, storage });
  const chrome = document.createElement('div');
  chrome.className = 'studio';
  chrome.setAttribute('data-form-theme', 'daylight');
  chrome.innerHTML = `<header></header><div class="panes">
    <section class="stage" aria-label="Live preview">
      <div class="tools"></div><div class="viewport"><div class="preview"></div>
      <button class="expand-tap" data-act="size" aria-label="Expand preview"></button></div>
    </section><div class="mobile-tools"></div><aside class="inspector" aria-label="Customize Form"></aside></div>
    <footer></footer>`;
  root.append(chrome);
  const find = selector => chrome.querySelector(selector);
  const inspector = find('.inspector'), viewport = find('.viewport');
  const preview = installRoot(find('.preview'), stylesBaseUrl, 'studio-preview.css');
  const canvas = document.createElement('div');
  preview.append(canvas);

  function scale() {
    const web = model.flow.surface === 'web';
    const width = web ? 1120 : 402, height = web ? 760 : 874;
    const factor = ui.actual ? 1 : Math.min(1, viewport.clientWidth / width, viewport.clientHeight / height) || 1;
    find('.preview').inert = !ui.actual && !!globalThis.matchMedia?.('(max-width: 52rem)').matches;
    // The device is scaled, but its editing controls still need full-size hit areas.
    const hit = find('.preview').inert ? 44 : Math.ceil(44 / factor);
    canvas.style.setProperty?.('--hit', hit + 'px');
    canvas.style.transform = `scale(${factor})`;
    Object.assign(find('.preview').style, { width: width * factor + 'px', height: height * factor + 'px' });
  }
  const observer = new ResizeObserver(scale);
  observer.observe(viewport);
  let lastScreen, timer;
  function tick() {
    const workout = model.flow.workoutState;
    if (workout.restSeconds > 0) workout.restSeconds--;
    const counter = preview.querySelector('[data-rest]');
    if (counter) counter.textContent = workout.restSeconds;
    if (!workout.restSeconds) {
      clearInterval(timer);
      timer = null;
      if (counter) render('Rest complete.');
    }
  }
  signal.addEventListener('abort', () => { observer.disconnect(); clearInterval(timer); }, { once: true });

  function render(message, keepInspector = false) {
    if (signal.aborted) return;
    cancelDrag();
    const { flow, draft } = model;
    const { screen, id } = ui.target;
    sync.persist();
    if (!targets(draft)[screen] || !targets(draft)[flow.currentScreen]) selectScreen('home');
    if (ui.inspect && !page(draft, screen)?.blocks?.some(block => block.id === id)) ui.inspect = false;
    const current = flow.overlay ?? flow.currentScreen;
    const top = current === lastScreen ? preview.querySelector('.stack')?.scrollTop : 0;
    const focusRoot = preview.activeElement ? preview : root;
    const active = focusRoot.activeElement, key = focusKey(active);
    const inspectorScroll = inspector.scrollTop;
    chrome.inert = model.resetting;
    chrome.className = 'studio' + (ui.actual ? ' expanded' : '');
    find('header').innerHTML = renderHeader(model, sync, ui);
    find('.tools').innerHTML = renderToolbar(model, ui);
    find('.mobile-tools').innerHTML = mobileControls(model, ui);
    find('footer').innerHTML = footer(ui);
    if (!keepInspector) inspector.innerHTML = renderPanel(model, ui);
    inspector.scrollTop = inspectorScroll;
    canvas.innerHTML = renderPreview({ config: draft, flow, selectedTarget: ui.inspect ? ui.target : null, detail: model.detail, name: me?.profile?.name });
    context.applyLook?.(canvas.querySelector('.device'), draft.theme, draft.appearance, model.detail);
    scale();
    const stack = preview.querySelector('.stack');
    if (top) stack.scrollTop = top;
    if (flow.workoutState.restSeconds > 0 && !timer) timer = setInterval(tick, 1000);
    if (key && !active.isConnected) {
      const next = [...focusRoot.querySelectorAll('button,input,select')].find(el => focusKey(el) === key);
      if (next) next.focus({ preventScroll: true });
      else if (current !== lastScreen && focusRoot === preview) stack.focus({ preventScroll: true });
    }
    lastScreen = current;
    if (message) live.textContent = message;
  }

  function selectScreen(screen, id) {
    if (screen === 'navigation') { ui.step = 1; return; }
    ui.target = { screen, id };
    ui.step = screen === 'history' ? 1 : 2;
    ui.inspect = !!id;
    model.setMode('edit');
    if (screen === 'plans') model.flow.overlay = screen;
    else model.flow.currentScreen = screen;
    inspector.scrollTop = 0;
  }

  function step(next) {
    if (next === 3) {
      ui.editStep = ui.step;
      model.setMode('try_flow');
    } else {
      selectScreen(ui.target.screen === 'history' && next === 2 ? 'home' : ui.target.screen);
    }
    ui.step = next;
    inspector.scrollTop = 0;
    find('.panes').scrollTop = 0;
  }

  const data = reportData ?? (api?.get && createReportDataAdapter(api, { signal, zone: preferences?.zone }));
  let request = 0;
  async function numbers(source) {
    const ticket = ++request, { flow } = model;
    ui.empty = false;
    flow.numbers = null;
    if (flow.overlay === 'session') flow.overlay = null;
    flow.workoutState = createFlow(model.draft).workoutState;
    flow.sample = source === 'typical' ? 'typical' : 'loading';
    render();
    if (source === 'typical') return;
    try {
      const result = await loadNumbers(data, preferences);
      if (signal.aborted || ticket !== request) return;
      ui.empty = !result;
      flow.numbers = result;
      flow.sample = result ? 'real' : 'typical';
    } catch {
      if (signal.aborted || ticket !== request) return;
      flow.sample = 'error';
    }
    render();
  }

  function position(screen, index) {
    const blocks = page(model.draft, screen).blocks;
    return `${pieceName(blocks[index])}, ${index + 1} of ${blocks.length}`;
  }

  function addMetric(metric, index) {
    const { screen } = ui.target;
    const key = model.addMetric(screen, metric, index);
    if (!key) return 'This page is full.';
    selectScreen(screen, key);
    return position(screen, index ?? page(model.draft, screen).blocks.length - 1);
  }

  function leave() {
    return !model.dirty || window.confirm('Leave Studio with unsaved changes?');
  }
  if (typeof window !== 'undefined') {
    // The workspace header survives route changes. A later explicit sign-out
    // must clear the current account's draft even after leaving Studio.
    if (exit && context.session && !boundExits.has(exit)) {
      const { session } = context;
      boundExits.add(exit);
      exit.addEventListener('click', () => {
        try { draftStorage(session.account?.accountId)?.clear(); } catch { /* Storage can be disabled. */ }
      }, { capture: true });
    }
    window.addEventListener('beforeunload', event => {
      if (model.dirty) { event.preventDefault(); event.returnValue = true; }
    }, { signal });
    window.addEventListener('popstate', event => {
      if (leave()) return;
      event.stopImmediatePropagation();
      history.pushState(null, '', '/studio/');
    }, { capture: true, signal });
    document.addEventListener('click', event => {
      if (event.target.closest('#exit')) {
        if (model.dirty && !window.confirm('Sign out and discard your unsaved changes?')) {
          event.preventDefault();
          event.stopImmediatePropagation();
        } else if (!boundExits.has(exit)) {
          try { storage?.clear(); } catch { live.textContent = 'Couldn’t clear the draft on this device.'; }
        }
      } else if (event.target.closest('a[href]') && !event.metaKey && !event.ctrlKey && !leave()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { signal, capture: true });
  }
  function click(event) {
    const target = event.target.closest('[data-act]');
    if (!target || target.disabled || model.resetting) return;
    const { act, val } = target.dataset, { flow } = model;
    const item = target.closest('[data-id]')?.dataset;
    const index = Number(item?.index), id = item?.id;
    const screen = item?.owner ?? flow.overlay ?? flow.currentScreen;
    let message;
    ui.warning = '';
    switch (act) {
      case 'sign-out': exit.click(); return;
      case 'exit':
        if (leave()) navigate ? navigate('/app/') : location.assign('/app/');
        return;
      case 'numbers': void numbers(val); return;
      case 'step': step(Number(val)); break;
      case 'screen': selectScreen(val); break;
      case 'pieces': case 'library': selectScreen(ui.target.screen); break;
      case 'tab':
        if (flow.mode === 'try_flow') model.navigate(val);
        else if (ruleFor(model.draft, val) || ['coach', 'history'].includes(val)) selectScreen(val);
        else { step(3); model.navigate(val); }
        break;
      case 'inspect-coach': selectScreen('coach'); break;
      case 'inspect': selectScreen(ui.target.screen, val); break;
      case 'select': selectScreen(screen, id); break;
      case 'experience': case 'figure': case 'lettering': model.setLook(act, val); break;
      case 'detail': model.setDetail(val); break;
      case 'new-page':
        ui.newPage = ui.newPage ? null : { title: '', icon: 'star', starter: 'blank' };
        break;
      case 'create-page': {
        const { title, icon, starter } = ui.newPage;
        const key = model.addScreen(title, icon, starter);
        if (!key) { ui.warning = 'Choose a page name with 1–20 characters.'; break; }
        ui.newPage = null;
        selectScreen(key);
        break;
      }
      case 'page-move': case 'delete-page': {
        const key = target.closest('[data-screen]').dataset.screen;
        const from = model.draft.screens.indexOf(page(model.draft, key));
        if (act === 'page-move') model.moveScreen(from, from + Number(val));
        else if (window.confirm('Delete this page and its tab?')) {
          model.deleteScreen(key);
          if (key === ui.target.screen) { selectScreen('home'); ui.step = 1; }
        }
        break;
      }
      case 'shape': model.updateSettings(ui.target.screen, ui.target.id, { viewMode: val }); break;
      case 'metric': message = addMetric(val); break;
      case 'add': {
        const key = model.addBlock(ui.target.screen, val);
        if (key) selectScreen(ui.target.screen, key);
        message = key ? 'Piece added.' : 'This page is full.';
        break;
      }
      case 'move':
        if (model.moveBlock(screen, id, index + Number(val))) message = position(screen, index + Number(val));
        break;
      case 'hide': model.setHidden(screen, id, !page(model.draft, screen).blocks[index].hidden); break;
      case 'remove': model.removeBlock(screen, id); selectScreen(screen); break;
      case 'tab-move': model.moveTab(index, index + Number(val)); break;
      case 'tab-remove': model.removeTab(index); break;
      case 'add-tab': if (!model.addTab(val)) ui.warning = 'Choose a different name for the matching tab first.'; break;
      case 'theme': model.applyTheme(val); break;
      case 'clear-color': model.updateTheme({ colors: { [val]: null } }); break;
      case 'fix': model.fixContrast(); break;
      case 'undo': model.undo(); break;
      case 'redo': model.redo(); break;
      case 'revert': if (!model.revertChange(val)) message = 'Keep required tabs and blocks. Revert related changes first.'; break;
      case 'layout': model.applyLayout(ui.layout, val === 'both'); ui.panel = null; selectScreen('home'); break;
      case 'changes': ui.panel = ui.panel === act ? null : act; break;
      case 'close': ui.panel = null; break;
      case 'reset':
        if (window.confirm('Reset your account layout and theme to Form defaults? This replaces your unsaved changes.')) void sync.reset();
        return;
      case 'save': void sync.save(); return;
      case 'retry': void sync.retry(); return;
      case 'load': case 'combine': sync.resolve(act === 'combine'); return;
      case 'surface': flow.surface = val; break;
      case 'size':
        ui.actual = !ui.actual;
        find('.panes').scrollTop = 0;
        break;
      case 'mode':
        step(val === 'edit' ? ui.editStep ?? 2 : 3);
        break;
      case 'tour': model.tour(Number(val)); message = flow.tourMessage || (flow.tourStep ? 'Step ' + val : 'Tour ended.'); break;
      case 'grip': return;
      default: message = previewAction(model, act, val, screen, id, preview);
    }
    if (message && act === 'revert') ui.warning = message;
    render(message);
    if (['add', 'metric', 'inspect', 'move'].includes(act))
      preview.querySelector('.selected')?.scrollIntoView?.({ block: 'nearest' });
    if (['select', 'inspect', 'library', 'create-page', 'metric', 'add', 'pieces'].includes(act))
      inspector.scrollIntoView?.({ block: 'start' });
    if (['select', 'inspect', 'metric', 'add', 'create-page'].includes(act))
      inspector.querySelector('[data-act="pieces"],[data-field="screen"]')?.focus?.({ preventScroll: true });
    if (act === 'screen') inspector.scrollIntoView?.({ block: 'start' });
    if (act === 'new-page' && ui.newPage) inspector.querySelector('[data-field="new-title"]').focus();
    if (act === 'changes' && ui.panel) find('.popover').querySelector('select,button').focus();
    if (act === 'close') find('[data-act="changes"]').focus();
  }
  for (const scope of [root, preview]) scope.addEventListener('click', click, { signal });
  root.addEventListener('change', event => {
    if (model.resetting) return;
    const input = event.target;
    const field = input.dataset.field;
    if (!field) return;
    if (field === 'new-title') { ui.newPage.title = input.value; return; }
    if (['label', 'page-title'].includes(field)) {
      const { screen } = input.closest('[data-screen]')?.dataset ?? {};
      updateField(model, ui, input);
      input.value = screen ? page(model.draft, screen).title :
        model.draft.navigation.items[Number(input.closest('[data-index]').dataset.index)].label ?? '';
      render(null, true);
      return;
    }
    ui.warning = '';
    let message;
    if (field === 'screen') selectScreen(input.value);
    else if (field === 'transfer') {
      const key = model.transfer(ui.target.screen, ui.target.id, input.value);
      if (key) {
        selectScreen(input.value, key);
        message = position(input.value, page(model.draft, input.value).blocks.length - 1);
      } else ui.warning = 'Choose a page with room for this piece.';
    } else updateField(model, ui, input);
    render(message);
  }, { signal });
  root.addEventListener('input', event => {
    if (model.resetting) return;
    const input = event.target;
    if (input.dataset.field === 'new-title') { ui.newPage.title = input.value; return; }
    if (['label', 'page-title'].includes(input.dataset.field) || input.type === 'color') {
      ui.warning = '';
      updateField(model, ui, input);
      render(null, true);
    }
  }, { signal });

  function owner(handle) {
    if (!handle.isConnected || model.resetting) return;
    const item = handle.closest('[data-index]')?.dataset;
    if (!item?.id) return;
    const scope = handle.getRootNode(), { flow, draft } = model;
    const screen = flow.overlay ?? flow.currentScreen;
    if (scope === preview && flow.mode === 'edit' && page(draft, screen)?.blocks?.[item.index]?.id === item.id)
      return { domain: 'block', screen };
    if (scope === root && ui.step === 1 && draft.navigation.items[item.index]?.destination === item.id)
      return { domain: 'tab', screen: 'navigation' };
  }
  function reorder({ domain, screen, origin }, index) {
    const { id, index: from } = origin.dataset;
    if (domain === 'block') {
      model.moveBlock(screen, id, index);
      selectScreen(screen, id);
    } else if (domain === 'tab') model.moveTab(Number(from), index);
    render(domain === 'block' ? position(screen, index) : 'Tab ' + (index + 1) + ' of ' + model.draft.navigation.items.length);
  }
  let metric;
  root.addEventListener('dragstart', event => {
    const button = event.target.closest('[data-act="metric"]');
    if (!button || button.disabled) return;
    metric = button.dataset.val;
    event.dataTransfer.setData('text/plain', metric);
  }, { signal });
  root.addEventListener('dragend', () => { metric = null; }, { signal });
  preview.addEventListener('dragover', event => { if (metric) event.preventDefault(); }, { signal });
  preview.addEventListener('drop', event => {
    if (!metric) return;
    event.preventDefault();
    const row = event.target.closest('[data-index]');
    render(addMetric(metric, row ? Number(row.dataset.index) : undefined));
    metric = null;
  }, { signal });
  const cancelDrag = installDrag([root, preview], owner, reorder, live, signal);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || !host.isConnected) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 's') { event.preventDefault(); void sync.save(); }
      if (key === 'z' && !event.composedPath()[0].matches?.('[data-prompt]')) {
        event.preventDefault();
        if (event.shiftKey) model.redo(); else model.undo();
        render();
      }
    } else if (event.key === 'Escape') {
      if (cancelDrag()) { event.preventDefault(); return; }
      if (ui.panel) { const panel = ui.panel; ui.panel = null; render(); find(`[data-act="${panel}"]`).focus(); }
      else if (model.flow.mode === 'try_flow') {
        if (model.flow.tourStep) model.tour(null); else model.back();
        render();
      }
    } else if (event.key === 'Enter' && event.composedPath()[0].matches?.('[data-prompt]')) {
      preview.querySelector('[data-act="ask"][data-val=""]').click();
    }
  }, { signal });
  if (data) void numbers('real'); else render();
  if (sync.restored) live.textContent = 'Restored your unsaved changes.';
  return { model, sync, destroy };
}

// A distinct registered view opts out of the shell's legacy v1 projection.
export function mountStudioView(container, context) {
  return mountStudio(container, context);
}

function installDrag(scopes, owner, reorder, live, signal) {
  let drag;
  const row = el => el.closest('[data-index]');
  function clear() {
    if (!drag) return;
    drag.handle.removeAttribute('aria-pressed');
    drag.destination?.removeAttribute('data-drop');
    drag = null;
    live.textContent = 'Move canceled.';
    return true;
  }
  function valid() {
    if (!drag) return false;
    const { handle, origin, destination, domain, screen } = drag;
    const current = owner(handle);
    if (current?.domain === domain && current.screen === screen && row(handle) === origin &&
        destination.isConnected && destination.parentElement === origin.parentElement) return true;
    clear();
    return false;
  }
  function pick(handle) {
    clear();
    const source = owner(handle);
    if (!source) return;
    const origin = row(handle);
    drag = { ...source, handle, origin, list: [...origin.parentElement.querySelectorAll('[data-index]')], destination: origin };
    handle.setAttribute('aria-pressed', 'true');
    live.textContent = 'Picked up. Use arrow keys to move, Space to drop or Escape to cancel.';
  }
  function mark(destination) {
    if (!valid() || !drag.list.includes(destination) || !destination.isConnected ||
        destination.parentElement !== drag.origin.parentElement) return;
    drag.destination.removeAttribute('data-drop');
    drag.destination = destination;
    destination.setAttribute('data-drop', '');
    live.textContent = 'Position ' + (Number(destination.dataset.index) + 1);
  }
  function drop() {
    if (!valid()) return;
    const source = drag;
    clear();
    reorder(source, Number(source.destination.dataset.index));
  }
  function keydown(event) {
    const handle = event.target.closest('[data-act="grip"]');
    if (!handle || ![' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
    if (drag && drag.handle !== handle) clear();
    if (!drag && event.key !== ' ') return;
    event.preventDefault();
    if (event.key === ' ') { if (drag) drop(); else pick(handle); }
    else mark(drag.list[Number(drag.destination.dataset.index) + (event.key === 'ArrowDown' ? 1 : -1)]);
  }
  for (const scope of scopes) {
    scope.addEventListener('keydown', keydown, { signal });
    scope.addEventListener('dragstart', event => {
      const handle = event.target.closest('[data-act="grip"]');
      if (handle) { pick(handle); event.dataTransfer.setData('text/plain', handle.dataset.val); }
    }, { signal });
    scope.addEventListener('dragover', event => {
      const destination = row(event.target);
      if (drag?.list.includes(destination)) { event.preventDefault(); mark(destination); }
    }, { signal });
    scope.addEventListener('drop', event => {
      if (drag && row(event.target) === drag.destination) { event.preventDefault(); drop(); }
    }, { signal });
    scope.addEventListener('dragend', clear, { signal });
  }
  signal.addEventListener('abort', clear, { once: true });
  return clear;
}
