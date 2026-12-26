import {MOVES, mix, shapes} from './still-figure.mjs';
import {reduced, whileVisible} from './still-motion.mjs';

const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;

/**
 * Choosing a part shows its movement: into place, then one slow repetition, then rest.
 * On arrival the figure goes through the parts by itself, once, until the visitor steps in.
 */
export function start() {
  const root = document.querySelector('[data-body]');
  if (!root) return;
  const buttons = [...root.querySelectorAll('[data-bodypart]')], nodes = [...root.querySelectorAll('[data-draw]')], lights = [...root.querySelectorAll('g[clip-path]')].map(group => [...group.children]);
  let name = root.dataset.show, pose = MOVES[name].b, frame = 0, wait = 0, visible = false, touring = !reduced();

  function draw() {
    const next = shapes(name, pose);
    for (const node of nodes) node.setAttribute(node.dataset.draw === 'head' || node.dataset.draw === 'weight' ? 'transform' : 'd', next[node.dataset.draw]);
    for (const group of lights) group.forEach((circle, index) => { const spot = next.glow[index]; circle.setAttribute('r', spot?.r ?? 0); if (spot) { circle.setAttribute('cx', spot.cx); circle.setAttribute('cy', spot.cy); } });
  }
  /** Runs the given poses one after another. A new choice starts from wherever the body is now. */
  function run(steps, done) {
    cancelAnimationFrame(frame);
    const [step, ...rest] = steps;
    if (!step) return done?.();
    const from = pose; let began;
    const tick = now => {
      began ??= now;
      const t = Math.min((now - began) / step.time, 1);
      pose = mix(from, step.to, ease(t)); draw();
      if (t < 1) frame = requestAnimationFrame(tick); else run(rest, done);
    };
    frame = requestAnimationFrame(tick);
  }
  function show(part, done) {
    clearTimeout(wait);
    name = part; root.dataset.show = part;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.bodypart === part));
    const {a, b} = MOVES[part];
    if (reduced()) { cancelAnimationFrame(frame); pose = b; draw(); return; }
    run([{to: a, time: 700}, {to: b, time: 1300}, {to: a, time: 1300}, {to: b, time: 1300}], done);
  }

  const order = ['legs', 'back', 'chest', 'spine', 'hips', 'shoulders'];
  const tour = index => { if (touring && visible) show(order[index], () => { if (index + 1 < order.length) wait = setTimeout(tour, 900, index + 1); else touring = false; }); };
  const stepIn = () => { touring = false; clearTimeout(wait); };
  for (const type of ['pointerover', 'focusin']) root.addEventListener(type, event => { if (event.target.closest('[data-bodypart]')) stepIn(); });
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-bodypart]');
    if (button) { stepIn(); show(button.dataset.bodypart); }
  });
  let started = false;
  whileVisible(root.querySelector('.st-body-figure'), now => {
    visible = now;
    if (now && touring && !started) { started = true; wait = setTimeout(tour, 500, 0); }
    else if (!now && started) stepIn();
  });
}
