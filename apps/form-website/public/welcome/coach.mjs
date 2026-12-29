// WQ3. The coach keeps the reader company. On a wide screen it has a margin of its own, with one quiet line beside
// each part. After some reading it asks its question there. On a small screen it opens at the foot of the screen.
// It never takes the keyboard, and its button opens it again at any time.
import {ANSWERS, NOTES, OPENING_TALK, PROMISE, answerOf} from './content.mjs';
import {startPage} from './page.mjs';
import {esc, parts} from './views.mjs';

const corner = document.querySelector('[data-coach]'), toggles = document.querySelectorAll('[data-coach-toggle]'), panel = corner.querySelector('[data-coach-panel]'), log = corner.querySelector('[data-coach-log]'), acts = corner.querySelector('[data-coach-act]');
const wide = matchMedia('(min-width: 75rem)'), small = matchMedia('(max-width: 40rem)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const OPENING = 'What would you like form to help with? I will show you the parts that matter for that.';
let mode = 'note', start = null, beside = 'top', saidFrom = 0, leaving = null;

const isOpen = () => !panel.hidden;
/** Lets the panel take its new size softly instead of jumping to it. */
function soften(change) {
  const from = panel.hidden ? 0 : panel.offsetHeight;
  change();
  if (!from || panel.hidden || calm.matches) return;
  const to = panel.offsetHeight;
  if (from !== to) panel.animate([{height: `${from}px`, overflow: 'hidden'}, {height: `${to}px`, overflow: 'hidden'}], {duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)'});
  for (const part of [log, acts]) part.animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: 'ease-out'});
}
/** The panel fades when it folds by itself. Anything the reader does in that moment keeps it here. */
const stay = () => { leaving?.cancel(); leaving = null; };
/** The end of the page can always be scrolled clear of the panel, whatever size it has now. */
const room = () => { if (isOpen() && !wide.matches) page.foot(panel.offsetHeight); };
/** The button is pressed only while the coach is really talking, not for its quiet line. */
const mark = () => toggles.forEach(item => item.setAttribute('aria-expanded', String(isOpen() && !(wide.matches && mode === 'note'))));
function open(focus, brief = false) {
  stay(); saidFrom = window.scrollY; panel.hidden = false; corner.classList.toggle('is-brief', brief && !wide.matches); corner.classList.add('is-open');
  room(); mark(); away();
  if (focus) panel.querySelector('[data-coach-title]').focus({preventScroll: true});
}
function hide(focus = true) {
  panel.hidden = true; stay(); page.foot(0); corner.classList.remove('is-open'); mark();
  if (focus) [...toggles].find(item => item.offsetParent)?.focus({preventScroll: true});
}
/** Closing the question leaves the quiet line on a wide screen. Closing the quiet line leaves only the button. */
function shut(focus = true) {
  if (page.state.asked === null || page.state.asked === 'open') page.set({asked: 'no'});
  if (wide.matches && mode !== 'note') { soften(note); if (focus) acts.querySelector('button').focus({preventScroll: true}); return; }
  if (wide.matches) page.set({quiet: true});
  hide(focus);
}
const page = startPage({ask: () => { soften(() => question()); open(true); }});

const line = (who, text) => `<div class="t-line t-${who}"><dt>${who === 'you' ? 'You' : 'Coach'}</dt><dd>${text}</dd></div>`;
const act = (id, label, kind = 'quiet') => `<button type="button" class="w-btn w-btn-${kind}" data-coach-do="${id}">${label}</button>`;
const set = (next, words, buttons) => { stay(); mode = next; saidFrom = window.scrollY; corner.dataset.mode = next; log.innerHTML = words; acts.innerHTML = buttons; room(); mark(); away(); };
function note() {
  set('note', line('coach', esc(NOTES[beside])), act('ask', page.state.answer ? 'Change my answer' : 'Fit this page to me'));
}
function question() {
  const now = page.state.answer;
  set('ask', line('coach', esc(now ? 'Of course. What is closest?' : OPENING)), `<div class="c-picks" role="group" aria-label="Your answer">${ANSWERS.map(answer => `<button type="button" data-pick="${answer.id}" aria-pressed="${answer.id === now}">${esc(small.matches ? answer.short : answer.label)}</button>`).join('')}</div><div class="corner-row">${act('more', 'Answer', 'main')}${act('not-now', now ? 'Leave it as it is' : 'Not now')}</div>`);
}
const undo = () => page.canUndo ? act('undo', 'Undo') : '';
function answered(id, result, say = true) {
  start = result.start;
  const said = line('you', esc(answerOf(id).label));
  let words;
  if (result.none) { words = 'You have already seen every part of this page, so I left it alone. I can start it again from the top for you.'; set('done', said + line('coach', words), act('again', 'Start from the top', 'main') + act('change', 'Change')); }
  else if (result.skipped) { words = `The parts you skipped, further up, are now ${id === 'looking' ? 'the usual page' : `about ${answerOf(id).about}`}.`; set('done', said + line('coach', words), act('up', 'Take me there', 'main') + undo() + act('change', 'Change')); }
  else if (id === 'looking') { words = 'Then take your time. The page stays as it is, and I am here if you want something.'; set('done', said + line('coach', words), act('close', 'Close', 'main') + act('change', 'Change')); }
  else { words = `The rest of this page is now about ${answerOf(id).about}.`; set('done', said + line('coach', `${esc(words)} <span class="c-more">${esc(PROMISE[id])}</span>`), act('on', 'Take me there', 'main') + undo() + act('change', 'Change')); }
  if (say) page.say(words);
}
const settle = text => { set('done', line('coach', text), act('close', 'Close', 'main') + act('change', 'Answer again')); page.say(text); };
/** After a change inside the panel, the keyboard goes to the first thing there is to do next. */
const follow = () => (acts.querySelector('.w-btn-main') ?? acts.querySelector('button')).focus({preventScroll: true});

toggles.forEach(item => item.addEventListener('click', () => {
  if (isOpen() && !(wide.matches && mode === 'note')) return shut();
  page.set({quiet: false});
  // With an answer in place it shows what was changed. Otherwise it asks.
  if (mode === 'note' || !page.state.answer) soften(question);
  open(true);
}));
panel.addEventListener('click', event => {
  stay();
  if (event.target.closest('[data-coach-close]')) return shut();
  const pick = event.target.closest('[data-pick]')?.dataset.pick;
  if (pick) { soften(() => answered(pick, page.answer(pick))); return follow(); }
  const what = event.target.closest('[data-coach-do]')?.dataset.coachDo;
  if (what === 'more') { soften(() => { corner.classList.remove('is-brief'); room(); }); acts.querySelector('[data-pick]').focus({preventScroll: true}); }
  if (what === 'not-now' || what === 'close') shut();
  if (what === 'change' || what === 'ask') { soften(question); acts.querySelector('button').focus({preventScroll: true}); }
  if (what === 'undo') { page.undo(); soften(() => settle('Put back, as it was before your last answer.')); follow(); }
  if (what === 'again') { if (!wide.matches) hide(false); page.again(page.state.answer); }
  if (what === 'on' || what === 'up') { wide.matches ? soften(note) : hide(false); page.goTo(page.nodes.get(what === 'up' ? page.state.order.find(id => !page.state.seen.includes(id)) : start) ?? page.nodes.get('end')); }
});
corner.addEventListener('keydown', event => { if (event.key === 'Escape' && isOpen()) { event.stopPropagation(); shut(); } });

/** The quiet line has no ground of its own, so it steps aside where a part of the page needs the full width. */
const full = document.querySelectorAll('.w-open, .s-record, .s-end, .w-foot');
const talk = document.querySelector('.w-open-talk');
function away() {
  const over = talk && wide.matches && mode !== 'note' && isOpen() && panel.getBoundingClientRect(), spot = over && talk.getBoundingClientRect();
  talk?.parentElement.classList.toggle('is-under', Boolean(over && over.left < spot.right && over.right > spot.left && over.top < spot.bottom && over.bottom > spot.top));
  const height = mode === 'note' && wide.matches && isOpen() ? panel.offsetHeight : 0, from = innerHeight - height - 56;
  corner.classList.toggle('is-away', height > 0 && [...full].some(item => { const box = item.getBoundingClientRect(); return box.top < innerHeight - 8 && box.bottom > from; }));
}
let drawing = 0;
const redraw = () => { drawing ||= requestAnimationFrame(() => { drawing = 0; away(); }); };
addEventListener('scroll', redraw, {passive: true}); addEventListener('resize', redraw);

/** Once the reader has moved on by most of a screen, the coach folds away again and hides nothing. Its button stays. */
function fold() {
  if (leaving || mode === 'note' || !isOpen() || Math.abs(window.scrollY - saidFrom) < innerHeight * .8 || panel.querySelector(':focus-visible')) return;
  if (page.state.asked === 'open') page.set({asked: 'no'});
  if (wide.matches && !page.state.quiet) return soften(note);
  if (calm.matches) return hide(false);
  leaving = panel.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'translateY(1.2rem)'}], {duration: 240, easing: 'ease-in', fill: 'forwards'});
  leaving.onfinish = () => hide(false);
}

/** The first exchange on the page works like the ones further down. */
const first = {topic: 0, answer: null, applied: false};
function drawFirst() {
  const box = talk.querySelector('[data-open-talk]'), kept = page.demos.opening;
  Object.assign(first, {applied: Boolean(kept), also: kept?.also});
  box.innerHTML = parts.talkLog(OPENING_TALK, first);
  return box;
}
if (page.demos.opening) drawFirst();
talk.addEventListener('click', event => {
  const what = event.target.closest('[data-do]')?.dataset.do;
  if (what !== 'apply' && what !== 'undo') return;
  page.demos.accept(what === 'apply');
  const box = drawFirst();
  box.querySelector('button').focus({preventScroll: true});
  page.say(first.applied ? box.querySelector('.t-said').textContent : 'Put back.');
});

/** The quiet line follows the part in the middle of the screen. It is not announced, so it never interrupts. */
function follows() {
  if (page.idleMs < 200) return;
  const middle = innerHeight * .45;
  const block = [...document.querySelectorAll('[data-block]')].find(item => { const box = item.getBoundingClientRect(); return box.top <= middle && box.bottom > middle; });
  if (!block || block.id === beside || !NOTES[block.id]) return;
  beside = block.id;
  if (mode === 'note' && isOpen()) { log.innerHTML = line('coach', esc(NOTES[beside])); if (!calm.matches) log.animate([{opacity: 0}, {opacity: 1}], {duration: 320, easing: 'ease-out'}); }
}
page.listen((what, result) => {
  // The line in the page already says what happened. The coach only stops talking about the old answer.
  if ((what === 'usual' || what === 'undone') && mode !== 'ask') { soften(note); if (!wide.matches) hide(false); }
  if (what === 'restarted') { page.state.answer && soften(() => answered(page.state.answer, result)); if (wide.matches) open(false); }
  if (what === 'again') { beside = 'top'; note(); if (wide.matches) open(false); }
  if (what === 'fresh') { page.set({asked: null, quiet: false}); beside = 'top'; note(); wide.matches ? open(false) : hide(false); }
  if (what !== 'tick') return;
  fold(); follows();
  if (!page.direct && !page.tall && page.state.asked === null && page.state.seen.length >= 1 && page.activeMs > 7000 && page.idleMs > 1000 && page.sinceUse > 5000 && window.scrollY > 200 && !corner.classList.contains('is-away') && talk.getBoundingClientRect().bottom < 80 && !document.querySelector('.w-nav.is-open')) speak();
});
function speak() { page.set({asked: 'open'}); soften(question); open(false, true); page.say('The coach has a question. You can answer it, or leave it.'); }
wide.addEventListener('change', () => { if (wide.matches && !page.state.quiet) open(false); else if (!wide.matches && mode === 'note') hide(false); corner.classList.remove('is-brief'); });

if (page.state.answer) start = page.state.order.find(id => !page.state.seen.includes(id)) ?? 'end';
if (page.state.asked === 'open') question(); else note();
if (page.state.asked === 'open' || (wide.matches && !page.state.quiet)) open(false, true);
const show = page.query.get('show'), wanted = page.query.get('for');
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (show === 'question') { question(); open(false, true); }
  if (wanted && answerOf(wanted)) { answered(wanted, page.answer(wanted)); open(false); }
}));
