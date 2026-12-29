// WQ1. After some real reading, one large panel asks once. A no is final for this tab. Later, and never with the
// question, one invitation to a letter appears. It is a picture of the idea and takes no address.
import {startPage} from './page.mjs';

const dialog = document.querySelector('[data-ask-panel]'), bar = document.querySelector('[data-bar]'), letter = document.querySelector('[data-letter]');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 60rem)'), foot = document.querySelector('.w-foot');
let cameFrom = null, picking = false, leaving = false, barFrom = 0, settledAt = 0, seenAtSettle = 0;

function open(page, {from = null} = {}) {
  if (dialog.open || leaving) return;
  cameFrom = from ?? document.activeElement;
  bar.hidden = true; page.head(0); letter.hidden = true;
  const now = page.state.answer;
  dialog.querySelectorAll('[data-pick]').forEach(item => { item.toggleAttribute('data-now', item.dataset.pick === now); item.querySelector('[data-now-text]').hidden = item.dataset.pick !== now; });
  dialog.querySelector('[data-no-text]').textContent = now ? 'Leave it as it is' : 'No thanks, keep the usual page';
  dialog.classList.remove('is-picked', 'is-leaving');
  if (page.state.asked === null) page.set({asked: 'open'});
  // In a frame as tall as the page there is no screen to fill, so the sheet lies where it was asked for.
  const box = from?.getBoundingClientRect?.();
  dialog.classList.toggle('is-tall', page.tall); document.documentElement.style.setProperty('--at', `${Math.max(0, Math.round((box?.top ?? 0) - 320))}px`);
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('h2').focus({preventScroll: true});
}
const page = startPage({ask: open});

function settle() { settledAt = page.activeMs; seenAtSettle = page.state.seen.length; }
/** Its words go first, then the empty sheet sinks away, and the reader is back. */
function close(then) {
  if (leaving) return;
  leaving = true; dialog.classList.add('is-leaving');
  setTimeout(() => { leaving = false; back(); dialog.classList.remove('is-leaving'); then?.(); }, calm.matches ? 0 : 460);
}
function back() {
  dialog.close();
  // Back to where the reader was. Focus returns to what is on screen, without moving the page.
  if (cameFrom?.isConnected && cameFrom !== document.body && cameFrom.offsetParent) cameFrom.focus({preventScroll: true}); else page.focusHere();
}
function decline() {
  if (picking) return;
  if (page.state.asked !== 'yes') page.set({asked: 'no'});
  settle(); close();
}
dialog.addEventListener('cancel', event => { event.preventDefault(); decline(); });
dialog.addEventListener('close', () => { if (!leaving && page.state.asked === 'open') { page.set({asked: 'no'}); settle(); } });
dialog.addEventListener('click', event => {
  if (event.target === dialog || event.target.closest('[data-no]')) return decline();
  const pick = event.target.closest('[data-pick]');
  if (!pick || picking) return;
  picking = true; pick.setAttribute('data-now', ''); dialog.classList.add('is-picked');
  setTimeout(() => close(() => { picking = false; fit(pick.dataset.pick); settle(); }), calm.matches ? 0 : 340);
});

/** One short line under the header, with a way back beside it. */
function say(text, buttons, focus = true) {
  bar.querySelector('[data-bar-text]').innerHTML = text;
  bar.querySelector('[data-bar-act]').innerHTML = buttons.map(([id, label]) => `<button type="button" data-bar-do="${id}">${label}</button>`).join('');
  bar.classList.toggle('is-tall', page.tall); bar.hidden = false; barFrom = window.scrollY; page.head(bar.offsetHeight);
  if (focus) bar.focus({preventScroll: true}); else page.say(bar.querySelector('[data-bar-text]').innerText);
}
function dismiss() { const held = bar.contains(document.activeElement); bar.hidden = true; page.head(0); if (held) page.focusHere(); }
const undo = () => page.canUndo ? [['undo', 'Undo']] : [];
function fit(id, result = page.answer(id), focus = true) {
  const about = id === 'looking' ? 'the usual page' : `about <strong>${page.aboutOf(id)}</strong>`;
  if (result.none) return say('You have already seen every part of this page, so nothing was changed.', [['again', 'Read it again from the top']], focus);
  if (result.skipped) return say(`The parts you skipped, further up, are now ${about}.`, undo(), focus);
  if (id === 'looking') return say('The page stays as it is.', [['change', 'Change']], focus);
  say(`<span class="bar-long">The rest of this page is now ${about}.</span><span class="bar-short">The rest is now about <strong>${page.pillOf(id)}</strong>.</span>`, undo(), focus);
}
bar.addEventListener('click', event => {
  const what = event.target.closest('button')?.dataset.barDo;
  if (what === 'close') dismiss();
  if (what === 'undo') { page.undo(); const now = page.aboutOf(page.state.answer); say(now ? `Put back. The rest of the page is about <strong>${now}</strong>.` : 'Put back. The rest of the page is the usual one.', page.canUndo ? undo() : [['change', 'Answer again']]); }
  if (what === 'change') open(page, {from: null});
  if (what === 'again') { bar.hidden = true; page.head(0); page.again(page.state.answer); }
});
bar.addEventListener('keydown', event => { if (event.key === 'Escape') dismiss(); });

page.listen((what, result) => {
  // After a change made in the page itself, the line there says what happened.
  if (what === 'usual' || what === 'undone') { bar.hidden = true; page.head(0); }
  if (what === 'restarted') fit(page.state.answer, result, false);
  if (what === 'fresh') { bar.hidden = true; page.head(0); letter.hidden = true; settledAt = 0; }
  if (what !== 'tick' || dialog.open) return;
  const {asked, seen} = page.state;
  // It steps aside once the reader has moved on by a screen. The pill in the header and the line in the page remain.
  if (!bar.hidden && Math.abs(window.scrollY - barFrom) > innerHeight * .8) dismiss();
  // Real reading: two parts below the opening, some time, and a pause in scrolling and tapping.
  if (!page.direct && !page.tall && asked === null && seen.length >= 2 && !seen.includes('end') && page.activeMs > 14000 && page.idleMs > 1400 && page.sinceUse > 4000 && !document.querySelector('.w-nav.is-open')) return open(page);
  // The letter waits for the end of the page and for the question to be long settled.
  // A reader who went straight to the end was never asked, and will not be: the question needs parts still ahead.
  const settled = asked === 'yes' || asked === 'no' ? page.activeMs - settledAt > 20000 && seen.length > seenAtSettle : page.activeMs > 40000;
  if (page.direct || page.state.letter || !settled) return;
  // On a narrow screen it stands in the page. It is put there while the place is still out of sight, so nothing moves.
  const below = foot.getBoundingClientRect().top - innerHeight;
  if (narrow.matches) { if (letter.hidden && below > 40 && below < innerHeight * 2) invite(); else if (!letter.hidden && letter.getBoundingClientRect().top < innerHeight - 120) page.set({letter: true}); }
  else if (letter.hidden && bar.hidden && page.onScreen.has('end') && page.idleMs > 1500 && page.sinceUse > 4000) { page.set({letter: true}); invite(); page.say('Beside the ending there is an invitation to a monthly letter.'); }
});

function invite() {
  const about = {move: 'moving more easily', strong: 'getting stronger', back: 'starting again after a break', joint: 'training around a sore spot', years: 'staying strong over the years'}[page.state.answer] ?? 'strength and movement';
  letter.querySelector('[data-letter-about]').textContent = about;
  letter.querySelector('[data-letter-yes]').hidden = false; letter.querySelector('[data-letter-no]').textContent = 'No thanks'; letter.querySelector('[data-letter-said]').textContent = '';
  letter.hidden = false;
}
letter.addEventListener('click', event => {
  if (event.target.closest('[data-letter-no]')) { letter.hidden = true; page.focusHere(); }
  if (event.target.closest('[data-letter-yes]')) { event.target.closest('[data-letter-yes]').hidden = true; letter.querySelector('[data-letter-said]').textContent = 'Nothing was sent, and no address was asked for. In the finished site, the form to sign up would open here.'; const done = letter.querySelector('[data-letter-no]'); done.textContent = 'Close'; done.focus(); }
});
addEventListener('keydown', event => { if (event.key === 'Escape' && !letter.hidden && letter.contains(document.activeElement)) letter.querySelector('[data-letter-no]').click(); });

const show = page.query.get('show'), wanted = page.query.get('for');
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (show === 'question') open(page);
  if (wanted && document.querySelector(`[data-pick="${CSS.escape(wanted)}"]`)) fit(wanted, page.answer(wanted), false);
  if (show === 'letter') { document.getElementById('end').scrollIntoView({behavior: 'instant', block: 'center'}); invite(); if (matchMedia('(max-width: 60rem)').matches) letter.scrollIntoView({behavior: 'instant', block: 'end'}); }
}));
