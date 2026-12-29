// "Go on without me": the scroll story and its small working example.
// The page is complete without this file. With it, and only when motion is welcome, vertical
// scroll slides each scene sideways. The scroll itself is never changed or held back.
import {BASE, buildSession} from './session-model.mjs';

/* ---------- The example: a few phrases that reshape one fictional session ---------- */

export const START = Object.freeze({time: null, kit: null, easy: false});
export const PHRASES = Object.freeze([
  {id: 'short', text: 'I only have 20 minutes.', part: 'time', value: 20},
  {id: 'long', text: 'I’ve got 50 today.', part: 'time', value: 50},
  {id: 'gym', text: 'I’m at the gym.', part: 'kit', value: 'gym'},
  {id: 'none', text: 'I have no weights here.', part: 'kit', value: 'bodyweight'},
  {id: 'easy', text: 'I’d rather go easy today.', part: 'easy', value: true}
]);

/** What was said, turned into the shared fictional session model. */
export const toSession = said => buildSession({mode: said.easy ? 'calm' : 'strength', minutes: said.time ?? BASE.minutes, equipment: said.kit ?? BASE.equipment});

/** Saying the same thing twice takes it back. */
export function say(said, id) {
  const phrase = PHRASES.find(item => item.id === id);
  if (!phrase) throw new RangeError('Unknown phrase');
  if (said[phrase.part] === phrase.value) return {...said, [phrase.part]: START[phrase.part]};
  // An easy day needs no equipment and lasts thirty minutes at most, so what contradicts it is taken back.
  if (id === 'easy') return {...said, easy: true, kit: START.kit, time: said.time > 30 ? START.time : said.time};
  const easy = said.easy && phrase.part !== 'kit' && !(phrase.value > 30);
  return {...said, easy, [phrase.part]: phrase.value};
}

const usual = new Map(buildSession(BASE).blocks.map(block => [block.id, block]));

/** Words for how one movement differs from the usual session. */
export function changeWords(block, easy = false) {
  if (easy) return '';
  const before = usual.get(block.id);
  if (!before) return 'added';
  if (!block.minutes) return 'moved to another day';
  const words = [];
  if (block.name !== before.name) words.push('swapped');
  if (block.minutes < before.minutes) words.push('shortened');
  if (block.minutes > before.minutes) words.push('longer');
  return words.join(', ');
}

/** One plain sentence about the latest change. */
export function whyLine(said, part) {
  const session = toSession(said);
  if (said.easy && part === 'kit' && said.kit) return 'The easy session needs no weights, so it stays as it is.';
  if (said.easy && part === 'time' && said.time === 50) return 'Thirty minutes is the longest easy session. The rest of the time is yours.';
  if (said.easy) return 'You asked for an easier day. Strength moves to another day and the week keeps its shape.';
  if (part === 'kit' && said.kit) return session.why.at(-1);
  if (said.time) return session.why[0];
  if (said.kit) return session.why.at(-1);
  return 'This is the usual session.';
}

const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));

/** Shared by the static build and the browser, so both show the same session. */
export function sessionView(said, {part = null, canUndo = false, fresh = []} = {}) {
  const session = toSession(said);
  const rows = session.blocks.map(block => {
    const words = changeWords(block, said.easy);
    return `<li data-id="${block.id}"${words ? ' class="changed"' : ''}${fresh.includes(block.id) ? ' data-fresh' : ''}><span class="min">${block.minutes ? `${block.minutes}<small> min</small>` : '–'}</span><span class="move">${esc(block.name)}</span>${words ? `<span class="mark">${esc(words)}</span>` : ''}</li>`;
  }).join('');
  return `<div class="today"><h3>${esc(session.title)}</h3><p class="total"><strong>${session.minutes}</strong> minutes</p></div>
<div class="why"><p>${esc(whyLine(said, part))}</p><button type="button" class="undo" data-undo${canUndo ? '' : ' hidden'}>Undo</button></div>
<ol class="moves">${rows}</ol>`;
}

function startExample(root) {
  const panel = root.querySelector('[data-session]'), status = root.querySelector('[data-status]');
  const buttons = [...root.querySelectorAll('[data-phrase]')];
  let said = START;
  const history = [];
  const show = (next, part) => {
    const key = block => `${block.name}|${block.minutes}`;
    const before = new Map(toSession(said).blocks.map(block => [block.id, key(block)]));
    said = next;
    const session = toSession(said);
    const fresh = session.blocks.filter(block => before.get(block.id) !== key(block)).map(block => block.id);
    panel.innerHTML = sessionView(said, {part, canUndo: history.length > 0, fresh});
    for (const button of buttons) {
      const phrase = PHRASES.find(item => item.id === button.dataset.phrase);
      button.setAttribute('aria-pressed', String(said[phrase.part] === phrase.value));
    }
    status.textContent = `${session.title}, ${session.minutes} minutes. ${whyLine(said, part)}`;
  };
  root.addEventListener('click', event => {
    const phrase = event.target.closest('[data-phrase]');
    if (phrase) {
      history.push({said, id: phrase.dataset.phrase});
      show(say(said, phrase.dataset.phrase), PHRASES.find(item => item.id === phrase.dataset.phrase).part);
    } else if (event.target.closest('[data-undo]') && history.length) {
      const last = history.pop();
      show(last.said, null);
      // Keep the keyboard where the person is working.
      (panel.querySelector('[data-undo]:not([hidden])') ?? buttons.find(button => button.dataset.phrase === last.id))?.focus({preventScroll: true});
    }
  });
}

/* ---------- The story: scroll position in, sideways positions out ---------- */

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
// Slower still at both ends, so a look seems to settle before its rest and linger after it.
const glide = value => { const t = clamp((value - 0.08) / 0.84); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = (from, to, amount) => from + (to - from) * amount;
export const HAND = 28; // hundredths of the screen height in which two scenes trade places
const AWAY = 112;     // how far a scene slides out of view, in hundredths of the width
const AHEAD = 300;    // pictures load this far before their turn, in hundredths of the height
const PATIENCE = 2500; // milliseconds that words wait for their picture
const LINGER = 5;     // how far words lag behind their picture, in hundredths of the width
const SEEN = 130;     // nothing further out than this can show, even a wide picture on a phone

/** Splits spoken lines into words that arrive one after another. Readers keep the whole line. */
function splitWords(node) {
  const text = node.textContent.replace(/\s+/g, ' ').trim();
  const quick = node.dataset.quick !== undefined;
  const spoken = document.createElement('span');
  spoken.className = 'spoken';
  spoken.setAttribute('aria-hidden', 'true');
  // Longer lines speak a little faster, so any line has arrived within about half a second.
  const beat = Math.min(55, 300 / text.split(' ').length);
  let time = quick ? 0 : 40;
  for (const child of [...node.childNodes]) {
    if (child.nodeType !== Node.TEXT_NODE) { spoken.append(child); continue; }
    for (const piece of child.data.split(/(\s+)/)) {
      if (!piece.trim()) { if (piece) spoken.append(' '); continue; }
      const word = document.createElement('span');
      word.className = 'word';
      word.textContent = piece;
      word.style.setProperty('--wait', `${Math.round(time)}ms`);
      spoken.append(word);
      time += /[.,?]$/.test(piece) ? beat * 2 : beat;
    }
  }
  const whole = document.createElement('span');
  whole.className = 'vh';
  whole.textContent = text;
  node.replaceChildren(whole, spoken);
}

function startStory(root) {
  const phone = matchMedia('(max-width: 760px), (max-width: 1100px) and (orientation: portrait)');
  const tones = new Map([...document.querySelectorAll('[data-tone]')].map(node => [node.dataset.tone, node]));
  const flood = document.querySelector('.flood'), lift = document.querySelector('.lift');
  const number = (node, key) => (node.dataset[key] === undefined ? undefined : Number(node.dataset[key]));
  let chosen = false, begun = false, fetching = false, loading = 0, place = 0, waiting = false, paused = false, running = false, playing = false, active = false, shown = 0, last = 0, unit = 1, wide = 1;

  const scenes = [...root.querySelectorAll('.sc')].map((node, index) => {
    const looks = [...node.querySelectorAll('.look')].map(look => ({
      node: look, start: number(look, 'start'), rest: number(look, 'rest'), travel: number(look, 'travel') ?? HAND,
      cams: [number(look, 'cam'), number(look, 'mcam')], wides: [number(look, 'wide'), number(look, 'mwide')]
    }));
    const items = [...node.querySelectorAll('.item')].map(item => ({
      node: item, look: looks[number(item, 'look') ?? Number(item.closest('.look')?.dataset.n)], rate: number(item, 'rate') ?? 1,
      xs: [number(item, 'x'), number(item, 'mx')], groups: [number(item, 'g'), number(item, 'mg')], lift: number(item, 'mlift') ?? 0, small: number(item, 'mscale'),
      isPicture: item.classList.contains('who'), isFinding: item.classList.contains('finding'), stay: 50, pinned: item.dataset.pinned !== undefined, wideOnly: item.classList.contains('wide-only')
    }));
    const together = looks.find(look => look.wides[0]);
    for (const item of items) if (together && item.isPicture && item.groups[0] !== undefined) item.together = together;
    for (const look of looks) look.pictures = items.filter(item => item.isPicture && (item.look === look || item.together === look));
    const words = [...node.querySelectorAll('[data-speak]')].map(say => {
      const item = items.find(entry => entry.node.contains(say));
      const at = number(say, 'at');
      return {node: say, look: item.look, from: at === undefined ? item.look.start - item.look.travel * 0.6 : item.look.start + at, pause: number(say, 'pause') ?? 0, by: item.look.start + (number(say, 'by') ?? Infinity), since: null, on: false,
        span: say.dataset.to ? [item.look.start + number(say, 'from'), item.look.start + number(say, 'to')] : null, parts: null, said: -1};
    });
    const strips = [...node.querySelectorAll('.window[data-frames]')].map(strip => {
      const item = items.find(entry => entry.node.contains(strip)), {start, rest, travel} = item.look;
      const fps = number(strip, 'fps'), period = number(strip, 'period');
      // A movement tied to the scroll plays just before and during the rest, unless it names its own stretch.
      const span = [start + (number(strip, 'from') ?? -travel / 2), start + (number(strip, 'to') ?? rest + travel / 2)];
      const {strip: file, first} = strip.dataset;
      return item.strip = {node: strip, item, file, first, still: strip.querySelector('img').getAttribute('src'), pose: 0, image: null, frames: number(strip, 'frames'), best: number(strip, 'best'), fps, period, scrub: !fps && !period, last: number(strip, 'last') ?? number(strip, 'frames') - 1, walk: strip.dataset.walk, stride: 0, walked: 0, span, clock: 0, frame: -1};
    });
    return {node, index, id: node.dataset.scene, deep: node.classList.contains('deep'), stage: node.querySelector('.stage'), note: node.querySelector('.note'), out: number(node, 'out'), apart: node.dataset.apart !== undefined, flow: node.dataset.flow !== undefined, away: AWAY, looks, items, words, strips, top: 0, end: 0, live: null};
  });
  for (const scene of scenes) for (const strip of scene.strips) strip.scene = scene;
  for (const scene of scenes) for (const word of scene.words) { splitWords(word.node); if (word.span) word.parts = [...word.node.querySelectorAll('.word')]; }

  function measure() {
    unit = scenes[0].stage.clientHeight / 100 || 1;
    wide = root.clientWidth / 100;
    const base = root.getBoundingClientRect().top + scrollY;
    for (const scene of scenes) {
      scene.top = (scene.node.offsetTop + base) / unit;
      const final = scene.looks.at(-1);
      scene.end = final.start + final.rest;
      // The next scene waits just out of view, so its first picture arrives while the last one leaves.
      // Two scenes that show the same person stay a full screen apart.
      const edges = scene.items.filter(item => item.isPicture && item.look === scene.looks[0]).map(item => item.node.offsetLeft / wide);
      scene.away = scene.apart ? AWAY : clamp(102 - Math.min(...edges), 40, AWAY);
      // Two steps of a walk cover a little more than half the walker's height.
      for (const {item, walk} of scene.strips) if (walk) item.strip.stride = 0.58 * item.node.offsetHeight / Number(getComputedStyle(item.node).getPropertyValue('--r')) / wide;
    }
  }

  const setFrame = (strip, frame) => {
    if (frame === strip.frame) return;
    strip.frame = frame;
    strip.image.style.transform = `translate3d(${-frame / strip.frames * 100}%,0,0)`;
  };

  // Where the view stands for a scene at time t, and how far it has pulled back.
  function view(scene, t, side) {
    const {looks} = scene, first = looks[0], final = looks.at(-1);
    if (scene.index && t < first.start) return {cam: first.cams[side] - scene.away * (1 - glide(t / first.start)), back: 0, scale: 1};
    if (scene.out && t > scene.end) return {cam: final.cams[side] + AWAY * glide((t - scene.end) / scene.out), back: final.wides[side] ? 1 : 0, scale: final.wides[side] ?? 1};
    // One movement past everything, softly begun and ended.
    if (scene.flow) return {cam: mix(first.cams[side], final.cams[side], smooth((t - first.start) / (final.start - first.start))), back: 0, scale: 1};
    let index = 0;
    while (index < looks.length - 1 && t >= looks[index + 1].start - looks[index + 1].travel) index++;
    const now = looks[index], before = looks[index - 1];
    const done = before ? glide((t - (now.start - now.travel)) / now.travel) : 1;
    return {cam: before ? mix(before.cams[side], now.cams[side], done) : now.cams[side], back: now.wides[side] ? done : 0, scale: now.wides[side] ?? 1};
  }

  // How far a picture is from its turn, in hundredths of the height; 0 while its look is in view.
  function distance(item, t) {
    const gap = look => { const from = look.start - look.travel, to = look.start + look.rest; return t < from ? from - t : t > to ? (t - to) * 1.5 : Math.abs(t - to) / 1000; };
    return item.together ? Math.min(gap(item.look), gap(item.together)) : gap(item.look);
  }

  const fetchNow = image => { image.loading = 'eager'; image.decoding = 'sync'; return image.decode(); };

  // First come the stills: everyone in view at once, then those further ahead one at a time.
  // Each shows once it is ready to draw. The strips that let people move follow, nearest first.
  // Before the first scroll nothing loads but the first look, its movement and the next still.
  function load() {
    if (!active) return;
    const stills = [], moves = [];
    for (const scene of scenes) for (const item of scene.items) {
      if (!item.isPicture || item.moves) continue;
      const away = distance(item, place - scene.top);
      if (!item.asked && away < (begun ? AHEAD : 20)) stills.push([away, item]);
      else if (item.shown && item.strip && !item.strip.asked && away < (begun ? AHEAD : 1)) moves.push([away, item]);
    }
    stills.sort((a, b) => a[0] - b[0]);
    moves.sort((a, b) => a[0] - b[0]);
    const next = stills.filter(([away]) => away < 1);
    if (!next.length && !loading) {
      // A strip is large, so the next look's stills go before it once the visitor has set off.
      if (moves.length && !fetching && (!stills.length || moves[0][0] + (begun ? 60 : 0) <= stills[0][0])) showStrip(moves[0][1].strip);
      if (stills.length && (begun || !fetching)) next.push(stills[0]);
    }
    for (const [, item] of next) showStill(item);
  }

  function showStill(item) {
    const {strip} = item, image = item.node.querySelector('img');
    const done = () => { item.shown = true; item.node.classList.add('ready'); loading--; load(); wake(); };
    item.asked = true;
    loading++;
    if (strip) {
      // Someone who comes to a scroll movement from before it sees how it starts.
      strip.pose = strip.first && place - strip.scene.top < mix(...strip.span, 0.4) ? 0 : strip.best;
      image.src = strip.pose === strip.best ? strip.still : strip.first;
    }
    fetchNow(image).then(done, done);
  }

  // The strip takes over from the still in the same pose and moves on from there.
  function showStrip(strip) {
    const image = new Image();
    const done = () => { fetching = false; load(); wake(); };
    strip.asked = fetching = true;
    image.className = 'strip';
    image.alt = strip.node.querySelector('img').alt;
    image.src = strip.file;
    fetchNow(image).then(() => {
      if (!active) { strip.asked = false; return; }
      strip.node.style.setProperty('--frames', strip.frames);
      strip.image = image;
      strip.item.moves = true;
      setFrame(strip, strip.walk ? strip.step ?? strip.pose : strip.pose);
      strip.clock = strip.fps ? strip.pose / strip.fps : strip.period ? Math.acos(1 - 2 * strip.pose / (strip.frames - 1)) * strip.period / (2 * Math.PI) : 0;
      strip.node.append(image);
      strip.node.classList.add('moving');
    }).then(done, done);
  }

  // Nobody speaks before they can be seen, unless their picture takes too long.
  function held(look, time) {
    if (look.ready || look.pictures.every(item => item.shown)) return !(look.ready = true);
    look.since ??= time;
    if (time - look.since > PATIENCE) return !(look.ready = true);
    return waiting = true;
  }

  // Walkers never step on the spot: the frame follows the ground they have covered, and they end on
  // their best frame. Returns how far they still are from their place, in hundredths of the width.
  function stepForward(strip, shift, t, step) {
    const {look} = strip.item, {stride, frames} = strip;
    let covered = 0, away = 0;
    // The view slides exactly as fast as she walks.
    if (strip.walk === 'slide') covered = -shift;
    // One step, tied to the scroll, while the view arrives.
    if (strip.walk === 'arrive') away = covered = -stride / 2 * (1 - smooth((t - look.start + look.travel * 0.7) / (look.travel * 0.7 + look.rest * 0.4)));
    // The end of a step, as soon as the movement is there.
    if (strip.walk === 'start') {
      if (strip.image && !paused && strip.walked < 1) { strip.walked = Math.min(1, strip.walked + step / 650); playing = true; }
      away = covered = -stride * 4 / frames * (1 - strip.walked) ** 1.6;
    }
    strip.step = ((Math.round(covered / stride * frames) + strip.best) % frames + frames) % frames;
    return away;
  }

  function draw(position, time, step) {
    place = position;
    load();
    const side = phone.matches ? 1 : 0;
    let deep = false;
    playing = false;
    for (const scene of scenes) {
      const t = position - scene.top;
      const live = t > (scene.index ? 0.5 : -200) && t < scene.end + (scene.out || 100);
      const entered = scene.index ? smooth((t - HAND * 0.12) / (HAND * 0.6)) : 1;
      const tone = tones.get(scene.id);
      const covered = scene.out ? t > scene.end + scene.out : false;
      // The one deep tone draws across like a shadow; every other tone fades in over the last.
      if (scene.deep) tone.style.transform = `translate3d(${mix(101, -50, entered).toFixed(2)}vw,0,0)`;
      tone.style.opacity = covered ? 0 : scene.deep ? Number(entered > 0) : entered;
      if (scene.deep) deep = entered > 0.45 && t < scene.end + scene.out * 0.45;
      if (live !== scene.live) { scene.live = live; scene.node.classList.toggle('live', live); }
      if (!live) { if (t < 0) for (const word of scene.words) speak(word, false, time); continue; }

      const at = view(scene, t, side), final = scene.looks.at(-1);
      for (const item of scene.items) {
        const home = item.look.cams[side];
        let shift = (home - at.cam) * item.rate, size = 1, lift = 0;
        const walk = item.strip?.walk;
        if (walk) shift += stepForward(item.strip, shift, t, step);
        if (item.pinned) shift = (t < scene.looks[0].start ? scene.looks[0].cams[side] - at.cam : t > scene.end ? final.cams[side] - at.cam : 0) * item.rate;
        if (item.wideOnly) { shift = Math.min(0, final.cams[side] - at.cam) * item.rate; item.node.style.opacity = smooth(at.back * 1.7 - 0.4); }
        else if (at.back && item.isPicture && item.groups[side] !== undefined) {
          shift = mix(shift, item.groups[side] - item.xs[side] - Math.max(0, at.cam - final.cams[side]), at.back);
          size = mix(1, side ? item.small ?? at.scale : at.scale, at.back);
          lift = side ? -item.lift * at.back : 0;
        } else if (!item.isPicture) {
          // Words start a moment after their picture and settle a moment before it, which leaves longer to read.
          if (!item.pinned) shift -= LINGER * Math.tanh(shift / LINGER) * (1 - smooth(Math.abs(shift) / 70));
          // Words stay solid while they slide off with their speaker, until the next picture is halfway in.
          const passed = 1 - smooth((-shift - item.stay) / 16);
          item.node.style.opacity = item.isFinding && held(item.look, time) ? 0 : final.wides[side] ? passed * (1 - smooth(at.back * 3 - 0.6)) : passed;
        }
        item.seen = Math.abs(shift) < SEEN;
        const gone = !item.seen;
        item.node.style.transform = `translate3d(${(shift * wide).toFixed(1)}px,${(lift * unit).toFixed(1)}px,0)${size === 1 ? '' : ` scale(${size.toFixed(4)})`}`;
        if (gone !== item.gone) { item.gone = gone; item.node.classList.toggle('gone', gone); }
      }
      for (const word of scene.words) {
        const reached = t >= (word.span ? word.span[0] : word.from) && !held(word.look, time);
        if (word.span) unfold(word, reached ? t : -Infinity); else speak(word, reached, time, t >= word.by);
      }
      for (const strip of scene.strips) {
        const {frames, span} = strip;
        if (!strip.image) continue;
        if (strip.scrub) {
          const wanted = Math.round(clamp((t - span[0]) / (span[1] - span[0])) * strip.last), gap = wanted - strip.frame;
          // A strip that arrives late catches up with the scroll frame by frame.
          if (strip.level || !strip.item.seen || Math.abs(gap) < 2) { strip.level = true; setFrame(strip, wanted); }
          else { playing = true; strip.clock += step; if (strip.clock > 34) { strip.clock = 0; setFrame(strip, strip.frame + Math.sign(gap)); } }
          continue;
        }
        if (strip.walk) { setFrame(strip, strip.step); continue; }
        // Each picture keeps its own clock, which stands still while it is paused or out of view.
        if (paused || !strip.item.seen) continue;
        playing = true;
        strip.clock += step / 1000;
        setFrame(strip, strip.fps ? Math.floor(strip.clock * strip.fps) % frames : Math.round((1 - Math.cos(2 * Math.PI * strip.clock / strip.period)) / 2 * (frames - 1)));
      }
      if (scene.id === 'turn') {
        // She is still bent over her boot when the light starts, and up on her feet once it has crossed.
        const sweep = smooth((t - scene.looks[0].start + 12) / 72);
        flood.style.transform = `translate3d(${mix(100, -62, sweep).toFixed(2)}vw,0,0)`;
      }
      if (scene.note) scene.note.classList.toggle('on', t > scene.looks[2].start - 14);
      if (scene.id === 'told') lift.style.opacity = smooth((t - scene.looks[1].start + scene.looks[1].travel) / scene.looks[1].travel);
    }
    document.documentElement.classList.toggle('on-deep', deep);
  }

  // A reply waits a beat after the line before it; scrolling on brings it sooner.
  function speak(word, reached, time, soon) {
    word.since = reached ? word.since ?? time : null;
    const on = reached && (soon || time - word.since >= word.pause);
    if (reached && !on) waiting = true;
    if (word.on === on) return;
    word.on = on;
    word.node.classList.toggle('on', on);
  }

  // These words follow the scroll itself, one after another, and step back when it does.
  function unfold(word, t) {
    const {parts, span} = word;
    const said = clamp(Math.floor((t - span[0]) / (span[1] - span[0]) * (parts.length - 1)) + 1, 0, parts.length);
    if (said === word.said) return;
    word.said = said;
    parts.forEach((part, index) => part.classList.toggle('in', index < said));
  }

  function frame(time) {
    const target = scrollY / unit, step = Math.min(60, time - last);
    last = time;
    // The slide follows the scroll closely, with a little give so a mouse wheel does not jerk.
    if (Math.abs(target - shown) > 90) shown = target;
    else shown += (target - shown) * (1 - Math.exp(-step / 75));
    if (Math.abs(target - shown) < 0.04) shown = target;
    waiting = false;
    draw(shown, time, step);
    running = active && !document.hidden && (shown !== target || playing || waiting);
    if (running) requestAnimationFrame(frame);
  }
  const wake = () => { if (active && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  addEventListener('scroll', () => { begun = true; wake(); }, {passive: true});
  addEventListener('resize', () => { if (active) { measure(); shown = scrollY / unit; wake(); } });
  document.addEventListener('visibilitychange', () => { document.documentElement.classList.toggle('hidden-tab', document.hidden); wake(); });
  document.fonts?.ready.then(() => { if (active) { measure(); wake(); } });
  // A link reached with the keyboard brings its look into view.
  root.addEventListener('focusin', event => {
    const look = event.target.closest?.('.look');
    if (!active || !look || !event.target.matches(':focus-visible')) return;
    const scene = scenes.find(entry => entry.node.contains(look));
    document.getElementById(`${scene.id}-${Number(look.dataset.n) + 1}`)?.scrollIntoView();
  });
  const button = document.querySelector('[data-motion]');
  button.addEventListener('click', () => {
    paused = !paused;
    button.textContent = paused ? 'Play motion' : 'Pause motion';
    document.documentElement.classList.toggle('paused', paused);
    wake();
  });

  return function setMode(sliding) {
    // Keep the reader in the same scene when the layout changes.
    const here = chosen ? scenes.findLast(scene => scene.node.getBoundingClientRect().top <= (active ? 1 : innerHeight * 0.4)) : null;
    chosen = true;
    active = sliding;
    document.documentElement.classList.toggle('slides', sliding);
    if (sliding) {
      measure();
      const target = document.getElementById(here?.id ?? location.hash.slice(1));
      if (target) target.scrollIntoView();
      shown = scrollY / unit;
      for (const scene of scenes) scene.live = null;
      wake();
    } else {
      for (const scene of scenes) {
        for (const item of scene.items) { item.node.style.transform = ''; item.node.style.opacity = ''; }
        // A still page shows each movement at its best moment, and never fetches a strip.
        for (const strip of scene.strips) strip.node.querySelector('img').src = strip.still;
      }
      if (here) document.getElementById(here.id)?.scrollIntoView();
    }
  };
}

if (typeof document !== 'undefined') {
  startExample(document.querySelector('.ask'));
  const setMode = startStory(document.querySelector('.story'));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  setMode(!calm.matches);
  document.documentElement.classList.add('ready');
  calm.addEventListener('change', () => setMode(!calm.matches));
}
