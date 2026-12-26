import {arrive, reduced} from './still-motion.mjs';

/** Tapping a part poses the figure. On arrival it visits each part once by itself, until someone taps. */
export function start() {
  const root = document.querySelector('[data-body]');
  if (!root) return;
  const buttons = [...root.querySelectorAll('[data-bodypart]')];
  let tour = 0;
  const show = part => {
    root.dataset.show = part;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.bodypart === part));
  };
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-bodypart]');
    if (!button) return;
    clearTimeout(tour); tour = -1; show(button.dataset.bodypart);
  });
  arrive(root.querySelector('.st-body-figure'), () => {
    if (reduced() || tour) return;
    const order = ['shoulders', 'hips', 'legs', 'back', 'chest', 'spine'];
    const next = index => { tour = setTimeout(() => { show(order[index]); if (index + 1 < order.length) next(index + 1); }, index ? 1900 : 500); };
    next(0);
  }, {amount: .5});
}
