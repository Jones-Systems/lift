// Today's session as a string of pearls. One pearl is one part; its area follows its minutes.
// The static build and the browser share the same markup and the same placing, so the page is
// right before any script runs. In the browser each pearl keeps its element for good: a change
// only moves the numbers below, and CSS transitions carry the pearl from wherever it is now.
// A second tap therefore bends the movement that is under way instead of queueing another.
import {BASE, applyReply, sameState} from './session-model.mjs';
import {arrive, reduced, onSession} from './still-motion.mjs';

const esc = value => String(value).replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`);
// A name may break between words, but not at its hyphen.
const words = name => esc(name).replace(/\S+-\S+/g, '<span>$&</span>');

// Eight places on the string, in session order. A calmer day uses five of them again: the
// warm-up becomes the arrival, the squat becomes the spine, and so on.
const PLACES = ['warmup', 'squat', 'pull', 'push', 'single', 'carry', 'mobility', 'cooldown'];
const CALM_PLACES = {settle: 'warmup', spine: 'squat', hips: 'pull', shoulders: 'push', rest: 'cooldown'};
const placeOf = id => CALM_PLACES[id] ?? id;
// Where an extra part buds from, and where it melts back into.
const NEIGHBOUR = {single: 'push', carry: 'push', mobility: 'cooldown'};

const LARGEST = 8;             // minutes in the longest part, drawn at full size
const PEARL = 4.8;             // diameter of a one-minute pearl, in percent of a wide stage
const round = value => Math.round(value * 100) / 100;
/** Height of the string at x percent: 0 at the crest, 1 at both ends. The same curve as THREAD. */
const wave = x => round((1 - Math.cos(Math.PI * (x - 50) / 50)) / 2);
export const THREAD = 'M-50 0C-31.8 0-18.2 10 0 10S31.8 0 50 0 81.8 10 100 10s31.8-10 50-10';

/** Turns a session into pearls: size, words, and a spot on both the wide string and the narrow pair. */
export function pearls(session) {
  const calm = session.mode === 'calm', strung = session.blocks.filter(block => block.minutes);
  const width = minutes => PEARL * Math.sqrt(minutes);
  const total = strung.reduce((sum, block) => sum + width(block.minutes), 0);
  const gap = Math.min(calm ? 13 : 6.6, (100 - total) / (strung.length - 1));
  let edge = calm ? (100 - total - gap * (strung.length - 1)) / 2 : 0;
  // Two shorter strings on a narrow stage. A part that moved away keeps its spot at the end, off the string.
  const first = Math.ceil(strung.length / 2), moved = session.blocks.length - strung.length;
  return session.blocks.map(block => {
    const away = !block.minutes, place = strung.indexOf(block), row = away || place >= first ? 1 : 0;
    const cells = row ? strung.length - first + moved : first, cell = away ? cells - 1 : place - (row ? first : 0);
    const x = away ? 89 : edge + width(block.minutes) / 2;
    if (!away) edge += width(block.minutes) + gap;
    const narrow = calm && row ? (cell + 1) / (cells + 1) * 100 : (cell + .5) / cells * 100;
    return {
      ...block, place: placeOf(block.id), away, row,
      x: round(x), y: wave(x), narrow: round(narrow), narrowY: wave(narrow), room: round(100 / cells),
      size: round(Math.sqrt((block.minutes || 2) / LARGEST)),
      name: calm ? block.role : block.name,
      detail: calm ? block.name : block.detail,
      about: calm ? `${block.name}. ${block.detail}.` : block.role === block.name ? `${block.detail}.` : `${block.role}. ${block.detail}.`
    };
  });
}

const spot = (part, index) => ({'--i': index, '--x': part.x, '--y': part.y, '--nx': part.narrow, '--ny': part.narrowY, '--room': part.room, '--row': part.row, '--s': part.size});
const time = part => part.away ? 'Moved to Friday' : `<b>${part.minutes}</b> min`;

/** The part whose details are open first: the one this session is about, or the one that just changed. */
export const headline = session => session.mode === 'calm' ? 'pull' : {20: 'carry', 50: 'single'}[session.minutes] ?? 'squat';

export const pearl = (part, index, open) => `<li class="st-s-pearl" data-place="${part.place}" data-part="${part.id}"${part.away ? ' data-away' : ''} style="${Object.entries(spot(part, index)).map(([key, value]) => `${key}:${value}`).join(';')}"><button type="button" aria-pressed="${part.place === open}"><span class="st-s-ball" aria-hidden="true"><i></i></span><span class="st-s-min">${time(part)}</span> <span class="st-s-name">${words(part.name)}</span> <span class="st-sr">${esc(part.about)}</span></button></li>`;

/** The same part as a line on the app's screen, with its sets. */
export const row = (part, index, open) => `<li data-place="${part.place}" data-part="${part.id}"${part.away ? ' data-away' : ''}${part.place === open ? ' data-open' : ''} style="--s:${part.size};--i:${index}"><i aria-hidden="true"></i><strong>${esc(part.name)}</strong> <span>${index ? '' : 'First up. '}${esc(part.detail)}</span>${part.away ? '' : ` <small>${part.minutes} min</small>`}</li>`;

/** The written reasons for a session, the one that says most first. */
const reasons = ({mode, equipment, why}) => mode === 'strength' && equipment !== BASE.equipment ? [...why].reverse() : why;

/** Form's one line about a session: the written answer to a choice, or else the best reason. */
export function note(session) {
  const answer = ['short', 'calm', 'home'].map(id => applyReply(id, BASE)).find(({state}) => sameState(state, session));
  return answer?.coach ?? reasons(session)[0];
}

/** Follows the example session and lets the pearls and the app answer. */
export function start() {
  const stage = document.querySelector('[data-s-stage]');
  if (!stage) return;
  const list = stage.querySelector('ol'), about = document.querySelector('[data-s-about]'), count = document.querySelector('[data-s-count]');
  const section = stage.closest('section'), screen = section.querySelector('.st-s-list'), log = section.querySelector('[data-transcript-log]');
  const nodes = new Map([...list.children].map(node => [node.dataset.place, node]));
  stage.dataset.live = '';
  let parts = [], session = null, chosen = null, ticking = 0;

  const open = place => {
    const part = parts.find(item => item.place === place);
    if (!part) return;
    for (const [key, node] of nodes) node.firstElementChild.setAttribute('aria-pressed', String(key === place));
    for (const line of screen.children) line.toggleAttribute('data-open', line.dataset.place === place);
    about.dataset.part = part.id;
    about.querySelector('strong').textContent = part.name;
    about.querySelector('span').textContent = part.about;
  };

  const put = (node, values) => { for (const [key, value] of Object.entries(values)) node.style.setProperty(key, value); };

  function write(node, part) {
    delete node.dataset.gone; node.inert = false;
    node.dataset.part = part.id;
    node.toggleAttribute('data-away', part.away);
    node.querySelector('.st-s-min').innerHTML = time(part);
    node.querySelector('.st-s-name').innerHTML = words(part.name);
    node.querySelector('.st-sr').textContent = part.about;
  }

  /** A new pearl buds from its neighbour, before that neighbour moves, and swells to size. */
  function bud(part, index) {
    const holder = document.createElement('ol'), from = nodes.get(NEIGHBOUR[part.place]);
    holder.innerHTML = pearl(part, index, null);
    const node = holder.firstElementChild;
    if (from && !reduced()) { node.style.cssText = from.style.cssText; node.style.setProperty('--s', 0); node.dataset.fresh = ''; }
    const next = PLACES.slice(PLACES.indexOf(part.place) + 1).map(place => nodes.get(place)).find(Boolean);
    list.insertBefore(node, next ?? null);
    nodes.set(part.place, node);
  }

  /** A pearl that is not needed melts into its neighbour, then leaves the page if nothing called it back. */
  function melt(node, place) {
    node.dataset.gone = ''; node.inert = true;
    const into = parts.find(part => part.place === NEIGHBOUR[place]);
    if (into) put(node, {...spot(into, 0), '--s': 0});
    Promise.allSettled(node.getAnimations({subtree: true}).map(animation => animation.finished)).then(() => {
      if ('gone' in node.dataset && nodes.get(place) === node) { node.remove(); nodes.delete(place); }
    });
  }

  /** Extra movement inside a pearl. It starts from the current shape, so repeated taps never jump. */
  function stir(node, frames, options) {
    const ball = node.querySelector('i'), now = getComputedStyle(ball).transform;
    ball.getAnimations().forEach(animation => animation instanceof CSSTransition || animation.cancel());
    ball.animate([{transform: now}, ...frames, {transform: 'none'}], {fill: 'backwards', easing: 'ease-in-out', ...options});
  }

  /** The large number walks to its new value. Assistive technology reads the real total beside it. */
  function walk(to) {
    cancelAnimationFrame(ticking);
    const from = Number(count.textContent), began = performance.now(), length = reduced() ? 0 : 900;
    const tick = now => {
      const part = Math.min(1, Math.max(0, (now - began) / length || 0)), eased = 1 - (1 - part) ** 3;
      count.textContent = String(Math.round(from + (to - from) * (length ? eased : 1)));
      if (length && part < 1) ticking = requestAnimationFrame(tick);
    };
    tick(began);
  }

  /** Form's line on the screen is the last one in the log, so it is there at once and still read out. */
  function say(text) {
    const line = document.createElement('li'), speech = document.createElement('p');
    line.className = 'bubble bubble-coach'; speech.textContent = text; line.append(speech); log.append(line);
    while (log.children.length > 12) log.children[1].remove(); // the first line is the one a reset returns to
  }

  onSession((next, {first}) => {
    const before = session, names = new Map(parts.map(part => [part.place, part.name])), away = new Map(parts.map(part => [part.place, part.away]));
    session = next; parts = pearls(next);
    if (first) return;
    delete stage.dataset.arriving; delete stage.dataset.await;
    const turning = before.mode === next.mode && before.equipment !== next.equipment, melting = before.mode !== next.mode;
    stage.dataset.change = turning ? 'turn' : melting ? 'melt' : 'swell';
    parts.forEach((part, index) => { if (!nodes.has(part.place)) bud(part, index); });
    void list.offsetWidth;
    parts.forEach((part, index) => {
      const node = nodes.get(part.place);
      const renamed = names.has(part.place) && names.get(part.place) !== part.name;
      write(node, part); put(node, spot(part, index));
      if (reduced()) return;
      // A part that leaves for Friday, or comes back, passes its neighbour: its words wait until it is clear.
      if (away.has(part.place) && away.get(part.place) !== part.away) for (const label of node.querySelectorAll('.st-s-min,.st-s-name')) label.animate([{opacity: 0}, {opacity: 0, offset: .55}, {opacity: 1}], 850);
      if (melting) stir(node, [{transform: 'scale(1.1,.84)', offset: .3}, {transform: 'scale(.95,1.06)', offset: .62}], {duration: 1300, delay: index * 45});
      else if (turning && renamed) stir(node, [{transform: 'translateY(-9%) rotateY(88deg)', offset: .42}, {transform: 'translateY(-4%) rotateY(-14deg) scale(1.05)', offset: .74}], {duration: 860, delay: index * 60});
    });
    for (const [place, node] of nodes) if (!parts.some(part => part.place === place)) melt(node, place);
    if (!parts.some(part => part.place === chosen)) chosen = null;
    screen.dataset.live = '';
    screen.innerHTML = parts.map((part, index) => row(part, index, null)).join('');
    open(chosen ?? headline(next));
    walk(next.minutes);
    say(note(next));
  });

  list.addEventListener('click', event => {
    const node = event.target.closest('.st-s-pearl');
    if (!node) return;
    chosen = node.dataset.place; open(chosen);
  });

  section.addEventListener('click', event => {
    const control = event.target.closest('[data-set-minutes],[data-reply]');
    if (!control) return;
    // The two links under Form's line answer on this screen at once, without a chat in between.
    if (control.dataset.reply) {
      event.stopPropagation();
      if (control.dataset.reply === 'undo') section.querySelector('[data-undo]').click();
      else say(reasons(session).find(reason => reason !== log.lastElementChild.lastElementChild.textContent) ?? session.why[0]);
    }
    // The shared script rebuilds these buttons, so keyboard focus is handed to the new ones.
    const same = control.dataset.reply ? `[data-reply=${control.dataset.reply}]` : `[data-set-minutes="${control.dataset.setMinutes}"]`;
    setTimeout(() => { if (document.activeElement === document.body) (section.querySelector(same) ?? section.querySelector('.st-s-way[aria-pressed=true]') ?? section.querySelector('.st-s-way')).focus({preventScroll: true}); });
  });

  // On arrival the pearls swell in one after another, in the order of the session.
  arrive(stage, () => {
    if (reduced()) return;
    stage.dataset.arriving = '';
    setTimeout(() => { delete stage.dataset.arriving; }, 2200);
  }, {amount: .35});
}

