// One lift on four people, in step: two heights, two thigh lengths, and ankles that bend or do not. A study page, not part of the app.
import anatomy from '../../../apps/form/assets/figure/anatomy.json';
import { audit } from '../../../apps/form/src/features/shared/figure3d/audit';
import type { AnatomyHeader } from '../../../apps/form/src/features/shared/figure3d/body';
import { parseExercise, type Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import { EXERCISE_FILES } from '../../../apps/form/src/features/shared/figure3d/exercises';
import { fitExercise } from '../../../apps/form/src/features/shared/figure3d/fit/fit';
import { guideFor, type Lifter } from '../../../apps/form/src/features/shared/figure3d/fit/guide';
import { buildOf, usualFor } from '../../../apps/form/src/features/shared/figure3d/fit/person';
import { factorsOf, shapeBody } from '../../../apps/form/src/features/shared/figure3d/fit/shape';
import { createBody } from '../../../apps/form/src/features/shared/figure3d/body';
import { createClip } from '../../../apps/form/src/features/shared/figure3d/motion';
import { compileTrack, phaseAt, sampleTrack, STRIDE, type Track } from '../../../apps/form/src/features/shared/figure3d/track';
import { readFigure } from '../view/asset'; import { BUILDS, LOOKS } from '../view/looks'; import { FormRenderer, type View } from '../view/renderer';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, q = new URLSearchParams(location.search), header = anatomy as unknown as AnatomyHeader;
/** Two centimetres of thigh either way: about one man in twenty is further out than that on each side. */
const PEOPLE = ([[160, -2], [160, 2], [190, -2], [190, 2]] as const).map(([heightCm, more]) => ({ heightCm, name: `${heightCm} cm tall, thighs 2 cm ${more > 0 ? 'longer' : 'shorter'}`, person: { heightCm, group: 'men', readings: { thigh: { cm: usualFor('thigh', heightCm, 'men') + more, error: 0.1 } } } satisfies Lifter['person'] }));
/** How far back the camera stands, and the height it looks at, for lifts that go higher or lower than the rest. */
const FRAMES: Record<string, [number, number]> = { 'overhead-press': [1.2, 1.2], 'bent-over-row': [1.15, 0.72] };
/** Degrees under the bar. Lifters used 30.8, give or take 4.8, so about one in twenty has 23 or less, and 18 is rare. */
const ANKLES: Record<string, { name: string; ankle?: number }> = { usual: { name: 'Bend freely, 35°', ankle: 35 }, stiff: { name: 'Stiff, 23°', ankle: 23 }, very: { name: 'Very stiff, 18°', ankle: 18 } };
const ANGLES: Record<string, [number, number]> = { side: [Math.PI / 2, 0.02], front: [0, 0.05], angled: [0.75, 0.1] };
const lifts = Object.fromEntries(Object.keys(EXERCISE_FILES).map((id) => { const p = parseExercise(EXERCISE_FILES[id]); if (!p.ok) throw new Error(p.errors.join(' ')); return [id, p.exercise]; })) as Record<string, Exercise>;

(async () => {
  const index = await (await fetch('figure.json')).json(), figure = readFigure(index, await (await fetch('figure.bin?' + index.adler)).arrayBuffer()), was = createBody(header), look = LOOKS.find((l) => l.id === (q.get('look') ?? 'chart')) ?? LOOKS[0];
  $('panes').innerHTML = PEOPLE.map((p) => `<figure><div class="pane"><canvas aria-label="${p.name}"></canvas><svg aria-hidden="true"><path class="plumb"/><path class="limbs"/></svg></div><figcaption><b>${p.name}</b><div class="say"></div><small></small></figcaption></figure>`).join('');
  const people = PEOPLE.map((p, i) => {
    const pane = $('panes').children[i], shaped = shapeBody(header, factorsOf(buildOf(p.person), 'men')), renderer = new FormRenderer(pane.querySelector('canvas')!, figure, shaped.body, look, BUILDS[1].shape);
    renderer.stretch = shaped.stretch; renderer.scale = Math.min(2, devicePixelRatio || 1);
    return { ...p, pane: pane.querySelector<HTMLElement>('.pane')!, shaped, renderer, svg: pane.querySelector('svg')!, say: pane.querySelector('.say')!, small: pane.querySelector('small')!, track: null as unknown as Track, row: new Float32Array(0) };
  });
  let lift = q.get('lift') ?? 'back-squat', ankles = q.get('ankles') ?? 'stiff', help = q.get('help') ?? 'no', angle = q.get('angle') ?? 'side', t = 0, playing = !q.has('t') && !matchMedia('(prefers-reduced-motion: reduce)').matches, dirty = true;
  /** The hardest place of the rep: the start of a pull from the floor, the far end of anything else. */
  const hardest = (): number => { const T = lifts[lift].tempo; return lift === 'deadlift' ? 0 : (T.start + T.out + T.end / 2) / (T.start + T.out + T.end + T.back); };

  const work = () => {
    const file = lifts[lift];
    for (const p of people) {
      const limits = { ankle: ANKLES[ankles].ankle }, guide = guideFor(file, header, { person: p.person, limits }), now = guide.path.find((s) => s.when === 'now'), { body } = p.shaped;
      const e = help === 'yes' && now?.setup ? fitExercise(file, was, body, limits, now.setup).exercise : guide.fitted.exercise, clip = createClip(body, e), faults = guide.note ? [guide.note] : audit(body, e, clip).findings.map((f) => f.detail);
      // The page has one body per person, so a lift that could not be fitted is not drawn at all.
      p.pane.style.visibility = guide.body === 'theirs' ? '' : 'hidden';
      p.track = compileTrack(body, e, clip); p.row = new Float32Array(p.track.row);
      p.say.innerHTML = (help === 'yes' && now?.setup ? [`<p class="do">${now.text}</p>`] : [...guide.facts.map((f) => `<p>${f.text}</p>`), ...guide.path.map((s) => `<p class="${s.when === 'now' ? 'do' : ''}">${s.text}</p>`)]).join('') || '<p>Nothing changes but the size.</p>';
      p.small.textContent = faults.length ? faults.join(' ') : 'Whole rep checked: holds.'; p.small.className = faults.length ? 'bad' : '';
    }
    dirty = true;
  };
  const row = (id: string, names: Record<string, string>, get: () => string, set: (v: string) => void, after: () => void) => {
    $(id).innerHTML = Object.entries(names).map(([k, n]) => `<button data-id="${k}">${n}</button>`).join(''); const mark = () => $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === get()))); mark();
    $(id).onclick = (ev) => { const b = (ev.target as HTMLElement).closest('button'); if (b) { set(b.dataset.id!); mark(); after(); } };
  };
  row('lifts', Object.fromEntries(Object.values(lifts).map((e) => [e.id, e.name])), () => lift, (v) => { lift = v; }, work);
  row('ankles', Object.fromEntries(Object.entries(ANKLES).map(([k, a]) => [k, a.name])), () => ankles, (v) => { ankles = v; }, work);
  row('help', { no: 'As it is', yes: 'With the help it suggests' }, () => help, (v) => { help = v; }, work);
  row('angles', { side: 'Side', front: 'Front', angled: 'Angled' }, () => angle, (v) => { angle = v; }, () => { dirty = true; });
  const play = $('play'), scrub = $<HTMLInputElement>('scrub'), label = () => { play.textContent = playing ? 'Pause' : 'Play'; }; label();
  play.onclick = () => { playing = !playing; label(); }; scrub.oninput = () => { playing = false; label(); t = +scrub.value / 1000 * 0.9999; dirty = true; };
  $('hard').onclick = () => { playing = false; label(); t = hardest(); dirty = true; };

  const draw = () => {
    const file = lifts[lift], standing = file.root.mode === 'stand' && angle === 'side' && !file.feet.rear;
    const views = people.map((p): View => { sampleTrack(p.track, t, p.row); const c = p.renderer.canvas, [yaw, pitch] = ANGLES[angle]; return { x: 0, y: 0, w: c.clientWidth, h: c.clientHeight, yaw, pitch, zoom: 1.05 }; });
    const frames = people.map((p) => ({ version: 1, row: p.row, t, rep: 0, phase: phaseAt(file, t).phase, depth: 0, track: p.track, opacity: 1 }));
    // One distance for all four, so that a tall person looks tall.
    people.forEach((p, i) => p.renderer.follow(frames[i])); const distance = Math.max(...people.map((p, i) => p.renderer.fit(views[i])));
    people.forEach((p, i) => {
      const { row: r, track, renderer, svg, shaped: { body } } = p, at = (n: string) => { const o = body.names.indexOf(n) * STRIDE + 4; return [r[o], r[o + 1], r[o + 2]]; }, v: View = { ...views[i], distance };
      if (file.root.mode === 'stand') { const [far, high] = FRAMES[lift] ?? [1.05, 0.9]; v.distance = distance * far; v.focus = [0, high, at('footL')[2] + (file.feet.rear ? -0.25 : 0.1)]; }
      renderer.render(frames[i], [v]); svg.style.display = standing ? '' : 'none'; if (!standing) return;
      const { vp } = renderer.camera(v), flat = ([x, y, z]: number[]) => { const c = [0, 1, 3].map((k) => vp[k] * x + vp[k + 4] * y + vp[k + 8] * z + vp[k + 12]); return [(c[0] / c[2] * 0.5 + 0.5) * v.w, (0.5 - c[1] / c[2] * 0.5) * v.h]; }, path = (list: number[][]) => 'M' + list.map((x) => flat(x).map((k) => k.toFixed(1)).join(' ')).join('L');
      svg.querySelector('.limbs')!.setAttribute('d', path(['humL', 'femL', 'tibL', 'footL'].map(at))); svg.querySelector('.plumb')!.setAttribute('d', path([[0, 0, track.midfoot[2]], [0, at('neckA')[1] + 0.25, track.midfoot[2]]]));
    });
  };
  let last = 0; const tick = (now: number) => { requestAnimationFrame(tick); const dt = Math.min(100, last ? now - last : 16); last = now; if (playing && !document.hidden) { t = (t + dt / 1000 / people[0].track.seconds) % 1; dirty = true; } if (!dirty) return; dirty = false; scrub.value = String(Math.round(t * 1000)); draw(); };
  work(); if (q.has('t')) t = q.get('t') === 'hard' ? hardest() : +q.get('t')!; draw(); new ResizeObserver(() => { dirty = true; }).observe($('panes')); $('wait').remove(); document.title = 'One lift, four people'; requestAnimationFrame(tick);
})().catch((e) => { $('wait').textContent = e instanceof Error ? e.message : 'The figure could not load'; document.title = 'error'; });
