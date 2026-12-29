// Three windows: the scroll-led story and the working sample below it. No dependencies.
const $ = (selector, from = document) => from.querySelector(selector);
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, p) => a + (b - a) * p;
const ease = p => p < .5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2;
const soft = p => p * p * (3 - 2 * p);
const root = document.documentElement;

/* ------------------------------------------------------------------ story */

const tones = {s1: '#fcfbf7', s2: '#fbf3e0', s3: '#f3eee4', s4: '#efe8dc', s5: '#ebe3d6', t0: '#ebe3d6', t1: '#e6f3f3', s7: '#ddf3f5', s8: '#ddf3f5', s9: '#fdf5e3', s10: '#fcfbf7'};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function createStory(story) {
 const stage = $('.stage', story), header = $('.top');
 const chapters = $$('.chapter', stage).map(el => ({
  id: el.dataset.scene, el, words: $('.words', el), studies: $('.studies', el),
  windows: $$('.window', el).map(figure => ({figure, pane: $('.pane', figure), film: $('.film', figure), img: $('img', figure), caption: $('figcaption', figure), once: 'once' in $('.film', figure).dataset, on: false})),
 }));
 const byId = Object.fromEntries(chapters.map(c => [c.id, c]));
 const turn = byId.turn.windows[0];
 const probe = document.createElement('div');
 probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:100vh;height:100svh';
 let live = false, W = 0, H = 0, L = 0, narrow = false, stops = [], total = 0, now = 0, raf = 0, last = 0, used = new Set(), near = -9, away = false;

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
   homes.s4 = loose([.145, .6, .885], [.24, .2, .18], [.03, .2, .06], [.66, .76, .8], top, H - base);
   // The narrowest windows already stand where the three people will appear in the shared picture.
   const focus = turn.figure.dataset.focus.split(' ').map(Number), reach = turn.img ? Math.max(W, L * turn.img.width / turn.img.height) : W;
   const low = floor('s5'), tops = [.2, .25, .15], ends = [.93, 1, .9];
   homes.t0 = homes.s5 = focus.map((f, k) => ({x: W / 2 + (f - .5) * reach * 1.05 - W * [.094, .074, .072][k], y: mix(top, low, tops[k]), w: W * [.188, .152, .144][k], h: (low - top) * (ends[k] - tops[k])}));
   // Each opening goes a little past its neighbour and the screen, so the edges meet while they still move.
   const cuts = [0, W * .335, W * .665, W], past = W * .022;
   homes.t1 = [0, 1, 2].map(k => ({x: cuts[k] - past, y: -past, w: cuts[k + 1] - cuts[k] + past * 2, h: L + past * 2}));
   homes.s7 = homes.t1;
   const f8 = floor('s8'), col = (W - side * 2) / 3;
   homes.s8 = [0, 1, 2].map(k => ({x: side + col * k, y: mix(top, f8, [.03, 0, .06][k]), w: col * .56, h: (f8 - top) * [.97, .97, .94][k]}));
   stage.style.setProperty('--cap', `${Math.max(120, col * .44 - clamp(W * .017, 16, 28) - 14)}px`);
   stage.style.setProperty('--caph', `${Math.max(...byId.s8.windows.map(win => win.caption.offsetHeight))}px`);
   homes.s9 = row([.34, .32, .34], [.03, 0, .05], [1, .97, 1], top, floor('s9'));
   homes.s10 = row([.32, .36, .32], [0, .04, 0], [1, 1, 1], top, floor('s10'));
   const T = [['s1', .42, .45], ['s2', .45, .45], ['s3', .45, .45], ['s4', .45, .45], ['s5', .6, .2], ['t0', 0, .62], ['t1', .55, .42], ['s7', .42, .4], ['s8', .62, .45], ['s9', .42, .45], ['s10', .28, 0]];
   timeline(T.map(([id, hold, move]) => ({id, hold, move, rects: homes[id], tone: rgb(tones[id])})));
  } else {
   const shape = {s1: [.84, 1, 12, 0], s2: [.84, 1, 14, 0], s3: [.75, .94, 26, .5], s4: [[.8, .68, .64], [.72, .84, .84], 34, 1], s5: [.52, .7, 54, 1], s8: [.84, 1, 40, 0], s9: [.84, 1, 12, 0], s10: [.86, 1, 12, 0]};
   const lift = {s3: [0, .06, .02], s4: [.02, .14, .06], s5: [.06, .3, .2]};
   const list = [];
   let x = 0;
   for (const id of ['s1', 's2', 's3', 's4', 's5', 'turn', 's7', 's8', 's9', 's10']) {
    if (id === 'turn') {
     // The openings on screen turn to the shared picture where they are, then the last one opens.
     const {cam} = list.at(-1), rects = homes.s5.map(r => ({...r, x: r.x - cam})).slice(1), full = {x: -10, y: -10, w: W + 20, h: L + 20};
     list.at(-1).hold = .46; list.at(-1).move = .2;
     list.push({id: 't0', cam, hold: 0, move: .5, rects}, {id: 't1', cam, hold: .5, move: .36, rects: [full, full]}, {id: 's7', cam, hold: .34, move: .32, rects: [full, full]});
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
     const h = (bottom - top) * (tall[k] ?? tall), y = top + (bottom - top) * (lift[id]?.[k] ?? 0);
     const rect = {x, y, w, h: Math.min(h, bottom - y)};
     const cam = x - mix(16, (W - w) / 2, middle);
     x += w + gap;
     list.push({id, k, cam, hold: id === 's8' && k ? .3 : .2, move: .22});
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
  story.style.height = `${Math.round(total * H + L)}px`;
 }

 const radius = () => narrow ? 26 : clamp(W * .026, 24, 40);

 // Shows one figure in window r, visible from x=a to x=b, its picture moved by `shift`.
 // A part too narrow to read as a picture is not drawn; it fades in and out around 80 pixels.
 function place(win, r, a, b, shift, over = 1, alpha = 1) {
  if (!narrow && b - a < r.w - 1) alpha *= clamp((b - a - 70) / 34);
  if (alpha < .01 || b - a < .5 || r.h < .5 || b < 0 || a > W) return;
  see(win, alpha);
  const {w, h} = win.home, cx = r.x + r.w / 2, cy = r.y + r.h / 2, x = cx - w / 2, y = cy - h / 2;
  const scale = Math.max(1, r.w / w, r.h / h) * over;
  win.figure.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
  win.pane.style.clipPath = `inset(${((h - r.h) / 2).toFixed(2)}px ${(x + w - b).toFixed(2)}px ${((h - r.h) / 2).toFixed(2)}px ${(a - x).toFixed(2)}px round ${radius().toFixed(1)}px)`;
  win.film.style.transform = `translate3d(${shift.toFixed(2)}px,0,0) scale(${scale.toFixed(4)})`;
  show(win);
  if (win.once) { win.wide = (Math.min(b, W) - Math.max(a, 0)) / r.w; if (!win.rolling) play(win); }
 }

 // Lets the picture go toward the plain pale light behind it, or come back from it.
 function lit(win, v) { if (win.lit !== v) { win.lit = v; win.film.style.opacity = v === 1 ? '' : v.toFixed(3); } }
 function see(win, alpha) { if (win.alpha !== alpha) { win.alpha = alpha; win.figure.style.opacity = alpha === 1 ? '' : alpha.toFixed(3); } }

 // The shared picture stays still behind however many openings there are.
 function openings(rects, scale, alpha = 1, light = 1) {
  if (alpha < .01) return;
  see(turn, alpha); lit(turn, light);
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
  // Everyone starts to walk once most of the field is open.
  if (turn.once) turn.wide = whole ? 1 : rects.reduce((sum, r) => sum + r.w * r.h, 0) / (W * L);
  show(turn);
  if (turn.once && !turn.rolling) play(turn);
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
  // The things put away brighten to pale warm light, then the shared picture comes out of it. Never both at once.
  const change = B.id === 't0' ? clamp((q - .22) / .56) * 2 : 0, field = soft(clamp(change - 1));
  const R = radius(), fromTurn = A.id === 't0' || A.id === 't1';
  if (fromTurn) {
   // The edges open together until nothing is left between them; afterwards the whole field fades where it is.
   if (A.id === 't0') {
    const holes = A.rects.map((a, k) => {
     const p = narrow ? ease(q) : stagger(q, [1, 0, 1][k], .05), r = lerp(a, B.rects[k], narrow && !k ? 0 : p);
     return {...r, r: R * (1 - clamp((p - .6) / .4)), whole: p === 1};
    });
    openings(holes, mix(1.05, 1.015, soft(q)));
   } else openings(B.rects.map(r => ({...r, r: 0, whole: true})), 1.015, 1 - soft(clamp(q / .8)));
  } else if (!narrow) {
   for (let k = 0; k < 3; k++) {
    const a = A.rects[k], b = B.rects[k], here = byId[A.id].windows[k];
    if (A.id === 's7') {
     const p = soft(clamp((q - .28 - k * .06) / .5)), w = b.w * mix(.72, 1, p), r = {...b, w, x: b.x + (b.w - w) / 2};
     if (!p) continue;
     place(byId.s8.windows[k], r, r.x, r.x + r.w, 0, 1, p);
     caption(byId.s8.windows[k], clamp((p - .5) / .5));
    } else if (B.id === 't0') {
     if (change < 1) { place(here, a, a.x, a.x + a.w, 0); lit(here, 1 - soft(change)); }
    } else {
     // The openings change shape together; the film inside them moves one after another.
     const p = q === 0 ? 0 : stagger(q, k, .12), r = lerp(a, b, soft(q)), cut = p * (r.w + 14), from = r.x + r.w + 14 - cut;
     place(here, r, r.x, r.x + r.w - cut, -.7 * p * r.w);
     if (here.caption) caption(here, 1 - clamp(q / .16));
     if (p > 0) place(byId[B.id].windows[k], r, from, r.x + r.w, .7 * (1 - p) * r.w);
    }
   }
   // All three turn to the shared picture at the same moment.
   if (change >= 1) openings(B.rects.map(r => ({...r, r: R})), 1.05, 1, field);
  } else {
   const cam = mix(A.cam, B.cam, mix(q, soft(q), .8)), late = i > stops.findIndex(stop => stop.id === 't0');
   for (const c of chapters) for (const win of c.windows) {
    if (win === turn || late !== chapters.indexOf(c) > chapters.indexOf(byId.turn) || change >= 1) continue;
    const x = win.home.x - cam;
    if (x > W || x + win.home.w < 0) continue;
    const off = clamp((x + win.home.w / 2 - W / 2) / W, -1, 1);
    place(win, {...win.home, x}, x, x + win.home.w, -off * win.home.w * .05, 1.1);
    if (B.id === 't0') lit(win, 1 - soft(change));
    if (win.caption) caption(win, clamp(1.15 - Math.abs(x - 16) / W * 1.6));
   }
   if (change >= 1) openings(B.rects.map(r => ({...r, r: R})), 1.05, 1, field);
  }
  for (const win of used) if (!drawn.has(win)) hide(win);
  used = drawn;

  // Words stay until just before the next ones arrive; two headlines are never on screen together.
  const wordsOf = stop => byId[{t0: 's5', t1: 'turn'}[stop.id] ?? stop.id];
  const wa = wordsOf(A), wb = wordsOf(B), [gone, come] = {t0: [[0, 0], [0, .3]], t1: [[.24, .42], [.5, .82]], s7: narrow ? [[.1, .4], [.5, .78]] : [[.04, .28], [.36, .62]]}[A.id] ?? (narrow ? [[.24, .44], [.54, .8]] : [[.32, .48], [.54, .76]]);
  const part = ([a, b]) => clamp((q - a) / (b - a || 1));
  for (const c of chapters) {
   let v = 0, dx = 0;
   if (c === wa && B.id === 't0') v = 1 - clamp(q / .2);
   else if (c === wa && A.id !== 't0' && (wa === wb || q === 0)) v = 1;
   else if (c === wa && A.id !== 't0') { const o = part(gone); v = 1 - o; dx = -W * .04 * o * o; }
   else if (c === wb) { const o = soft(part(come)); v = o; dx = W * .05 * (1 - o); }
   if (c.shown !== v) { c.words.style.opacity = v.toFixed(3); c.words.classList.toggle('shown', v > .5); c.shown = v; }
   if (v > 0) c.words.style.transform = `translate3d(${dx.toFixed(1)}px,0,0)`;
  }
  // On a phone the line about the studies belongs to the two ages that have one.
  if (byId.s8.studies) {
   const told = stop => !narrow || stop.id !== 's7' && !(stop.id === 's8' && !stop.k), v = mix(told(A), told(B), soft(clamp((q - .3) / .5)));
   if (byId.s8.told !== v) { byId.s8.told = v; byId.s8.studies.style.opacity = v.toFixed(3); }
  }

  const m = soft(clamp((q - .2) / .6)), tone = A.tone.map((v, j) => Math.round(mix(v, B.tone[j], m)));
  story.style.backgroundColor = `rgb(${tone})`;
  const chapterIndex = chapters.indexOf(wordsOf(q > .5 ? B : A) ?? byId.turn);
  if (chapterIndex !== near) { near = chapterIndex; prepare(); }
 }

 function caption(win, v) {
  if (win.seen === v) return;
  win.seen = v; win.caption.style.opacity = v.toFixed(3);
 }
 function hide(win) {
  win.on = false; win.figure.classList.remove('on'); win.figure.style.transform = ''; see(win, 1); lit(win, 1);
  if (win.caption) caption(win, 0);
  rest(win);
 }
 // A clip out of sight stops; one that plays a single time goes back to its first frame.
 function rest(win) {
  win.rolling = false;
  if (!win.video) return;
  win.video.pause();
  if (win.once) win.video.currentTime = 0;
 }

 // Pictures are fetched one chapter ahead and shown once they can be painted.
 function prepare() {
  chapters.forEach((c, index) => {
   const ahead = index >= near - 1 && index <= near + (c.id === 'turn' ? 2 : 1);
   for (const win of c.windows) {
    if (ahead) { load(win); clip(win); }
    else if (win.video && Math.abs(index - near) > 2) { win.video.remove(); win.video = null; win.rolling = false; }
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
  if (!src || win.video || win.broken || navigator.connection?.saveData) return;
  const video = document.createElement('video');
  Object.assign(video, {muted: true, loop: !win.once, playsInline: true, preload: 'auto', src, tabIndex: -1});
  video.setAttribute('aria-hidden', 'true');
  const shown = () => video.classList.add('playing');
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(shown); else video.addEventListener('playing', shown);
  // Its first frame is the still picture, so it can lie over it before it starts to move.
  video.addEventListener('loadeddata', shown);
  // The still picture is always behind it: a clip that cannot be loaded or played is taken away for good.
  video.addEventListener('error', () => { video.remove(); if (win.video === video) win.video = null; win.broken = true; });
  $('.push', win.film).append(video); win.video = video;
  play(win);
 }
 // A clip that plays a single time waits until most of its window is open, so the whole movement is seen.
 function play(win) {
  if (!win.on || !win.video || document.hidden || away) return;
  if (win.once && (win.video.ended || (!win.rolling && !(win.wide >= .6)))) return;
  win.rolling = true;
  win.video.play().catch(() => { win.rolling = false; });
 }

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
  if (away !== gone > L - 2) { away = !away; for (const win of used) if (away) rest(win); else play(win); }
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
   live = false; root.classList.remove('is-live'); probe.remove(); size.disconnect();
   removeEventListener('scroll', ask); story.removeEventListener('focusin', focused);
   document.removeEventListener('visibilitychange', visible);
   story.removeAttribute('style'); stage.removeAttribute('style'); header.removeAttribute('style');
   for (const c of chapters) {
    away = false;
    c.words.removeAttribute('style'); c.studies?.removeAttribute('style'); c.shown = c.told = undefined;
    for (const win of c.windows) {
     win.video?.remove(); win.video = null; win.on = false; win.asked = win.rolling = false; win.seen = win.alpha = win.lit = undefined;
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
 const rows = $$('.move', sample).map(el => ({el, move: JSON.parse(el.dataset.move), swap: null, past: [], open: false}));
 // `log` lists every finished set in order, by movement, so neither a swap nor a new length loses one.
 let length = Number(sample.dataset.start), before = null, log = [];
 const say = text => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = text; }); };
 const dose = (row, at = length) => row.move.plan[at];
 const version = row => row.swap ?? row.move;
 const each = row => version(row).each ?? row.move.each;
 const used = () => rows.filter(row => dose(row)[1]);
 const finished = row => Math.min(dose(row)[1], log.filter(id => id === row.move.id).length);
 const low = name => name.toLowerCase();
 const list = names => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
 const cap = text => text[0].toUpperCase() + text.slice(1);
 const total = () => `${length} minutes, ${used().length} movements.`;

 function amount(row) {
  const [minutes, n] = dose(row), done = finished(row);
  if (!n) return 'Left out today';
  if (done) return done < n ? `${done} of ${n} sets done` : 'Done';
  return each(row) ? `${sets(n)} of ${each(row)}, ${minutes}\u00a0min` : `About ${minutes} minutes`;
 }
 function mark(row) {
  // The mark is taken away when its highlight ends, so it never plays again later.
  clearTimeout(row.timer);
  row.el.classList.remove('changed'); void row.el.offsetWidth; row.el.classList.add('changed');
  row.timer = setTimeout(() => row.el.classList.remove('changed'), 2000);
 }
 function drawRow(row) {
  const n = dose(row)[1], v = version(row), id = `swap-${row.move.id}`;
  row.el.classList.toggle('is-out', !n);
  const inner = [make('span', {className: 'move-name'}, v.name), make('span', {className: 'move-dose'}, amount(row))];
  if (!n) { row.el.replaceChildren(make('div', {className: 'move-line'}, ...inner)); return; }
  const parts = [make('button', {type: 'button', className: 'move-line', 'aria-expanded': String(row.open), 'aria-controls': id, onclick: () => { row.open = !row.open; drawRow(row); $('.move-line', row.el).focus(); }}, ...inner, make('span', {className: 'move-more'}, row.open ? 'Close' : 'Swap'))];
  if (row.past.length) {
   const was = low((row.past.at(-1) ?? row.move).name);
   parts.push(make('p', {className: 'move-was'}, `Swapped from ${was}.`, make('button', {type: 'button', className: 'undo', 'aria-label': `Undo, go back to ${was}`, onclick: () => pick(row)}, 'Undo')));
  }
  const options = make('div', {className: 'move-open', id, hidden: !row.open}, make('p', {className: 'move-how'}, v.how));
  for (const option of row.move.swaps) if (option !== row.swap) options.append(make('button', {type: 'button', className: 'swap', onclick: () => pick(row, option)}, `${option.kind}: `, make('b', {}, option.name)));
  row.el.replaceChildren(...parts, options);
 }
 // With an option this swaps; without one it goes back to exactly what was there.
 function pick(row, option) {
  const was = version(row).name;
  if (option) { row.past.push(row.swap); row.swap = option; } else row.swap = row.past.pop();
  row.open = false;
  drawRow(row); mark(row);
  $('.move-line', row.el).focus();
  say(`${was} changed to ${low(version(row).name)}.`);
 }
 function setLength(next, undoing) {
  if (next === length) return;
  const from = length;
  length = next; before = undoing ? null : from;
  const out = [], back = [];
  for (const row of rows) {
   const a = dose(row, from)[1], b = dose(row)[1];
   if (a && !b) { out.push(low(version(row).name)); row.open = false; }
   if (!a && b) back.push(low(version(row).name));
   drawRow(row);
   if (a !== b) mark(row);
  }
  drawTime();
  const text = `${undoing ? 'Back to ' : ''}${total()}${out.length ? ` ${cap(list(out))} left out.` : ''}${back.length && !undoing ? ` ${cap(list(back))} added.` : ''}`;
  said.textContent = text;
  $('.undo', change)?.remove();
  if (before) change.append(make('button', {type: 'button', className: 'undo', 'aria-label': `Undo, back to ${before} minutes`, onclick: () => { setLength(before, true); $(`[data-min="${length}"]`, sample).focus(); }}, 'Undo'));
  say(text);
 }
 const time = $('.plan-time', sample);
 time.setAttribute('role', 'group'); time.setAttribute('aria-label', 'Time you have today');
 for (const n of lengths) time.append(make('button', {type: 'button', 'data-min': n, onclick: () => setLength(n)}, String(n), make('small', {}, 'min')));
 const drawTime = () => $$('button', time).forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.min) === length)));
 const go = make('button', {type: 'button', className: 'button', onclick: begin});
 $('.plan-go', sample).append(go);
 $('.plan-lead', sample).append(' Tell it how long you have today.');
 const drawGo = () => { go.textContent = log.length ? 'Go on with this session' : 'Start this session'; };

 const where = make('p', {className: 'run-where'}), name = make('h2', {tabIndex: -1}), how = make('p', {className: 'run-how'}), set = make('p', {className: 'run-set'}), much = make('p', {className: 'run-much'});
 const step = () => used().find(row => finished(row) < dose(row)[1]);
 const next = make('button', {type: 'button', className: 'button', onclick: () => {
  const row = step();
  if (!row) { log = []; before = null; said.textContent = total(); $('.undo', change)?.remove(); leave(); return; }
  log.push(row.move.id); drawRun(); announce();
 }});
 const undo = make('button', {type: 'button', className: 'undo', onclick: () => {
  const ids = used().map(row => row.move.id), at = log.findLastIndex(id => ids.includes(id));
  log.splice(at, 1); drawRun(); announce('Last set undone. '); if (undo.hidden) next.focus();
 }}, 'Undo last set');
 const after = make('p', {className: 'run-next'});
 const back = make('button', {type: 'button', className: 'back', onclick: () => leave()}, 'Back to the session');
 run.append(where, name, how, make('div', {className: 'run-now'}, set, much, make('div', {className: 'run-do'}, next, undo), after, back));
 function drawRun() {
  const row = step(), all = used();
  undo.hidden = !all.some(finished);
  set.hidden = after.hidden = back.hidden = !row; much.hidden = !row || !each(row);
  if (!row) {
   where.textContent = 'Finished'; name.textContent = 'That was your session.';
   how.textContent = `${all.length} movements and ${all.reduce((sum, r) => sum + (each(r) ? dose(r)[1] : 0), 0)} sets, in about ${length} minutes. Next time can be shorter, longer or different.`;
   next.textContent = 'Done';
   return;
  }
  const at = all.indexOf(row), following = all[at + 1], [minutes, n] = dose(row);
  where.textContent = `Movement ${at + 1} of ${all.length}`;
  name.textContent = version(row).name; how.textContent = version(row).how;
  // What is done once has no sets to count, only its time.
  set.textContent = each(row) ? `Set ${finished(row) + 1} of ${n}` : `About ${minutes} minutes`; next.textContent = each(row) ? 'Set done' : 'Done';
  much.textContent = !each(row) ? '' : row.move.timed ? cap(each(row)) : `${each(row)}, at your own pace`;
  after.textContent = following ? `Next: ${low(version(following).name)}` : 'This is the last movement.';
 }
 function announce(lead = '') { say(lead + (set.hidden ? `${name.textContent} ${how.textContent}` : `${name.textContent}. ${set.textContent}.${much.hidden ? '' : ` ${much.textContent}.`}`)); }
 function into(el) {
  scrollTo({top: scrollY + sample.getBoundingClientRect().top - parseFloat(getComputedStyle(sample).scrollMarginTop), behavior: 'instant'});
  el.focus({preventScroll: true});
 }
 function begin() { for (const row of rows) row.el.classList.remove('changed'); plan.hidden = true; run.hidden = false; drawRun(); into(name); }
 function leave() { run.hidden = true; plan.hidden = false; for (const row of rows) drawRow(row); drawGo(); into(go); }

 for (const row of rows) drawRow(row);
 drawTime(); drawGo();
}

/* ------------------------------------------------------------------ start */

createSample($('#sample'));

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
 if (el && !story.open(id) && (id === 'what' || id === 'end')) story.jump($('#what').getBoundingClientRect().top);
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
