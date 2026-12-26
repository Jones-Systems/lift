import { computePlanDiff } from './diff.mjs';
import { createCoachSpeech } from './speech.mjs';

const suggestions = {
  shorter_today: 'Shorten today to 20 min', swap_movement: 'Swap an exercise',
  explain_plan: 'Explain my plan', log_help: 'Help me log',
};
const undoConflict = 'Your plan changed after this, so Undo would overwrite newer edits. Open the plan to change it back.';
const retired = 'Undo would restore a retired exercise. Open the plan and choose an active replacement instead.';
const stale = 'Your plan changed after Coach suggested this. Ask for a new comparison.';
function showDiff(card, plan, proposal, el, names) {
  const name = item => item.exerciseName ?? names.get(item.exerciseId) ?? item.exerciseId;
  const describe = item => [name(item), item.setTarget + ' sets',
    item.repMin + '–' + item.repMax + ' reps', item.targetKg + ' kg'].join(' · ');
  const diff = computePlanDiff(plan, proposal);
  card.append(el('h3', 'Changed'));
  if (diff.minutesDelta) card.append(el('p', plan.minutes + ' → ' + (plan.minutes + diff.minutesDelta) + ' minutes'));
  for (const { before, after, fields } of diff.changed) {
    const tags = [];
    if (fields.includes('setTarget')) tags.push(after.setTarget < before.setTarget ? 'Fewer sets' : 'More sets');
    if (fields.some(key => key.startsWith('rep'))) tags.push('Reps');
    if (fields.includes('targetKg')) tags.push('Load');
    if (fields.includes('exerciseId')) tags.push('Swapped');
    const row = el('p', tags.join(' · '));
    row.append(el('del', 'Was ' + describe(before)), el('ins', 'Now ' + describe(after)));
    card.append(row);
  }
  for (const item of diff.removed) card.append(el('p', 'Removed · ' + describe(item)));
  for (const item of diff.added) card.append(el('p', 'Added · ' + describe(item)));
  for (const { item, from, to } of diff.reordered)
    card.append(el('p', 'Moved · ' + name(item) + ' · ' + (from + 1) + ' → ' + (to + 1)));
  card.append(el('h3', 'Kept'), el('p', diff.kept.map(name).join(', ') || 'None'),
    el('h3', 'Why'), el('p', proposal.why));
}

export function mountCoachView(container, {
  transport, uiConfig, capabilities, plans = [], exercises = [], selectedPlanId, onPlanUpdated,
  micOwner, account, workoutInProgress = false, signal: parentSignal,
}) {
  const doc = container.ownerDocument, page = doc.defaultView;
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const config = uiConfig?.coach ?? {};
  const names = new Map(exercises.map(exercise => [exercise.id, exercise.name]));
  const byId = new Map(plans.filter(plan => !plan.archived && !plan.schema).map(plan => [plan.id, plan]));
  const changes = new Map(), notices = new Map(), keys = new Map(), dismissed = new Set();
  let turns = [], before, busy = false, loading = false, voiceState = 'idle', mode = 'text';
  function request(path, options = {}) {
    signal.throwIfAborted();
    const init = { method: 'GET', ...options, signal };
    return typeof transport === 'function' ? transport(path, init) : transport.request(path, init);
  }
  function el(tag, text = '', className = '') {
    const node = doc.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function button(text, action, className) {
    const node = el('button', text, className);
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  const root = el('section', '', 'fc-coach');
  root.dataset.density = config.density ?? 'theme';
  const selector = el('select'), banner = el('p', '', 'fc-meta');
  selector.setAttribute('aria-label', 'Plan for Coach');
  for (const plan of [{ id: '', name: 'No plan selected' }, ...byId.values()]) {
    const option = el('option', plan.name);
    option.value = plan.id;
    selector.append(option);
  }
  selector.value = byId.has(selectedPlanId) ? selectedPlanId : '';
  function context() {
    const plan = byId.get(selector.value);
    banner.hidden = !plan || config.showPlanBanner === false;
    banner.textContent = plan ? [plan.name, plan.minutes + ' min', 'Revision ' + plan.revision,
      plan.items.length + (plan.items.length === 1 ? ' exercise' : ' exercises')].join(' · ') : '';
  }
  selector.onchange = context;
  context();
  const thread = el('div', '', 'fc-thread'), dock = el('div', '', 'fc-dock');
  const status = el('p', '', 'fc-meta');
  status.setAttribute('role', 'status');
  const input = el('textarea');
  input.placeholder = 'Ask Coach';
  input.setAttribute('aria-label', 'Message or editable voice transcript');
  input.maxLength = 2000;
  const send = button('Send', submit, 'fc-primary');
  const more = button('Earlier messages', history);
  more.hidden = true;
  const column = el('div', '', 'fc-column'), rail = el('div', '', 'fc-rail');
  const wide = page?.matchMedia?.('(min-width: 1080px)');
  wide?.addEventListener('change', render, { signal });
  column.append(selector, banner, more, thread, dock);
  root.append(column, rail);
  container.replaceChildren(root);

  function render() {
    thread.replaceChildren();
    rail.replaceChildren();
    const latest = turns.findLast(turn => turn.safetyHold || turn.proposal);
    if (!turns.length && !loading) thread.append(el('p', 'Ask Coach to shorten a workout, swap a movement or explain your plan.'));
    for (const turn of turns) {
      const user = el('div', '', 'fc-user');
      user.append(el('strong', turn.inputMode === 'voice' ? 'You · Voice' : 'You'), el('p', turn.message));
      thread.append(user);
      if (turn.safetyHold) {
        const alert = el('aside', '', 'fc-alert');
        alert.setAttribute('role', 'alert');
        alert.append(el('h2', 'Safety hold'), el('p', turn.reply));
        thread.append(alert);
        continue;
      }
      thread.append(el('strong', 'Coach'), el('p', turn.reply));
      const p = turn.proposal;
      if (!p) continue;
      if (dismissed.has(p.proposalId)) { thread.append(el('p', 'Plan unchanged')); continue; }
      const change = changes.get(p.proposalId);
      if (turn !== latest) {
        thread.append(el('small', change ? (change.undoneAt ? 'Undone' : 'Applied') : 'Replaced'));
        continue;
      }
      const plan = byId.get(p.planId), card = el('aside', '', 'fc-card');
      (wide?.matches ? rail : thread).append(card);
      card.append(el('h2', plan?.name ?? p.planName));
      const notice = notices.get(p.proposalId);
      if (notice) card.append(el('p', notice));
      if (!plan) { card.append(el('p', 'This plan is unavailable.')); continue; }
      if (change?.undoneAt) { card.append(el('p', 'Undone · Revision ' + (change.restoredRevision ?? change.toRevision + 1))); continue; }
      if (change) {
        card.append(el('p', 'Applied · Revision ' + change.toRevision));
        if (plan.revision !== change.toRevision) { card.append(el('p', undoConflict)); continue; }
      } else {
        if (plan.revision !== p.expectedPlanRevision) { card.append(el('p', stale)); continue; }
        showDiff(card, plan, p, el, names);
      }
      if ([undoConflict, retired, stale].includes(notice)) continue;
      const action = button(change ? 'Undo' : 'Apply to plan', () => edit(p, change), 'fc-primary');
      action.disabled = busy || workoutInProgress;
      if (workoutInProgress) card.append(el('p', 'Finish your workout first, then apply this.'));
      card.append(action);
      if (!change) card.append(button('Ask for something else', () => input.focus()),
        button('Keep my plan', () => { dismissed.add(p.proposalId); render(); input.focus(); }));
    }
  }
  function controls() {
    send.disabled = busy || loading || voiceState !== 'idle';
    selector.disabled = busy;
    talk.disabled = hands.disabled = busy || voiceState === 'upload';
    more.disabled = loading || busy;
  }
  async function edit(p, change) {
    if (busy || signal.aborted || workoutInProgress) return;
    const id = p.proposalId, planPath = '/v1/plans/' + encodeURIComponent(p.planId);
    const path = planPath + '/edits' +
      (change ? '/' + encodeURIComponent(change.changeId) + '/undo' : '');
    const body = change ? { expectedRevision: change.toRevision } :
      { expectedRevision: p.expectedPlanRevision, proposalId: id, operations: p.operations };
    const attempt = id + ':' + path;
    const retry = keys.has(attempt);
    if (!retry) keys.set(attempt, crypto.randomUUID());
    busy = true;
    controls();
    render();
    status.textContent = 'Saving…';
    try {
      const { plan, ...receipt } = await request(path, { method: 'POST', body, headers: { 'Idempotency-Key': keys.get(attempt) } });
      if (signal.aborted) return;
      // A replay identifies the edit, but its plan snapshot may predate a later write.
      const current = retry ? await request(planPath) : plan;
      if (signal.aborted) return;
      if (current.id !== p.planId || !Number.isSafeInteger(current.revision) || current.revision < receipt.toRevision)
        throw new Error('Plan revision unavailable');
      keys.delete(attempt);
      notices.delete(id);
      changes.set(id, { ...receipt, undoneAt: Boolean(change), restoredRevision: change && receipt.toRevision });
      byId.set(p.planId, current);
      context();
      status.textContent = current.revision > receipt.toRevision ? 'Save confirmed. Showing newer revision ' + current.revision + '.' :
        current.name + (change ? ' restored.' : ' is updated.');
      try { await onPlanUpdated?.(current); }
      catch { if (!signal.aborted) status.textContent += ' Refresh to see it elsewhere.'; }
    } catch (error) {
      if (signal.aborted) return;
      // A lost response is ambiguous. Only a matching history receipt can identify this edit.
      if (!error.status && error.code !== 'account_changed') {
        status.textContent = 'Checking whether that saved…';
        try {
          const [current, recent] = await Promise.all([
            request(planPath), request('/v1/coach/history?limit=20'),
          ]);
          if (signal.aborted) return;
          const receipt = recent.changes.find(row => row.planId === p.planId && row.proposalId === id &&
            (change ? row.changeId === change.changeId && row.undoneAt : row.fromRevision === p.expectedPlanRevision));
          if (receipt && current.id === p.planId && current.revision >= body.expectedRevision + 1) {
            changes.set(id, receipt);
            byId.set(p.planId, current);
            context();
            notices.delete(id);
            keys.delete(attempt);
            status.textContent = 'Save confirmed.';
            try { await onPlanUpdated?.(current); } catch { if (!signal.aborted) status.textContent += ' Refresh to see it elsewhere.'; }
            return;
          }
        } catch { /* Keep the original key for a user-initiated retry. */ }
        if (signal.aborted) return;
      }
      const message = change && error.status === 422 && error.code === 'exercise_retired' ? retired :
        error.code === 'workout_in_progress' ? 'Finish your workout first, then apply this.' :
        error.status === 409 || error.code === 'plan_changed_since_coach_edit' ? (change ? undoConflict : stale) :
          'Could not confirm the save. Try the same action again.';
      notices.set(id, message);
      status.textContent = message;
    } finally {
      if (!signal.aborted) {
        busy = false;
        controls();
        render();
        root.querySelector('.fc-card button')?.focus();
      }
    }
  }
  async function history() {
    if (loading || signal.aborted) return;
    loading = true;
    controls();
    status.textContent = 'Loading messages…';
    try {
      const result = await request('/v1/coach/history?limit=20' + (before ? '&before=' + encodeURIComponent(before) : ''));
      if (signal.aborted) return;
      turns = [...result.items].reverse().concat(turns);
      for (const change of result.changes ?? []) if (!changes.has(change.proposalId)) changes.set(change.proposalId, change);
      before = result.nextBefore;
      more.hidden = !before;
      more.textContent = 'Earlier messages';
      status.textContent = '';
    } catch {
      if (signal.aborted) return;
      more.hidden = false;
      more.textContent = 'Retry history';
      status.textContent = 'Messages could not load. You can still type.';
    } finally {
      if (!signal.aborted) { loading = false; controls(); render(); }
    }
  }
  async function submit() {
    const message = input.value.trim();
    if (!message || send.disabled || signal.aborted) return;
    if (message.length > 2000) { status.textContent = 'Shorten your message to 2,000 characters.'; return; }
    speech.silence();
    busy = true;
    controls();
    status.textContent = 'Sending…';
    const body = { message, inputMode: mode };
    if (selector.value) body.planId = selector.value;
    let turn;
    try {
      turn = await request('/v1/coach/turn', { method: 'POST', body });
    } catch {
      if (signal.aborted) return;
      status.textContent = 'Could not confirm your message. Check history before sending again.';
      return;
    } finally { if (!signal.aborted) { busy = false; controls(); } }
    if (signal.aborted) return;
    turns.push(turn);
    if (input.value.trim() === message) { input.value = ''; mode = 'text'; }
    render();
    status.textContent = 'Coach replied.';
    if (read.checked) speech.speak(turn.reply);
    thread.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
  }
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); }
  };
  const compose = el('div', '', 'fc-compose');
  compose.append(input, send);
  dock.append(compose);
  if (config.showQuickChips !== false) {
    const chips = el('div', '', 'fc-chips');
    for (const key of config.quickChips ?? Object.keys(suggestions)) {
      const label = Object.hasOwn(suggestions, key) ? suggestions[key] : key;
      chips.append(button(label, () => { input.value = label; input.oninput(); mode = 'text'; input.focus(); }));
    }
    dock.append(chips);
  }

  const voice = el('div', '', 'fc-voice'), disclosure = el('div', '', 'fc-disclosure');
  const talk = button('Talk', () => toggle(false)), hands = button('Hands-free', () => toggle(true));
  const meter = el('span', '', 'fc-meter'), timer = el('span'), read = el('input'), label = el('label');
  const stopReading = button('Stop reading', () => speech.silence());
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-label', 'Microphone level');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', '12');
  const bars = Array.from({ length: 12 }, () => el('i'));
  meter.append(...bars);
  timer.setAttribute('role', 'timer');
  stopReading.hidden = disclosure.hidden = timer.hidden = meter.hidden = true;
  read.type = 'checkbox';
  label.append(read, el('span', 'Speak Coach replies'));
  let consent = false, free = false, clock, prefix, resultCount = 0, skip = 0, lastLevel = 0;
  input.oninput = () => {
    prefix = input.value;
    skip = resultCount;
    if (!prefix) mode = 'text';
  };
  const reduced = page?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const speech = createCoachSpeech({
    capabilities, request, signal, page, doc, micOwner, account,
    onReading: playing => { stopReading.hidden = !playing; },
    onLevel(level) {
      if (Date.now() - lastLevel < (reduced?.matches ? 500 : 60)) return;
      lastLevel = Date.now();
      const count = Math.min(12, Math.round(level * 36));
      meter.setAttribute('aria-valuenow', String(count));
      bars.forEach((bar, i) => { bar.dataset.active = String(i < count); });
    },
    onTranscript(text, words) {
      resultCount = words?.length ?? 1;
      const suffix = words ? words.slice(skip).join(' ').trim() : text;
      input.value = [prefix, suffix].filter(Boolean).join(' ');
      mode = 'voice';
    },
    onState(state, message) {
      clearInterval(clock);
      voiceState = state;
      const listening = state === 'listening', recording = listening || state === 'asking';
      talk.textContent = recording ? 'Stop' : 'Talk';
      talk.dataset.recording = String(recording);
      hands.setAttribute('aria-pressed', String(free && recording));
      timer.hidden = meter.hidden = !listening;
      if (listening) {
        const start = Date.now();
        timer.textContent = '0:00';
        clock = setInterval(() => {
          const elapsed = Math.floor((Date.now() - start) / 1000);
          timer.textContent = Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0');
        }, 1000);
      }
      status.textContent = message;
      controls();
    },
  });
  function begin() {
    disclosure.hidden = true;
    prefix = input.value;
    resultCount = skip = 0;
    speech.start(free);
  }
  function toggle(handsFree) {
    if (voiceState !== 'idle') return speech.stop();
    free = handsFree;
    if (!speech.server && !consent) { disclosure.hidden = false; accept.focus(); }
    else begin();
  }
  const accept = button('Use voice', () => { consent = true; begin(); talk.focus(); });
  disclosure.append(el('p', 'Your browser turns speech into text and may send audio to its maker. Form does not keep the audio.'),
    accept, button('Type instead', () => { disclosure.hidden = true; input.focus(); }));
  let pressed;
  talk.onpointerdown = event => {
    if (event.button !== 0 || voiceState !== 'idle' || (!speech.server && !consent)) return;
    talk.setPointerCapture(event.pointerId);
    pressed = Date.now();
    toggle(false);
  };
  talk.onpointerup = () => {
    if (pressed && Date.now() - pressed >= 300) speech.stop();
  };
  talk.onpointercancel = () => { pressed = null; speech.interrupt(); };
  talk.onclick = event => {
    if (!pressed || !event.detail) toggle(false);
    pressed = null;
  };
  talk.onkeydown = event => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    if (!event.repeat) toggle(false);
  };
  talk.onkeyup = event => {
    if (event.code === 'Space') { event.preventDefault(); speech.stop(); }
  };
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape') { disclosure.hidden = true; speech.interrupt(); }
  }, { signal });
  read.onchange = () => { if (!read.checked) speech.silence(); };
  if (speech.available) voice.append(talk, hands, meter, timer);
  else voice.append(el('span', 'Voice isn’t available in this browser. You can type instead.'));
  if (speech.playback) voice.append(label, stopReading);
  dock.append(voice, disclosure, status);
  const destroy = () => {
    if (signal.aborted) return;
    lifecycle.abort();
    clearInterval(clock);
    input.value = '';
    root.remove();
  };
  for (const event of ['logout', 'accountchange', 'sessionexpired']) page?.addEventListener(event, destroy, { signal });
  if (parentSignal?.aborted) { destroy(); return { destroy }; }
  parentSignal?.addEventListener('abort', destroy, { once: true, signal });
  history();
  if (config.inputDefault === 'voice' && speech.available) talk.focus();
  else input.focus();
  return { destroy };
}
