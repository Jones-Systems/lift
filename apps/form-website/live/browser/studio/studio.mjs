import { StudioModel, createFlow, mergeConflictingConfigs } from './model.mjs';
import { renderPreview } from './preview.mjs';
import { renderHeader, renderInspector, renderRail, renderToolbar } from './controls.mjs';
import { screenRules } from './schema.mjs';
import { webLooks } from './theme.mjs';
import { wash } from '../motion/motion.mjs';

const endpoint = '/v1/me/ui-customization';

// WEB-1 also supplies its same-origin transport directly when mounting registered views.
function bindTransport(transport) {
  return {
    get: () => transport.getUiCustomization ? transport.getUiCustomization() : transport.get(endpoint),
    save: (body, options) => transport.putUiCustomization ? transport.putUiCustomization(body, options) :
      transport.put(endpoint, body, options),
    reset: (body, options) => transport.resetUiCustomization ? transport.resetUiCustomization(body, options) :
      transport.post(endpoint + '/reset', body, options),
  };
}

export function createStudioSync(model, { transport, onSaved, onChange = () => {}, signal }) {
  const api = bindTransport(transport);
  let retry, conflict = null, status = 'idle';
  const resetExpired = () => retry?.operation === 'reset' && retry.draftVersion !== model.draftVersion;
  const merge = () => mergeConflictingConfigs(model.saved.config, model.draft, conflict.config);
  function update(next, message) {
    status = next;
    if (!signal?.aborted) onChange(message);
  }
  async function send(operation) {
    if (signal?.aborted || model.resetting || status === 'saving' || conflict) return false;
    if (operation === 'save' && (!model.dirty || model.errors.length)) return false;
    const expectedRevision = model.saved.revision, draft = model.draft;
    const body = operation === 'save' ? { expectedRevision, config: draft } : { expectedRevision };
    const fingerprint = JSON.stringify([operation, body]);
    if (retry?.fingerprint !== fingerprint || resetExpired())
      retry = { operation, fingerprint, draftVersion: model.draftVersion, idempotencyKey: crypto.randomUUID() };
    model.resetting = operation === 'reset';
    let result;
    try {
      try {
        update('saving', model.resetting ? 'Resetting to defaults. Editing is paused.' : 'Syncing changes…');
        result = await api[operation](body, { idempotencyKey: retry.idempotencyKey, signal });
      } finally {
        model.resetting = false;
      }
      if (signal?.aborted) return false;
      if (result.revision !== expectedRevision + 1) throw new Error('Unexpected revision');
      // Only ordinary saves allow further edits while the request is in flight.
      model.acceptSaved(result, operation === 'save' && model.draft !== draft ? model.draft : result.config);
    } catch (error) {
      if (signal?.aborted) return false;
      if (error?.code === 'stale_revision' || (error?.status === 409 && !error.code)) {
        try {
          const latest = await api.get();
          if (signal?.aborted) return false;
          if (latest.revision <= expectedRevision) throw new Error('Expected newer revision');
          conflict = new StudioModel(latest).saved;
          retry = null;
          update('conflict', 'A newer layout is available. Review your changes.');
          return false;
        } catch {
          update('error', 'Could not load the newer layout. Retry to check again.');
          return false;
        }
      }
      update('error', 'Could not sync your changes. Retry when connected.');
      return false;
    }
    retry = null;
    update('saved', 'Saved to your account · rev ' + result.revision);
    onSaved?.(result);
    return true;
  }
  return {
    get status() { return resetExpired() ? 'idle' : status; },
    get conflict() { return conflict; }, get merge() { return conflict && merge(); },
    save: () => send('save'), reset: () => send('reset'),
    retry: () => retry && !resetExpired() ? send(retry.operation) : false,
    resolve(combine) {
      if (!conflict) return;
      const latest = conflict;
      model.acceptSaved(latest, combine ? merge().config : latest.config);
      conflict = null;
      update('idle', combine ? 'Combined changes. Review and save the draft.' : 'Loaded saved layout.');
      onSaved?.(latest);
    },
  };
}

function installRoot(element, base, filename) {
  const root = element.attachShadow({ mode: 'open' });
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL(filename, new URL(String(base).replace(/\/?$/, '/'), document.baseURI)).href;
  root.append(css);
  return root;
}

function updateField(model, ui, input) {
  const { field } = input.dataset;
  const { screen, id } = ui.target;
  const { flow, draft } = model;
  let value = input.type === 'checkbox' ? input.checked : input.value;
  if (field === 'layout') { ui.layout = value; return; }
  if (field === 'sample') {
    model.flow = { ...createFlow(draft, flow.surface, value), currentScreen: flow.currentScreen,
      mode: flow.mode, overlay: flow.overlay === 'plans' ? 'plans' : null };
    return;
  }
  if (field === 'selected') { ui.target.id = value; return; }
  if (screen === 'navigation') {
    model.updateTab(Number(input.closest('[data-index]').dataset.index), { [field]: value || null });
    return;
  }
  if (screen === 'theme') {
    if (field.includes('-')) {
      if (!/^#[0-9a-f]{6}$/i.test(value)) return input.reportValidity();
      model.updateTheme({ colors: { [field.split('-')[1]]: value.toLowerCase() } });
    } else model.updateTheme({ [field]: value });
    return;
  }
  if (['showRestTimer', 'showCues'].includes(field)) return model.updateSession({ [field]: value });
  if (['count', 'maxReports', 'listDays'].includes(field)) value = Number(value);
  if (['quickChips', 'items', 'reportTypes'].includes(field)) {
    const settings = screen === 'coach' ? draft.coach : draft[screen].blocks.find(b => b.id === id).settings;
    const list = settings[field];
    value = input.checked ? [...list, input.value] : list.filter(item => item !== input.value);
  }
  if (screen === 'coach') model.updateCoach({ [field]: value });
  else model.updateSettings(screen, id, { [field]: value });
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
  return [element.closest('[data-id]')?.dataset.id, act, val, field, element.type === 'checkbox' ? element.value : ''].join('|');
}

export async function mountStudio(container, { transport, savedEnvelope, customization, onSaved, signal: parent,
  stylesBaseUrl = new URL('../styles/', import.meta.url) } = {}) {
  const controller = new AbortController(), { signal } = controller;
  const host = document.createElement('div');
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
    const envelope = savedEnvelope ?? customization ?? await bindTransport(transport).get();
    if (signal.aborted) return;
    model = new StudioModel(envelope);
  } catch {
    if (!signal.aborted) {
      live.textContent = 'Couldn’t load your layout. ';
      const retry = document.createElement('button');
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => {
        destroy();
        void mountStudio(container, { transport, onSaved, stylesBaseUrl, signal: parent });
      }, { once: true });
      live.append(retry);
    }
    return { destroy };
  }
  live.className = 'sr';
  live.textContent = '';
  const ui = { panel: null, layout: 'form_default', target: { screen: 'home' }, actual: false };
  const sync = createStudioSync(model, { transport, onSaved, onChange: render, signal });
  const chrome = document.createElement('div');
  chrome.className = 'studio';
  chrome.innerHTML = `<header></header><div class="panes">
    <aside class="rail"></aside><section class="stage" aria-label="Live preview">
    <div class="tools"></div><div class="viewport"><div class="preview"></div></div>
    <small>Sample data · Workouts and prompts stay in this preview</small></section>
    <aside class="inspector" aria-label="Inspector"></aside></div>`;
  root.append(chrome);
  const find = selector => chrome.querySelector(selector);
  const inspector = find('.inspector'), rail = find('.rail'), viewport = find('.viewport');
  const preview = installRoot(find('.preview'), stylesBaseUrl, 'studio-preview.css');
  const canvas = document.createElement('div');
  preview.append(canvas);

  function scale() {
    const web = model.flow.surface === 'web';
    const factor = ui.actual ? 1 : Math.min(1, viewport.clientWidth / (web ? 1120 : 402),
      viewport.clientHeight / (web ? 760 : 874));
    canvas.style.zoom = String(factor || 1);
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
    if (screenRules[screen] && !draft[screen].blocks.some(block => block.id === id)) ui.target.id = draft[screen].blocks[0].id;
    const current = flow.overlay ?? flow.currentScreen;
    const top = current === lastScreen ? preview.querySelector('.stack')?.scrollTop : 0;
    const focusRoot = preview.activeElement ? preview : root;
    const active = focusRoot.activeElement, key = focusKey(active);
    const inspectorScroll = inspector.scrollTop, railScroll = rail.scrollTop;
    const expanded = !!inspector.querySelector('details[open]');
    chrome.inert = model.resetting;
    find('header').innerHTML = renderHeader(model, sync, ui);
    find('.tools').innerHTML = renderToolbar(model, ui);
    rail.innerHTML = renderRail(model, ui.target);
    if (!keepInspector) inspector.innerHTML = renderInspector(model, ui.target);
    if (expanded && inspector.querySelector('details')) inspector.querySelector('details').open = true;
    inspector.scrollTop = inspectorScroll;
    rail.scrollTop = railScroll;
    canvas.innerHTML = renderPreview({ config: draft, flow, selectedTarget: ui.target });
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
    ui.target = { screen, id };
    model.setMode('edit');
    if (screen === 'plans') model.flow.overlay = screen;
    else if (screenRules[screen] || screen === 'coach') model.flow.currentScreen = screen;
    inspector.scrollTop = 0;
  }
  function focusLibrary() {
    const library = rail.querySelector('.library');
    if (!library) return;
    library.open = true;
    (library.querySelector('button:enabled') ?? library.querySelector('summary')).focus();
  }
  function click(event) {
    const target = event.target.closest('[data-act]');
    if (!target || target.disabled || model.resetting) return;
    const { act, val } = target.dataset, { flow } = model;
    const item = target.closest('[data-id]')?.dataset;
    const index = Number(item?.index), id = item?.id;
    const screen = item?.owner ?? flow.overlay ?? flow.currentScreen;
    let message;
    switch (act) {
      case 'screen': selectScreen(val); break;
      case 'tab':
        if (flow.mode === 'try_flow') model.navigate(val);
        else selectScreen(screenRules[val] || val === 'coach' ? val : 'navigation');
        break;
      case 'inspect-coach': selectScreen('coach'); break;
      case 'select': selectScreen(screen, id); break;
      case 'library': selectScreen(screen); render(); focusLibrary(); return;
      case 'add': {
        const key = model.addBlock(ui.target.screen, val);
        if (key) selectScreen(ui.target.screen, key);
        message = 'Block added.';
        break;
      }
      case 'move': model.moveBlock(screen, id, index + Number(val)); selectScreen(screen, id); break;
      case 'hide': model.setHidden(screen, id, !model.draft[screen].blocks[index].hidden); break;
      case 'remove': model.removeBlock(screen, id); break;
      case 'tab-move': model.moveTab(index, index + Number(val)); break;
      case 'tab-remove': model.removeTab(index); break;
      case 'add-tab': model.addTab(val); break;
      case 'theme': {
        // The new light crosses the page from the theme that was pressed.
        const { left, top, width, height } = target.getBoundingClientRect();
        wash(() => { model.applyTheme(val); render(); }, { x: left + width / 2, y: top + height / 2, to: webLooks[val] ?? val });
        return;
      }
      case 'clear-color': model.updateTheme({ colors: { [val]: null } }); break;
      case 'fix': model.fixContrast(); break;
      case 'undo': model.undo(); break;
      case 'redo': model.redo(); break;
      case 'revert': if (!model.revertChange(val)) message = 'Keep required tabs and blocks. Revert related changes first.'; break;
      case 'layout': model.applyLayout(ui.layout, val === 'both'); ui.panel = null; selectScreen('home'); break;
      case 'layouts': case 'changes': ui.panel = ui.panel === act ? null : act; break;
      case 'close': ui.panel = null; break;
      case 'reset':
        if (window.confirm('Reset your account layout and theme to Form defaults? This replaces your unsaved changes.')) void sync.reset();
        return;
      case 'save': void sync.save(); return;
      case 'retry': void sync.retry(); return;
      case 'load': case 'combine': sync.resolve(act === 'combine'); return;
      case 'surface': flow.surface = val; break;
      case 'size': ui.actual = !ui.actual; break;
      case 'mode':
        if (val === 'edit') selectScreen(ui.target.screen, ui.target.id);
        else model.setMode(val);
        break;
      case 'tour': model.tour(Number(val)); message = flow.tourMessage || (flow.tourStep ? 'Step ' + val : 'Tour ended.'); break;
      case 'grip': return;
      default: message = previewAction(model, act, val, screen, id, preview);
    }
    render(message);
    if (['add', 'move'].includes(act)) preview.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
    if (['layouts', 'changes'].includes(act) && ui.panel) find('.popover').querySelector('select,button').focus();
    if (act === 'close') find('[data-act="changes"]').focus();
  }
  for (const scope of [root, preview]) scope.addEventListener('click', click, { signal });
  root.addEventListener('change', event => {
    if (model.resetting) return;
    const input = event.target;
    if (!input.dataset.field || input.dataset.field === 'label') return;
    updateField(model, ui, input);
    render();
  }, { signal });
  root.addEventListener('input', event => {
    if (model.resetting) return;
    const input = event.target;
    if (input.dataset.field === 'label' || input.type === 'color') {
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
    if (scope === preview && flow.mode === 'edit' && draft[screen]?.blocks?.[item.index]?.id === item.id)
      return { domain: 'block', screen };
    if (scope === root && ui.target.screen === 'navigation' && draft.navigation.items[item.index]?.destination === item.id)
      return { domain: 'tab', screen: 'navigation' };
  }
  function reorder({ domain, screen, origin }, index) {
    const { id, index: from } = origin.dataset;
    if (domain === 'block') {
      model.moveBlock(screen, id, index);
      selectScreen(screen, id);
    } else if (domain === 'tab') model.moveTab(Number(from), index);
    render('Moved to position ' + (index + 1));
  }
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
  render();
  return { model, sync, destroy };
}

export const mountStudioView = mountStudio;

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
