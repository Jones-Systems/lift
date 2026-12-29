// Shared by the three welcome pages: what was seen, what an answer shapes, and how the page keeps still while it does.
// The answer and the seen sections stay in this tab (sessionStorage). Nothing is sent, and no cookie is set.
import {CONTENT, ORDERS, answerIds, answerOf} from './content.mjs';
import {NORMAL, changed, fresh, revive, see, shape} from './model.mjs';
import {fitLine, sectionBody} from './views.mjs';
import {mountDemos} from './demos.mjs';

export function startPage({ask}) {
  const html = document.documentElement, flow = document.querySelector('[data-flow]');
  const key = `form.welcome.${html.dataset.version}`;
  const query = new URLSearchParams(location.search);
  // A link that opens one state directly (?show= or ?for=) starts fresh and leaves the saved visit alone.
  const direct = query.has('show') || query.has('for');
  const nodes = new Map([...flow.querySelectorAll('[data-w]')].map(node => [node.dataset.w, node]));
  const order = [...nodes.keys()], listeners = [], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const extra = {lines: {}, past: [], how: false, letter: false, quiet: false};
  let state = {...fresh(order), ...extra}, activeMs = 0, lastScroll = 0, lastUse = 0, held = false;

  const read = () => { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } };
  const save = () => { if (direct) return; try { sessionStorage.setItem(key, JSON.stringify({v: 1, ...state, at: place(), examples: demos.keep()})); } catch { /* Kept in memory only. */ } };
  const tell = (what, detail) => { for (const listener of listeners) listener(what, detail); };
  /** Says a change to a screen reader. The place for it is always there, so nothing is missed. */
  const live = document.querySelector('[data-live]');
  const say = text => { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 60); };

  // ---- Keeping the reader's place -------------------------------------------------------------------------------
  const blocks = () => [...document.querySelectorAll('[data-block]')];
  /** The first part with something to read below the header. At the very end that is the footer. */
  const holding = () => { const top = document.querySelector('.w-header').offsetHeight + 8; return blocks().find(block => block.getBoundingClientRect().bottom > top) ?? document.getElementById('foot'); };
  function place() { const block = holding(); return block ? {id: block.id, top: Math.round(block.getBoundingClientRect().top)} : null; }
  /** Changes something and keeps one part where it is: the one with the pressed control, or the first one with something to read. */
  function still(change, anchor = holding()) {
    const top = anchor?.getBoundingClientRect().top;
    change();
    const moved = anchor ? anchor.getBoundingClientRect().top - top : 0;
    if (Math.abs(moved) > .5) window.scrollBy({top: moved, behavior: 'instant'});
  }

  // ---- What is, and was, on screen ------------------------------------------------------------------------------
  // Any pixel of a section counts as on screen now. A section counts as seen once a small strip of it has shown.
  const onScreen = new Set();
  const present = records => { for (const {target, isIntersecting} of records) isIntersecting ? onScreen.add(target.dataset.w) : onScreen.delete(target.dataset.w); };
  const passed = records => mark(records.filter(record => record.isIntersecting).map(record => record.target.dataset.w));
  const now = new IntersectionObserver(present), strip = new IntersectionObserver(passed, {rootMargin: '-24px 0px -24px 0px'});
  function mark(ids) {
    const next = see(state, ids);
    if (next === state) return;
    for (const id of next.seen) if (!state.seen.includes(id)) nodes.get(id).classList.add('is-seen');
    state = next; label(); save(); tell('seen');
  }
  flow.addEventListener('focusin', event => { const id = event.target.closest('[data-w]')?.dataset.w; if (id) mark([id]); });

  // ---- Drawing --------------------------------------------------------------------------------------------------
  function draw(id) {
    const node = nodes.get(id), variant = state.shown[id];
    node.dataset.for = variant;
    node.querySelector('[data-body]').innerHTML = sectionBody(id, variant);
    demos.forget(id);
  }
  /**
   * The line belongs to the control in it, so it always tells the truth about the parts after it.
   * A longer line grows upward into the empty room above it, so the words below stay where they are.
   * Returns what did not fit there.
   */
  function drawLine(id) {
    const box = nodes.get(id).querySelector('[data-fitline]'), line = state.lines[id], html = line === undefined ? '' : fitLine(line, state.answer, state.past.length > 0);
    if (box.innerHTML === html) return 0;
    const focus = box.contains(document.activeElement), tall = box.offsetHeight;
    const shown = html && box.innerHTML && onScreen.has(id), up = shown ? parseFloat(box.style.marginTop) || 0 : 0;
    box.style.minHeight = shown ? `${tall}px` : ''; box.style.marginTop = up ? `${up}px` : '';
    box.innerHTML = html;
    if (focus) box.querySelector('button')?.focus({preventScroll: true});
    const grown = shown ? box.offsetHeight - tall : 0;
    if (grown <= 0) return 0;
    const room = parseFloat(getComputedStyle(nodes.get(id)).paddingTop) - 16, to = Math.max(up - grown, -room);
    box.style.marginTop = `${to}px`;
    return grown - (up - to);
  }
  function setOrder(from, to) {
    const moving = to.filter((id, at) => from[at] !== id);
    const marks = new Map(moving.map(id => { const mark = document.createComment(''); nodes.get(id).replaceWith(mark); return [id, mark]; }));
    from.forEach((id, at) => { if (marks.has(id)) marks.get(id).replaceWith(nodes.get(to[at])); });
    to.forEach((id, at) => { nodes.get(id).dataset.slot = at + 1; });
  }
  function label() {
    let seen = 0, shaped = 0;
    for (const [id, node] of nodes) {
      const was = state.seen.includes(id), fits = state.shown[id] !== NORMAL && state.shown[id] !== 'looking';
      seen += was; shaped += fits;
      const tag = node.querySelector('.w-tag'), name = fits ? answerOf(state.shown[id]).about : '';
      tag.innerHTML = `<b>${was ? 'Seen, so it stays.' : 'Still ahead.'}</b> ${fits ? `Now about ${name}.` : 'As on the usual page.'}`;
      node.dataset.how = `${was ? 'seen' : 'ahead'}${fits ? ' shaped' : ''}`;
    }
    const sum = document.querySelector('[data-how-sum]');
    if (sum) sum.textContent = `${seen} of ${nodes.size} parts seen, ${shaped} shaped`;
    const chip = document.querySelector('[data-chip]'), answer = answerOf(state.answer);
    chip.hidden = !answer || state.answer === 'looking';
    if (answer) chip.querySelector('b').textContent = answer.pill;
    html.dataset.answer = state.answer ?? '';
  }

  // ---- The answer -----------------------------------------------------------------------------------------------
  /** Shapes every section that has not been seen, and says what happened. */
  function answer(id, {undoing = false} = {}) {
    present(now.takeRecords()); passed(strip.takeRecords());
    mark([...onScreen]);
    const first = state.order.findIndex(item => onScreen.has(item));
    const above = state.order.filter((item, at) => at < first || nodes.get(item).getBoundingClientRect().bottom <= 0);
    const was = state;
    const next = {...shape(state, id, ORDERS, {above}), asked: id ? 'yes' : state.asked};
    if (!undoing && was.answer !== next.answer) next.past = [...was.past, was.answer].slice(-9);
    const lines = Object.fromEntries(Object.entries(state.lines).filter(([item]) => state.seen.includes(item)));
    const ahead = next.order.filter(item => !next.seen.includes(item) && !above.includes(item));
    const start = ahead.find(item => item !== 'end') ?? null;
    const fits = id && id !== 'looking', fitted = Object.values(next.shown).some(variant => variant !== NORMAL && variant !== 'looking');
    if (start && (fits || fitted)) lines[start] = id;
    next.lines = lines;
    const touched = new Set(changed(was, next));
    state = next;
    let rest = 0;
    still(() => {
      setOrder(was.order, next.order);
      for (const item of touched) if (was.shown[item] !== next.shown[item]) draw(item);
      demos.refresh();
      rest = order.reduce((sum, item) => sum + drawLine(item), 0);
      label();
    });
    if (rest) window.scrollBy({top: rest, behavior: 'instant'});
    for (const item of ahead) nodes.get(item).classList.toggle('is-forming', touched.has(item));
    save(); tell('answer');
    // `none`: all of it was seen. `skipped`: only parts above the reader were still unseen.
    const none = next.order.every(item => next.seen.includes(item));
    return {start: ahead[0] ?? null, none, skipped: !none && !ahead.length};
  }
  /** Starts the page again from the top with an answer. Only ever on the visitor's own request. */
  function again(id) {
    const was = state.order;
    state = {...fresh(order), ...extra, how: state.how, letter: state.letter, quiet: state.quiet, asked: state.asked};
    setOrder(was, order); order.forEach(draw); demos.refresh(); order.forEach(drawLine);
    nodes.forEach(node => node.classList.remove('is-seen', 'is-forming'));
    window.scrollTo({top: 0, behavior: 'instant'});
    for (const observer of [now, strip]) { observer.takeRecords(); observer.disconnect(); }
    onScreen.clear(); watch();
    label(); save();
    // The browser reports what is on screen in the next frame. Those parts are then seen, and stay as they are.
    if (id) requestAnimationFrame(() => requestAnimationFrame(() => tell('restarted', answer(id))));
    document.querySelector('#top h1').focus({preventScroll: true});
    tell('again');
  }
  function watch() { for (const node of nodes.values()) { now.observe(node); strip.observe(node); } }

  // ---- Start ----------------------------------------------------------------------------------------------------
  const demos = mountDemos(flow, topic => state.shown[topic], say, (change, anchor) => still(change, anchor));
  html.classList.remove('w-restoring'); html.classList.add('w-on');
  for (const node of nodes.values()) node.insertAdjacentHTML('beforeend', '<p class="w-tag"></p>');
  const saved = direct ? null : read(), revived = revive(saved, order, answerIds);
  if (revived) {
    const lines = Object.fromEntries(Object.entries(saved.lines ?? {}).filter(([id, value]) => nodes.has(id) && (value === null || answerIds.includes(value))));
    const past = Array.isArray(saved.past) ? saved.past.filter(id => id === null || answerIds.includes(id)).slice(-9) : [];
    state = {...state, ...revived, lines, past, how: saved.how === true, letter: saved.letter === true, quiet: saved.quiet === true};
    delete state.at;
    setOrder(order, state.order);
    for (const id of order) { if (state.shown[id] !== NORMAL) draw(id); drawLine(id); }
    demos.restore(saved.examples);
    for (const id of state.seen) nodes.get(id).classList.add('is-seen');
    const how = performance.getEntriesByType('navigation')[0]?.type;
    const target = saved.at && document.getElementById(saved.at.id);
    if (target && (how === 'reload' || how === 'back_forward')) {
      history.scrollRestoration = 'manual';
      // After the page's own script has drawn its question, and before anything is painted.
      const land = () => window.scrollTo({top: window.scrollY + target.getBoundingClientRect().top - saved.at.top, behavior: 'instant'});
      queueMicrotask(() => {
        land();
        const at = window.scrollY;
        requestAnimationFrame(() => requestAnimationFrame(() => { history.scrollRestoration = 'auto'; }));
        // Letters that arrive late can change how lines break further up.
        document.fonts?.ready.then(() => { if (Math.abs(window.scrollY - at) < 2) land(); });
      });
    }
  }
  watch(); label();

  addEventListener('scroll', () => { lastScroll = performance.now(); }, {passive: true});
  addEventListener('scrollend', save); addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  // Someone who is tapping, typing or holding the screen is busy, and is not asked anything.
  const use = () => { lastUse = performance.now(); };
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'toggle', 'touchstart', 'touchend', 'touchcancel']) addEventListener(type, use, {passive: true, capture: true});
  addEventListener('pointerdown', () => { held = true; }, true);
  for (const type of ['pointerup', 'touchend', 'touchcancel', 'blur']) addEventListener(type, () => { held = false; }, true);
  setInterval(() => { if (document.visibilityState === 'visible') { activeMs += 250; tell('tick'); } }, 250);

  const page = {
    get state() { return state; }, get activeMs() { return activeMs; }, direct, query, nodes, flow, onScreen,
    get idleMs() { return performance.now() - lastScroll; }, get sinceUse() { return held ? 0 : performance.now() - lastUse; },
    /** A frame as tall as the page shows everything at once. There is no reading place to return to, so nothing opens by itself. */
    get tall() { return innerHeight > 1900 || innerHeight > document.documentElement.scrollHeight * .7; },
    get canUndo() { return state.past.length > 0; }, say,
    listen: listener => listeners.push(listener),
    answer, again, demos,
    /** Goes one answer back. Seen parts stay, as always. */
    undo: () => { if (!state.past.length) return null; const last = state.past.at(-1); state = {...state, past: state.past.slice(0, -1)}; return answer(last, {undoing: true}); },
    set: values => { state = {...state, ...values}; save(); },
    aboutOf: id => answerOf(id)?.about ?? '', pillOf: id => answerOf(id)?.pill ?? '', titleOf: id => CONTENT[id][state.shown[id]].title, still,
    /** Goes to a part because the visitor asked to. It is there at once, and near ones are reached by scrolling. */
    goTo(node) {
      node.classList.remove('is-forming');
      const far = Math.abs(node.getBoundingClientRect().top) > innerHeight * 2.2;
      node.scrollIntoView({behavior: far || calm.matches ? 'instant' : 'smooth', block: 'start'});
      node.querySelector('h1, h2').focus({preventScroll: true});
    },
    /** Puts the keyboard at what is on screen, so the next Tab goes on from there and not from somewhere above. */
    focusHere() {
      const top = document.querySelector('.w-header').getBoundingClientRect().bottom, inView = item => { const box = item.getBoundingClientRect(); return box.height && box.top >= top - 1 && box.top < innerHeight - 24; };
      const controls = [...document.querySelectorAll('main a[href], main button:not([disabled]), main summary')].filter(item => item.offsetParent);
      // A heading only serves if the control after it is on the screen too.
      const leads = heading => { const next = controls.find(item => heading.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING); return !next || inView(next); };
      const spot = [...document.querySelectorAll('main h1, main h2, main h3')].find(item => inView(item) && leads(item)) ?? controls.find(inView) ?? holding();
      if (!spot) return;
      if (!spot.matches('a, button, summary, [tabindex]')) spot.tabIndex = -1;
      spot.focus({preventScroll: true});
    },
    /** Room for the line under the header, so the keyboard never lands behind it. */
    head: height => { html.style.setProperty('--line', height ? `${height}px` : '0px'); },
    /** Keeps focused things clear of a panel at the foot of the screen. */
    foot: height => {
      const last = document.querySelector('.w-foot');
      html.style.scrollPaddingBottom = height ? `${height + 16}px` : '';
      // The end of the page can be scrolled clear of the panel. Room is only taken away while that does not move anything.
      const now = parseFloat(last.style.marginBottom) || 0, next = height ? height + 24 : 0;
      if (next > now || last.getBoundingClientRect().bottom > innerHeight) last.style.marginBottom = next ? `${next}px` : '';
    }
  };

  // ---- Header, menu and the "how this works" switch -------------------------------------------------------------
  const menu = document.querySelector('[data-menu]'), panel = document.getElementById('menu');
  const openMenu = on => { menu.setAttribute('aria-expanded', String(on)); panel.classList.toggle('is-open', on); };
  menu.addEventListener('click', () => openMenu(menu.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('click', event => { if (event.target.closest('a')) openMenu(false); });
  addEventListener('keydown', event => { if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { openMenu(false); menu.focus(); } });
  document.addEventListener('click', event => { if (!event.target.closest('.w-header')) openMenu(false); });
  document.querySelector('.w-header').addEventListener('focusout', event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) openMenu(false); });
  // A jump lands on the heading, so the keyboard and a screen reader continue from there.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]'), target = link && document.getElementById(link.hash.slice(1));
    if (target) requestAnimationFrame(() => (target.querySelector('h1, h2') ?? target).focus({preventScroll: true}));
  });

  const how = document.querySelector('[data-how-switch]'), bar = document.querySelector('[data-how-bar]');
  bar.querySelector('[data-how-more]').addEventListener('click', event => { const on = event.currentTarget.getAttribute('aria-expanded') !== 'true'; event.currentTarget.setAttribute('aria-expanded', String(on)); bar.classList.toggle('is-open', on); });
  const showHow = on => { how.setAttribute('aria-checked', String(on)); html.toggleAttribute('data-how-on', on); bar.hidden = !on; };
  how.addEventListener('click', () => { const on = how.getAttribute('aria-checked') !== 'true'; still(() => showHow(on)); openMenu(false); page.set({how: on}); });
  bar.addEventListener('click', event => {
    const what = event.target.closest('button')?.dataset.howDo;
    if (what === 'ask') ask(page, {asked: true});
    if (what === 'fresh') { activeMs = 0; page.set({asked: null, letter: false, quiet: false}); again(null); tell('fresh'); }
    if (what === 'off') { still(() => showHow(false)); page.set({how: false}); (how.offsetParent ? how : menu).focus({preventScroll: true}); }
  });
  showHow(state.how || query.get('show') === 'how');

  document.addEventListener('click', event => {
    if (event.target.closest('[data-ask]')) ask(page, {asked: true, from: event.target.closest('[data-ask]')});
    const here = event.target.closest('[data-block]') ?? undefined;
    if (event.target.closest('[data-usual]')) { answer(null); say('The parts after this one are the usual page again.'); tell('usual', here); }
    if (event.target.closest('[data-line-undo]')) { page.undo(); say('Put back.'); tell('undone', here); }
  });
  return page;
}
