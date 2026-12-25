// One squat on three bodies, in step. A study page: nothing here is part of the app.
import anatomy from '../../../apps/form/assets/figure/anatomy.json';
import { createBody, type AnatomyHeader } from '../../../apps/form/src/features/shared/figure3d/body';
import { parseExercise, type Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import { EXERCISE_FILES } from '../../../apps/form/src/features/shared/figure3d/exercises';
import { createClip } from '../../../apps/form/src/features/shared/figure3d/motion';
import { compileTrack, phaseAt, sampleTrack, STRIDE, type Track } from '../../../apps/form/src/features/shared/figure3d/track';
import { readFigure } from '../view/asset'; import { BUILDS, LOOKS } from '../view/looks'; import { FormRenderer, type View } from '../view/renderer';
import { checkRep } from './check'; import { PEOPLE, shapeBody } from './shape'; import { averageSquat, bottomOf, fitSquat, LEAN_LIMIT, lowest, readPose, SHARED, STIFF_ANKLE, USUAL_ANKLE } from './squat';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, q = new URLSearchParams(location.search);
/** `null` gives every body the average body's angles. */
const RULES: Record<string, { name: string; line: string; share: number | null }> = {
  shared: { name: 'Ankle and trunk share', line: 'The ankle takes 60% of the change and the trunk takes the rest.', share: SHARED },
  lean: { name: 'Trunk only', line: 'The ankle keeps one angle and the trunk takes all of the change.', share: 0 },
  copy: { name: 'Nothing', line: 'Every body copies the average knee and trunk angles, as the app would today. Long thighs stop high and a long trunk goes too deep.', share: null },
};
const ANKLES: Record<string, number> = { usual: USUAL_ANKLE, stiff: STIFF_ANKLE }, ANGLES: Record<string, [number, number]> = { side: [Math.PI / 2, 0.02], front: [0, 0.05], angled: [0.75, 0.1] };

(async () => {
  const index = await (await fetch('figure.json')).json(), figure = readFigure(index, await (await fetch('figure.bin?' + index.adler)).arrayBuffer());
  const header = anatomy as unknown as AnatomyHeader, parsed = parseExercise(EXERCISE_FILES['back-squat']); if (!parsed.ok) throw new Error(parsed.errors.join(' '));
  const file = averageSquat(shapeBody(header, PEOPLE[0].change).body, createBody(header), parsed.exercise), T = file.tempo, whole = T.start + T.out + T.end + T.back;
  $('panes').innerHTML = PEOPLE.map((p) => `<figure><div class="pane"><canvas aria-label="${p.name} body doing a back squat"></canvas><svg aria-hidden="true"><path class="plumb"/><path class="limbs"/><g class="dots"></g></svg></div><figcaption><b>${p.name}</b><span>${p.note}</span><dl></dl></figcaption></figure>`).join('');
  const look = LOOKS.find((l) => l.id === (q.get('look') ?? 'chart')) ?? LOOKS[0];
  const people = PEOPLE.map((p, i) => {
    const pane = $('panes').children[i], shaped = shapeBody(header, p.change), renderer = new FormRenderer(pane.querySelector('canvas')!, figure, shaped.body, look, BUILDS[1].shape);
    renderer.stretch = shaped.stretch; renderer.scale = Math.min(2, devicePixelRatio || 1);
    return { shaped, renderer, svg: pane.querySelector('svg')!, facts: pane.querySelector('dl')!, track: null as unknown as Track, row: new Float32Array(0) };
  });
  /** `?close=handL` looks at one bone. */
  const close = people[0].shaped.body.names.indexOf(q.get('close') ?? '');
  let rule = q.get('rule') ?? 'shared', ankles = q.get('ankles') ?? 'usual', angle = q.get('angle') ?? 'side', t = q.get('t') === 'low' ? bottomOf(file) : +(q.get('t') ?? 0), playing = !q.has('t') && !matchMedia('(prefers-reduced-motion: reduce)').matches, dirty = true;

  const work = () => {
    for (const p of people) {
      const { body } = p.shaped, share = RULES[rule].share, e: Exercise = share === null ? file : fitSquat(body, people[0].shaped.body, file, { ankleShare: share, ankleLimit: ANKLES[ankles] }).exercise, clip = createClip(body, e), low = lowest(body, e), check = checkRep(p.shaped, e);
      let bar = 0; for (let k = 0; k <= 60; k += 1) bar = Math.max(bar, Math.abs(readPose(clip.pose(k / 60 * 0.9999)).bar));
      p.track = compileTrack(body, e, clip); p.row = new Float32Array(p.track.row);
      const fact = (name: string, value: string, bad = false) => `<div${bad ? ' class="bad"' : ''}><dt>${name}</dt><dd>${value}</dd></div>`, deep = Math.abs(low.thigh) < 1 ? 'Thighs level' : low.thigh > 0 ? `Stops ${low.thigh.toFixed(0)}° high` : `${(-low.thigh).toFixed(0)}° below level`;
      p.facts.innerHTML = fact('Trunk leans', `${low.lean.toFixed(0)}°`) + fact('Ankle bends', `${low.ankle.toFixed(0)}°`, low.ankle > ANKLES[ankles] + 0.5) + fact('Knee bends', `${low.knee.toFixed(0)}°`) + fact('Knee ahead of ankle', `${low.travel.toFixed(0)} cm`) + fact('Depth', deep, Math.abs(low.thigh) >= 1)
        + fact('Bar off mid-foot', `${Math.abs(bar).toFixed(1)} cm`, bar > 1) + fact('Body and bar off mid-foot', `${check.stats.balanceCm.toFixed(1)} cm`, check.stats.balanceCm > 7) + fact('Whole-rep check', check.faults.length ? check.faults.join(', ') : 'Passes', check.faults.length > 0);
    }
    $('line').textContent = ankles === 'stiff' && RULES[rule].share !== null ? `The ankle stops at ${STIFF_ANKLE}°, so the trunk leans further. Past ${LEAN_LIMIT}° the squat stops higher.` : RULES[rule].line; dirty = true;
  };
  const row = (id: string, names: Record<string, string>, get: () => string, set: (v: string) => void, after: () => void) => {
    $(id).innerHTML = Object.entries(names).map(([k, n]) => `<button data-id="${k}">${n}</button>`).join(''); const mark = () => $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === get()))); mark();
    $(id).onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { set(b.dataset.id!); mark(); after(); } };
  };
  row('rules', Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, r.name])), () => rule, (v) => { rule = v; }, work);
  row('ankles', { usual: `Usual, up to ${USUAL_ANKLE}°`, stiff: `Stiff, up to ${STIFF_ANKLE}°` }, () => ankles, (v) => { ankles = v; }, work);
  row('angles', { side: 'Side', front: 'Front', angled: 'Angled' }, () => angle, (v) => { angle = v; }, () => { dirty = true; });
  const play = $('play'), scrub = $<HTMLInputElement>('scrub'), label = () => { play.textContent = playing ? 'Pause' : 'Play'; }; label();
  play.onclick = () => { playing = !playing; label(); }; scrub.oninput = () => { playing = false; label(); t = +scrub.value / 1000 * 0.9999; dirty = true; };
  $('bottom').onclick = () => { playing = false; label(); t = bottomOf(file); dirty = true; };

  const draw = () => {
    const views = people.map((p) => { sampleTrack(p.track, t, p.row); const c = p.renderer.canvas, [yaw, pitch] = ANGLES[angle], v: View = { x: 0, y: 0, w: c.clientWidth, h: c.clientHeight, yaw, pitch, zoom: 1.05 }; return v; });
    const frames = people.map((p) => ({ version: 1, row: p.row, t, rep: 0, phase: phaseAt(file, t).phase, depth: 0, track: p.track, opacity: 1 }));
    people.forEach((p, i) => p.renderer.follow(frames[i])); const distance = Math.max(...people.map((p, i) => p.renderer.fit(views[i])));
    people.forEach((p, i) => {
      const { row: r, track, renderer, svg, shaped: { body } } = p, v: View = { ...views[i], distance, focus: [0, 0.98, 0] }, bar = track.bones * STRIDE; v.focus![2] = (r[body.names.indexOf('footL') * STRIDE + 6]) + 0.1; if (close >= 0) { v.focus = [...r.slice(close * STRIDE + 4, close * STRIDE + 7)]; v.zoom = 5; } renderer.render(frames[i], [v]);
      const { vp } = renderer.camera(v), at = (n: string) => { const o = body.names.indexOf(n) * STRIDE + 4; return [r[o], r[o + 1], r[o + 2]]; };
      const flat = ([x, y, z]: number[]) => { const c = [0, 1, 3].map((k) => vp[k] * x + vp[k + 4] * y + vp[k + 8] * z + vp[k + 12]); return [(c[0] / c[2] * 0.5 + 0.5) * v.w, (0.5 - c[1] / c[2] * 0.5) * v.h]; }, path = (list: number[][]) => 'M' + list.map((x) => flat(x).map((k) => k.toFixed(1)).join(' ')).join('L');
      const limbs = ['humL', 'femL', 'tibL', 'footL'].map(at), foot = createClip(body, track.exercise).pose(t).midfoot;
      svg.querySelector('.limbs')!.setAttribute('d', path(limbs)); svg.querySelector('.plumb')!.setAttribute('d', path([[0, 0, foot[2]], [0, r[bar + 1] + 0.32, foot[2]]]));
      svg.querySelector('.dots')!.innerHTML = limbs.map((l) => { const [x, y] = flat(l); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/>`; }).join('');
    });
  };
  let last = 0; const tick = (now: number) => { requestAnimationFrame(tick); const dt = Math.min(100, last ? now - last : 16); last = now; if (playing && !document.hidden) { t = (t + dt / 1000 / whole) % 1; dirty = true; } if (!dirty) return; dirty = false; scrub.value = String(Math.round(t * 1000)); draw(); };
  work(); draw(); new ResizeObserver(() => { dirty = true; }).observe($('panes')); $('wait').remove(); document.title = 'One squat, four bodies'; requestAnimationFrame(tick);
})().catch((e) => { $('wait').textContent = e instanceof Error ? e.message : 'The figure could not load'; document.title = 'error'; });
