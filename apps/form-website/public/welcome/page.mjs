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
  const order = [...nodes.keys()], listeners = [];
  let state = {...fresh(order), lines: {}, how: false, letter: false}, before = null, activeMs = 0, lastScroll = 0;

  const read = () => { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } };
  const save = () => { if (direct) return; try { sessionStorage.setItem(key, JSON.stringify({v: 1, ...state, at: place()})); } catch { /* Kept in memory only. */ } };
  const tell = what => { for (const listener of listeners) listener(what); };

  // ---- Keeping the reader's place -------------------------------------------------------------------------------
  const blocks = () => [...document.querySelectorAll('[data-block]')];
  const holding = () => blocks().find(block => block.getBoundingClientRect().bottom > 1);
  function place() { const block = holding(); return block ? {id: block.id, top: Math.round(block.getBoundingClientRect().top)} : null; }
  function still(change) {
    const anchor = holding(), top = anchor?.getBoundingClientRect().top;
    change();
    const moved = anchor ? anchor.getBoundingClientRect().top - top : 0;
    if (Math.abs(moved) > .5) window.scrollBy({top: moved, behavior: 'instant'});
  }

  // ---- What is, and was, on screen ------------------------------------------------------------------------------
  // The section itself tells what is on screen now; its words (without the space around them) tell what was seen.
  const onScreen = new Set();
  function handle(records) {
    const seen = [];
    for (const {target, isIntersecting} of records) {
      const id = target.closest('[data-w]').dataset.w;
      if (target.dataset.w) isIntersecting ? onScreen.add(id) : onScreen.delete(id);
      else if (isIntersecting) seen.push(id);
    }
    mark(seen);
  }
  const observer = new IntersectionObserver(handle);
  function mark(ids) {
    const next = see(state, ids);
    if (next === state) return;
    for (const id of next.seen) if (!state.seen.includes(id)) nodes.get(id).classList.add('is-seen');
    state = next; label(); save(); tell('seen');
  }
  flow.addEventListener('focusin', event => { const id = event.target.closest('[data-w]')?.dataset.w; if (id) mark([id]); });

  // ---- Drawing --------------------------------------------------------------------------------------------------
  function draw(id) {
    const node = nodes.get(id), variant = state.shown[id], line = state.lines[id];
    node.dataset.for = variant;
    node.querySelector('[data-fitline]').innerHTML = line === undefined ? '' : fitLine(line);
    node.querySelector('[data-body]').innerHTML = sectionBody(id, variant);
    demos.forget(id);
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
      const tag = node.querySelector('.w-tag'), name = fits ? answerOf(state.shown[id]).label.toLowerCase() : 'the usual page';
      tag.innerHTML = `<b>${was ? 'Already seen, locked' : 'Not seen yet'}</b> ${fits ? `Shaped for: ${name}` : 'As on the usual page'}`;
      node.dataset.how = `${was ? 'seen' : 'ahead'}${fits ? ' shaped' : ''}`;
    }
    const sum = document.querySelector('[data-how-sum]');
    if (sum) sum.textContent = `${seen} of ${nodes.size} parts seen. ${shaped} shaped by an answer.`;
    const chip = document.querySelector('[data-chip]'), answer = answerOf(state.answer);
    chip.hidden = !answer || state.answer === 'looking';
    if (answer) chip.querySelector('b').textContent = answer.short;
    html.dataset.answer = state.answer ?? '';
  }

  // ---- The answer -----------------------------------------------------------------------------------------------
  /** Shapes every section that has not been seen. Returns the ids that changed, in page order. */
  function answer(id) {
    handle(observer.takeRecords());
    mark([...onScreen]);
    const first = state.order.findIndex(item => onScreen.has(item));
    const above = state.order.filter((item, at) => at < first || nodes.get(item).getBoundingClientRect().bottom <= 0);
    const was = state;
    let next = {...shape(state, id, ORDERS, {above}), asked: id ? 'yes' : state.asked};
    const lines = Object.fromEntries(Object.entries(state.lines).filter(([item]) => state.seen.includes(item)));
    const ahead = next.order.filter(item => !next.seen.includes(item) && !above.includes(item));
    const start = ahead.find(item => item !== 'end') ?? null;
    const fits = id && id !== 'looking', fitted = Object.values(next.shown).some(variant => variant !== NORMAL && variant !== 'looking');
    if (start && (fits || fitted)) lines[start] = id;
    next.lines = lines;
    const touched = new Set([...changed(was, next), ...order.filter(item => was.lines[item] !== lines[item])]);
    before = {answer: was.answer, asked: was.asked};
    state = next;
    still(() => {
      setOrder(was.order, next.order);
      for (const item of touched) if (was.shown[item] !== next.shown[item] || was.lines[item] !== lines[item]) draw(item);
    });
    for (const item of ahead) nodes.get(item).classList.toggle('is-forming', touched.has(item));
    label(); save(); tell('answer');
    return {ahead: ahead.filter(item => touched.has(item)), start: ahead[0] ?? null, none: ahead.length === 0};
  }
  /** Starts the page again from the top with an answer. Only ever on the visitor's own request. */
  function again(id) {
    const was = state.order;
    state = {...fresh(order), lines: {}, how: state.how, letter: state.letter, asked: state.asked};
    setOrder(was, order); order.forEach(draw);
    nodes.forEach(node => node.classList.remove('is-seen', 'is-forming'));
    window.scrollTo({top: 0, behavior: 'instant'});
    observer.takeRecords(); onScreen.clear();
    observer.disconnect(); watch();
    label(); save();
    // The browser reports what is on screen in the next frame. Those parts are then seen, and stay as they are.
    if (id) requestAnimationFrame(() => requestAnimationFrame(() => answer(id)));
    document.querySelector('#top h1').focus({preventScroll: true});
    tell('again');
  }
  function watch() { for (const node of nodes.values()) { observer.observe(node); observer.observe(node.querySelector('.w-in')); } }

  // ---- Start ----------------------------------------------------------------------------------------------------
  const demos = mountDemos(flow, topic => state.shown[topic]);
  for (const node of nodes.values()) node.insertAdjacentHTML('beforeend', '<p class="w-tag"></p>');
  const saved = direct ? null : read(), revived = revive(saved, order, answerIds);
  if (revived) {
    const lines = Object.fromEntries(Object.entries(saved.lines ?? {}).filter(([id, value]) => nodes.has(id) && (value === null || answerIds.includes(value))));
    state = {...state, ...revived, lines, how: saved.how === true, letter: saved.letter === true};
    delete state.at;
    setOrder(order, state.order);
    for (const id of order) if (state.shown[id] !== NORMAL || lines[id] !== undefined) draw(id);
    for (const id of state.seen) nodes.get(id).classList.add('is-seen');
    const how = performance.getEntriesByType('navigation')[0]?.type;
    const target = saved.at && document.getElementById(saved.at.id);
    if (target && (how === 'reload' || how === 'back_forward')) {
      history.scrollRestoration = 'manual';
      window.scrollTo({top: window.scrollY + target.getBoundingClientRect().top - saved.at.top, behavior: 'instant'});
    }
  }
  html.classList.remove('w-restoring'); html.classList.add('w-on');
  watch(); label();

  addEventListener('scroll', () => { lastScroll = performance.now(); }, {passive: true});
  addEventListener('scrollend', save); addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
  setInterval(() => { if (document.visibilityState === 'visible') { activeMs += 250; tell('tick'); } }, 250);

  const page = {
    get state() { return state; }, get activeMs() { return activeMs; }, direct, query, nodes, flow, onScreen,
    get idleMs() { return performance.now() - lastScroll; }, get sinceUse() { return demos.sinceUse; },
    listen: listener => listeners.push(listener),
    answer, again,
    undo: () => { const last = before; if (!last) return null; const result = answer(last.answer); state = {...state, asked: last.asked ?? state.asked}; save(); before = null; return result; },
    set: values => { state = {...state, ...values}; save(); },
    labelOf: id => answerOf(id)?.label.toLowerCase() ?? '', words: CONTENT
  };

  // ---- Header, menu and the "how this works" switch -------------------------------------------------------------
  const menu = document.querySelector('[data-menu]'), panel = document.getElementById('menu');
  const openMenu = on => { menu.setAttribute('aria-expanded', String(on)); panel.classList.toggle('is-open', on); };
  menu.addEventListener('click', () => openMenu(menu.getAttribute('aria-expanded') !== 'true'));
  panel.addEventListener('click', event => { if (event.target.closest('a')) openMenu(false); });
  addEventListener('keydown', event => { if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { openMenu(false); menu.focus(); } });
  document.addEventListener('click', event => { if (!event.target.closest('.w-header')) openMenu(false); });
  // A jump lands on the heading, so the keyboard and a screen reader continue from there.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]'), target = link && document.getElementById(link.hash.slice(1));
    if (target) requestAnimationFrame(() => target.querySelector('h1, h2')?.focus({preventScroll: true}));
  });

  const how = document.querySelector('[data-how-switch]'), bar = document.querySelector('[data-how-bar]');
  const showHow = on => { how.setAttribute('aria-checked', String(on)); html.toggleAttribute('data-how-on', on); bar.hidden = !on; };
  how.addEventListener('click', () => { const on = how.getAttribute('aria-checked') !== 'true'; showHow(on); openMenu(false); page.set({how: on}); });
  bar.addEventListener('click', event => {
    const what = event.target.closest('button')?.dataset.howDo;
    if (what === 'ask') ask(page, {asked: true});
    if (what === 'fresh') { page.set({asked: null, letter: false}); again(null); page.set({asked: null}); tell('fresh'); }
    if (what === 'off') { showHow(false); page.set({how: false}); how.focus({preventScroll: true}); }
  });
  showHow(state.how || query.get('show') === 'how');

  document.addEventListener('click', event => {
    if (event.target.closest('[data-ask]')) ask(page, {asked: true, from: event.target.closest('[data-ask]')});
    if (event.target.closest('[data-usual]')) { answer(null); tell('usual'); }
  });
  return page;
}
