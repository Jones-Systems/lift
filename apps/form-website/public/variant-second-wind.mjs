// Second Wind in the browser. The shared script owns the session and its undo; this one redraws the plan in place,
// and runs the set log and the week. Every page reads complete without it. Nothing is stored or sent.
import {BASE, normalize, sameState} from './session-model.mjs';
import {LIFTS, TOTAL_SETS, WEEK, amount, backLine, bandNames, changeLine, dayFacts, planParts, plannedSets} from './second-wind-plan.mjs';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const restart = (element, name) => { element.classList.remove(name); void element.offsetWidth; element.classList.add(name); };

/** Counts a number to its new value, so a change of minutes can be followed. */
function count(element, to) {
  const from = Number(element.textContent) || 0;
  cancelAnimationFrame(element.counting);
  if (from === to || calm()) { element.textContent = String(to); return; }
  const start = performance.now(), length = 420;
  const step = now => {
    const part = Math.min(1, (now - start) / length), eased = 1 - (1 - part) ** 3;
    element.textContent = String(Math.round(from + (to - from) * eased));
    if (part < 1) element.counting = requestAnimationFrame(step);
  };
  element.counting = requestAnimationFrame(step);
}

for (const scope of document.querySelectorAll('[data-plan-scope]')) {
  const rows = [...scope.querySelectorAll('[data-plan-rows] > li')], total = scope.querySelector('[data-plan-total]'), line = scope.querySelector('[data-plan-change]'), bands = scope.querySelector('[data-bands]'), reset = scope.querySelector('[data-reset]'), back = scope.querySelector('[data-plan-back]');
  let shown = null;
  const draw = () => {
    // The shared reasons call the finisher a carry. Without weights it is something else, so name its place instead.
    for (const reason of scope.querySelectorAll('[data-view="why"] li')) if (reason.textContent.startsWith('The carry is') && scope.dataset.equipment === 'bodyweight') reason.textContent = reason.textContent.replace('The carry', 'The finisher');
    // The shared list names a swap only for the full session. Say it for the shorter and longer ones too.
    const listed = scope.querySelector('[data-view="trimmed"]'), swapped = {gym: 'gym', bodyweight: 'bodyweight'}[scope.dataset.equipment];
    if (listed && swapped && scope.dataset.mode === 'strength' && !/^Dumbbell movements/m.test(listed.textContent) && !listed.querySelector('[data-swap]')) { const line = document.createElement('li'); line.dataset.swap = ''; line.textContent = `Dumbbell movements, for ${swapped} versions of the same patterns`; listed.append(line); }
    const state = normalize(scope.dataset), key = JSON.stringify(state);
    if (key === shown) return;
    const live = shown !== null; shown = key;
    if (total) count(total, state.minutes);
    if (line) { line.textContent = changeLine(state); if (live) restart(line, 'sw-new'); }
    planParts(state).forEach((part, index) => {
      const row = rows[index]; if (!row) return;
      row.dataset.on = String(part.on); row.dataset.change = part.change; row.style.setProperty('--share', part.share);
      if (part.on) {
        row.removeAttribute('aria-hidden');
        row.querySelector('b').textContent = part.minutes || '–';
        row.querySelector('strong').textContent = part.name;
        row.querySelector('.sw-row-text > span').textContent = part.detail;
        row.querySelector('.sw-row-note').textContent = part.note;
      } else row.setAttribute('aria-hidden', 'true');
    });
    if (reset) reset.setAttribute('aria-disabled', String(sameState(state, BASE)));
    if (back) back.textContent = backLine(state);
    if (bands) {
      const next = document.createElement('ol'); next.innerHTML = bandNames(state);
      const old = [...bands.children];
      if (old.length !== next.children.length || old.some((node, index) => node.dataset.band !== next.children[index].dataset.band)) bands.replaceChildren(...next.children);
      else old.forEach((node, index) => {
        const to = next.children[index], was = node.ariaHidden, grows = was === 'true' && to.ariaHidden !== 'true';
        node.style.flexGrow = to.style.flexGrow; node.ariaHidden = to.ariaHidden; node.toggleAttribute('data-same', to.hasAttribute('data-same'));
        // A part that leaves keeps its words while it closes. A part that arrives shows them once there is room.
        if (live && to.ariaHidden === 'true') { if (was !== 'true') { node.classList.remove('sw-new', 'sw-late'); node.classList.add('sw-gone'); } return; }
        node.classList.remove('sw-gone');
        if (grows || node.innerHTML !== to.innerHTML) { node.innerHTML = to.innerHTML; node.classList.remove('sw-new', 'sw-late'); if (live) restart(node, grows ? 'sw-late' : 'sw-new'); }
      });
    }
  };
  draw();
  new MutationObserver(draw).observe(scope, {attributes: true, attributeFilter: ['data-minutes', 'data-mode', 'data-equipment']});

  // A press may redraw or hide its own button and resize the plan above it. The page and the keyboard stay with the press.
  let pressed = null;
  scope.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    const area = button.closest('.sw-plan, .sw-reasons, .sw-swap');
    pressed = {button, area, top: button.getBoundingClientRect().top, held: document.activeElement === button};
    if (!button.closest('.sw-plan, .sw-swap')) scope.classList.add('sw-still');
  }, true);
  addEventListener('click', event => {
    if (!pressed) return;
    const {button, area, top, held} = pressed; pressed = null; draw();
    const gone = !button.isConnected || button.hidden || (button.matches('[data-undo]') && button.getAttribute('aria-disabled') === 'true') || (area.matches('.sw-swap') && getComputedStyle(button).visibility === 'hidden');
    const next = !gone ? button : area.matches('.sw-swap') ? [...area.children].find(other => other !== button) : area.querySelector('[data-set-minutes][aria-pressed="true"]');
    if (gone && held) next.focus({preventScroll: true});
    if (scope.classList.contains('sw-still')) {
      const moved = (button.isConnected ? button : next).getBoundingClientRect().top - top;
      if (Math.abs(moved) > 1) scrollBy({top: moved, behavior: 'instant'});
      requestAnimationFrame(() => requestAnimationFrame(() => scope.classList.remove('sw-still')));
    }
    if (line && button.matches('[data-set-equipment][aria-disabled="true"]')) { line.textContent = 'Mobility needs no equipment, so this session stays the same.'; restart(line, 'sw-new'); }
    // On a phone the plan starts under the words. A change made up there brings the plan into view.
    const plan = scope.querySelector('.sw-plan');
    if (area.matches('.sw-swap') && plan.getBoundingClientRect().top > area.getBoundingClientRect().bottom) {
      if (held) plan.querySelector('[data-set-minutes][aria-pressed="true"]').focus({preventScroll: true});
      plan.scrollIntoView({block: 'start', behavior: calm() ? 'auto' : 'smooth'});
    }
  });
}

// The shorter day can be asked for from the end of the page too.
document.querySelector('.sw-dusk a[href="#plan"]')?.addEventListener('click', () => document.querySelector('[data-plan-scope] [data-set-minutes="20"]')?.click());

const log = document.querySelector('[data-log]');
if (log) {
  const find = name => log.querySelector(`[data-log-${name}]`), sets = log.querySelector('[data-sets]'), add = find('add'), tally = log.querySelector('[data-tally]');
  const LIMITS = {count: [1, 30], kg: [0, 60]}, logged = []; let at = LIFTS[0].id, entry = {count: LIFTS[0].count, kg: LIFTS[0].kg};
  const lift = () => LIFTS.find(item => item.id === at), done = (id = at) => logged.filter(set => set.id === id);
  const openLift = () => { const from = LIFTS.findIndex(item => item.id === at); return [...LIFTS.slice(from + 1), ...LIFTS.slice(0, from + 1)].find(item => done(item.id).length < item.sets); };
  const choose = id => { at = id; const last = done().at(-1); entry = {count: last?.count ?? lift().count, kg: last?.kg ?? lift().kg}; };

  function draw(fresh = false) {
    const now = lift(), mine = done(), full = mine.length >= now.sets, next = openLift();
    find('name').textContent = now.name;
    find('turn').textContent = full ? 'Done' : `Set ${mine.length + 1} of ${now.sets}`;
    find('like').textContent = `${now.works}. ${now.like}.`;
    find('target').textContent = `Planned: ${amount(now.count, now.unit)} at ${now.kg} kg`;
    const steps = {count: log.querySelector('[data-step="count"]'), kg: log.querySelector('[data-step="kg"]')};
    steps.count.querySelector('p').textContent = now.unit === 'reps' ? 'Reps' : 'Lengths';
    for (const [kind, step] of Object.entries(steps)) {
      const number = step.querySelector('b'), [least, most] = LIMITS[kind];
      if (number.textContent !== String(entry[kind])) number.textContent = entry[kind];
      for (const button of step.querySelectorAll('[data-step-by]')) button.setAttribute('aria-disabled', String(entry[kind] === (button.dataset.stepBy === '1' ? most : least)));
    }
    add.textContent = full ? (next ? `Next: ${next.name}` : 'Session complete') : `Log set ${mine.length + 1}`;
    add.toggleAttribute('disabled', full && !next);
    sets.replaceChildren(...mine.map((set, index) => {
      const row = document.createElement('li'), last = set === logged.at(-1);
      row.innerHTML = `<span>Set ${index + 1}</span><strong>${amount(set.count, now.unit)}</strong><span>${set.kg} kg</span>`;
      if (fresh && last) row.className = 'sw-new';
      return row;
    }));
    sets.insertAdjacentHTML('beforeend', plannedSets(now, mine.length));
    for (const button of log.querySelectorAll('[data-lift]')) {
      const item = LIFTS.find(other => other.id === button.dataset.lift), marks = button.querySelector('.sw-marks'), number = done(item.id).length;
      button.setAttribute('aria-pressed', String(item.id === at));
      marks.setAttribute('aria-label', `${number} of ${item.sets} sets logged`);
      [...marks.children].forEach((mark, index) => { mark.dataset.on = String(index < number); });
    }
    const status = find('status').querySelector('b'); if (status.textContent !== String(logged.length)) status.textContent = String(logged.length);
    log.querySelector('[data-log-undo]').setAttribute('aria-disabled', String(!logged.length));
    tally.style.transform = `scaleX(${logged.length / TOTAL_SETS})`;
  }
  log.addEventListener('click', event => {
    const pick = event.target.closest('[data-lift]'), by = event.target.closest('[data-step-by]');
    if (pick) { choose(pick.dataset.lift); return draw(); }
    if (by) {
      const kind = by.closest('[data-step]').dataset.step;
      entry[kind] = Math.min(LIMITS[kind][1], Math.max(LIMITS[kind][0], entry[kind] + Number(by.dataset.stepBy)));
      return draw();
    }
    if (event.target.closest('[data-log-undo]')) { const gone = logged.pop(); if (!gone) return; at = gone.id; entry = {count: gone.count, kg: gone.kg}; draw(); if (!logged.length) add.focus({preventScroll: true}); return; }
    if (event.target.closest('[data-log-add]')) {
      if (done().length >= lift().sets) { choose(openLift().id); return draw(); }
      logged.push({id: at, ...entry}); draw(true);
    }
  });
  draw();
}

const week = document.querySelector('[data-week]');
if (week) {
  const why = week.querySelector('[data-week-why]'), said = week.querySelector('[data-week-day]'), undo = week.querySelector('[data-week-undo]'), past = [];
  let plan = 'plan', day = 'wed';
  const draw = () => {
    week.dataset.week = plan;
    for (const button of week.querySelectorAll('[data-day]')) {
      const facts = dayFacts(plan, button.dataset.day), number = button.querySelector('.sw-day-min b'), changed = button.dataset.kind !== facts.kind || button.style.getPropertyValue('--min') !== String(facts.minutes) || button.style.getPropertyValue('--extra') !== String(facts.extra);
      button.dataset.kind = facts.kind; button.setAttribute('aria-pressed', String(facts.id === day));
      button.style.setProperty('--min', facts.minutes); button.style.setProperty('--extra', facts.extra);
      button.querySelector('.sw-day-kind').textContent = facts.kindName;
      if (facts.total) { if (!number.nextElementSibling) number.insertAdjacentHTML('afterend', '<small> min</small>'); if (changed) count(number, facts.total); }
      else { cancelAnimationFrame(number.counting); number.textContent = ''; number.nextElementSibling?.remove(); }
      if (changed) restart(button, 'sw-new');
    }
    for (const button of week.querySelectorAll('[data-ask]')) button.setAttribute('aria-pressed', String(button.dataset.ask === plan));
    if (why.textContent !== WEEK[plan].says) { why.textContent = WEEK[plan].says; restart(why, 'sw-new'); }
    said.textContent = dayFacts(plan, day).text;
    undo.hidden = !past.length;
  };
  week.addEventListener('click', event => {
    const pick = event.target.closest('[data-day]'), ask = event.target.closest('[data-ask]');
    if (pick) { day = pick.dataset.day; draw(); }
    else if (ask) { past.push([plan, day]); plan = plan === ask.dataset.ask ? 'plan' : ask.dataset.ask; day = 'wed'; draw(); }
    else if (event.target.closest('[data-week-undo]') && past.length) { [plan, day] = past.pop(); draw(); if (undo.hidden) week.querySelector('[data-day][aria-pressed="true"]').focus({preventScroll: true}); }
  });
}

// Charts settle to their size as they come into view. Without this script they already stand at full size.
if (!calm() && 'IntersectionObserver' in globalThis) {
  const seen = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('sw-seen'); seen.unobserve(entry.target); } }, {threshold: .25});
  for (const chart of document.querySelectorAll('.sw-hour, .sw-days, .sw-sizes ul')) if (chart.getBoundingClientRect().top > innerHeight) { chart.classList.add('sw-wait'); seen.observe(chart); }
  // The light in the opening crosses the room as the page is scrolled.
  const dawn = document.querySelector('.sw-dawn');
  if (dawn) { let asked = false; addEventListener('scroll', () => { if (asked) return; asked = true; requestAnimationFrame(() => { asked = false; if (scrollY < dawn.offsetHeight) dawn.style.setProperty('--sw-light', (scrollY / dawn.offsetHeight).toFixed(3)); }); }, {passive: true}); }
}
