import anatomy from '../../../apps/form/assets/figure/anatomy.json';
import { createBody, type AnatomyHeader } from '../../../apps/form/src/features/shared/figure3d/body'; import { parseExercise, type Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise'; import { MotionPlayer } from '../../../apps/form/src/features/shared/figure3d/player';
import { readFigure, type Figure, type FigureHeader } from './asset'; import { BUILDS, LOOKS, PLAIN, PUSHES, scaleOf, SHOWS, toneAt, type Look, type Show } from './looks'; import { FormRenderer, rgb, type View } from './renderer';
import { Names } from './names'; import { basisIn, levelsOf, momentOf, readAt, STEPS, TIMINGS, type Basis, type Levels, type Timing } from './timing';
import { EXERCISE_FILES } from '../../../apps/form/src/features/shared/figure3d/exercises';
const EXERCISES = EXERCISE_FILES as Record<string, Exercise>;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const MUSCLE: Record<string, string> = { abs: 'Abs', adductors: 'Inner thigh', biceps: 'Biceps', calves: 'Calves', cuff: 'Rotator cuff', deltFront: 'Front delt', deltRear: 'Rear delt', deltSide: 'Side delt', erectors: 'Spinal erectors', forearm: 'Forearm', gluteMax: 'Glutes', gluteMed: 'Side glutes', hams: 'Hamstrings', hipflex: 'Hip flexors', lats: 'Lats', neck: 'Neck', obliques: 'Obliques', pecs: 'Chest', quads: 'Quads', rhomboids: 'Rhomboids', serratus: 'Serratus', shin: 'Shin', trapLower: 'Lower traps', trapMid: 'Middle traps', trapUpper: 'Upper traps', triceps: 'Triceps' };
const ORDER = ['bench-press', 'deadlift', 'push-up', 'overhead-press', 'pull-up', 'reverse-lunge', 'back-squat', 'romanian-deadlift', 'bent-over-row', 'biceps-curl', 'lateral-raise', 'calf-raise'];
/** Where a curve comes from, in the page's words. */
const BASIS: [Basis, string][] = [['measured', 'Measured'], ['calculated', 'Worked out'], ['estimated', 'Estimated']];
const PHASE: Record<string, string> = { start: 'Start', lower: 'Lower', lift: 'Lift', end: 'Hold' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

type Packed = { header: FigureHeader; data: string };
async function load(): Promise<Figure> {
  // A single-file page carries the figure inside it, compressed.
  const packed = (window as unknown as { FIGURE?: Packed }).FIGURE;
  if (packed) { const raw = Uint8Array.from(atob(packed.data), (c) => c.charCodeAt(0)); return readFigure(packed.header, await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
  const header = await (await fetch('figure.json')).json() as FigureHeader, res = await fetch(`figure.bin?v=${header.adler}`);
  if (!res.ok || !res.body) throw new Error('The figure did not download');
  const rd = res.body.getReader(), parts: Uint8Array[] = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; $('wait').textContent = `Loading the figure, ${(n / 1e6).toFixed(1)} of ${(header.bytes / 1e6).toFixed(1)} MB`; }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return readFigure(header, all.buffer);
}

(async () => {
  const figure = await load(), body = createBody(anatomy as unknown as AnatomyHeader), canvas = $<HTMLCanvasElement>('figure');
  const player = new MotionPlayer(body, { cache: 12, onError: (id, errors) => { $('note').textContent = `${id} could not load: ${errors[0]}`; } });
  type Mode = 'turn' | 'pair' | 'builds';
  let look: Look = LOOKS[0], build = BUILDS[1], mode: Mode = 'turn', current = 'bench-press', dirty = true;
  const renderer = new FormRenderer(canvas, figure, body, look, build.shape);
  const names = new Names($('stage'), renderer, figure); let named = true;
  const HOME = { pair: [[0, 0.06], [Math.PI / 2, 0.06]], turn: [[0.62, 0.1]], builds: [[0.4, 0.06]] }, cams = { pair: HOME.pair.map((c) => ({ yaw: c[0], pitch: c[1], zoom: 1, spin: 0 })), turn: HOME.turn.map((c) => ({ yaw: c[0], pitch: c[1], zoom: 1, spin: 0 })), builds: HOME.builds.map((c) => ({ yaw: c[0], pitch: c[1], zoom: 1.45, spin: 0 })) };
  let goal: { yaw: number; pitch: number } | null = null, show: Show = SHOWS[0], levels: Levels | null = null, timing: Timing | undefined, timed: unknown = null, slots: [number, number][] = [];
  const maxScale = Math.min(2, devicePixelRatio || 1); renderer.scale = maxScale;
  const views = (): View[] => { const W = canvas.clientWidth, H = canvas.clientHeight, list = mode === 'builds' ? BUILDS.map((b) => ({ ...cams.builds[0], shape: b.shape })) : cams[mode].map((c) => ({ ...c, shape: undefined })), w = W / list.length; const vs: View[] = list.map((v, i) => ({ x: i * w, y: 0, w, h: H, yaw: v.yaw, pitch: v.pitch, zoom: v.zoom, shape: v.shape, rise: mode === 'turn' ? TIMINGS[current]?.view[3] ?? 0 : 0 })), distance = Math.max(...vs.map((v) => renderer.fit(v))); return vs.map((v) => ({ ...v, distance })); };

  const chips = $('exercises'), looks = $('looks');
  chips.innerHTML = ORDER.map((id) => `<button data-id="${id}">${EXERCISES[id].name}</button>`).join('');
  looks.innerHTML = LOOKS.map((l) => `<button data-id="${l.id}"><i style="background:linear-gradient(135deg,${l.effort.main[1]} 50%,${l.effort.help[1]} 50%)"></i>${l.name}</button>`).join('');
  $('shows').innerHTML = SHOWS.map(({ id, name }) => `<button data-id="${id}">${name}</button>`).join('');
  $('builds').innerHTML = BUILDS.map((b) => `<button data-id="${b.id}">${b.name}</button>`).join('');
  const mark = (box: HTMLElement, id: string) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));

  const setExercise = (id: string) => {
    if (!player.load(EXERCISES[id])) return;
    current = id; const t = player.chosen!, e = t.exercise; mark(chips, id); dirty = true;
    $('name').textContent = e.name; $('note').textContent = '';
    const list = (m: string[]) => m.map((k) => MUSCLE[k] ?? k).join(', ');
    $('main').textContent = list(e.muscles.primary); $('help').textContent = list(e.muscles.secondary) || 'None'; $('hold').textContent = list(e.muscles.stabilizer);
    $('cues').innerHTML = ''; for (const c of e.cues) { const li = document.createElement('li'); li.textContent = c; $('cues').append(li); }
    const T = e.tempo, seg: [string, number][] = [[PHASE.start, T.start], [T.first === 'lower' ? 'Lower' : 'Lift', T.out], ['Hold', T.end], [T.first === 'lower' ? 'Lift' : 'Lower', T.back]];
    $('phases').innerHTML = seg.map(([n, s]) => `<span style="flex:${s} 0 0">${s >= 0.8 ? `${n} ${s} s` : ''}</span>`).join('');
    $('size').textContent = `${(JSON.stringify(e).length / 1024).toFixed(1)} KB`;
    if (calm) { player.pause(); player.seek((T.start + T.out) / t.seconds * 0.999); }
    const next = ORDER[(ORDER.indexOf(id) + 1) % ORDER.length]; setTimeout(() => player.preload(EXERCISES[next]), 400);
    const [yaw, pitch, zoom] = TIMINGS[id]?.view ?? [0.62, 0.1, 1]; HOME.turn[0] = [yaw, pitch, zoom]; Object.assign(cams.turn[0], { yaw, pitch, zoom, spin: 0 }); goal = null; strips(e);
    playLabel();
  };
  // One strip per muscle, in step with the slider above it, in the very colours the figure wears. Height says the same, so colour is never
  // needed to read it. The top edge is dashed where the curve is our estimate.
  const strips = (e: Exercise) => {
    const timing = TIMINGS[e.id], box = $('strips'); box.hidden = !timing; $('moments').hidden = !timing || !calm; $('shows').hidden = !timing; $('timed').hidden = !timing || !!show.flat; paintKey(); if (!timing) return;
    const shown = [...e.muscles.primary, ...e.muscles.secondary], row = (word: string, list: string[]) => list.length ? `<span><b>${word}</b> ${list.join(', ')}</span>` : '';
    const rests = (m: string, b: Basis) => { const up = basisIn(timing, m, 'lift') === b, down = basisIn(timing, m, 'lower') === b; return up && down ? [MUSCLE[m]] : up || down ? [`${MUSCLE[m]} going ${up ? 'up' : 'down'}`] : []; };
    $('proof').innerHTML = BASIS.map(([b, word]) => row(word, shown.flatMap((m) => rests(m, b)))).join('') + `<em>${timing.from}</em>`;
    const l = levelsOf(e, timing), scale = scaleOf(look, show), X = (i: number) => (i / STEPS * 1000).toFixed(1), Y = (v: number) => (19 - v * 18).toFixed(1), runs = (yes: (i: number) => boolean) => { const o: [number, number][] = []; for (let i = 0; i < STEPS; i += 1) if (yes(i)) { let j = i; while (j < STEPS && yes(j)) j += 1; o.push([i, j]); i = j; } return o; };
    box.innerHTML = l.muscles.map((m, k) => {
      const main = e.muscles.primary.includes(m), line = [...l.level[k], l.level[k][0]].map((v, i) => `${X(i)} ${Y(v)}`), stops = Array.from({ length: STEPS / 4 + 1 }, (_, i) => `<stop offset="${(i * 4 / STEPS).toFixed(4)}" stop-color="${toneAt(look, show, main ? scale.main : scale.help, l.level[k][i * 4 % STEPS])}"/>`).join('');
      return `<div data-m="${m}"><span>${MUSCLE[m]}</span><svg viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true"><linearGradient id="tone-${m}" gradientUnits="userSpaceOnUse" x1="0" x2="1000" y1="0" y2="0">${stops}</linearGradient><path fill="url(#tone-${m})" d="M0 19L${line.join('L')}L1000 19Z"/>${[false, true].map((guess) => runs((i) => (basisIn(timing, m, l.up[i] ? 'lift' : 'lower') === 'estimated') === guess).map(([i, j]) => `<path class="${guess ? 'edge guess' : 'edge'}" d="M${line.slice(i, j + 1).join('L')}"/>`).join('')).join('')}</svg></div>`;
    }).join('');
    // For people who have asked for less motion: the moments worth seeing, one tap apart.
    $('moments').innerHTML = calm ? timing.moments.map(([name, half, h]) => `<button data-at="${momentOf(e, half, h)}">${name}</button>`).join('') : '';
  };
  /** The key shows the scale itself, from quiet to hardest. Names, dots and buttons take the same red and blue, in a shade that reads on the page. */
  const paintKey = () => {
    const on = !!TIMINGS[current] && !show.flat, scale = scaleOf(look, on ? show : PLAIN), wash = (r: [string, string, string]) => `linear-gradient(90deg,${[0.32, 0.45, 0.58, 0.72, 0.84, 0.95].map((v) => toneAt(look, on ? show : PLAIN, r, v)).join()})`;
    $('key').dataset.on = on ? '1' : ''; $('ends').hidden = !on; const [a, b] = $('key').querySelectorAll<HTMLElement>('p i'); a.style.background = wash(scale.main); b.style.background = wash(scale.help); $('help').parentElement!.hidden = !EXERCISES[current].muscles.secondary.length;
    const r = document.documentElement.style, shade = look.dark ? 0 : 1, hot = scale.main[shade]; r.setProperty('--hot', hot); r.setProperty('--warm', scale.help[shade]); r.setProperty('--hot2', scale.main[look.dark ? 1 : 2]); r.setProperty('--warm2', scale.help[look.dark ? 1 : 2]);
    const [red, green, blue] = rgb(hot); r.setProperty('--on', red * 0.3 + green * 0.59 + blue * 0.11 > 0.55 ? '#111' : '#fff');
  };
  const setShow = (id: string) => { show = SHOWS.find((s) => s.id === id) ?? PLAIN; mark($('shows'), show.id); strips(EXERCISES[current]); dirty = true; };
  const setLook = (id: string) => {
    look = LOOKS.find((l) => l.id === id) ?? LOOKS[0]; renderer.look = look; mark(looks, look.id); dirty = true;
    const r = document.documentElement.style; r.setProperty('--bg', look.bg[1]); r.setProperty('--top', look.bg[0]); r.setProperty('--ink', look.ink); r.setProperty('--dim', look.dim); r.colorScheme = look.dark ? 'dark' : 'light';
    $('line').textContent = look.line; strips(EXERCISES[current]);
  };
  const setBuild = (id: string) => { build = BUILDS.find((b) => b.id === id) ?? BUILDS[1]; renderer.shape = build.shape; mark($('builds'), build.id); dirty = true; };
  const setMode = (m: Mode) => { mode = m; names.clear(); mark($('modes'), m); $('stage').dataset.mode = m; $('sides').innerHTML = (m === 'pair' ? ['Front', 'Side'] : m === 'builds' ? BUILDS.map((b) => b.name) : []).map((n) => `<span>${n}</span>`).join(''); dirty = true; };
  $('named').onclick = () => { named = !named; $('named').setAttribute('aria-pressed', String(named)); dirty = true; };
  const playLabel = () => { $('play').textContent = player.playing ? 'Pause' : 'Play'; };
  chips.onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setExercise(b.dataset.id!); };
  $('shows').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setShow(b.dataset.id!); };
  $('moments').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { player.pause(); player.seek(+b.dataset.at!); playLabel(); dirty = true; } };
  looks.onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { setLook(b.dataset.id!); history.replaceState(null, '', '#' + b.dataset.id); } };
  $('modes').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) setMode(b.dataset.id as Mode); };
  $('builds').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { setBuild(b.dataset.id!); if (mode === 'builds') setMode('turn'); } };
  $('angles').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; const c = cams.turn[0], [y, p] = b.dataset.to!.split(',').map(Number); goal = { yaw: c.yaw + Math.atan2(Math.sin(y - c.yaw), Math.cos(y - c.yaw)), pitch: p }; c.zoom = 1; c.spin = 0; };
  $('play').onclick = () => { if (player.playing) player.pause(); else player.play(); playLabel(); };
  $('speeds').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { player.setSpeed(+b.dataset.id!); mark($('speeds'), b.dataset.id!); } };
  const scrub = $<HTMLInputElement>('scrub'); let held = false;
  scrub.oninput = () => { if (!held) { held = player.playing; } player.pause(); player.seek(+scrub.value / 1000 * 0.9999); dirty = true; }; scrub.onchange = () => { if (held) player.play(); held = false; playLabel(); };

  // Drag to turn, two fingers or the wheel to come closer, double tap to go back to the standard angle.
  const touch = new Map<number, [number, number]>(); let moved = 0, pane = 0, lastTap = 0, pinch = 0;
  const which = (x: number) => Math.min(cams[mode].length - 1, Math.max(0, Math.floor((x - canvas.getBoundingClientRect().left) / canvas.clientWidth * cams[mode].length)));
  canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); if (!touch.size) pane = which(e.clientX); touch.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; moved = touch.size > 1 ? 99 : 0; goal = null; cams[mode][pane].spin = 0; const now = performance.now(); if (touch.size === 1 && now - lastTap < 300) { const h = HOME[mode][pane]; Object.assign(cams[mode][pane], { yaw: h[0], pitch: h[1], zoom: h[2] ?? (mode === 'builds' ? 1.45 : 1) }); dirty = true; } lastTap = now; };
  canvas.onpointermove = (e) => {
    const p = touch.get(e.pointerId); if (!p) return; const c = cams[mode][pane], dx = e.clientX - p[0], dy = e.clientY - p[1]; touch.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) lastTap = 0;
    if (touch.size === 1) { c.yaw -= dx * 0.011; c.pitch = Math.min(1.35, Math.max(-0.25, c.pitch + dy * 0.008)); c.spin = -dx * 0.011; } else { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) c.zoom = Math.min(4, Math.max(0.8, c.zoom * d / pinch)); pinch = d; }
    dirty = true;
  };
  const up = (e: PointerEvent) => { touch.delete(e.pointerId); pinch = 0; }; canvas.onpointerup = (e) => { up(e); if (moved > 6) return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; $('said').textContent = names.tap(x, y, views()[mode === 'builds' ? Math.min(2, Math.floor(x / canvas.clientWidth * 3)) : which(e.clientX)]) ?? ''; dirty = true; }; canvas.onpointercancel = up;
  // Over the figure the wheel comes closer (forward) or goes back; anywhere else it scrolls the page. Mice report big steps,
  // trackpads many small ones, and some browsers count lines or pages, so the step is evened out first.
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const c = cams[mode][which(e.clientX)], unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1, step = Math.min(120, Math.max(-120, e.deltaY * unit)); c.zoom = Math.min(4, Math.max(0.8, c.zoom * Math.exp(-step * (e.ctrlKey ? 0.01 : 0.0022)))); dirty = true; }, { passive: false });
  canvas.onkeydown = (e) => { const c = cams[mode][pane], k = e.key; if (k === 'ArrowLeft') c.yaw -= 0.12; else if (k === 'ArrowRight') c.yaw += 0.12; else if (k === 'ArrowUp') c.pitch = Math.min(1.35, c.pitch + 0.08); else if (k === 'ArrowDown') c.pitch = Math.max(-0.25, c.pitch - 0.08); else if (k === ' ') $('play').click(); else return; e.preventDefault(); dirty = true; };

  renderer.onLost = () => { $('note').textContent = 'Restoring the 3D view'; }; renderer.onRestored = () => { $('note').textContent = ''; dirty = true; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) player.suspend(); });
  let seen = true; new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (!seen) player.suspend(); }).observe(canvas); new ResizeObserver(() => { dirty = true; }).observe(canvas);
  let last = 0, slow = 0, fast = 0, pointing: unknown = null; const stats = { frames: 0, worst: 0 };
  const tick = (now: number) => {
    requestAnimationFrame(tick); if (!seen || !renderer.ready) return;
    const dt = Math.min(100, last ? now - last : 16); last = now;
    let draw = player.advance(now);
    for (const c of cams[mode]) if (!touch.size && Math.abs(c.spin) > 0.0006 && !calm) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); draw = true; }
    if (goal && mode === 'turn') { const c = cams.turn[0], k = calm ? 1 : 1 - Math.exp(-dt / 90); c.yaw += (goal.yaw - c.yaw) * k; c.pitch += (goal.pitch - c.pitch) * k; if (Math.abs(goal.yaw - c.yaw) + Math.abs(goal.pitch - c.pitch) < 0.002) goal = null; draw = true; }
    if (!draw && !dirty) return; dirty = false;
    // Sharpness gives way before smoothness: a device that cannot keep up draws fewer pixels, not fewer frames.
    if (dt > 24) { slow += 1; fast = 0; } else { fast += 1; slow = Math.max(0, slow - 0.25); } if (slow > 14 && renderer.scale > 1) { renderer.scale = Math.max(1, renderer.scale - 0.25); slow = 0; } else if (fast > 900 && renderer.scale < maxScale) { renderer.scale = Math.min(maxScale, renderer.scale + 0.25); fast = 0; }
    const f = player.frame; renderer.follow(f); const vs = views();
    // Names belong to the exercise on screen, so they change and fade with it.
    if (f.track && f.track !== pointing) { pointing = f.track; const { id, muscles: m } = f.track.exercise; names.set({ main: m.primary, help: m.secondary }, (g) => MUSCLE[g] ?? g, TIMINGS[id]?.side); }
    $('names').style.opacity = String(f.opacity);
    // Each muscle takes its strength from the moment of the rep, never from the frame before, so scrubbing and playing agree.
    if (f.track && f.track !== timed) { timed = f.track; const e = f.track.exercise; timing = TIMINGS[e.id]; renderer.level.fill(1); levels = timing ? levelsOf(e, timing) : null; slots = levels ? figure.labels.flatMap((l, i) => { const own = levels!.muscles.indexOf(l.group), k = own < 0 && l.over ? levels!.muscles.indexOf(l.over) : own; return k < 0 ? [] : [[i, k] as [number, number]]; }) : []; }
    renderer.show = levels ? show : PLAIN; const step = Math.floor(f.t * STEPS) % STEPS, on = levels && !show.flat ? levels.muscles.filter((_, k) => readAt(levels!.level[k], f.t) >= PUSHES) : [];
    if (levels) for (const [i, k] of slots) renderer.level[i] = !show.flat && timing?.side && figure.labels[i].side !== timing.side ? -1 : readAt(levels.level[k], f.t);
    const tag = $('now'), up = !!levels?.up[step], through = levels && !show.flat ? levels.steady[up ? 'lift' : 'lower'] : []; names.lead = on; names.busy = through; names.meters = levels && show.tags ? Object.fromEntries(levels.muscles.map((m, k) => [m, readAt(levels!.level[k], f.t)])) : null;
    // Playing: one sentence for the whole half, since a list that changes with every muscle cannot be read in time. Standing still: exactly what pushes hard here.
    tag.hidden = !levels || !!show.flat; const helps = f.track?.exercise.muscles.secondary ?? [], chip = (m: string) => `<span class="${helps.includes(m) ? 'help' : 'main'}">${MUSCLE[m]}</span>`, words = f.track && TIMINGS[f.track.exercise.id]?.says[up ? 'lift' : 'lower'];
    // What we only estimate is said apart, as likely.
    const apart = (list: string[]) => [false, true].map((guess) => list.filter((m) => (basisIn(timing!, m, up ? 'lift' : 'lower') === 'estimated') === guess)), end = up ? 'top' : 'bottom', listed = (list: string[]) => list.map((m) => MUSCLE[m]).join(', ');
    const [stay, may] = apart(through), [push, likely] = apart(on), hold = stay.length ? `Busy to the ${end}: ${listed(stay)}${may.length ? `. Likely too: ${listed(may)}` : ''}` : may.length ? `Likely busy to the ${end}: ${listed(may)}` : '';
    const line = (word: string, list: string[]) => list.length ? `<div><b>${word}</b>${list.map(chip).join('')}</div>` : '', here = line('Pushing hard', push) + line(push.length ? 'Likely too' : 'Likely pushing hard', likely) || '<b>Nothing is pushing hard here</b>';
    const say = `<p>${words}</p>` + (hold && `<small>${hold}</small>`) + (player.playing ? '' : `<div class="here">${here}</div>`);
    if (tag.dataset.say !== say) { tag.dataset.say = say; tag.innerHTML = say; } tag.style.opacity = String(f.opacity);
    for (const row of $('strips').querySelectorAll<HTMLElement>('[data-m]')) row.toggleAttribute('data-on', on.includes(row.dataset.m!)); $('strips').style.setProperty('--at', String(f.t));
    renderer.render(f, vs); if (names.draw(vs, named)) dirty = true;
    if (!held) scrub.value = String(Math.round(f.t * 1000)); scrub.style.setProperty('--at', `${f.t * 100}%`); $('phase').textContent = PHASE[f.phase]; stats.frames += 1; stats.worst = Math.max(stats.worst, dt);
  };
  setExercise(current); setLook(location.hash.slice(1) || (window as unknown as { LOOK?: string }).LOOK || ''); setBuild('athletic'); setMode('turn'); setShow(show.id); player.setSpeed(0.5); mark($('speeds'), '0.5'); addEventListener('hashchange', () => setLook(location.hash.slice(1)));
  // Make the other builds one at a time while nothing else is happening, so changing build is instant.
  const later = BUILDS.slice(), warm = () => { const b = later.shift(); if (b) { renderer.prepare(b.shape); setTimeout(warm, 120); } }; setTimeout(warm, 900);
  $('wait').remove(); (window as any).form = { player, renderer, names, views, setShow, setExercise, setLook, setBuild, setMode, stats, exercises: EXERCISES }; requestAnimationFrame(tick); document.title = document.title;
})().catch((e) => { $('wait').textContent = e instanceof Error ? e.message : 'The figure could not load'; });
