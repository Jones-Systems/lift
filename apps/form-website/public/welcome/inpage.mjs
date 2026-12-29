// WQ2. The question is a part of the page. Nothing covers anything. The page below it forms from the answer,
// and the list beside the question shows what comes next while it does.
import {answerOf} from './content.mjs';
import {startPage} from './page.mjs';
import {nextList} from './views.mjs';

const section = document.getElementById('question'), reply = section.querySelector('[data-reply-box]'), next = section.querySelector('[data-next]');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 60rem)');
const home = document.createComment('reply'); reply.before(home);
const rowOf = id => section.querySelector(`[data-pick="${CSS.escape(id ?? '')}"]`);
const page = startPage({ask: () => page.goTo(section)});
let start = null, nothing = false;

/** Changes something and leaves one row exactly where the finger is. */
function keep(row, change) {
  const box = row?.getBoundingClientRect();
  if (!box || box.bottom < 0 || box.top > innerHeight) return page.still(change);
  change();
  window.scrollBy({top: row.getBoundingClientRect().top - box.top, behavior: 'instant'});
}
/** On a narrow screen the reply opens under the chosen answer. On a wide one it stands beside the list. */
function settle() {
  const row = narrow.matches ? rowOf(page.state.answer) : null;
  if (row) { if (reply.parentElement !== row.parentElement) row.after(reply); } else if (home.nextSibling !== reply) home.after(reply);
}
function list() {
  nextList(page.state.order, page.titleOf).forEach((html, at) => {
    if (next.children[at]?.outerHTML === html) return;
    const box = document.createElement('ol'); box.innerHTML = html;
    const item = box.firstChild; next.children[at] ? next.children[at].replaceWith(item) : next.append(item);
    if (!calm.matches && page.state.answer) item.animate([{opacity: 0, transform: 'translateY(.8rem)'}, {opacity: 1, transform: 'none'}], {duration: 360, delay: at * 70, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards'});
  });
}
function paint(text, actions, {say = ''} = {}) {
  const now = page.state.answer;
  section.querySelectorAll('[data-pick]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.pick === now)));
  section.dataset.tone = now ?? '';
  section.toggleAttribute('data-nothing', nothing);
  reply.querySelector('[data-reply-text]').innerHTML = text;
  reply.querySelector('[data-reply-act]').innerHTML = actions.map(([id, label, kind]) => `<button type="button" class="${kind === 'link' ? 'w-link' : `w-btn w-btn-${kind}`}" data-reply-do="${id}">${label}</button>`).join('');
  settle(); list();
  if (say) page.say(say);
}
const idle = () => { nothing = false; paint('Choose what is closest, or keep reading. Without an answer you get the whole usual page.', [['on', 'Keep reading', 'quiet']]); };
const undo = () => page.canUndo ? [['undo', 'Undo', 'quiet']] : [];
function answered(id, result, say = true) {
  start = result?.start ?? null; nothing = Boolean(result?.none);
  const tell = text => ({say: say ? text : ''});
  if (nothing) { const text = 'You have already seen every part of this page, so nothing was changed.'; return paint(text, [['again', 'Read it again from the top', 'main']], tell(text)); }
  if (result?.skipped) { const text = `The parts you skipped, further up, are now ${id === 'looking' ? 'the usual page' : `about ${answerOf(id).about}`}.`; return paint(text, [['up', 'Go to the first one', 'main'], ...undo()], tell(text)); }
  if (id === 'looking') { const text = 'The page stays as it was written, in its usual order.'; return paint(text, [['on', 'Keep reading', 'main']], tell(text)); }
  const text = `The page below is now about ${answerOf(id).about}.`;
  paint(`<strong>${text}</strong>`, [['on', 'Keep reading', 'main'], ...undo(), ['usual', 'Usual page', 'link']], tell(text));
}
section.addEventListener('click', event => {
  const pick = event.target.closest('[data-pick]');
  if (pick) {
    keep(pick, () => answered(pick.dataset.pick, page.answer(pick.dataset.pick)));
    // The reply opened below the finger. If it reaches past the edge, the page follows it up, and never past the row.
    const past = reply.getBoundingClientRect().bottom + 16 - innerHeight, room = pick.getBoundingClientRect().top - document.querySelector('.w-header').offsetHeight - 16;
    if (narrow.matches && past > 0 && room > 0) window.scrollBy({top: Math.min(past, room), behavior: calm.matches ? 'instant' : 'smooth'});
    return;
  }
  const what = event.target.closest('[data-reply-do]')?.dataset.replyDo, was = rowOf(page.state.answer);
  if (what === 'on') page.goTo(start && !page.state.seen.includes(start) ? page.nodes.get(start) : section.nextElementSibling);
  if (what === 'undo') keep(was, () => {
    const result = page.undo();
    if (page.state.answer) answered(page.state.answer, result, false); else idle();
    page.say('Put back.');
    (rowOf(page.state.answer) ?? was ?? rowOf('move')).focus({preventScroll: true});
  });
  if (what === 'usual') keep(was, () => { page.answer(null); idle(); page.say('This is the usual page again.'); (was ?? rowOf('move')).focus({preventScroll: true}); });
  if (what === 'again') page.again(page.state.answer);
  if (what === 'up') page.goTo(page.nodes.get(page.state.order.find(id => !page.state.seen.includes(id))) ?? section);
});
page.listen((what, result) => {
  // The question may be above the reader now. It changes there without moving what is on screen.
  if (what === 'usual' || what === 'fresh' || what === 'again') page.still(idle, result);
  if (what === 'restarted') page.still(() => answered(page.state.answer, result));
  if (what === 'undone') page.still(() => page.state.answer ? answered(page.state.answer, null, false) : idle(), result);
});
narrow.addEventListener('change', settle);
if (page.state.answer) answered(page.state.answer, {start: page.state.order.find(id => !page.state.seen.includes(id)) ?? null}, false); else idle();

const show = page.query.get('show'), wanted = page.query.get('for');
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (show !== 'question' && !wanted) return;
  section.scrollIntoView({behavior: 'instant', block: 'start'});
  if (rowOf(wanted)) requestAnimationFrame(() => requestAnimationFrame(() => answered(wanted, page.answer(wanted))));
}));
