import {OFTEN, MINUTES, oftenText, step} from './adds-up-model.mjs';

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const FIELDS = {
  often: {list: OFTEN, text: oftenText},
  minutes: {list: MINUTES, text: value => `${value} minutes`},
};

/**
 * Makes the steppers, the change line and Undo work for one store.
 * `describe(before, after, change)` returns the few words shown beside Undo.
 * `fields` can add more steppers: {name: {list, text}}.
 */
export function bindControls(store, {root = document, fields = {}, describe}) {
  const all = {...FIELDS, ...fields};
  const paint = () => {
    for (const group of root.querySelectorAll('[data-step]')) {
      const field = all[group.dataset.step];
      if (!field) continue;
      const value = store.state[group.dataset.step], at = field.list.indexOf(value);
      group.querySelector('output').textContent = field.text(value);
      group.querySelector('[data-by="-1"]').setAttribute('aria-disabled', String(at <= 0));
      group.querySelector('[data-by="1"]').setAttribute('aria-disabled', String(at >= field.list.length - 1));
    }
  };
  root.addEventListener('click', event => {
    const by = event.target.closest('[data-step] [data-by]');
    if (by && by.getAttribute('aria-disabled') !== 'true') {
      const name = by.closest('[data-step]').dataset.step;
      store.set({[name]: step(all[name].list, store.state[name], Number(by.dataset.by))});
    }
    if (event.target.closest('[data-undo]')) store.undo();
  });
  // A change line marked data-for="often minutes" only speaks for those choices, goes back to its
  // first words after any other change, and only offers Undo while the last change was one of its own.
  const speaksFor = (element, names) => { const own = element.closest('[data-for]')?.dataset.for.split(' '); return !own || names.some(name => own.includes(name)); };
  const hints = new Map([...root.querySelectorAll('[data-change]')].map(line => [line, line.textContent]));
  store.subscribe((state, change) => {
    paint();
    const text = describe(change.before, state, change), touched = Object.keys(state).filter(key => JSON.stringify(state[key]) !== JSON.stringify(change.before[key]));
    for (const line of root.querySelectorAll('[data-change]')) line.textContent = speaksFor(line, touched) ? text : hints.get(line) ?? '';
    for (const button of root.querySelectorAll('[data-undo]')) {
      const offer = store.canUndo && speaksFor(button, store.undoFields);
      if (!offer && document.activeElement === button) button.closest('.au-change')?.parentElement.querySelector('[data-by]:not([aria-disabled=true])')?.focus();
      button.hidden = !offer;
    }
  });
  paint();
}

/** Runs once when the element is on screen; at once if the browser cannot tell. */
export function whenSeen(element, run, threshold = 0.35) {
  if (!('IntersectionObserver' in window)) { run(); return; }
  const watcher = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { watcher.disconnect(); run(); }
  }, {threshold});
  watcher.observe(element);
}
