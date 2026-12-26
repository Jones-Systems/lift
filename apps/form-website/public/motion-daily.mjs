// Daily Practice: one sun crosses one day. It rises on arrival, follows the reader down the
// page, can be moved to place a session, and sets at the close.
import {calm, clamp, easeOut, follow, mix, onArrive, travel, tween} from './motion.mjs';

const $ = selector => document.querySelector(selector), $$ = selector => [...document.querySelectorAll(selector)];

/* The sun behind the sample keeps climbing as the first screen scrolls away. */
const dawn = $('[data-dawn]');
if (dawn) follow(dawn, p => dawn.style.setProperty('--p', p.toFixed(4)), {measure: rect => (scrollY) / Math.max(1, rect.bottom + scrollY - 120)});

/* The chapter list becomes the day's track: the sun passes over each name as its chapter is read. */
function chapterTrack(nav) {
  const links = [...nav.querySelectorAll('a')], list = nav.querySelector('ol');
  const chapters = links.map(link => document.querySelector(link.getAttribute('href')));
  if (chapters.some(chapter => !chapter)) return;
  const track = document.createElement('li');
  track.className = 'daily-track'; track.setAttribute('aria-hidden', 'true');
  track.innerHTML = '<svg preserveAspectRatio="none" viewBox="0 0 100 10"><path d="M0 10Q50 -10 100 10"/></svg><i class="daily-sun"></i>';
  list.append(track);
  const sun = track.lastElementChild;
  let stops = [], tops = [], end = 0, width = 1, current = -1;
  const measure = () => {
    const box = list.getBoundingClientRect(); width = box.width;
    stops = links.map(link => { const rect = link.getBoundingClientRect(); return (rect.left + rect.width / 2 - box.left) / width; });
    tops = chapters.map(chapter => chapter.getBoundingClientRect().top + scrollY);
    end = chapters.at(-1).getBoundingClientRect().bottom + scrollY;
  };
  measure(); new ResizeObserver(measure).observe(document.querySelector('.variant-daily main') ?? document.body);
  // Position along the track, in chapters: 1.5 is halfway between the second name and the third.
  const reading = () => {
    const y = scrollY + innerHeight * .42;
    if (y <= tops[0]) return clamp((y - tops[0]) / (innerHeight * .5) , -1, 0);
    const index = tops.findLastIndex(top => y >= top), from = tops[index], to = tops[index + 1] ?? end;
    return index + clamp((y - from) / (to - from));
  };
  const mark = index => { if (index === current) return; links[current]?.removeAttribute('aria-current'); links[current = index]?.setAttribute('aria-current', 'location'); };
  const span = links.length + 1;
  follow(document.querySelector('.variant-daily main') ?? document.body, value => {
    const at = value * span - 1, index = Math.floor(at + .0001);
    mark(index >= links.length ? links.length - 1 : index);
    const place = calm() ? Math.max(0, Math.min(links.length - 1, index)) : at;
    const low = Math.floor(place), here = low < 0 ? 0 : stops[low] ?? 1, next = low < 0 ? stops[0] : stops[low + 1] ?? 1;
    const x = mix(here, next, place - low);
    sun.style.transform = `translate(${(x * width).toFixed(1)}px,${(-10 * (1 - (2 * x - 1) ** 2)).toFixed(1)}px)`;
    track.style.setProperty('--x', x.toFixed(4));
  }, {measure: () => (reading() + 1) / span, settle: 140});
}
$$('[data-chapters]').forEach(chapterTrack);

/* The day itself: the sun rises to its place, then the session opens out ahead of it. */
const skies = [[0, [250, 224, 178]], [48, [252, 240, 212]], [90, [251, 246, 230]], [135, [251, 232, 197]], [180, [241, 203, 178]]];
const sky = angle => { const at = skies.findIndex(([stop]) => stop >= angle), [b, to] = skies[Math.max(at, 0)], [a, from] = skies[Math.max(at - 1, 0)]; const amount = a === b ? 0 : (angle - a) / (b - a); return `rgb(${from.map((value, index) => Math.round(mix(value, to[index], amount))).join(' ')})`; };
const phrases = [[36, 'before the day gets going'], [66, 'once the morning settles'], [100, 'in the middle of the day'], [132, 'when the afternoon dips'], [158, 'on the way home'], [181, 'before the evening winds down']];
const clock = angle => { const minutes = 360 + Math.round(angle * 5 / 15) * 15, hour = Math.floor(minutes / 60); return `${(hour + 11) % 12 + 1}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`; };

function dayFigure(figure) {
  const svg = figure.querySelector('[data-day-arc]'), sun = figure.querySelector('[data-day-sun]'), trail = figure.querySelector('[data-day-trail]'), band = figure.querySelector('[data-day-session]'), fill = figure.querySelector('[data-day-sky]');
  const time = figure.querySelector('[data-day-time]'), phrase = figure.querySelector('[data-day-phrase]'), hint = figure.querySelector('[data-day-hint]');
  const length = Number(svg.dataset.session), last = 180 - length;
  let angle = Number(svg.dataset.angle), stop = () => {};
  const draw = (at, open = length) => {
    sun.setAttribute('transform', `rotate(${at.toFixed(2)} 280 250)`);
    trail.setAttribute('stroke-dasharray', `${at.toFixed(2)} 400`);
    band.setAttribute('stroke-dasharray', `${Math.max(open, .01).toFixed(2)} 400`); band.setAttribute('stroke-dashoffset', (-at).toFixed(2));
    fill.setAttribute('fill', sky(at));
  };
  const words = at => phrases.find(([until]) => at < until)[1];
  const tell = () => {
    time.textContent = clock(angle);
    if (phrase.textContent !== words(angle)) phrase.textContent = words(angle);
    sun.setAttribute('aria-valuenow', String(Math.round(angle * 5 / 15) * 15)); sun.setAttribute('aria-valuetext', `${clock(angle)}, 35 minutes ${words(angle)}`);
  };
  const go = (to, glide) => {
    stop(); const from = angle; angle = clamp(to, 0, last);
    if (!glide || calm()) draw(angle); else { const target = angle; stop = tween(260, amount => draw(mix(from, target, amount))); }
    tell();
  };
  onArrive([figure], (_, play) => {
    const home = angle;
    if (!play) return void draw(home);
    stop = tween(1500, (eased, raw) => draw(home * easeOut(raw / .72), length * easeOut((raw - .62) / .38)), {ease: value => value});
  }, () => draw(0, 0));
  draw(angle);

  // Moving the sun is an extra, so the control exists only once it works.
  svg.setAttribute('role', 'group');
  Object.entries({role: 'slider', tabindex: '0', 'aria-label': 'When the 35 minute session starts', 'aria-valuemin': '0', 'aria-valuemax': String(last * 5)}).forEach(([name, value]) => sun.setAttribute(name, value));
  figure.classList.add('is-movable'); hint.textContent = 'One fictional day. Move the sun to place the session.';
  tell();
  let held = false;
  const angleAt = event => { const box = svg.getBoundingClientRect(), scale = 560 / box.width, x = (event.clientX - box.left) * scale - 280, y = 250 - (event.clientY - box.top) * scale; return Math.atan2(Math.max(y, 0), -x) * 180 / Math.PI; };
  sun.addEventListener('pointerdown', event => { held = true; sun.setPointerCapture(event.pointerId); figure.classList.add('is-held'); stop(); });
  sun.addEventListener('pointermove', event => { if (held) go(angleAt(event)); });
  const release = () => { if (!held) return; held = false; figure.classList.remove('is-held'); go(Math.round(angle / 3) * 3, true); };
  sun.addEventListener('pointerup', release); sun.addEventListener('pointercancel', release);
  svg.addEventListener('click', event => { if (!sun.contains(event.target)) go(Math.round(angleAt(event) / 3) * 3, true); });
  sun.addEventListener('keydown', event => {
    const by = {ArrowRight: 3, ArrowUp: 3, ArrowLeft: -3, ArrowDown: -3, PageUp: 12, PageDown: -12}[event.key], to = {Home: 0, End: last}[event.key];
    if (by === undefined && to === undefined) return;
    event.preventDefault(); go(to ?? angle + by, true);
  });
}
$$('[data-day-figure]').forEach(dayFigure);

/* Later chapters come to life once, each in its own way; the stylesheet holds the poses. */
onArrive($$('.daily-plan-sheet .k-timeline, .daily-plan-sheet .k-ledger, [data-log], .daily-coach-band .k-chat, [data-fortnight]'));

/* The last stretch of the page is the evening. */
const dusk = $('[data-dusk]');
if (dusk) follow(dusk, p => dusk.style.setProperty('--p', p.toFixed(4)), {measure: (rect, height) => travel(rect, height, {enter: .85, leave: 1.02})});
