// WQ1. After some real reading, one large panel asks once. A no is final for this tab. Later, and never with the
// question, one invitation to a letter appears. It is a picture of the idea and takes no address.
import {PROMISE} from './content.mjs';
import {startPage} from './page.mjs';

const dialog = document.querySelector('[data-ask-panel]'), bar = document.querySelector('[data-bar]'), letter = document.querySelector('[data-letter]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let cameFrom = null, picking = false, settledAt = 0, seenAtSettle = 0;

function open(page, {from = null} = {}) {
  if (dialog.open) return;
  cameFrom = from ?? document.activeElement;
  bar.hidden = true; letter.hidden = true;
  const now = page.state.answer;
  dialog.querySelectorAll('[data-pick]').forEach(item => { item.toggleAttribute('data-now', item.dataset.pick === now); item.querySelector('[data-now-text]').hidden = item.dataset.pick !== now; });
  dialog.querySelector('[data-no-text]').textContent = now ? 'Leave it as it is' : 'No thanks, keep the usual page';
  dialog.classList.remove('is-picked');
  if (page.state.asked === null) page.set({asked: 'open'});
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('h2').focus({preventScroll: true});
}
const page = startPage({ask: open});

function settle() { settledAt = page.activeMs; seenAtSettle = page.state.seen.length; }
function close() {
  dialog.close();
  // Back to where the reader was. Focus returns without moving the page.
  const back = cameFrom?.isConnected && cameFrom !== document.body && cameFrom.offsetParent ? cameFrom : [...document.querySelectorAll('[data-block]')].find(block => block.getBoundingClientRect().bottom > 120)?.querySelector('h1, h2');
  back?.focus({preventScroll: true});
}
function decline() {
  if (picking) return;
  if (page.state.asked !== 'yes') page.set({asked: 'no'});
  settle(); close();
}
dialog.addEventListener('cancel', event => { event.preventDefault(); decline(); });
dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.closest('[data-no]')) return decline();
  const pick = event.target.closest('[data-pick]');
  if (!pick || picking) return;
  picking = true; pick.setAttribute('data-now', ''); dialog.classList.add('is-picked');
  setTimeout(() => { picking = false; close(); fit(pick.dataset.pick); settle(); }, calm.matches ? 0 : 520);
});

/** One short line at the foot of the screen, with a way back beside it. */
function say(text, buttons) {
  bar.querySelector('[data-bar-text]').innerHTML = text;
  bar.querySelector('[data-bar-act]').innerHTML = buttons.map(([id, label]) => `<button type="button" data-bar-do="${id}">${label}</button>`).join('');
  bar.hidden = false;
}
function fit(id) {
  const result = page.answer(id);
  if (result.none) return say('You have already seen every part of this page, so nothing was changed.', [['again', 'Read it from the top for this answer']]);
  if (id === 'looking') return say('The page stays as it is.', [['change', 'Change my answer']]);
  say(`The rest of this page now fits your answer: <strong>${page.labelOf(id)}</strong>. <span class="fitbar-next">${PROMISE[id]}</span>`, [['undo', 'Undo'], ['change', 'Change']]);
}
bar.addEventListener('click', event => {
  const what = event.target.closest('button')?.dataset.barDo;
  if (what === 'close') bar.hidden = true;
  if (what === 'undo') { page.undo(); say('Put back. The rest of the page is as it was.', [['change', 'Answer again']]); bar.querySelector('[data-bar-act] button').focus({preventScroll: true}); }
  if (what === 'change') open(page, {from: null});
  if (what === 'again') { bar.hidden = true; page.again(page.state.answer); }
});

page.listen(what => {
  if (what === 'usual') say('The parts you have not reached are back to the usual page.', [['change', 'Answer again']]);
  if (what === 'fresh') { bar.hidden = true; letter.hidden = true; settledAt = 0; }
  if (what !== 'tick' || dialog.open) return;
  const {asked, seen} = page.state;
  // Once the reader reaches the first shaped part, the line there takes over from the bar.
  if (!bar.hidden && asked === 'yes' && Object.keys(page.state.lines).some(id => page.state.seen.includes(id)) && page.activeMs - settledAt > 6000 && !bar.contains(document.activeElement)) bar.hidden = true;
  // Real reading: two parts below the opening, some time, and a pause in scrolling and tapping.
  if (!page.direct && asked === null && seen.length >= 2 && !seen.includes('end') && page.activeMs > 14000 && page.idleMs > 1400 && page.sinceUse > 5000 && !document.querySelector('.w-nav.is-open')) return open(page);
  // The letter waits for the end of the page and for the question to be long settled.
  // A reader who went straight to the end was never asked, and will not be: the question needs parts still ahead.
  const settled = asked === 'yes' || asked === 'no' ? page.activeMs - settledAt > 20000 && seen.length > seenAtSettle : page.activeMs > 40000;
  if (!page.direct && !page.state.letter && settled && bar.hidden && page.onScreen.has('end') && page.idleMs > 1500 && page.sinceUse > 5000) invite();
});

function invite() {
  page.set({letter: true});
  const about = {move: 'moving more easily', strong: 'getting stronger', back: 'starting again after a break', joint: 'training around a sore spot', years: 'staying strong over the years'}[page.state.answer] ?? 'strength and movement';
  letter.querySelector('[data-letter-about]').textContent = about;
  letter.querySelector('[data-letter-yes]').hidden = false; letter.querySelector('[data-letter-said]').textContent = '';
  letter.hidden = false;
}
letter.addEventListener('click', event => {
  if (event.target.closest('[data-letter-no]')) { letter.hidden = true; document.querySelector('#end h2').focus({preventScroll: true}); }
  if (event.target.closest('[data-letter-yes]')) { event.target.closest('[data-letter-yes]').hidden = true; letter.querySelector('[data-letter-said]').textContent = 'Nothing was sent, and no address was asked for. In the finished site, the form to sign up would open here.'; letter.querySelector('[data-letter-no]').focus(); }
});
addEventListener('keydown', event => { if (event.key === 'Escape' && !letter.hidden && letter.contains(document.activeElement)) letter.querySelector('[data-letter-no]').click(); });

const show = page.query.get('show'), wanted = page.query.get('for');
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (show === 'question') open(page);
  if (wanted && document.querySelector(`[data-pick="${CSS.escape(wanted)}"]`)) fit(wanted);
  if (show === 'letter') { document.getElementById('end').scrollIntoView({behavior: 'instant', block: 'center'}); invite(); }
}));
