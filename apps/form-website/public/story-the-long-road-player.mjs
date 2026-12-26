// The basketball player, at every age. draw(ctx, {x, y, h, facing, life, act, t, env}).
import {solve, figure, stand, shadow, gait, play, bodyOf, clamp, lerp, mix, span, wave, fillCurve, oval, tube, pointLine, add, polar, strokeCurve, darker, TAU, smooth, easeOut} from './story-the-long-road-kit.mjs';
const body = bodyOf({head: 13, torso: 28, thigh: 25, shin: 24.6, upper: 17, fore: 15.4, shoulder: 6});
export const playerLook = life => {
  const grey = span(life, .35, .85), hairCol = mix('#2a2322', '#d9d6cf', grey);
  return {skin: '#8a5238', brow: '#241c1b', browHair: hairCol, build: 1.02 + life * .1, belly: life > .3 ? 1.1 * (1 - span(life, .8, 1) * .5) : 0,
    top: {color: '#d9674a', sleeve: 0, hem: .5, loose: 1.1}, bottom: {color: '#345e78', length: .46, loose: 2.2}, shoe: {color: '#f4ead4', sole: '#d9674a', kind: 'sneaker', size: 1.08, sock: '#fbf7ec'},
    hair: {front(ctx, r, env) { const c = env.c(hairCol), thin = life > .6;
      if (!thin) fillCurve(ctx, [[-.9 * r, .1 * r], [-.98 * r, -.5 * r], [-.6 * r, -1.22 * r], [.1 * r, -1.36 * r], [.66 * r, -1.1 * r], [.8 * r, -.56 * r], [.4 * r, -.68 * r], [-.2 * r, -.62 * r], [-.42 * r, -.1 * r]], c);
      else fillCurve(ctx, [[-.86 * r, .3 * r], [-.96 * r, -.3 * r], [-.78 * r, -.72 * r], [-.5 * r, -.4 * r], [-.44 * r, .1 * r]], c);
      if (life > .28) fillCurve(ctx, [[-.4 * r, .3 * r], [-.2 * r, .56 * r], [.3 * r, .54 * r], [.62 * r, .5 * r], [.84 * r, .6 * r], [.76 * r, 1 * r], [.46 * r, 1.24 * r], [.02 * r, 1.12 * r], [-.42 * r, .7 * r]], c);
      if (life < .3) tube(ctx, pointLine([[-.94 * r, -.34 * r], [-.1 * r, -.5 * r], [.84 * r, -.36 * r]]), [[0, .1 * r], [1, .1 * r]], [[0, .1 * r], [1, .1 * r]], env.c('#fff3d6')); }},
  };
};
export function ball(ctx, x, y, r, env, spin = 0) {
  oval(ctx, x, y, r, r, env.c('#e0803f')); ctx.save(); ctx.translate(x, y); ctx.rotate(spin); ctx.strokeStyle = env.c('#7c3d22'); ctx.lineWidth = r * .09;
  ctx.beginPath(); ctx.moveTo(-r * .98, 0); ctx.lineTo(r * .98, 0); ctx.moveTo(0, -r * .98); ctx.lineTo(0, r * .98); ctx.stroke(); ctx.beginPath(); ctx.arc(-r * 1.25, 0, r * .95, -.85, .85); ctx.stroke(); ctx.beginPath(); ctx.arc(r * 1.25, 0, r * .95, Math.PI - .85, Math.PI + .85); ctx.stroke(); ctx.restore();
}
const stance = {hip: [0, -46], lean: 16, curve: 8, head: -10, armN: {a: 24, b: 66}, armF: {a: 34, b: 74}, legN: {to: [-8, -3.6]}, legF: {to: [9, -3.6]}};
const acts = {
  dribble(t) { const u = (t / .92) % 1, h = Math.abs(Math.cos(u * Math.PI)); return {pose: {...stance, hip: [0, -46.6 + h * .8], armF: {a: 30, b: lerp(48, 74, h), tip: 10}, armN: {a: -18, b: 26}}, ball: [17, lerp(-5.6, -36, h), t * 3]}; },
  jump(t) { const T = 3.6, u = (t % T) / T, load = {...stance, hip: [-1, -41], armN: {a: 52, b: 122}, armF: {a: 60, b: 118}}, rise = {hip: [0, -84], lean: 1, curve: -4, head: -8, armN: {a: 150, b: 196}, armF: {a: 146, b: 190}, legN: {a: 14, b: -22, tip: 46}, legF: {a: 4, b: -8, tip: 50}},
    shot = {...rise, hip: [0, -86], armN: {a: 158, b: 168, tip: -30}, armF: {a: 140, b: 160}}, land = {...stance, hip: [2, -44], armN: {a: 120, b: 150}, armF: {a: 40, b: 70}};
    const pose = play(t, [[0, load], [T * .1, load], [T * .3, rise, easeOut], [T * .42, shot], [T * .62, {...shot, hip: [1, -80]}], [T * .74, land], [T, load]], body);
    return {pose, held: u < .36, flight: u}; },
  bench: t => ({pose: {hip: [-6, -27], lean: 22 + wave(t, 4) * .8, curve: 12, head: 8, armN: {to: [13, -27.5]}, armF: {to: [16, -29]}, legN: {to: [14, -3.6]}, legF: {to: [19, -3.6]}}, ice: true}),
  tired: t => ({pose: {hip: [-3, -45 + wave(t, 1.7) * .5], lean: 46 + wave(t, 1.7) * 1.6, curve: 14, head: -34, armN: {to: [8, -27]}, armF: {to: [13, -27]}, legN: {to: [-7, -3.6]}, legF: {to: [9, -3.6]}}}),
  stand: t => ({pose: {hip: [0, -51.4], lean: 2, curve: 3 + wave(t, 4) * .6, head: 0, armN: {a: -4, b: 8}, armF: {a: 6, b: 16}, legN: {to: [-4, -3.6]}, legF: {to: [4, -3.6]}}}),
  walk: t => ({pose: gait(t / 1.15, {stride: 11, lift: 5, lean: 4})}),
  run: t => ({pose: gait(t / .62, {stride: 19, lift: 16, hip: -48, lean: 13, arms: 40, elbow: 78, run: 1})}),
  squat(t) { const u = .5 - .5 * Math.cos(t / 3.4 * TAU), y = lerp(-50.5, -31, smooth(u)); return {pose: {hip: [lerp(0, -9, u), y], lean: lerp(3, 26, u), curve: 4, head: lerp(0, -14, u), armN: {to: [11, y - 17], bend: -1}, armF: {to: [13, y - 17], bend: -1}, legN: {to: [-4, -3.6], tip: 0}, legF: {to: [6, -3.6]}}, bell: [14, y - 14]}; },
};
export function draw(ctx, {x, y, h = 440, facing = 1, life = 0, act = 'stand', t = 0, env, look: extra, rim}) {
  const a = (acts[act] ?? acts.stand)(t), look = {...playerLook(life), ...extra}, J = solve(a.pose, body);
  shadow(ctx, x, y + 3, h * .13 * (1 - clamp((-a.pose.hip[1] - 52) / 60)), env);
  stand(ctx, {x, y, h, facing}, () => figure(ctx, J, look, env, {t, face: {smile: act === 'bench' || act === 'tired' ? -.35 : .7}, hooks: {
    back(c) { if (a.ball) ball(c, ...a.ball.slice(0, 2), 5.6, env, a.ball[2]); if (a.held) { const p = add(J.armN[2], polar([0, 0], 6, 150)); ball(c, p[0] + 2, p[1], 5.6, env); } },
    torso(c, j) { c.save(); c.translate((j.chest[0] + j.waist[0]) / 2, (j.chest[1] + j.waist[1]) / 2); c.restore(); if (a.bell) { fillCurve(c, [[a.bell[0] - 5, a.bell[1]], [a.bell[0] + 5, a.bell[1]], [a.bell[0] + 4, a.bell[1] + 9], [a.bell[0] - 4, a.bell[1] + 9]], env.c('#2c4f49')); } },
    over(c) { if (a.ice) fillCurve(c, [[J.legN[1][0] - 6, J.legN[1][1] - 6], [J.legN[1][0] + 4, J.legN[1][1] - 6], [J.legN[1][0] + 6, J.legN[1][1] + 1], [J.legN[1][0] - 4, J.legN[1][1] + 1]], env.c('#cfeaf2')); },
  }}));
  return {joints: J, act: a};
}
export const acting = Object.keys(acts);
