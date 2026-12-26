// The breath: a gentle count inside the pearl, petals that remember which breaths were
// finished, the way on to today's session, and one more breath at dusk. The shared pacer keeps the time and the words.
import {arrive, reduced, whileVisible} from './still-motion.mjs';

const folded = 'rotate(-9deg) scale(.62,.8)';

/** Shows one number a second. The spoken words change once a breath, so this stays silent. */
function counter(element) {
  let beat = null;
  const stop = () => { clearInterval(beat); beat = null; element.replaceChildren(); };
  const run = numbers => {
    stop();
    const next = () => {
      const digit = document.createElement('b');
      digit.textContent = numbers.shift();
      element.replaceChildren(digit);
      if (!numbers.length) clearInterval(beat);
    };
    next(); beat = setInterval(next, 1000);
  };
  return {run, stop};
}

function pacer(root) {
  const count = counter(root.querySelector('[data-breath-number]'));
  const flower = root.querySelector('[data-flower]'), first = root.querySelector('.st-petal');
  let phase = root.dataset.phase, petals = 0, outAt = 0;
  whileVisible(root, seen => root.toggleAttribute('data-away', !seen));
  // The light itself can be tapped too. The button stays the one control for keyboards and screen readers.
  flower.dataset.live = '';
  flower.addEventListener('click', () => root.querySelector('[data-breath-toggle]').click());

  new MutationObserver(() => {
    if (root.dataset.phase === phase) return;
    const before = phase, breath = Number(root.dataset.count);
    phase = root.dataset.phase;
    if (phase === 'in') {
      delete root.dataset.done;
      root.style.removeProperty('--n');
      // Beginning again: the old flower folds away and its first petal grows afresh.
      if (breath === 1 && petals > 0 && !reduced()) first.animate([{transform: 'none', easing: 'ease-in'}, {transform: folded, offset: .18, easing: 'cubic-bezier(.4,.05,.3,1)'}, {transform: 'none'}], 4000);
      petals = breath; count.run([1, 2, 3, 4]);
    } else if (phase === 'out') {
      outAt = performance.now(); count.run([6, 5, 4, 3, 2, 1]);
    } else {
      count.stop();
      // Paused part-way through an in-breath: that petal folds back, the finished ones stay.
      if (before === 'in') { petals = breath - 1; root.style.setProperty('--n', petals); }
      // Five finished, not paused: the stylesheet now shows the link to today's session in the place kept for it.
      else if (breath === 5 && performance.now() - outAt > 5800) root.dataset.done = '';
    }
  }).observe(root, {attributes: true, attributeFilter: ['data-phase']});
}

/** Dusk: the flower opens once as it arrives, and one tap gives one more breath. */
function dusk(section) {
  const lotus = section.querySelector('[data-lotus]'), once = section.querySelector('[data-once]'), say = section.querySelector('[data-once-say]');
  arrive(lotus, undefined, {amount: .3});
  let timer = null;
  const turn = (phase, words) => { lotus.dataset.phase = phase; say.textContent = words; };
  const rest = () => { clearTimeout(timer); timer = null; turn('rest', ''); once.textContent = 'One more breath'; };
  once.hidden = false;
  once.addEventListener('click', () => {
    if (timer) return rest();
    once.textContent = 'Stop'; turn('in', 'Breathe in');
    timer = setTimeout(() => { turn('out', 'Breathe out'); timer = setTimeout(rest, 6000); }, 4000);
  });
}

export function start() {
  const root = document.querySelector('.st-hero[data-breath]'), end = document.querySelector('.st-closing');
  if (root) pacer(root);
  if (end) dusk(end);
}
