// Daily Practice: one sun crosses one day. It rises on arrival, follows the reader down the
// page, can be moved to place a session, and sets at the close.
import {calm, clamp, easeOut, follow, mix, onArrive, travel, tween} from './motion.mjs';

const $ = selector => document.querySelector(selector), $$ = selector => [...document.querySelectorAll(selector)];

/* The sun behind the sample keeps climbing as the first screen scrolls away. */
const dawn = $('[data-dawn]'), sunrise = $('.daily-dawn .daily-orbit');
if (sunrise) follow(dawn, p => sunrise.style.setProperty('--p', p.toFixed(4)), {measure: rect => (scrollY) / Math.max(1, rect.bottom + scrollY - 120)});

/* The light behind the page, as the stylesheet draws it, so the sticky list can stand in it without an edge. */
function daylight(page) {
  const stops = [...getComputedStyle(page).getPropertyValue('--day').matchAll(/#([0-9a-f]{6})\s+([\d.]+)%/gi)].map(([, hex, at]) => [Number(at) / 100, [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16))]);
  return share => {
    const next = Math.max(1, stops.findIndex(([at]) => at >= share)), [from, low] = stops[next - 1], [to, high] = stops[next];
    return `rgb(${low.map((value, index) => Math.round(mix(value, high[index], clamp((share - from) / (to - from))))).join(' ')})`;
  };
}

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
  const page = nav.closest('div.variant-daily'), light = daylight(page);
  let stops = [], tops = [], end = 0, width = 1, rise = 12, current = -1, pageTop = 0, pageHeight = 1, navTop = 0;
  const measure = () => {
    const whole = page.getBoundingClientRect(); pageTop = whole.top + scrollY; pageHeight = whole.height;
    navTop = nav.previousElementSibling.getBoundingClientRect().bottom + scrollY;
    rise = track.firstElementChild.getBoundingClientRect().height;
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
    sun.style.transform = `translate(${(x * width).toFixed(1)}px,${(-rise * (1 - (2 * x - 1) ** 2)).toFixed(1)}px)`;
  }, {measure: () => (reading() + 1) / span, settle: 140});
  // A new shade is painted only every few steps; the eye cannot tell and the page stays light.
  const veil = document.createElement('i'); veil.className = 'daily-veil'; nav.prepend(veil);
  let shade = -1;
  follow(page, value => { const next = Math.round(value * 60); if (next !== shade) veil.style.color = light((shade = next) / 60); }, {measure: () => (Math.max(scrollY, navTop) - pageTop + 40) / pageHeight, settle: 1});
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

/* The log: two sets are done, and the visitor can do the third. The sun then moves on to the note. */
function setLog(sheet) {
  const cell = sheet.querySelector('[data-next-set]'), sun = sheet.querySelector('.daily-set-sun');
  if (!cell || !sun) return;
  const row = cell.parentElement, [reps, load] = row.querySelectorAll('td'), said = document.createElement('span');
  said.className = 'daily-sr-only'; said.setAttribute('role', 'status'); sheet.append(said);
  const button = (name, label, act) => { const element = document.createElement('button'); element.type = 'button'; element.className = name; element.textContent = label; element.addEventListener('click', act); return element; };
  const log = button('daily-set-button', 'Log set 3', () => {
    const done = document.createElement('span');
    done.className = 'daily-logged'; done.innerHTML = 'Logged<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 4.8" pathLength="1"/></svg>';
    sheet.classList.add('is-touched'); sheet.classList.toggle('is-complete', true); row.className = 'is-new';
    reps.textContent = '8'; load.textContent = '12 kg'; sun.style.setProperty('--at', '3');
    cell.replaceChildren(done, undo); undo.focus({preventScroll: true}); said.textContent = 'Set 3 logged. Three sets done.';
    if (!calm()) for (const value of [reps, load]) value.animate([{transform: 'translateY(.5em)', opacity: .2}, {transform: 'none', opacity: 1}], {duration: 320, easing: 'cubic-bezier(.2,1.3,.4,1)'});
  });
  const undo = button('daily-set-undo', 'Undo', () => {
    sheet.classList.toggle('is-complete', false); row.className = '';
    reps.textContent = load.textContent = '—'; sun.style.setProperty('--at', '2');
    cell.replaceChildren(log); log.focus({preventScroll: true}); said.textContent = 'Set 3 is open again.';
  });
  cell.replaceChildren(log);
}
$$('[data-log]').forEach(setLog);

/* The fortnight: open a day to read when it was and what was said about it. */
function openDays(figure) {
  const line = figure.querySelector('[data-day-note]'), buttons = [];
  line.setAttribute('aria-live', 'polite');
  for (const day of figure.querySelectorAll('[data-day]')) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'daily-day-open'; button.setAttribute('aria-pressed', 'false'); button.setAttribute('aria-label', day.dataset.day);
    button.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      const when = document.createElement('span'); when.textContent = day.dataset.day;
      line.replaceChildren(day.dataset.note ? `“${day.dataset.note}”` : 'No note. Just a session, done.', when);
      if (!calm()) line.animate([{transform: 'translateY(8px)', opacity: .3}, {transform: 'none', opacity: 1}], {duration: 240, easing: 'ease-out'});
    });
    buttons.push(button); day.prepend(button);
  }
  figure.querySelector('[data-day-help]').textContent = 'Two fictional weeks. Choose a day to open it. A bigger sun is a longer session, and a glow means a note was left.';
}
$$('[data-fortnight]').forEach(openDays);

/* Later chapters come to life once, each in its own way; the stylesheet holds the poses. */
onArrive($$('.daily-plan-sheet .k-timeline, .daily-plan-sheet .k-ledger, [data-log], .daily-coach-band .k-chat, [data-fortnight], .daily-article, .v-detail-card'));

/* Four app screens stand under the day's arc. Each lights up as the sun reaches it, and stays lit. */
const row = $('[data-app-row]');
if (row) {
  const sun = row.querySelector('.daily-sun'), phones = [...row.querySelectorAll('li')], list = row.querySelector('ol');
  let width = 1, height = 1;
  const measure = () => { width = row.clientWidth; height = parseFloat(getComputedStyle(row).getPropertyValue('--arc')); };
  measure(); new ResizeObserver(measure).observe(row);
  const light = share => phones.forEach((phone, index) => { if (share >= (index + .32) / phones.length) phone.dataset.lit = ''; });
  if (calm()) light(1); else row.dataset.day = '';
  follow(row, p => {
    const x = mix(.03, .97, p);
    sun.style.transform = `translate(${(x * width).toFixed(1)}px,${(-height * (1 - (2 * x - 1) ** 2)).toFixed(1)}px)`;
    // On a phone the row is swiped sideways, so its screens light together as they arrive.
    light(calm() || list.scrollWidth > list.clientWidth + 4 ? (p > .06 ? 1 : 0) : x);
  }, {measure: (rect, tall) => travel(rect, tall, {enter: .8, leave: .98})});
}

/* The last stretch of the page is the evening. */
const dusk = $('[data-dusk]'), sunset = $('.daily-dusk .daily-orbit');
if (sunset) follow(dusk, p => sunset.style.setProperty('--p', p.toFixed(4)), {measure: (rect, height) => travel(rect, height, {enter: .85, leave: 1.02})});

/* Inner pages: the sun walks down the five steps, and crosses the top of the window during an article. */
const steps = $('.v-how-copy ol');
if (steps) {
  const sun = document.createElement('i'), last = steps.lastElementChild;
  sun.className = 'daily-sun daily-walk-sun'; sun.setAttribute('aria-hidden', 'true'); steps.append(sun);
  const measure = () => sun.style.setProperty('--walk', `${last.offsetTop}px`);
  measure(); new ResizeObserver(measure).observe(steps);
  follow(steps, p => sun.style.setProperty('--p', p.toFixed(4)), {measure: (rect, height) => travel(rect, height, {enter: .62, leave: .5})});
}
const article = $('article.v-article');
if (article) {
  const reading = document.createElement('div');
  reading.className = 'daily-reading'; reading.setAttribute('aria-hidden', 'true'); reading.innerHTML = '<i class="daily-sun"></i>';
  document.body.append(reading);
  follow(article, p => reading.style.setProperty('--p', p.toFixed(4)), {measure: rect => clamp(-rect.top / Math.max(1, rect.height - innerHeight * .8))});
}
