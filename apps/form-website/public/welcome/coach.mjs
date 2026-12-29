// WQ3. The coach speaks up once in the corner. It never takes the keyboard or covers the reading, and its button
// opens it again at any time.
import {ANSWERS, PROMISE, answerOf} from './content.mjs';
import {startPage} from './page.mjs';
import {esc} from './views.mjs';

const corner = document.querySelector('[data-coach]'), toggle = corner.querySelector('[data-coach-toggle]'), panel = corner.querySelector('[data-coach-panel]'), log = corner.querySelector('[data-coach-log]'), acts = corner.querySelector('[data-coach-act]');
const OPENING = 'May I ask what brings you here? I can fit the rest of this page to it.';
let mode = 'ask', start = null;

const small = matchMedia('(max-width: 40rem)');
const isOpen = () => !panel.hidden;
/** On a phone the coach first says one line. The answers open when the visitor wants them. */
function open(focus, brief = false) {
  panel.hidden = false; corner.classList.toggle('is-brief', brief && small.matches); toggle.setAttribute('aria-expanded', 'true'); corner.classList.add('is-open');
  if (focus) panel.querySelector('[data-coach-title]').focus({preventScroll: true});
}
function shut(focus = true) {
  panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); corner.classList.remove('is-open');
  if (page.state.asked === null || page.state.asked === 'open') page.set({asked: 'no'});
  if (focus) toggle.focus({preventScroll: true});
}
const page = startPage({ask: () => { if (page.state.answer) question('Of course. What is closest?'); open(true); }});

const line = (who, text) => `<div class="t-line t-${who}"><dt>${who === 'you' ? 'You' : 'Coach'}</dt><dd>${text}</dd></div>`;
const act = (id, label, kind = 'quiet') => `<button type="button" class="w-btn w-btn-${kind}" data-coach-do="${id}">${label}</button>`;
function question(text = OPENING) {
  mode = 'ask';
  log.innerHTML = line('coach', esc(text));
  acts.innerHTML = `<div class="c-picks" role="group" aria-label="Your answer">${ANSWERS.map(answer => `<button type="button" data-pick="${answer.id}" aria-pressed="${answer.id === page.state.answer}">${esc(small.matches ? answer.short : answer.label)}</button>`).join('')}</div><div class="corner-row">${act('more', 'Answer', 'main')}${act('not-now', page.state.answer ? 'Leave it as it is' : 'Not now')}</div>`;
}
function answered(id, result) {
  mode = 'done'; start = result.start;
  const said = line('you', esc(answerOf(id).label));
  if (result.none) { log.innerHTML = said + line('coach', 'Thank you. You have already seen every part of this page, so I left it alone. I can start it again from the top for you.'); acts.innerHTML = act('again', 'Start from the top', 'main') + act('change', 'Change my answer'); }
  else if (id === 'looking') { log.innerHTML = said + line('coach', 'Then take your time. The page stays as it is, and I am here if you want something.'); acts.innerHTML = act('close', 'Close', 'main') + act('change', 'Change my answer'); }
  else { log.innerHTML = said + line('coach', `Thank you. What you have read stays as it is, and the rest now fits. ${esc(PROMISE[id])}`); acts.innerHTML = act('on', 'Take me there', 'main') + act('undo', 'Undo') + act('change', 'Change') + act('usual', 'Show the usual page'); }
}
const settle = text => { mode = 'done'; log.innerHTML = line('coach', text); acts.innerHTML = act('close', 'Close', 'main') + act('change', 'Answer again'); };
/** After a change inside the panel, the keyboard goes to the first thing there is to do next. */
const follow = () => (acts.querySelector('.w-btn-main') ?? acts.querySelector('button')).focus({preventScroll: true});

toggle.addEventListener('click', () => { if (isOpen()) return shut(); if (mode === 'ask') question(); open(true); });
panel.addEventListener('click', event => {
  if (event.target.closest('[data-coach-close]')) return shut();
  const pick = event.target.closest('[data-pick]')?.dataset.pick;
  if (pick) { answered(pick, page.answer(pick)); return follow(); }
  const what = event.target.closest('[data-coach-do]')?.dataset.coachDo;
  if (what === 'more') { corner.classList.remove('is-brief'); acts.querySelector('[data-pick]').focus({preventScroll: true}); }
  if (what === 'not-now' || what === 'close') shut();
  if (what === 'change') { question('Of course. What is closest?'); acts.querySelector('button').focus({preventScroll: true}); }
  if (what === 'undo') { page.undo(); settle('Put back. The rest of the page is as it was.'); follow(); }
  if (what === 'usual') { page.answer(null); settle('The parts you have not reached are back to the usual page.'); follow(); }
  if (what === 'again') { shut(false); page.again(page.state.answer); }
  if (what === 'on') { const next = page.nodes.get(start) ?? page.nodes.get('end'); shut(false); next.scrollIntoView({behavior: 'instant', block: 'start'}); next.querySelector('h2').focus({preventScroll: true}); }
});
corner.addEventListener('keydown', event => { if (event.key === 'Escape' && isOpen()) { event.stopPropagation(); shut(); } });
page.listen(what => {
  if (what === 'usual') settle('The parts you have not reached are back to the usual page.');
  if (what === 'fresh') { shut(false); page.set({asked: null}); question(); }
  if (what !== 'tick' || page.direct) return;
  if (page.state.asked === null && page.state.seen.length >= 1 && page.activeMs > 7000 && page.idleMs > 1000 && page.sinceUse > 5000 && window.scrollY > 200 && !document.querySelector('.w-nav.is-open')) { page.set({asked: 'open'}); question(); open(false, true); }
});

if (page.state.answer) answered(page.state.answer, {start: page.state.order.find(id => !page.state.seen.includes(id)) ?? 'end'}); else question();
const show = page.query.get('show'), wanted = page.query.get('for');
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (show === 'question') open(false, true);
  if (wanted && answerOf(wanted)) { answered(wanted, page.answer(wanted)); open(false); }
}));
