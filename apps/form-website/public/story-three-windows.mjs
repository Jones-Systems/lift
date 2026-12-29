// Three windows: the scroll-led story and the working sample below it. No dependencies.
const $ = (selector, from = document) => from.querySelector(selector);
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, p) => a + (b - a) * p;
const ease = p => p < .5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2;
const soft = p => p * p * (3 - 2 * p);
const root = document.documentElement;

/* ------------------------------------------------------------------ story */

const tones = {s1: '#fcfbf7', s2: '#fbf3e0', s3: '#eef0ea', s4: '#e5ebe7', s5: '#dce4e1', t0: '#dce4e1', t1: '#e9efe8', s7: '#193d38', s8: '#193d38', s9: '#fdf5e3', s10: '#fcfbf7'};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const deep = new Set(['s7', 's8']);

function createStory(story) {
 const stage = $('.stage', story), header = $('.top');
 const chapters = $$('.chapter', stage).map(el => ({
  id: el.dataset.scene, el, words: $('.words', el),
  windows: $$('.window', el).map(figure => ({figure, pane: $('.pane', figure), film: $('.film', figure), img: $('img', figure), caption: $('figcaption', figure), on: false})),
 }));
 const byId = Object.fromEntries(chapters.map(c => [c.id, c]));
 const turn = byId.turn.windows[0];
 const probe = document.createElement('div');
 probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:100vh;height:100svh';
 let live = false, W = 0, H = 0, L = 0, narrow = false, stops = [], total = 0, now = 0, raf = 0, last = 0, used = new Set(), near = -9;

 // The timeline: how long each stop is held and how long the move after it takes, in screens.
 function timeline(list) {
  let t = 0;
  stops = list.map(stop => {
   const s = {...stop, from: t, to: t + stop.hold};
   t = s.to + (stop.move ?? 0);
   return s;
  });
  total = t;
 }

 function measure() {
  W = stage.clientWidth; H = probe.offsetHeight || innerHeight; L = stage.offsetHeight;
  narrow = W < 760 || W / H < 10 / 11;
  const top = narrow ? 56 : H < 780 ? 58 : 66;
  const wordsHeight = id => byId[id].words.offsetHeight;
  const base = narrow ? clamp(H * .03, 16, 30) : clamp(H * .03, 16, 34), side = clamp(W * .024, 20, 40);
  const floor = id => H - base - wordsHeight(id) - clamp(H * .02, 12, 22);
  const homes = {};
  if (!narrow) {
   const gap = clamp(W * .012, 12, 22), inner = W - side * 2 - gap * 2;
   const row = (shares, tops, bottoms, a, b) => {
    let x = side;
    return shares.map((share, k) => {
     const w = inner * share, y = mix(a, b, tops[k]), rect = {x, y, w, h: mix(a, b, bottoms[k]) - y};
     x += w + gap;
     return rect;
    });
   };
   const loose = (centers, widths, tops, heights, a, b) => centers.map((c, k) => ({x: W * c - W * widths[k] / 2, y: a + (b - a) * tops[k], w: W * widths[k], h: (b - a) * heights[k]}));
   homes.s1 = row([.31, .38, .31], [.07, 0, .03], [1, .955, 1], top, floor('s1'));
   homes.s2 = row([.35, .31, .34], [0, .03, 0], [1, 1, .97], top, floor('s2'));
   homes.s3 = loose([.14, .515, .86], [.235, .225, .235], [.02, .1, 0], [.93, .9, .97], top, floor('s3'));
   homes.s4 = loose([.134, .6, .885], [.22, .165, .172], [.03, .2, .06], [.74, .76, .8], top, H - base);
   homes.s5 = loose([.105, .635, .895], [.142, .136, .142], [.14, .34, .1], [.62, .56, .66], top, H - base);
   // The narrow windows settle over the three people already standing in the shared picture.
   const focus = turn.figure.dataset.focus.split(' ').map(Number), reach = turn.img ? Math.max(W, L * turn.img.width / turn.img.height) : W;
   homes.t0 = focus.map((f, k) => ({x: W / 2 + (f - .5) * reach * 1.07 - W * [.096, .072, .072][k], y: H * [.27, .24, .3][k], w: W * [.192, .15, .144][k], h: H * [.66, .7, .62][k]}));
   // Each opening goes a little past its neighbour and the screen, so the edges meet while they still move.
   const cuts = [0, W * .335, W * .665, W], past = W * .022;
   homes.t1 = [0, 1, 2].map(k => ({x: cuts[k] - past, y: -past, w: cuts[k + 1] - cuts[k] + past * 2, h: L + past * 2}));
   homes.s7 = homes.t1.map((r, k) => ({x: r.x + r.w / 2, y: H * [.16, .24, .12][k], w: 0, h: H * [.7, .6, .72][k]}));
   const f8 = floor('s8'), col = (W - side * 2) / 3;
   homes.s8 = [0, 1, 2].map(k => ({x: side + col * k, y: mix(top, f8, [.03, 0, .06][k]), w: col * .52, h: (f8 - top) * [.97, .97, .94][k]}));
   stage.style.setProperty('--cap', `${Math.max(120, col * .48 - clamp(W * .017, 16, 28) - 24)}px`);
   homes.s9 = row([.34, .32, .34], [.03, 0, .05], [1, .97, 1], top, floor('s9'));
   homes.s10 = row([.32, .36, .32], [0, .04, 0], [1, 1, 1], top, floor('s10'));
   const T = [['s1', .3, .62], ['s2', .3, .62], ['s3', .3, .6], ['s4', .3, .56], ['s5', .2, .5], ['t0', .06, .78], ['t1', .62, .5], ['s7', .32, .5], ['s8', .55, .62], ['s9', .3, .62], ['s10', .28, 0]];
   timeline(T.map(([id, hold, move]) => ({id, hold, move, rects: homes[id], tone: rgb(tones[id])})));
  } else {
   const shape = {s1: [.84, 1, 12, 0], s2: [.84, 1, 14, 0], s3: [.75, .94, 26, .5], s4: [[.72, .6, .6], .84, 42, 1], s5: [.5, .7, 54, 1], s8: [.84, 1, 40, 0], s9: [.84, 1, 12, 0], s10: [.86, 1, 12, 0]};
   const lift = {s3: [0, .06, .02], s4: [.02, .14, .06], s5: [.06, .3, .14]};
   const list = [];
   let x = 0;
   for (const id of ['s1', 's2', 's3', 's4', 's5', 'turn', 's7', 's8', 's9', 's10']) {
    if (id === 'turn') {
     const s5 = homes.s5[1], strip = {x, y: s5.y, w: s5.w, h: s5.h};
     const cam = x - (W - s5.w) / 2, rest = {...strip, x: (W - s5.w) / 2};
     homes.strip = strip;
     list.push({id: 't0', cam, hold: .05, move: .66, rects: [rest]}, {id: 't1', cam, hold: .6, move: .45, rects: [{x: -10, y: -10, w: W + 20, h: L + 20}]}, {id: 's7', cam, hold: .3, move: .34, rects: [{x: W / 2, y: H * .2, w: 0, h: H * .6}]});
     x = cam + W * 1.15;
     continue;
    }
    if (id === 's7') continue;
    const [share, tall, gap, middle] = shape[id], wide = byId[id];
    let bottom = floor(id);
    if (id === 's8') {
     for (const win of wide.windows) win.figure.style.width = `${W * share}px`;
     bottom -= Math.max(...wide.windows.map(win => win.caption.offsetHeight)) + 16;
    }
    homes[id] = wide.windows.map((win, k) => {
     const w = W * (share[k] ?? share);
     const h = (bottom - top) * tall, y = top + (bottom - top) * (lift[id]?.[k] ?? 0);
     const rect = {x, y, w, h: Math.min(h, bottom - y)};
     const cam = x - mix(16, (W - w) / 2, middle);
     x += w + gap;
     list.push({id, k, cam, hold: k === 1 ? .1 : .14, move: .31});
     return rect;
    });
   }
   list.at(-1).move = 0; list.at(-1).hold = .22;
   timeline(list.map(stop => ({...stop, tone: rgb(tones[stop.id])})));
  }
  for (const c of chapters) c.windows.forEach((win, k) => {
   win.home = c.id === 'turn' ? {x: 0, y: 0, w: W, h: L} : homes[c.id][k];
   win.figure.style.width = `${win.home.w}px`; win.figure.style.height = `${win.home.h}px`;
  });
  turn.strip = homes.strip;
  story.style.height = `${Math.round(total * H + L)}px`;
 }

 const radius = () => narrow ? 26 : clamp(W * .026, 24, 40);

 // Shows one figure in window r, visible from x=a to x=b, its picture moved by `shift`.
 function place(win, r, a, b, shift, over = 1) {
  if (b - a < .5 || r.h < .5 || b < 0 || a > W) return;
  const {w, h} = win.home, cx = r.x + r.w / 2, cy = r.y + r.h / 2, x = cx - w / 2, y = cy - h / 2;
  const scale = Math.max(1, r.w / w, r.h / h) * over;
  win.figure.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
  win.pane.style.clipPath = `inset(${((h - r.h) / 2).toFixed(2)}px ${(x + w - b).toFixed(2)}px ${((h - r.h) / 2).toFixed(2)}px ${(a - x).toFixed(2)}px round ${radius().toFixed(1)}px)`;
  win.film.style.transform = `translate3d(${shift.toFixed(2)}px,0,0) scale(${scale.toFixed(4)})`;
  show(win);
 }

 // The shared picture stays still behind however many openings there are.
 function openings(rects, scale) {
  const d = [];
  for (const {x, y, w, h, r} of rects) {
   if (w < .5) continue;
   const q = Math.min(r, w / 2, h / 2), n = v => v.toFixed(1);
   d.push(`M${n(x + q)} ${n(y)}H${n(x + w - q)}A${n(q)} ${n(q)} 0 0 1 ${n(x + w)} ${n(y + q)}V${n(y + h - q)}A${n(q)} ${n(q)} 0 0 1 ${n(x + w - q)} ${n(y + h)}H${n(x + q)}A${n(q)} ${n(q)} 0 0 1 ${n(x)} ${n(y + h - q)}V${n(y + q)}A${n(q)} ${n(q)} 0 0 1 ${n(x + q)} ${n(y)}Z`);
  }
  if (!d.length) return;
  const whole = rects.every(r => r.whole);
  turn.figure.style.transform = 'none';
  turn.pane.style.clipPath = whole ? 'none' : `path("${d.join('')}")`;
  turn.film.style.transform = `scale(${scale.toFixed(4)})`;
  show(turn);
 }

 let drawn = new Set();
 function show(win) {
  drawn.add(win);
  if (!win.on) { win.on = true; win.figure.classList.add('on'); play(win); }
 }

 const lerp = (a, b, p) => ({x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), w: mix(a.w, b.w, p), h: mix(a.h, b.h, p)});
 const stagger = (q, k, by) => ease(clamp((q - k * by) / (1 - 2 * by)));

 function draw(t) {
  let i = stops.length - 1;
  while (i > 0 && t < stops[i].from) i--;
  const A = stops[i], B = stops[i + 1] ?? A, q = B === A ? 0 : clamp((t - A.to) / (B.from - A.to || 1));
  drawn = new Set();
  const R = radius(), isTurn = id => id === 't0' || id === 't1';
  if (!narrow) {
   const holes = [];
   for (let k = 0; k < 3; k++) {
    const a = A.rects[k], b = B.rects[k];
    if (A.id === 't0' || A.id === 't1') {
     const p = stagger(q, A.id === 't0' ? [1, 0, 2][k] : k, .1), r = lerp(a, b, p);
     holes.push({...r, r: A.id === 't0' ? R * (1 - clamp((p - .6) / .4)) : mix(0, R, clamp(p * 5)), whole: A.id === 't0' ? p === 1 : p === 0});
    } else if (A.id === 's7') {
     const p = stagger(q, k, .16), r = {...b, x: b.x + b.w / 2 * (1 - p), w: b.w * p, y: b.y + b.h * .08 * (1 - p), h: b.h * (1 - .16 * (1 - p))};
     const win = byId.s8.windows[k];
     place(win, r, r.x, r.x + r.w, 0);
     if (win.caption) caption(win, clamp((p - .55) / .45));
    } else {
     // The openings change shape together; the film inside them moves one after another.
     const p = q === 0 ? 0 : stagger(q, k, .17), r = lerp(a, b, soft(q)), cut = p * (r.w + 14);
     const here = byId[A.id].windows[k];
     place(here, r, r.x, r.x + r.w - cut, -.7 * p * r.w);
     if (here.caption) caption(here, 1 - clamp(q / .16));
     const from = r.x + r.w + 14 - cut;
     if (p > 0) {
      if (isTurn(B.id)) holes.push({x: from, y: r.y, w: r.x + r.w - from, h: r.h, r: R});
      else place(byId[B.id].windows[k], r, from, r.x + r.w, .7 * (1 - p) * r.w);
     }
    }
   }
   if (holes.length) openings(holes, A.id === 't0' ? mix(1.07, 1.015, soft(q)) : A.id === 't1' ? mix(1.015, 1.05, soft(q)) : 1.07);
  } else {
   const p = mix(q, soft(q), .75), cam = mix(A.cam, B.cam, p);
   const s = turn.strip, turnAt = stops.findIndex(stop => stop.id === 't0');
   for (const c of chapters) for (const win of c.windows) {
    if (win === turn) continue;
    // As the shared picture opens, the last of the narrow windows moves away with it.
    const x = win.home.x - cam - (i >= turnAt && win.home.x < s.x ? W * (i > turnAt ? 9 : 1.2 * ease(q)) : 0);
    if (x > W || x + win.home.w < 0) continue;
    const off = clamp((x + win.home.w / 2 - W / 2) / W, -1, 1);
    place(win, {...win.home, x}, x, x + win.home.w, -off * win.home.w * .05, 1.1);
    if (win.caption) caption(win, clamp(1.15 - Math.abs(x - 16) / W * 1.6));
   }
   if (i < turnAt) {
    const x = s.x - cam;
    if (x < W) openings([{...s, x, r: R}], 1.07);
   } else if (i === turnAt || i === turnAt + 1) {
    const e = ease(q), r = lerp(A.rects[0], B.rects[0], e), out = i === turnAt;
    openings([{...r, r: out ? R * (1 - clamp((e - .7) / .3)) : R * clamp(e * 5), whole: out ? e === 1 : e === 0}], out ? mix(1.07, 1.015, e) : mix(1.015, 1.05, e));
   }
  }
  for (const win of used) if (!drawn.has(win)) hide(win);
  used = drawn;

  // Words leave to the left as the next ones arrive from the right.
  const wordsOf = stop => stop.id === 't0' ? null : byId[stop.id === 't1' ? 'turn' : stop.id];
  const wa = wordsOf(A), wb = wordsOf(B), late = B.id === 't1' || B.id === 's7' ? .74 : .6;
  for (const c of chapters) {
   let v = 0, dx = 0;
   if (c === wa && (wa === wb || q === 0)) v = 1;
   else if (c === wa) { const o = clamp(q / .3); v = 1 - o; dx = -W * .05 * o * o; }
   else if (c === wb) { const o = soft(clamp((q - late) / (1 - late))); v = o; dx = W * .06 * (1 - o); }
   if (c.shown !== v) { c.words.style.opacity = v.toFixed(3); c.shown = v; }
   if (v > 0) c.words.style.transform = `translate3d(${dx.toFixed(1)}px,0,0)`;
  }

  const m = soft(clamp((q - .2) / .6)), tone = A.tone.map((v, j) => Math.round(mix(v, B.tone[j], m)));
  story.style.backgroundColor = `rgb(${tone})`;
  root.classList.toggle('deep', deep.has(m > .5 ? B.id : A.id));
  const chapterIndex = chapters.indexOf(wordsOf(q > .5 ? B : A) ?? byId.turn);
  if (chapterIndex !== near) { near = chapterIndex; prepare(); }
 }

 function caption(win, v) {
  if (win.seen === v) return;
  win.seen = v; win.caption.style.opacity = v.toFixed(3);
 }
 function hide(win) {
  win.on = false; win.figure.classList.remove('on'); win.figure.style.transform = '';
  if (win.caption) caption(win, 0);
  win.video?.pause();
 }

 // Pictures are fetched one chapter ahead and shown once they can be painted.
 function prepare() {
  chapters.forEach((c, index) => {
   const ahead = index >= near - 1 && index <= near + (c.id === 'turn' ? 2 : 1);
   for (const win of c.windows) {
    if (ahead) { load(win); clip(win); }
    else if (win.video && Math.abs(index - near) > 2) { win.video.remove(); win.video = null; }
   }
  });
 }
 function load(win) {
  if (!win.img || win.asked) return;
  win.asked = true; win.img.loading = 'eager';
  const ready = () => win.film.classList.add('ready');
  win.img.decode().then(ready, () => { if (win.img.complete && win.img.naturalWidth) ready(); else win.img.addEventListener('load', ready, {once: true}); });
 }
 function clip(win) {
  const {clip: wide, clipTall: tall} = win.film.dataset, src = tall && matchMedia('(max-aspect-ratio: 1/1)').matches ? tall : wide;
  if (!src || win.video || navigator.connection?.saveData) return;
  const video = document.createElement('video');
  Object.assign(video, {muted: true, loop: true, playsInline: true, preload: 'auto', src, tabIndex: -1});
  video.setAttribute('aria-hidden', 'true');
  const shown = () => video.classList.add('playing');
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(shown); else video.addEventListener('playing', shown);
  video.addEventListener('error', () => video.remove());
  $('.push', win.film).append(video); win.video = video;
  play(win);
 }
 function play(win) { if (win.on && win.video && !document.hidden) win.video.play().catch(() => {}); }

 const target = () => clamp(-story.getBoundingClientRect().top / H, 0, total);
 function tick(time) {
  raf = 0;
  if (!live) return;
  const goal = target(), step = Math.min(64, time - last || 16), gone = -story.getBoundingClientRect().top - total * H;
  last = time;
  now = Math.abs(goal - now) > 1.5 ? goal : now + (goal - now) * (1 - Math.exp(-step / 55));
  if (Math.abs(goal - now) < .0006) now = goal;
  draw(now);
  header.style.transform = gone > 0 ? `translateY(${-Math.round(gone)}px)` : '';
  header.style.visibility = gone > L ? 'hidden' : '';
  if (now !== goal) ask();
 }
 function ask() { if (!raf) { if (performance.now() - last > 80) last = performance.now(); raf = requestAnimationFrame(tick); } }
 function relayout() {
  if (!live) return;
  if (stage.clientWidth === W && probe.offsetHeight === H && stage.offsetHeight === L) return;
  const part = total ? target() / total : 0, inside = total && story.getBoundingClientRect().bottom > L + 1 && scrollY > 0;
  measure(); near = -9;
  if (inside) scrollTo({top: scrollY + story.getBoundingClientRect().top + part * total * H, behavior: 'instant'});
  now = target(); draw(now);
 }
 const size = new ResizeObserver(() => requestAnimationFrame(relayout));
 function focused(event) {
  const c = chapters.find(item => item.el.contains(event.target));
  if (!live || !c) return;
  const k = c.windows.findIndex(win => win.figure.contains(event.target));
  const stop = stops.find(s => s.id === c.id && (s.k === undefined || k < 0 || s.k === k)) ?? stops.find(s => s.id === 't1');
  if (Math.abs(target() - (stop.from + stop.to) / 2) > .3) scrollTo({top: scrollY + story.getBoundingClientRect().top + (stop.from + stop.to) / 2 * H, behavior: 'instant'});
 }
 const visible = () => { for (const win of used) if (document.hidden) win.video?.pause(); else play(win); };

 // Where a chapter comes to rest: in the live story a point in the scroll, otherwise its own top.
 function jump(top) { scrollTo({top: Math.round(scrollY + top), behavior: 'instant'}); if (live) { now = target(); draw(now); } }
 function open(id) {
  if (!byId[id]) return false;
  const stop = live && stops.find(s => s.id === (id === 'turn' ? 't1' : id));
  jump(stop ? story.getBoundingClientRect().top + (id === 's1' ? 0 : (stop.from + stop.to) / 2 * H) : byId[id].el.getBoundingClientRect().top);
  return true;
 }
 function whereNow() {
  const end = story.getBoundingClientRect().bottom;
  if (end < innerHeight * .6) return {after: end};
  if (!live) return {id: (chapters.find(c => c.el.getBoundingClientRect().bottom > innerHeight * .4) ?? chapters.at(-1)).id};
  const t = target(), stop = stops.findLast(s => s.from - .25 <= t) ?? stops[0];
  return {id: stop.id[0] === 't' ? 'turn' : stop.id};
 }

 return {
  open, jump, where: whereNow, get live() { return live; },
  back(spot) { if (spot.id) open(spot.id); else jump(story.getBoundingClientRect().bottom - spot.after); },
  start() {
   if (live) return;
   live = true; root.classList.add('is-live'); story.append(probe);
   measure(); near = -9; now = target(); draw(now);
   addEventListener('scroll', ask, {passive: true});
   story.addEventListener('focusin', focused);
   document.addEventListener('visibilitychange', visible);
   size.observe(stage); size.observe(probe);
   document.fonts?.ready.then(() => { if (live) { W = 0; relayout(); } });
  },
  stop() {
   if (!live) return;
   live = false; root.classList.remove('is-live', 'deep'); probe.remove(); size.disconnect();
   removeEventListener('scroll', ask); story.removeEventListener('focusin', focused);
   document.removeEventListener('visibilitychange', visible);
   story.removeAttribute('style'); stage.removeAttribute('style'); header.removeAttribute('style');
   for (const c of chapters) {
    c.words.removeAttribute('style'); c.shown = undefined;
    for (const win of c.windows) {
     win.video?.remove(); win.video = null; win.on = false; win.asked = false; win.seen = undefined;
     win.figure.classList.remove('on');
     for (const el of [win.figure, win.pane, win.film, win.caption]) el?.removeAttribute('style');
    }
   }
   used = new Set();
  },
 };
}

/* ----------------------------------------------------------------- sample */

const sets = n => `${n} ${n === 1 ? 'set' : 'sets'}`;
const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const make = (tag, props = {}, ...children) => {
 const el = document.createElement(tag);
 for (const [key, value] of Object.entries(props)) {
  if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
  else if (key in el && key !== 'list') el[key] = value; else el.setAttribute(key, value);
 }
 el.append(...children.filter(child => child != null));
 return el;
};

function createSample(sample) {
 const lengths = sample.dataset.lengths.split(' ').map(Number), live = $('[aria-live]', sample);
 const plan = $('.plan', sample), run = $('.run', sample), said = $('.plan-said', sample), change = $('.plan-change', sample);
 const rows = $$('.move', sample).map(el => ({el, move: JSON.parse(el.dataset.move), swap: null, open: false}));
 let length = Number(sample.dataset.start), before = null, done = 0;
 const say = text => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = text; }); };
 const dose = (row, at = length) => row.move.plan[at];
 const version = row => row.swap ?? row.move;
 const steps = () => rows.filter(row => dose(row)[1]).flatMap(row => Array.from({length: dose(row)[1]}, (_, n) => ({row, n: n + 1, of: dose(row)[1]})));

 const list = names => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
 const low = name => name.toLowerCase();
 function explain(from, to) {
  const out = rows.filter(r => dose(r, from)[1] && !dose(r, to)[1]).map(r => low(version(r).name));
  const back = rows.filter(r => !dose(r, from)[1] && dose(r, to)[1]).map(r => low(version(r).name));
  const less = rows.filter(r => dose(r, to)[1] && dose(r, to)[1] < dose(r, from)[1]).length;
  const more = rows.filter(r => dose(r, from)[1] && dose(r, to)[1] > dose(r, from)[1]).length;
  const cap = text => text[0].toUpperCase() + text.slice(1);
  return [out.length && `${cap(list(out))} left out.`, back.length && `${cap(list(back))} added.`, less && `${cap(words[less])} shortened to 2 sets.`, more && `${cap(words[more])} back to 3 sets.`].filter(Boolean).join(' ') || 'Same movements, a little more time for each.';
 }

 function drawRow(row, changed) {
  const [minutes, n] = dose(row), v = version(row), id = `swap-${row.move.id}`;
  row.el.classList.toggle('is-out', !n);
  const inner = [make('span', {className: 'move-name'}, v.name), make('span', {className: 'move-dose'}, n ? `${sets(n)}, ${minutes} min` : 'Left out today')];
  const parts = [];
  if (n) {
   const line = make('button', {type: 'button', className: 'move-line', 'aria-expanded': String(row.open), 'aria-controls': id, onclick: () => { row.open = !row.open; drawRow(row); $('.move-line', row.el).focus(); }}, ...inner);
   parts.push(line);
   if (row.swap) parts.push(make('p', {className: 'move-was'}, `Swapped from ${low(row.move.name)}.`, make('button', {type: 'button', className: 'undo', 'aria-label': `Undo, go back to ${low(row.move.name)}`, onclick: () => pick(row, null)}, 'Undo')));
   const options = make('div', {className: 'move-open', id, hidden: !row.open}, make('p', {className: 'move-how'}, v.how));
   for (const option of row.move.swaps) if (option !== row.swap) options.append(make('button', {type: 'button', className: 'swap', onclick: () => pick(row, option)}, `${option.kind}: `, make('b', {}, option.name)));
   parts.push(options);
  } else parts.push(make('div', {className: 'move-line'}, ...inner));
  row.el.replaceChildren(...parts);
  if (changed) { row.el.classList.remove('changed'); void row.el.offsetWidth; row.el.classList.add('changed'); }
 }
 function pick(row, option) {
  const was = version(row).name;
  row.swap = option; row.open = false; done = 0;
  drawRow(row, true); drawGo();
  $('.move-line', row.el).focus();
  say(`${was} changed to ${low(version(row).name)}.`);
 }
 function setLength(next, undoing) {
  if (next === length) return;
  const from = length;
  length = next; done = 0; before = undoing ? null : from;
  for (const row of rows) { const [a, b] = [dose(row, from), dose(row)]; if (!b[1]) row.open = false; drawRow(row, a[1] !== b[1]); }
  drawTime();
  const text = undoing ? `Back to ${length} minutes, as it was.` : explain(from, length);
  said.textContent = text;
  $('.undo', change)?.remove();
  if (before) change.append(make('button', {type: 'button', className: 'undo', 'aria-label': `Undo, back to ${before} minutes`, onclick: () => { setLength(before, true); $(`[data-min="${length}"]`, sample).focus(); }}, 'Undo'));
  drawGo();
  say(`${length} minutes. ${text}`);
 }
 const time = $('.plan-time', sample);
 time.setAttribute('role', 'group'); time.setAttribute('aria-label', 'Time you have');
 for (const n of lengths) time.append(make('button', {type: 'button', 'data-min': n, onclick: () => setLength(n)}, String(n), make('small', {}, 'min')));
 const drawTime = () => $$('button', time).forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.min) === length)));
 const go = make('button', {type: 'button', className: 'button', onclick: begin});
 $('.plan-go', sample).append(go);
 $('.plan-lead', sample).append(' Change the time, or tap a movement to swap it.');
 const drawGo = () => { go.textContent = done ? 'Go on with this session' : 'Start this session'; };

 const where = make('p', {className: 'run-where'}), name = make('h2', {tabIndex: -1}), how = make('p', {className: 'run-how'}), set = make('p', {className: 'run-set'});
 const next = make('button', {type: 'button', className: 'button', onclick: () => {
  if (done >= steps().length) { done = 0; leave(); return; }
  done++; drawRun(); announce();
 }});
 const undo = make('button', {type: 'button', className: 'undo', onclick: () => { done--; drawRun(); announce('Last set undone. '); if (undo.hidden) next.focus(); }}, 'Undo last set');
 const after = make('p', {className: 'run-next'});
 const back = make('button', {type: 'button', className: 'back', onclick: () => leave()}, 'Back to the session');
 run.append(where, name, how, set, make('div', {className: 'run-do'}, next, undo), after, back);
 function drawRun() {
  const all = steps(), step = all[done], used = rows.filter(row => dose(row)[1]);
  undo.hidden = done === 0;
  if (!step) {
   where.textContent = 'Finished'; name.textContent = 'That was your session.';
   how.textContent = `${used.length} movements and ${all.length} sets, in about ${length} minutes. Next time can be shorter, longer or different.`;
   set.textContent = ''; set.hidden = true; after.textContent = ''; next.textContent = 'Done'; back.hidden = true;
   return;
  }
  const at = used.indexOf(step.row), following = used[at + 1];
  set.hidden = false; back.hidden = false;
  where.textContent = `Movement ${at + 1} of ${used.length}`;
  name.textContent = version(step.row).name; how.textContent = version(step.row).how;
  set.textContent = `Set ${step.n} of ${step.of}`; next.textContent = 'Set done';
  after.textContent = following ? `Next: ${low(version(following).name)}` : 'This is the last movement.';
 }
 function announce(lead = '') { say(lead + (set.hidden ? `${name.textContent} ${how.textContent}` : `${name.textContent}. ${set.textContent}.`)); }
 function into(el) {
  scrollTo({top: scrollY + sample.getBoundingClientRect().top - parseFloat(getComputedStyle(sample).scrollMarginTop), behavior: 'instant'});
  el.focus({preventScroll: true});
 }
 function begin() { plan.hidden = true; run.hidden = false; drawRun(); into(name); }
 function leave() { run.hidden = true; plan.hidden = false; drawGo(); into(go); }

 for (const row of rows) drawRow(row);
 drawTime(); drawGo();
 return {open() { if (!run.hidden) leave(); into($('#sample-title', sample)); }};
}

/* ------------------------------------------------------------------ start */

const sample = createSample($('#sample'));
$('[data-to-sample]').addEventListener('click', event => { event.preventDefault(); sample.open(); });

const story = createStory($('#story'));
const still = matchMedia('(prefers-reduced-motion: reduce)');
// A frame stretched to the height of its content has no screens to scroll through.
const settle = () => {
 const live = !still.matches && innerHeight <= Math.max(2400, innerWidth * 3);
 if (live === story.live) return;
 const spot = story.where();
 if (live) story.start(); else story.stop();
 story.back(spot);
};
// Every scene, #what and #end can be opened directly, on load and later.
const openHash = () => {
 const id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
 if (el && !story.open(id) && (id === 'what' || id === 'end')) story.jump(el.getBoundingClientRect().top);
};
settle();
openHash();
if (location.hash) {
 // The browser may place the page itself while it loads; the visitor's own scrolling always wins.
 let waiting = true;
 const again = () => { if (waiting) openHash(); }, over = () => { waiting = false; };
 for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, over, {once: true, passive: true});
 addEventListener('load', () => { again(); requestAnimationFrame(() => { again(); setTimeout(() => { again(); over(); }, 120); }); }, {once: true});
}
addEventListener('hashchange', openHash);
still.addEventListener('change', settle);
addEventListener('resize', settle);
