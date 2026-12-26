// The dancer, at every age. draw(ctx, {x, y, h, facing, life, act, t, env}).
import {solve, figure, stand, shadow, gait, play, bodyOf, clamp, lerp, mix, span, wave, fillCurve, oval, tube, pointLine, add, mid, mul, sub, polar, noise, TAU, smooth, easeOut, easeIn} from './story-the-long-road-kit.mjs';
const body = bodyOf({head: 13, neck: 4.6, torso: 27.5, thigh: 25.4, shin: 25, upper: 15.8, fore: 14, shoulder: 4.4, hipw: 2.8});
export const dancerLook = life => {
  const hairCol = mix('#3a241f', '#e3ddd6', span(life, .4, .95));
  return {skin: '#eebd98', brow: '#3a2a26', browHair: mix('#3a241f', '#a59a92', span(life, .5, 1)), build: .84 + life * .08, belly: 0,
    top: {color: '#5d9bb0', sleeve: life > .3 ? .8 : .3, hem: .02, loose: 0}, bottom: {color: '#f3d9cf', length: .94, loose: .12}, shoe: {color: '#e9a99b', kind: 'slipper', size: .92},
    hair: {back(ctx, r, env) { oval(ctx, -.86 * r, -.86 * r, .46 * r, .44 * r, env.dark(hairCol, .1)); },
      front(ctx, r, env) { fillCurve(ctx, [[-.5 * r, .4 * r], [-.92 * r, .06 * r], [-1.02 * r, -.5 * r], [-.66 * r, -1.1 * r], [.1 * r, -1.2 * r], [.72 * r, -.86 * r], [.86 * r, -.4 * r], [.4 * r, -.62 * r], [-.1 * r, -.56 * r], [-.4 * r, -.1 * r]], env.c(hairCol)); }},
  };
};
/** A soft skirt that hangs, swings and lifts. lift 0 hangs, 1 flies out. */
export function skirt(ctx, J, env, t, {len = 23, lift = 0, trail = 0, color = '#bfdfe8'} = {}) {
  const top = mid(J.waist, J.hip, .35), n = 9, back = [], hem = [];
  const spread = 9 + lift * 17;
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, flutter = Math.sin(t * 2.6 + i * 1.15) * (1 + lift * 1.6), a = u * (22 + lift * 58) - trail * 34; hem.push(add(top, add(polar([0, 0], len * (1 - Math.abs(u) * .08) + flutter, a), [u * spread * .3, 0]))); }
  const side = [add(top, [4.2, 0]), add(top, [-4, 0])];
  fillCurve(ctx, [side[1], mid(side[1], hem[0], .5), ...hem, mid(side[0], hem[n], .5), side[0]], env.c(color));
  for (let i = 1; i < n; i += 2) fillCurve(ctx, [mid(side[0], side[1], .5), mid(top, hem[i], .6), hem[i], hem[i + 1], mid(top, hem[i + 1], .7)], env.dark(color, .09));
}
const plie = {hip: [0, -44], lean: 0, turn: .7, armN: {a: 20, b: 44}, armF: {a: 28, b: 60}, legN: {to: [-7, -3.6], bend: -1, tip: 0}, legF: {to: [7, -3.6], bend: 1}};
const acts = {
  arabesque(t) { const s = wave(t, 5); return {pose: {hip: [0, -55.6 + s * .2], lean: 16 + s, curve: -14, head: -6, turn: .4, legN: {to: [0, -6.4], tip: 72}, legF: {a: -82 + s * 2, b: -90 + s * 2, tip: 72}, armF: {a: 112 + s * 2, b: 100 + s * 2, tip: -14}, armN: {a: -52, b: -60 - s * 2, tip: -10}}, lift: .35, trail: .6}; },
  leap(t) { const T = 4.2, u = (t % T) / T, fly = {hip: [0, -92], lean: 4, curve: -10, head: -12, turn: .5, legF: {a: 82, b: 88, tip: 62}, legN: {a: -80, b: -86, tip: 68}, armF: {a: 118, b: 108, tip: -12}, armN: {a: -112, b: -104, tip: 12}}, off = {hip: [0, -48], lean: 8, turn: .5, legN: {to: [-12, -4], tip: 30}, legF: {a: 34, b: -4, tip: 40}, armF: {a: 40, b: 60}, armN: {a: -40, b: -30}};
    const pose = play(t, [[0, plie], [T * .12, off], [T * .34, fly, easeOut], [T * .6, {...fly, hip: [0, -89]}], [T * .78, off, easeIn], [T * .9, plie], [T, plie]], body); const air = clamp((-pose.hip[1] - 52) / 40);
    return {pose, lift: .2 + air * .8, trail: air * .3}; },
  phone: t => ({pose: {hip: [0, -51.8], lean: 3, curve: 6, head: 12 + wave(t, 5) * 1.5, turn: .4, armF: {a: 44, b: 164}, armN: {a: 26, b: 98}, legN: {to: [-3, -3.6]}, legF: {to: [4, -3.6]}}, phone: true, lift: 0}),
  sore: t => ({pose: {hip: [-1, -50.6 + wave(t, 3.4) * .3], lean: 12, curve: 10, head: 16, turn: .4, armN: {to: [-7, -58], bend: -1}, armF: {to: [15, -52], bend: -1}, legN: {to: [-3, -3.6]}, legF: {to: [6, -3.6], tip: 8}}, lift: 0}),
  stand: t => ({pose: {hip: [0, -52.6], lean: 0, curve: 0, head: wave(t, 6) * 1.5, turn: .5, armN: {a: -6, b: 6}, armF: {a: 8, b: 20}, legN: {to: [-3, -3.6]}, legF: {to: [3, -3.6]}}, lift: 0}),
  walk: t => ({pose: gait(t / 1.2, {stride: 10, lift: 4, lean: 1, hip: -51.8}), lift: .1}),
  press(t) { const u = smooth(.5 - .5 * Math.cos(t / 3.2 * TAU)); return {pose: {hip: [0, -52.4], lean: 0, curve: -2, head: -4 * u, turn: .8, armN: {a: lerp(-24, -160, u), b: lerp(-168, -178, u)}, armF: {a: lerp(24, 160, u), b: lerp(168, 178, u)}, legN: {to: [-6, -3.6]}, legF: {to: [6, -3.6]}}, bells: true, lift: 0}; },
  port(t) { const s = wave(t, 6), u = .5 + s * .5; return {pose: {hip: [0, -53 - u * 1.6], lean: 1, curve: -4 - s * 2, head: -8 + s * 6, turn: .6, armN: {a: lerp(-60, -150, u), b: lerp(-70, -176, u)}, armF: {a: lerp(60, 150, u), b: lerp(80, 178, u)}, legN: {to: [-2, -4.4 - u], tip: 30 * u}, legF: {to: [8, -4], tip: 40}}, lift: .25 + u * .15}; },
};
export function draw(ctx, {x, y, h = 415, facing = 1, life = 0, act = 'stand', t = 0, env, look: extra}) {
  const a = (acts[act] ?? acts.stand)(t), look = {...dancerLook(life), ...extra}, J = solve(a.pose, body);
  shadow(ctx, x, y + 3, h * .12 * (1 - clamp((-a.pose.hip[1] - 56) / 60)), env);
  stand(ctx, {x, y, h, facing}, () => figure(ctx, J, look, env, {t, hands: {armN: {size: .8}, armF: {size: .8}}, face: {smile: act === 'sore' || act === 'phone' ? -.3 : .6, eyes: act === 'arabesque' || act === 'port' ? 'shut' : 'open'}, hooks: {
    back(c) { skirt(c, J, env, t, {lift: a.lift, trail: a.trail, len: life > .5 ? 30 : 23}); },
    torso(c) { skirt(c, J, env, t + .4, {lift: a.lift * .9, trail: a.trail, len: life > .5 ? 28 : 20, color: '#cfe8ee'}); },
    over(c) { if (a.phone) { const p = J.armF[2]; c.save(); c.translate(p[0], p[1]); c.rotate(-.3); c.fillStyle = env.c('#2c4f49'); c.fillRect(-1.6, -5, 3, 8); c.restore(); }
      if (a.bells) for (const k of ['armN', 'armF']) { const p = polar(J[k][2], 3, 180); tube(c, pointLine([[p[0] - 5, p[1]], [p[0] + 5, p[1]]]), [[0, 2.2], [.3, .8], [.7, .8], [1, 2.2]], [[0, 2.2], [.3, .8], [.7, .8], [1, 2.2]], env.c('#d9674a')); } },
  }}));
  return {joints: J, act: a};
}
export const acting = Object.keys(acts);
