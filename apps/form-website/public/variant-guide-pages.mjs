// The Field Guide's inner pages: the pen that keeps your place in an article, the leaflet that opens
// the sample, and the marks that forget. Each page reads the same without this file.
import {calm} from './variant-guide-pen.mjs';
import {playFigure} from './variant-guide-figures.mjs';

const SVG = 'http://www.w3.org/2000/svg';
const draw = (tag, attributes) => { const node = document.createElementNS(SVG, tag); for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value); return node; };

export function start(root = document) {
  leaflet(root);
  picker(root);
  walkers(root);
  tally(root);
  marginPen(root);
}

/** Choosing a part opens its tab (the sample's own script does that). The page only moves if the sample is out of sight. */
function leaflet(root) {
  const demo = root.getElementById('demo'), parts = root.querySelector('.gp-leaflet');
  if (!demo || !parts || !root.querySelector('.demo-panel')) return;
  for (const link of parts.querySelectorAll('a')) link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const box = demo.getBoundingClientRect();
    if (innerHeight - box.top < 260 || box.bottom < 260) parts.scrollIntoView({behavior: calm() ? 'auto' : 'smooth', block: 'start'});
  });
}

/** The choice itself works in the stylesheet. This lets the new plan fold on from where the last one stood. */
function picker(root) {
  const section = root.querySelector('[data-pick]');
  if (!section) return;
  const takes = new Map([...section.querySelectorAll('[data-take]')].map(take => [take.dataset.take, take]));
  let shown = takes.get(section.querySelector('input:checked')?.value) ?? [...takes.values()][0];
  section.addEventListener('change', event => {
    const next = takes.get(event.target.value);
    if (!next || next === shown) return;
    const height = part => part.offsetTop + part.parentNode.offsetTop;
    const before = new Map([...shown.querySelectorAll('.gp-fold li')].map(part => [part.dataset.part, height(part)]));
    shown = next;
    if (calm() || !next.animate) return;
    for (const running of section.getAnimations({subtree: true})) if (running.id === 'pick') running.cancel();
    const move = (node, frames, options) => node?.animate(frames, {id: 'pick', fill: 'backwards', easing: 'cubic-bezier(.3,1.35,.5,1)', ...options});
    next.querySelectorAll('.gp-fold li').forEach((part, index) => {
      const from = (before.get(part.dataset.part) ?? height(part)) - height(part), still = getComputedStyle(part).transform;
      move(part, [{transform: `translateY(${from}px) rotateX(${index % 2 ? -58 : 58}deg)`}, {transform: still === 'none' ? 'none' : still}], {duration: 620, delay: index * 22});
    });
    move(next.querySelector('.gp-care'), [{transform: 'translateY(-54px) rotate(-11deg)'}, {transform: 'rotate(-2deg)'}], {duration: 560, delay: 60});
    move(next.querySelector('.gp-paperclip'), [{transform: 'translateY(-22px) rotate(15deg)'}, {transform: 'none'}], {duration: 340, delay: 420});
    next.querySelectorAll('.gp-take-notes dl > div').forEach((note, index) => {
      move(note.querySelector('dd span'), [{transform: 'rotate(-4deg)'}, {transform: 'none'}], {duration: 420, delay: 90 + index * 110});
      note.querySelectorAll('.gp-point path').forEach((stroke, order) => move(stroke, [{strokeDashoffset: 1.01}, {strokeDashoffset: 0}], {duration: 300, delay: 180 + index * 110 + order * 190, easing: 'ease-out'}));
    });
  });
}

/** The small people take a few steps when they come into view, and again when you point at them. */
function walkers(root) {
  if (calm()) return;
  const seen = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { seen.unobserve(entry.target); playFigure(entry.target, {reps: 2}); } }, {threshold: .6});
  for (const svg of root.querySelectorAll('.gp-ask-figure, .gp-leaf-figure')) {
    seen.observe(svg);
    svg.closest('a')?.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') playFigure(svg, {reps: 1}); });
  }
}

/** Marks live in this page's memory and nowhere else, which is the point of the page they are on. */
function tally(root) {
  const pad = root.querySelector('[data-tally]');
  if (!pad) return;
  const ink = pad.querySelector('[data-tally-ink]'), status = pad.querySelector('[data-tally-status]'), most = 20;
  let marks = 0;
  const wobble = seed => Math.sin(seed * 12.9) * 3;
  const stroke = index => {
    const at = index % 5, left = 12 + Math.floor(index / 5) * 90;
    return at < 4
      ? `M${left + at * 16 + wobble(index)} ${14 + wobble(index + 3)}q${wobble(index + 5)} 34 ${wobble(index + 7) / 2} 66`
      : `M${left - 12} ${66 + wobble(index)}q34 -16 78 -40`;
  };
  ink.append(...Array.from({length: most}, (_, index) => draw('path', {class: 'gp-ghost', d: stroke(index)})));
  pad.hidden = false;
  pad.querySelector('[data-tally-add]').addEventListener('click', () => {
    if (marks === most) { status.textContent = 'That is a full pad. Reload for a clean one.'; return; }
    ink.append(draw('path', {d: stroke(marks), pathLength: 1}));
    marks += 1;
    status.textContent = `${marks} ${marks === 1 ? 'mark' : 'marks'}, on this page only.`;
  });
  pad.querySelector('[data-tally-reload]').addEventListener('click', () => location.reload());
}

/** A line in the article's margin, drawn down to where you are reading, with a small loop at each heading. */
function marginPen(root) {
  const page = root.querySelector('[data-read]'), layer = page?.querySelector('[data-margin]');
  if (!layer) return;
  const article = page.querySelector('.gp-article'), ballpoint = layer.querySelector('.gp-pen'), note = layer.querySelector('[data-margin-note]');
  const headings = [...article.querySelectorAll('section[id] h2')], links = [...article.querySelectorAll('nav a')];
  const art = page.querySelector('.gp-read-art'), lede = article.querySelector('.ed-lede');
  const narrow = matchMedia('(max-width:900px)');
  // On a small screen the drawing sits between the summary and the text.
  const placeArt = () => { if (narrow.matches) lede.after(art); else if (art.parentNode !== page) page.prepend(art); };
  placeArt();
  layer.hidden = false;
  const svg = draw('svg', {class: 'gp-line', width: 44, height: 10}), path = draw('path', {});
  svg.append(path);
  layer.prepend(svg);

  let total = 0, table = [], origin = 0, queued = false, height = 0;
  const build = () => {
    const top = page.getBoundingClientRect().top, from = article.querySelector('.ed-lede ~ p').getBoundingClientRect().top - top;
    const end = article.querySelector('details').getBoundingClientRect().top - top - 30;
    origin = from; height = end - from;
    layer.style.top = `${from}px`;
    let d = 'M20 0', y = 0, side = 1;
    const wander = to => { while (to - y > 60) { const step = Math.min(150, to - y); d += `c${6 * side} ${step * .3} ${-5 * side} ${step * .7} 0 ${step}`; y += step; side *= -1; } if (to > y) { d += `L20 ${to}`; y = to; } };
    for (const heading of headings) {
      wander(heading.getBoundingClientRect().top - top - from + 4);
      d += 'c0 16 26 20 27 4 0 -14 -26 -10 -27 14'; y += 18;
    }
    wander(height);
    path.setAttribute('d', d);
    svg.setAttribute('height', height);
    total = path.getTotalLength();
    table = [];
    for (let at = 0; at <= total; at += 8) table.push([at, path.getPointAtLength(at).y]);
    const list = article.querySelector('section[id] ul');
    if (note && list) note.style.top = `${list.getBoundingClientRect().top - top - from - 6}px`;
    path.style.strokeDasharray = `${total} ${total + 20}`;
    follow();
  };
  const follow = () => {
    queued = false;
    const read = innerHeight * .62 - page.getBoundingClientRect().top - origin;
    let low = 0, high = table.length - 1;
    while (low < high) { const middle = (low + high) >> 1; if (table[middle][1] < read) low = middle + 1; else high = middle; }
    const length = read >= height ? total : read <= 0 ? 0 : table[low]?.[0] ?? 0, tip = path.getPointAtLength(length);
    path.style.strokeDashoffset = String(total - length);
    ballpoint.style.transform = `translate(${tip.x}px,${tip.y}px) rotate(${118 + (tip.x - 20) * .6}deg)`;
    let current = -1;
    headings.forEach((heading, index) => { if (heading.getBoundingClientRect().top < innerHeight * .62) current = index; });
    links.forEach((link, index) => {
      link.toggleAttribute('data-done', index < current || read >= height);
      if (index === current && read < height) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
  build();
  if (calm()) { path.style.strokeDashoffset = '0'; ballpoint.remove(); }
  else addEventListener('scroll', queue, {passive: true});
  narrow.addEventListener('change', placeArt);
  new ResizeObserver(() => { build(); if (calm()) path.style.strokeDashoffset = '0'; }).observe(article);
}
