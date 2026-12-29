// WQ2. The question is a part of the page. Nothing covers anything. The page below it forms from the answer.
import {PROMISE} from './content.mjs';
import {startPage} from './page.mjs';

const section = document.getElementById('question'), reply = section.querySelector('[data-reply-box]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function go(target, focus) {
  target.scrollIntoView({behavior: 'instant', block: 'start'});
  focus?.focus({preventScroll: true});
}
const page = startPage({ask: () => go(section, section.querySelector('h2'))});

let start = null, nothing = false;
function paint(text = '', actions = []) {
  const now = page.state.answer;
  section.querySelectorAll('[data-pick]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.pick === now)));
  section.dataset.tone = now ?? '';
  section.toggleAttribute('data-nothing', nothing);
  if (!text) return;
  reply.querySelector('[data-reply-text]').innerHTML = text;
  reply.querySelector('[data-reply-act]').innerHTML = actions.map(([id, label, kind]) => `<button type="button" class="w-btn w-btn-${kind}" data-reply-do="${id}">${label}</button>`).join('');
  reply.classList.remove('is-new'); void reply.offsetWidth; if (!calm.matches) reply.classList.add('is-new');
}
const idle = () => { nothing = false; paint('Choose what is closest, or keep reading. Without an answer you get the whole usual page.', [['on', 'Keep reading', 'quiet']]); };
function answered(id, result) {
  start = result?.start ?? null; nothing = Boolean(result?.none);
  if (result?.none) return paint('You have already seen every part of this page, so nothing was changed.', [['again', 'Read it from the top for this answer', 'main']]);
  if (id === 'looking') return paint(PROMISE.looking, [['on', 'Keep reading', 'main']]);
  paint(`<strong>The page below now fits your answer.</strong> <span class="q-next">${PROMISE[id]}</span>`, [['on', 'Keep reading', 'main'], ['undo', 'Undo', 'quiet'], ['usual', 'Usual page', 'quiet']]);
}
section.addEventListener('click', event => {
  const pick = event.target.closest('[data-pick]');
  if (pick) return answered(pick.dataset.pick, page.answer(pick.dataset.pick));
  const what = event.target.closest('[data-reply-do]')?.dataset.replyDo;
  if (what === 'on') { const next = start && !page.state.seen.includes(start) ? page.nodes.get(start) : section.nextElementSibling; go(next, next.querySelector('h2')); }
  if (what === 'undo') { page.undo(); const now = page.state.answer; if (now) answered(now, {start}); else { paint('Put back. The page below is as it was.', [['on', 'Keep reading', 'quiet']]); } section.querySelector(`[data-pick${now ? `="${now}"` : ''}]`).focus({preventScroll: true}); }
  if (what === 'usual') { page.answer(null); idle(); section.querySelector('[data-pick]').focus({preventScroll: true}); }
  if (what === 'again') page.again(page.state.answer);
});
page.listen(what => { if (what === 'usual' || what === 'fresh' || what === 'again') idle(); });
if (page.state.answer) answered(page.state.answer, {start: page.state.order.find(id => !page.state.seen.includes(id)) ?? null}); else idle();

const show = page.query.get('show'), wanted = page.query.get('for');
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (show === 'question' || wanted) go(section);
  if (wanted && section.querySelector(`[data-pick="${CSS.escape(wanted)}"]`)) requestAnimationFrame(() => requestAnimationFrame(() => answered(wanted, page.answer(wanted))));
}));
