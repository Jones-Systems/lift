// The hiking couple, at every age. draw(ctx, {who:'hiker'|'partner', x, y, h, facing, life, act, t, env}).
import {solve, figure, stand, shadow, gait, play, bodyOf, clamp, lerp, mix, span, wave, fillCurve, strokeCurve, oval, box, tube, pointLine, add, mid, polar, TAU, smooth} from './story-the-long-road-kit.mjs';
const bodies = {hiker: bodyOf({head: 14.4, torso: 28.6, thigh: 23.4, shin: 22.8, shoulder: 5.6, hipw: 3.8}), partner: bodyOf({head: 13, torso: 29, thigh: 25.4, shin: 24.6, shoulder: 6})};
export const hikerLook = life => {
  const hairCol = mix('#8a3f22', '#e8dfd2', span(life, .42, .95));
  return {skin: '#da8c72', brow: '#4a2a20', browHair: mix('#8a3f22', '#b9a99a', span(life, .5, 1)), build: 1.06 + life * .08, belly: life > .3 ? .9 : .2,
    top: {color: '#f6c96b', sleeve: .94, hem: .4, loose: 1}, bottom: {color: '#345e78', length: .93, loose: .9}, shoe: {color: '#193d38', sole: '#d9a05a', kind: 'boot', size: 1.02},
    hair: {back(ctx, r, env, t) { const s = Math.sin(t * 2.2) * .06 * r; fillCurve(ctx, [[.1 * r, -1.36 * r], [-.8 * r, -1.34 * r], [-1.5 * r + s, -.7 * r], [-1.62 * r + s * 2, .1 * r], [-1.42 * r + s * 2, .84 * r], [-.8 * r + s, 1.1 * r], [-.2 * r, .7 * r], [.3 * r, -.4 * r]], env.dark(hairCol, .12)); },
      front(ctx, r, env, t) { const s = Math.sin(t * 2.2 + 1) * .04 * r; fillCurve(ctx, [[-.46 * r, .5 * r], [-1 * r + s, .5 * r], [-1.24 * r + s, -.1 * r], [-1.1 * r, -.9 * r], [-.5 * r, -1.42 * r], [.24 * r, -1.46 * r], [.8 * r, -1.1 * r], [1 * r, -.56 * r], [.62 * r, -.52 * r], [.3 * r, -.76 * r], [-.16 * r, -.6 * r], [-.42 * r, -.1 * r]], env.c(hairCol)); }},
  };
};
export const partnerLook = life => {
  const hairCol = mix('#3b2f2a', '#dcd8d0', span(life, .45, .95));
  return {skin: '#e3a07e', brow: '#3b2f2a', browHair: hairCol, build: .98 + life * .06, belly: life > .4 ? .8 : 0,
    top: {color: '#0b6957', sleeve: .94, hem: .42, loose: .9}, bottom: {color: '#8c6a4c', length: .93, loose: .9}, shoe: {color: '#4a3a30', sole: '#d9a05a', kind: 'boot', size: 1.08},
    hair: {front(ctx, r, env) { const c = env.c(hairCol);
      fillCurve(ctx, [[-.4 * r, .3 * r], [-.16 * r, .6 * r], [.3 * r, .56 * r], [.62 * r, .54 * r], [.84 * r, .58 * r], [.8 * r, 1.06 * r], [.48 * r, 1.4 * r], [-.02 * r, 1.2 * r], [-.46 * r, .7 * r]], c);
      fillCurve(ctx, [[-.5 * r, .3 * r], [-.92 * r, .1 * r], [-1 * r, -.4 * r], [-.2 * r, -.5 * r], [-.42 * r, 0]], c);
      fillCurve(ctx, [[-1.02 * r, -.34 * r], [-.92 * r, -1.02 * r], [-.3 * r, -1.4 * r], [.44 * r, -1.24 * r], [.86 * r, -.6 * r], [.9 * r, -.36 * r], [-.1 * r, -.42 * r]], env.c('#d9674a')); oval(ctx, -.1 * r, -1.42 * r, .16 * r, .16 * r, env.c('#fff3d6')); }},
  };
};
function pack(ctx, J, env, color) {
  const a = Math.atan2(J.chest[0] - J.hip[0], J.hip[1] - J.chest[1]);
  ctx.save(); ctx.translate(J.chest[0], J.chest[1]); ctx.rotate(a);
  box(ctx, -16.5, -4, 12.5, 27, 4.5, env.dark(color, .1)); box(ctx, -16, -4, 9, 27, 4.2, env.c(color)); box(ctx, -17.6, 11, 6, 9, 2, env.dark(color, .2));
  tube(ctx, pointLine([[-15, -6.4], [-5, -6.4]]), [[0, 2.8], [1, 2.8]], [[0, 2.8], [1, 2.8]], env.c('#d9674a')); ctx.restore();
}
const strap = (ctx, J, env, color) => { const a = J.chest, b = J.waist; strokeCurve(ctx, [add(a, [-1.4, .4]), add(mid(a, b, .3), [2.8, 0]), add(mid(a, b, .8), [.4, 0]), add(b, [-4, 0])], env.dark(color, .2), 1.5); };
const acts = {
  hike(t) { const p = gait(t / 1.25, {stride: 12.5, lift: 8, lean: 11, arms: 22, elbow: 42, hip: -49.6}); return {pose: p}; },
  cheer(t) { const s = wave(t, 2.6), b = Math.max(0, wave(t, 1.3)); return {pose: {hip: [0, -50.8 - b * .5], lean: -3, curve: -5, head: -10 + s * 2, turn: .8, armN: {a: -150 + s * 5, b: -164 + s * 8}, armF: {a: 148 + s * 4, b: 162 - s * 8}, legN: {to: [-7, -3.6]}, legF: {to: [8, -3.6]}}}; },
  desk: t => ({pose: {hip: [-4, -30], lean: 14, curve: 20 + wave(t, 5) * .8, head: 12, armN: {to: [14, -44], bend: -1}, armF: {to: [17, -44], bend: -1}, legN: {to: [10, -3.6]}, legF: {to: [14, -3.6]}}}),
  rest: t => ({pose: {hip: [-5, -27], lean: 18 + wave(t, 2.2) * 1.4, curve: 10, head: -8, armN: {to: [11, -30]}, armF: {a: 50, b: 112 + wave(t, 2.2) * 3}, legN: {to: [13, -3.6]}, legF: {to: [18, -3.6]}}}),
  wait: t => ({pose: {hip: [0, -50.6], lean: -1, curve: 2, head: 2 + wave(t, 5) * 2, turn: .5, armN: {to: [-5, -50]}, armF: {a: 8, b: 14}, legN: {to: [-5, -3.6]}, legF: {to: [6, -3.6]}}}),
  stand: t => ({pose: {hip: [0, -50.8], lean: 1, curve: 3 + wave(t, 4.4) * .6, head: 0, armN: {a: -4, b: 8}, armF: {a: 6, b: 18}, legN: {to: [-4, -3.6]}, legF: {to: [4, -3.6]}}}),
  lunge(t) { const u = smooth(.5 - .5 * Math.cos(t / 4.6 * TAU)); return {pose: {hip: [0, lerp(-38, -32, u)], lean: lerp(4, -4, u), curve: -6 * u, head: -10 * u, turn: .5, armN: {a: lerp(20, 168, u), b: lerp(40, 176, u)}, armF: {a: lerp(24, 160, u), b: lerp(44, 170, u)}, legF: {to: [18, -3.6]}, legN: {to: [-24, -5], tip: 38, bend: 1}}}; },
};
export function draw(ctx, {who = 'hiker', x, y, h, facing = 1, life = 0, act = 'stand', t = 0, env, gear = act === 'hike' || act === 'cheer' || act === 'rest' || act === 'wait', look: extra}) {
  const hk = who === 'hiker', a = (acts[act] ?? acts.stand)(t + (hk ? 0 : .7)), look = {...(hk ? hikerLook : partnerLook)(life), ...extra}, J = solve(a.pose, bodies[who]);
  h ??= hk ? 400 : 432; shadow(ctx, x, y + 3, h * .13, env);
  stand(ctx, {x, y, h, facing}, () => figure(ctx, J, look, env, {t, face: {smile: act === 'rest' || act === 'desk' ? -.2 : .7}, hooks: {
    back(c) { if (gear) pack(c, J, env, hk ? '#4f8a78' : '#345e78'); }, torso(c) { if (gear) strap(c, J, env, hk ? '#4f8a78' : '#345e78'); },
  }}));
  return {joints: J, act: a};
}
export const acting = Object.keys(acts);
