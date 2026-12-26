// The Open Mat figure, hinged. The drawing is unchanged: at rest it is the same goblet squat, point for point.
// pose() moves the hips and lets the knees follow, so the feet stay planted on the mat.
import { calm, play } from './motion.mjs';

const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
const trousers = 'var(--form-art-trousers)', shoe = 'var(--form-art-shoe)', shirt = 'var(--form-art-shirt)', skin = 'var(--form-art-skin)';
export const squat = ({ mat = 'var(--form-art-mat)' } = {}) => `<svg class="squat" viewBox="0 0 320 168" aria-hidden="true" focusable="false"><path fill="${mat}" d="M24 146C19 132 62 121 150 119C226 117 296 112 305 122C313 133 291 149 216 155C142 161 30 159 24 146Z"/><g ${line} stroke="${trousers}"><path data-part="left-thigh" stroke-width="23" d="M151 94L127 114"/><path data-part="left-shin" stroke-width="18" d="M127 114L135 139"/><path data-part="right-thigh" stroke-width="23" d="M156 94L198 116"/><path data-part="right-shin" stroke-width="18" d="M198 116L204 139"/></g><rect x="119" y="138" width="32" height="10" rx="5" fill="${shoe}"/><rect x="192" y="138" width="32" height="10" rx="5" fill="${shoe}"/><g data-part="body"><path fill="${trousers}" d="M136 92C136 84 146 80 158 81C168 82 172 88 170 96C168 104 158 107 149 106C140 105 136 100 136 92Z"/><g data-part="chest"><path fill="${shirt}" stroke="${shirt}" stroke-width="6" stroke-linejoin="round" d="M161 49C171 44 183 45 190 51L183 89C171 95 153 96 140 91Z"/><path ${line} stroke="${skin}" stroke-width="9" d="M181 40L178 48"/><g data-part="head"><circle cx="184" cy="31" r="14" fill="${skin}"/><path fill="${shoe}" d="M170 30C170 21 177 16 186 17C193 18 197 22 198 27C191 25 184 26 178 30C176 34 175 38 173 40C171 37 170 34 170 30Z"/></g><path data-part="arm" ${line} stroke="${shirt}" stroke-width="14" d="M176 57L188 77"/><path data-part="forearm" ${line} stroke="${skin}" stroke-width="11" d="M189 79L199 66"/><g data-part="weight"><g fill="${shoe}"><rect x="190" y="57" width="7" height="14" rx="2"/><rect x="207" y="57" width="7" height="14" rx="2"/><rect x="196" y="62" width="12" height="4"/></g><circle cx="202" cy="65" r="5.5" fill="${skin}"/></g></g></g></svg>`;

const mix = (a, b, t) => a + (b - a) * t;
const n = (v) => +v.toFixed(2);
/** Where a knee or elbow goes, given both ends and both lengths. `side` picks which way it bends. */
export function joint([ax, ay], [bx, by], first, second, side) {
  const dx = bx - ax, dy = by - ay, gap = Math.hypot(dx, dy) || 1;
  const reach = Math.min(gap, first + second - 0.01);
  const along = (first * first - second * second + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, first * first - along * along)) * side;
  return [ax + (dx * along) / gap - (dy * out) / gap, ay + (dy * along) / gap + (dx * out) / gap];
}
// Hip, foot, thigh and shin for both legs: [squatting, standing].
const legs = {
  left: { hip: [[151, 94], [162, 73]], foot: [135, 139], thigh: [31.24, 37], shin: [26.25, 35.5], side: 1 },
  right: { hip: [[156, 94], [172, 73]], foot: [204, 139], thigh: [47.41, 38], shin: [23.77, 36.5], side: -1 },
};
/** `rise`: 0 is the squat as drawn, 1 is standing. `press`: 0 holds the weight at the chest, 1 is overhead. */
export function pose(svg, rise, press = 0) {
  const part = (name) => svg.querySelector(`[data-part="${name}"]`);
  for (const [name, leg] of Object.entries(legs)) {
    const hip = [0, 1].map((i) => mix(leg.hip[0][i], leg.hip[1][i], rise));
    const knee = joint(hip, leg.foot, mix(...leg.thigh, rise), mix(...leg.shin, rise), leg.side);
    part(`${name}-thigh`).setAttribute('d', `M${n(hip[0])} ${n(hip[1])}L${n(knee[0])} ${n(knee[1])}`);
    part(`${name}-shin`).setAttribute('d', `M${n(knee[0])} ${n(knee[1])}L${leg.foot[0]} ${leg.foot[1]}`);
  }
  part('body').setAttribute('transform', `translate(${n(13.5 * rise)} ${n(-21 * rise)})`);
  part('chest').setAttribute('transform', `rotate(${n(-17 * rise)} 158 90)`);
  part('head').setAttribute('transform', `rotate(${n(11 * rise - 8 * press)} 180 43)`);
  const elbow = [mix(188, 204, press), mix(77, 54, press)], hand = [mix(202, 211, press), mix(65, 21, press)];
  part('arm').setAttribute('d', `M176 57L${n(elbow[0])} ${n(elbow[1])}`);
  part('forearm').setAttribute('d', `M${n(elbow[0] + 1)} ${n(elbow[1] + mix(2, -2, press))}L${n(hand[0] - 3)} ${n(hand[1] + 1)}`);
  part('weight').setAttribute('transform', `translate(${n(hand[0] - 202)} ${n(hand[1] - 65)}) rotate(${n(17 * press)} 202 65)`);
}

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const running = new WeakMap();
/** Follow a list of [milliseconds, rise, press] from wherever the figure is now. Starting another one takes over smoothly. */
export function move(svg, keys) {
  if (!svg || calm()) return;
  const was = running.get(svg) ?? { rise: 0, press: 0, frame: 0 };
  cancelAnimationFrame(was.frame);
  const now = { ...was }, start = performance.now();
  running.set(svg, now);
  const path = [[0, was.rise, was.press], ...keys];
  let from = 0;
  const step = (time) => {
    let t = Math.max(0, time - start), i = 1;
    from = 0;
    while (i < path.length - 1 && t > from + path[i][0]) from += path[i++][0];
    const [ms, rise, press = 0] = path[i], [, r0, p0 = 0] = path[i - 1], at = ease(Math.min(1, (t - from) / ms));
    pose(svg, (now.rise = mix(r0, rise, at)), (now.press = mix(p0, press, at)));
    if (i < path.length - 1 || at < 1) now.frame = requestAnimationFrame(step);
  };
  now.frame = requestAnimationFrame(step);
}
/** One goblet squat: up, a breath, and back down to the pose it rests in. */
export const rep = (svg, pace = 1) => move(svg, [[460 * pace, 1], [120 * pace, 1], [680 * pace, 0]]);
/** Finished: stands tall with the weight overhead, then brings it back to the chest and stays standing. */
export const finish = (svg) => move(svg, [[480, 1], [420, 1, 1], [520, 1, 1], [520, 1]]);
/** The sun behind the figure comes up to where it belongs. */
export const rise = (sun, ms = 900) => play(sun, [{ transform: 'translateY(46%) scale(.8)' }, { transform: 'none' }], { ms });
