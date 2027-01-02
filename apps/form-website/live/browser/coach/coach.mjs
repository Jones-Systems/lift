import { planView } from './plan.mjs';
import { createCoachSpeech } from './speech.mjs';

const suggestions = {
  shorter_today: 'Shorten today', swap_movement: 'Swap an exercise',
  explain_plan: 'Explain my plan', log_help: 'Help me log',
};
const undoConflict = 'Your plan changed after this, so Undo would overwrite newer edits. Open the plan to change it back.';
const retired = 'That exercise is retired or unavailable. Choose an active replacement in your plan.';
const unavailable = 'This plan or exercise is unavailable. Open plans to check it.';
const stale = 'Your plan changed after Coach suggested this. Ask for a new comparison.';
const inProgress = 'Finish the workout on this plan, then return to Coach to make changes.';

export function mountCoachView(container, {
  api, transport = api, uiConfig, capabilities, plans, exercises, selectedPlanId, onPlanUpdated,
  micOwner, account, preferences = account?.preferences, workoutInProgress, signal: parentSignal, navigate,
}) {
  const doc = container.ownerDocument, page = doc.defaultView;
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const config = uiConfig?.coach ?? {};
  const zone = preferences?.zone ?? page?.Intl?.DateTimeFormat().resolvedOptions().timeZone;
  const names = new Map(), byId = new Map();
  const view = planView(el, names, preferences?.loadUnit === 'lb' ? 'lb' : 'kg');
  const changes = new Map(), notices = new Map(), keys = new Map(), dismissed = new Set();
  let turns = [], before, busy = false, loading = false, voiceState = 'idle', mode = 'text';
  let activePlanId, loadingPlan = false, planError = false;
  function request(path, options = {}) {
    signal.throwIfAborted();
    const init = { method: 'GET', ...options, signal };
    if (typeof transport === 'function') return transport(path, init);
    if (transport.request) return transport.request(path, init);
    return init.method === 'GET' ? transport.get(path, init) : transport.post(path, init.body, init);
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
  const header = el('header', '', 'fc-heading');
  header.append(el('h1', 'Coach'), el('p', 'Rule-based plan assistant · No AI provider connected', 'fc-meta'));
  const switcher = el('div', '', 'fc-switch');
  const planTab = button('Plan', () => show('plan')), talkTab = button('Talk', () => show('talk'));
  switcher.append(planTab, talkTab);
  function revealReply() {
    conversation.scrollTop = conversation.scrollHeight;
    const last = guide.firstElementChild ?? thread.lastElementChild;
    if (!last) return;
    // A long reply can exceed the phone panel. Keep its first instruction in view.
    const offset = last.getBoundingClientRect().top - conversation.getBoundingClientRect().top;
    if (offset < 0) conversation.scrollTop += offset;
  }
  function show(panel) {
    root.dataset.panel = panel;
    planTab.setAttribute('aria-pressed', String(panel === 'plan'));
    talkTab.setAttribute('aria-pressed', String(panel === 'talk'));
    if (panel === 'talk') revealReply();
    else workspace.scrollTop = 0;
  }
  const workspace = el('section', '', 'fc-plan'), selector = el('select');
  selector.setAttribute('aria-label', 'Plan for Coach');
  const current = el('div', '', 'fc-current'), review = el('div', '', 'fc-review');
  const conversation = el('section', '', 'fc-conversation'), thread = el('div', '', 'fc-thread');
  conversation.setAttribute('aria-label', 'Conversation');
  const banner = el('p', '', 'fc-meta');
  const guide = el('div', '', 'fc-guide'), chips = el('div', '', 'fc-chips');
  const dock = el('div', '', 'fc-dock'), status = el('p', '', 'fc-meta');
  status.setAttribute('role', 'status');
  const input = el('textarea');
  input.placeholder = 'Ask Coach';
  input.setAttribute('aria-label', 'Message or editable voice transcript');
  input.maxLength = 2000;
  input.rows = 1;
  const send = button('Send', () => submit(), 'fc-primary');
  const more = button('Earlier messages', history);
  more.hidden = true;
  workspace.append(selector, review, current);
  conversation.append(el('h2', 'Conversation'), banner, more, thread, guide);
  root.append(header, switcher, workspace, conversation, chips, dock);
  container.replaceChildren(root);
  show('plan');

  function selectPlans(items, catalog, session) {
    activePlanId = session?.planId;
    if (session !== undefined) workoutInProgress = Boolean(session);
    names.clear();
    for (const exercise of catalog) names.set(exercise.id, exercise.name);
    byId.clear();
    selector.replaceChildren();
    for (const plan of items) {
      if (plan.archived || plan.schema) continue;
      byId.set(plan.id, plan);
      const option = el('option', plan.name);
      option.value = plan.id;
      selector.append(option);
    }
    selector.value = [selectedPlanId, activePlanId, byId.keys().next().value].find(id => byId.has(id)) ?? '';
    selector.hidden = byId.size < 2;
  }
  async function loadPlans() {
    loadingPlan = true;
    planError = false;
    controls();
    render();
    try {
      // The shell usually supplies these reads. Standalone mounts need the same route lifetime.
      const [saved, catalog, active] = await Promise.all([
        plans ?? request('/v1/plans').then(result => result.items),
        exercises?.length ? exercises : request('/v1/exercises').then(result => result.items),
        workoutInProgress === false ? null : request('/v1/workout-sessions/active').then(result => result.session ?? null),
      ]);
      if (signal.aborted) return;
      selectPlans(saved, catalog, active);
    } catch {
      if (!signal.aborted) planError = true;
    } finally {
      if (!signal.aborted) { loadingPlan = false; controls(); render(); }
    }
  }
  selector.onchange = () => { guide.replaceChildren(); render(); show('plan'); };
  function blocked(id) { return workoutInProgress && (!activePlanId || activePlanId === id); }
  function renderPlan() {
    current.replaceChildren();
    banner.textContent = '';
    if (loadingPlan) { current.append(el('p', 'Loading your plan…')); return; }
    if (planError) { current.append(el('p', 'Your plan could not load.'), button('Retry plan', loadPlans)); return; }
    const plan = byId.get(selector.value);
    if (!plan) {
      current.append(el('h2', 'No editable plans yet'), el('p', 'Create a plan to preview changes here.'));
      if (navigate) current.append(button('Open plans', () => navigate('plans')));
      return;
    }
    if (config.showPlanBanner !== false) banner.textContent = 'Using ' + plan.name;
    current.append(el('h2', plan.name), el('p', plan.minutes + ' min · ' + plan.items.length +
      (plan.items.length === 1 ? ' exercise' : ' exercises'), 'fc-meta'));
    if (blocked(plan.id)) current.append(el('strong', 'Workout in progress'));
    current.append(view.list(plan.items));
  }
  function renderCard(p, change) {
    const plan = byId.get(p.planId), card = el('aside', '', 'fc-card');
    card.tabIndex = -1;
    review.append(card);
    card.append(el('h2', change ? (change.undoneAt ? 'Change undone' : 'Change applied') : 'Review this change'));
    if (change?.undoneAt) return;
    const notice = notices.get(p.proposalId);
    const conflict = plan.revision !== (change ? change.toRevision : p.expectedPlanRevision);
    if (conflict || [undoConflict, retired, unavailable, stale].includes(notice)) {
      card.append(el('p', notice ?? (change ? undoConflict : stale)));
      if (navigate) card.append(button('Open plans', () => navigate('plans')));
      return;
    }
    if (!change) view.compare(card, plan, p);
    const action = button(change ? 'Undo' : 'Use this change', () => edit(p, change), 'fc-primary');
    action.disabled = busy || blocked(plan.id);
    if (blocked(plan.id) || notice === inProgress) {
      card.append(el('p', inProgress));
      if (navigate) card.append(button('Open workout', () => navigate('workouts')));
    } else if (notice) card.append(el('p', notice));
    const actions = el('div', '', 'fc-actions');
    actions.append(action);
    function decline(ask) {
      if (busy) return;
      dismissed.add(p.proposalId);
      render();
      status.textContent = 'Plan unchanged.';
      if (ask) show('talk');
      input.focus();
    }
    if (!change) actions.append(button('Keep my plan', () => decline(false)),
      button('Ask for something else', () => decline(true), 'fc-quiet'));
    card.append(actions);
  }

  function pill(label, action) {
    const node = button(label, () => { if (!send.disabled) return action(); }, 'pill');
    node.disabled = send.disabled;
    return node;
  }
  function step(title, options) {
    const list = el('div', '', 'fc-chips');
    list.append(...options);
    guide.replaceChildren(el('h3', title), list, button('Cancel', () => {
      guide.replaceChildren(); input.focus();
    }, 'fc-quiet'));
    show('talk');
    options[0]?.focus({ preventScroll: true });
  }
  function reasons(plan, item) {
    step('Why swap ' + view.name(item) + '?', ['No equipment', 'Too hard', 'It hurts', 'Want a change'].map(reason =>
      pill(reason, () => submit({ planId: plan.id, itemId: item.id,
        message: reason === 'It hurts' ? reason : 'Swap this exercise — ' + reason }))));
  }
  function choose(choice) {
    const plan = byId.get(choice.planId ?? selector.value);
    if (plan && selector.value !== plan.id) {
      selector.value = plan.id;
      render();
    }
    if (choice.message === 'Swap an exercise' && plan) {
      return step('Which exercise in ' + plan.name + '?', plan.items.map(item =>
        pill(view.name(item), () => reasons(plan, item))));
    }
    if (choice.message === 'Swap this exercise') {
      const item = plan?.items.find(item => item.id === choice.itemId);
      if (item) return reasons(plan, item);
    }
    return submit(choice);
  }

  function render() {
    renderPlan();
    thread.replaceChildren();
    review.replaceChildren();
    const latest = turns.findLast(turn => turn.safetyHold || turn.proposal ||
      turn.reply.startsWith('For ordinary muscle soreness after training,'));
    if (!turns.length && !loading) thread.append(el('p', 'What would you like to change or understand about your plan?'));
    for (const turn of turns) {
      const user = el('div', '', 'fc-user');
      const swapId = turn.message.match(/^Swap it for (\S+)$/)?.[1];
      const message = names.has(swapId) ? 'Swap it for ' + names.get(swapId) : turn.message;
      user.append(el('strong', turn.inputMode === 'voice' ? 'You · Voice' : 'You'), el('p', message));
      thread.append(user);
      if (turn.safetyHold) {
        const alert = el('aside', '', 'fc-alert');
        // The rules API has one hold flag. Only its immediate emergency instruction is urgent.
        if (turn === turns.at(-1) && turn.reply.startsWith('Stop exercising now and call your local emergency services immediately.'))
          alert.setAttribute('role', 'alert');
        alert.append(el('h3', 'Plan changes paused'), el('p', turn.reply));
        thread.append(alert);
        continue;
      }
      const reply = el('div', '', 'fc-reply');
      const choices = turn.choices ?? [];
      const bullets = choices.map(choice => '\n• ' + choice.label).join('');
      const text = bullets && turn.reply.endsWith(bullets) ? turn.reply.slice(0, -bullets.length) : turn.reply;
      reply.append(el('strong', 'Coach'), el('p', text));
      if (choices.length) {
        const list = el('div', '', 'fc-chips');
        for (const choice of choices) list.append(pill(choice.label, () => choose(choice)));
        reply.append(list);
      }
      if (turn === turns.at(-1) && navigate && /^help me log\b/i.test(turn.message))
        reply.append(pill(workoutInProgress ? 'Resume workout' : 'Open workout', () => navigate('workouts')));
      thread.append(reply);
      const p = turn.proposal;
      if (!p) continue;
      if (dismissed.has(p.proposalId)) { thread.append(el('p', 'Plan unchanged')); continue; }
      const change = changes.get(p.proposalId);
      if (turn !== latest) {
        thread.append(el('small', change ? (change.undoneAt ? 'Undone' : 'Applied') : 'Replaced'));
      } else if (!loadingPlan && !planError) {
        if (!byId.has(p.planId)) thread.append(el('p', 'This plan is unavailable.'));
        else {
          if (selector.value === p.planId) renderCard(p, change);
          reply.append(pill(change ? 'View plan' : 'Review change', () => {
            selector.value = p.planId;
            render();
            show('plan');
            review.querySelector('button')?.focus();
          }));
        }
      }
    }
  }
  function controls() {
    send.disabled = busy || loading || loadingPlan || voiceState !== 'idle';
    selector.disabled = busy || loadingPlan;
    for (const node of root.querySelectorAll?.('.pill') ?? []) node.disabled = send.disabled;
    talk.disabled = hands.disabled = busy || voiceState === 'upload';
    more.disabled = loading || busy;
  }
  async function edit(p, change) {
    if (busy || loading || signal.aborted || blocked(p.planId)) return;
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
      changes.set(id, { ...receipt, undoneAt: Boolean(change) });
      byId.set(p.planId, current);
      renderPlan();
      status.textContent = current.revision > receipt.toRevision ? 'Save confirmed. Showing the latest plan.' :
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
            renderPlan();
            notices.delete(id);
            keys.delete(attempt);
            status.textContent = 'Save confirmed.';
            try { await onPlanUpdated?.(current); } catch { if (!signal.aborted) status.textContent += ' Refresh to see it elsewhere.'; }
            return;
          }
        } catch { /* Keep the original key for a user-initiated retry. */ }
        if (signal.aborted) return;
      }
      const message = error.code === 'exercise_retired' ? retired :
        error.status === 404 ? unavailable :
        error.code === 'workout_in_progress' ? inProgress :
        error.status === 409 || error.code === 'plan_changed_since_coach_edit' ? (change ? undoConflict : stale) :
          'Could not confirm the save. Try the same action again.';
      if (message === inProgress) { workoutInProgress = true; activePlanId = p.planId; }
      if (message === stale || message === undoConflict) {
        try {
          const fresh = await request(planPath);
          if (signal.aborted) return;
          if (fresh.id === p.planId && fresh.revision > body.expectedRevision) byId.set(fresh.id, fresh);
        } catch { /* Keep the conflict visible even if the refresh fails. */ }
      }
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
    if (loading || busy || signal.aborted) return;
    const initial = !before;
    loading = true;
    controls();
    for (const node of review.querySelectorAll?.('button') ?? []) node.disabled = true;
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
      if (!signal.aborted) {
        loading = false;
        controls();
        render();
        if (initial) revealReply();
        else conversation.scrollTop = 0;
      }
    }
  }
  async function submit(choice) {
    const draft = choice?.message ?? input.value.trim();
    if (!draft || send.disabled || signal.aborted) return;
    if (draft.length > 2000) { status.textContent = 'Shorten your message to 2,000 characters.'; return; }
    const today = /^(?:shorten today|make today shorter)[.!?]*$/i.test(draft);
    const body = { message: today ? 'Shorten today' : draft, inputMode: choice ? 'text' : mode };
    // Let the schedule choose today's plan, even when another plan is on screen.
    const planId = choice?.planId ?? selector.value;
    if (!today && planId) body.planId = planId;
    if (choice?.itemId) body.itemId = choice.itemId;
    if (zone) body.zone = zone;
    speech.silence();
    busy = true;
    controls();
    show('talk');
    status.textContent = 'Sending…';
    let turn;
    try {
      turn = await request('/v1/coach/turn', { method: 'POST', body });
    } catch (error) {
      if (signal.aborted) return;
      status.textContent = error.status === 404 ? 'That plan or exercise is no longer available. Reopen Coach to refresh your plans.' :
        'Could not confirm your message. Check history before sending again.';
      return;
    } finally { if (!signal.aborted) { busy = false; controls(); } }
    if (signal.aborted) return;
    turns.push(turn);
    guide.replaceChildren();
    if (!choice && input.value.trim() === draft) { input.value = ''; mode = 'text'; }
    const compare = !turn.safetyHold && turn.proposal && byId.has(turn.proposal.planId);
    if (compare) selector.value = turn.proposal.planId;
    render();
    status.textContent = compare ? 'Review the change in Plan.' : 'Coach replied.';
    if (read.checked) speech.speak(turn.reply);
    show(compare ? 'plan' : 'talk');
    if (compare) {
      revealReply();
      review.firstElementChild?.focus({ preventScroll: true });
    } else if (choice) {
      const reply = thread.lastElementChild;
      if (reply) { reply.tabIndex = -1; reply.focus({ preventScroll: true }); }
    }
  }
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); }
  };
  const compose = el('div', '', 'fc-compose');
  compose.append(input, send);
  dock.append(compose);
  function prompts(keys) {
    return keys.filter(key => Object.hasOwn(suggestions, key)).map(key =>
      pill(suggestions[key], () => choose({ message: suggestions[key] })));
  }
  if (config.showQuickChips !== false) chips.append(...prompts(config.quickChips ?? Object.keys(suggestions)));
  else chips.append(pill('Plan actions', () => step('What would you like to do?', prompts(Object.keys(suggestions)))));

  const voice = el('div', '', 'fc-voice'), disclosure = el('div', '', 'fc-disclosure');
  const talk = button('Speak', () => toggle(false)), hands = button('Hands-free', () => toggle(true));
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
  label.append(read, el('span', 'Read replies'));
  talk.dataset.recording = 'false';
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
      talk.textContent = recording ? 'Stop' : 'Speak';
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
  if (speech.available) voice.append(hands, meter, timer);
  else voice.append(el('span', speech.unavailableReason));
  if (speech.playback) voice.append(label, stopReading);
  if (speech.available) voice.append(talk);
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
  if (api && (!plans || !exercises?.length || workoutInProgress !== false)) loadPlans();
  else selectPlans(plans ?? [], exercises ?? []);
  history();
  render();
  if (config.inputDefault === 'voice' && speech.available) talk.focus();
  return { destroy };
}
