// The looks. Each is a form (the shape of the body), a material and two highlight colours: one for the muscles that
// do the work and one for the muscles that help. A look only reads the pose, so it cannot change how a movement goes.
import type { Shape } from './forms';
export type Look = {
  id: string; name: string; line: string;
  bg: [string, string]; ink: string; dim: string; primary: string; secondary: string; dark?: boolean;
  shape: Shape; /** How far a working muscle swells at full effort, in metres. */ flex: number;
  shader: string; prop: { color: string; flat: number };
};
const shape = (smooth: number, head: number, round: number, torso: number, arm: number, leg: number, calf: number, hand: number, foot: number, rest: Partial<Shape> = {}): Shape => ({ smooth, head, round, puff: { torso, arm, leg, calf, hand, foot }, ...rest });

export const LOOKS: Look[] = [
  { id: 'soft', name: 'Soft sculpture', line: 'The sculpture you liked, rounder and warmer', bg: ['#fbf6ee', '#f0e6d8'], ink: '#33291f', dim: '#7b6d5d', primary: '#f0603f', secondary: '#4c9be0',
    shape: shape(34, 1.14, 1, 0.004, 0.007, 0.007, 0.007, 0.003, 0.006), flex: 0.004, prop: { color: '#b9ab98', flat: 0.2 },
    shader: `
      vec3 base = vec3(.97,.925,.86); base = mix(base, base * .88, shorts());
      base = paint(base, .10); col = vec4(soft(base, .5) + .05 * pow(max(dot(N, H), 0.), 12.), 1.);` },
  { id: 'clay', name: 'Clay', line: 'Hand-shaped, chunky, with fingerprints left in', bg: ['#fdeedd', '#f8d9bd'], ink: '#3b2a1c', dim: '#80654c', primary: '#ea4335', secondary: '#f6b21b',
    shape: shape(60, 1.28, 1, 0.013, 0.021, 0.018, 0.023, 0.009, 0.016), flex: 0.005, prop: { color: '#6c7a89', flat: 0.25 },
    shader: `
      float lump = noise(vRest * 26.) * .7 + noise(vRest * 60.) * .3; float whorl = sin(length(vRest.xy * vec2(1., .8) + .02 * noise(vRest * 18.)) * 900.) * smoothstep(.55, .75, noise(vRest * 14. + 4.));
      N = bump(N, lump * 1. + whorl * .035 * fade(vRest * 300.), .0042);
      vec3 base = vec3(.50,.71,.80); base = paint(base, .05); base = face(base, vec3(.13,.20,.27), 0.);
      col = vec4(soft(base, .62) + .06 * pow(max(dot(N, H), 0.), 9.), 1.);` },
  { id: 'vinyl', name: 'Vinyl toy', line: 'A glossy desk figure with a big head and a small smile', bg: ['#dfe6ff', '#c3cffb'], ink: '#1f2350', dim: '#5a6196', primary: '#ff4f6d', secondary: '#ffc531',
    shape: shape(80, 1.55, 1, 0.002, 0.013, 0.008, 0.022, 0.009, 0.020), flex: 0.005, prop: { color: '#4b549c', flat: 0.1 },
    shader: `
      vec3 base = vec3(.965,.965,.985); base = mix(base, vec3(.40,.45,.88), shorts()); base = mix(base, vec3(.40,.45,.88), shoes()); base = paint(base, .03); base = face(base, vec3(.12,.13,.30), .8);
      col = vec4(soft(base, .55) + gloss(.34), 1.);` },
  { id: 'balloon', name: 'Balloon', line: 'Puffed up and pinched at every joint', bg: ['#e2f6f1', '#bfe9df'], ink: '#0f3b36', dim: '#46776f', primary: '#ff5533', secondary: '#ffcf3a',
    shape: shape(90, 1.32, 1, 0.016, 0.034, 0.024, 0.034, 0.010, 0.020, { joints: 'pinch', depth: 0.024 }), flex: 0.008, prop: { color: '#2f7a70', flat: 0.15 },
    shader: `
      vec3 base = vec3(.55,.83,.98); base = paint(base, .12);
      float rim = pow(1. - max(dot(N, V), 0.), 2.); base = mix(base, base * base * 1.12, .55 * (1. - rim)); vec3 c = soft(base, .42) + base * rim * .28; c *= mix(.72, 1., smoothstep(.0, .30, vNear));
      col = vec4(c + gloss(.42), 1.);` },
  { id: 'mannequin', name: 'Artist mannequin', line: 'The wooden drawing figure, with real ball joints', bg: ['#f4efe6', '#e2d8c6'], ink: '#33261a', dim: '#7a6853', primary: '#e2492f', secondary: '#2f8f83',
    shape: shape(110, 1.08, 1, 0.0, 0.006, 0.004, 0.006, 0.003, 0.006, { joints: 'ball', depth: 0.0075 }), flex: 0.0, prop: { color: '#54483c', flat: 0.15 },
    shader: `
      float ring = noise(vec3(vRest.x * 46., vRest.y * 5., vRest.z * 46.)) * 5. + vRest.x * 40.; float grain = .5 + .5 * sin(ring * 6.283); float fine = noise(vec3(vRest.xz * 420., vRest.y * 16.).xzy);
      vec3 wood = mix(vec3(.86,.68,.46), vec3(.74,.53,.32), grain * .45 + fine * .35); wood = mix(wood, wood * .78, 1. - smoothstep(.44, .5, vNear));
      vec3 base = paint(wood, .03); base = mix(base, base * (.86 + .28 * wood.g), 1.);
      float seam = 1. - smoothstep(.03, .09, abs(vNear - .5)); vec3 c = soft(base, .5) * (1. - .62 * seam); col = vec4(c + gloss(.10), 1.);` },
  { id: 'felt', name: 'Felt', line: 'Soft fabric with the working muscles sewn on', bg: ['#e9e4f5', '#d3c9ea'], ink: '#2d2348', dim: '#6d6090', primary: '#ec4f64', secondary: '#1fa39a',
    shape: shape(90, 1.42, 1, 0.020, 0.019, 0.016, 0.019, 0.009, 0.018), flex: 0.003, prop: { color: '#6a5a96', flat: 0.4 },
    shader: `
      float fz = noise(vRest * 420.) * fade(vRest * 420.) + noise(vRest * 170.) * .8; N = bump(N, fz, .0011);
      vec3 base = mix(vec3(.93,.87,.78), vec3(.98,.94,.87), fz * .6); base = mix(base, vec3(.55,.48,.78), shorts()); base = paint(base, .02);
      float t = max(vTint.x, vTint.y); vec2 g = vec2(dFdx(t), dFdy(t)); float m = (t - .46) / max(length(g), 1e-5) * length(dFdx(vPos)); float dash = smoothstep(.38, .46, abs(fract((vRest.y + vRest.x * .8 + vRest.z * .6) * 62.) - .5) * 1.); 
      float st = (1. - smoothstep(.0010, .0018, abs(m - .0055))) * (1. - dash) * step(.001, length(g) * 40.); base = mix(base, vec3(1.,.98,.93), st * .95); base = face(base, vec3(.20,.16,.32), .6);
      float f = 1. - max(dot(N, V), 0.); col = vec4(soft(base, .75) + base * .30 * f * f, 1.);` },
  { id: 'coach', name: 'Coach', line: 'A person to follow, with hair, a T-shirt and trainers', bg: ['#fff1d6', '#ffdf9f'], ink: '#33230f', dim: '#80643b', primary: '#ef4136', secondary: '#2f7de1',
    shape: shape(40, 1.26, 1, 0.008, 0.007, 0.010, 0.007, 0.004, 0.018), flex: 0.004, prop: { color: '#4a4a55', flat: 0.2 },
    shader: `
      vec3 base = vec3(.80,.55,.40); base = mix(base, vec3(.25,.25,.28), shorts()); base = mix(base, vec3(.97), shoes()); base = mix(base, vec3(.95,.40,.30), shoes() * (1. - edge(.020, vRest.y))); base = mix(base, vec3(.96,.95,.92), tee());
      base = paint(base, .06); base = face(base, vec3(.16,.09,.07), .5); float h = hair(); base = mix(base, vec3(.19,.12,.10), h);
      col = vec4(soft(base, .5) + .06 * pow(max(dot(N, H), 0.), 16.), 1.);` },
];
