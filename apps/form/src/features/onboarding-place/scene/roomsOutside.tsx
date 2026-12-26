// Outside: nothing between you and the view. The ground swells up, a low stone wall stacks itself, two trees lean in
// from the sides and a string of lights is thrown across.
import type { ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge, Flat, Piece, soft, WORLD } from './roomsKit';

const GROUND = 'M-260 -12 C-140 -22 -40 -6 40 -4 C100 -2 150 -8 195 -7 C250 -6 300 -1 350 -4 C430 -8 520 -20 650 -10 V500 H-260 Z';
const TUFTS: readonly (readonly [number, number, number])[] = [
  [18, 40, 1], [36, 92, 1.2], [372, 46, 1], [350, 96, 1.3], [-30, 60, 1.2], [-90, 90, 1.4], [420, 74, 1.3], [480, 50, 1.1], [6, 128, 1.2], [384, 136, 1.2], [90, 108, 0.9], [300, 110, 0.9],
];
const FLOWERS: readonly (readonly [number, number, number])[] = [
  [30, 30, 0], [44, 26, 1], [12, 70, 1], [356, 28, 0], [372, 72, 1], [384, 24, 1], [-24, 34, 0], [-60, 60, 1], [412, 40, 0], [446, 80, 1], [24, 110, 0], [366, 116, 0],
];

function ground(p: Palette, id: string) {
  const tuft = (x: number, y: number, k: number) => `M${x} ${y} q${-3 * k} ${-6 * k} ${-6 * k} ${-8 * k} M${x} ${y} q0 ${-8 * k} ${k} ${-12 * k} M${x} ${y} q${3 * k} ${-5 * k} ${7 * k} ${-7 * k}`;
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}m`} gradientUnits="userSpaceOnUse" x1={0} y1={-14} x2={0} y2={112}>
          <Stop offset={0} stopColor={mix(p.meadow, p.meadowDeep, 0.85)} /><Stop offset={0.35} stopColor={mix(p.meadow, p.meadowDeep, 0.35)} /><Stop offset={1} stopColor={p.meadow} />
        </LinearGradient>
        <LinearGradient id={`${id}p`} gradientUnits="userSpaceOnUse" x1={0} y1={-8} x2={0} y2={104}>
          <Stop offset={0} stopColor={p.path} /><Stop offset={1} stopColor={mix(p.path, p.meadow, 0.45)} />
        </LinearGradient>
      </Defs>
      <Path d={GROUND} fill={`url(#${id}m)`} />
      {/* a clearing worn soft by many feet, with the path leading out through the gap in the wall */}
      <Path d="M178 -8 C176 4 160 14 120 20 C62 28 24 42 26 60 C28 84 104 102 196 101 C290 100 364 84 365 59 C366 40 326 27 270 20 C232 15 214 4 212 -8 Z" fill={`url(#${id}p)`} opacity={0.92} />
      {soft(p) ? (
        <>
          <Path d="M150 22 C100 30 60 44 62 58 C64 76 130 88 196 87" stroke={p.glow} strokeWidth={2} opacity={0.28 * (1 - p.lamp)} fill="none" strokeLinecap="round" />
          <Path d={TUFTS.map(([x, y, k]) => tuft(x, y, k)).join('')} stroke={mix(p.meadowDeep, p.leafDeep, 0.45)} strokeWidth={2} strokeLinecap="round" fill="none" />
          {FLOWERS.map(([x, y, c]) => (
            <G key={`${x}-${y}`}><Path d={`M${x} ${y + 9} V${y}`} stroke={p.leafDeep} strokeWidth={1.6} /><Circle cx={x} cy={y} r={3.6} fill={c ? p.flower : p.wallLight} /><Circle cx={x} cy={y} r={1.4} fill={p.marigold} /></G>
          ))}
        </>
      ) : null}
    </>
  );
}

const SHADE: readonly (readonly [number, number, number, number])[] = [
  [20, 32, 46, 9], [58, 40, 24, 6], [4, 66, 40, 11], [42, 74, 20, 5], [84, 30, 14, 3.5], [30, 96, 30, 6], [368, 34, 42, 9], [330, 42, 22, 5], [386, 70, 40, 11], [348, 78, 18, 4.5], [360, 98, 28, 5], [308, 31, 12, 3], [-60, 50, 60, 12], [450, 56, 60, 12],
];
function dapples(p: Palette) {
  if (!soft(p)) return null;
  return <>{SHADE.map(([x, y, rx, ry]) => <Ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} fill={mix(p.leafDeep, p.shadow, 0.25)} opacity={0.12 * (1 - p.lamp * 0.6)} />)}</>;
}

/* ---------------- the wall ---------------- */

type Stone = { d: string; tone: number };
function course(x0: number, x1: number, y: number, h: number, seed: number): Stone[] {
  const out: Stone[] = [];
  let x = x0;
  let i = seed;
  while (x < x1 - 6) {
    const w = Math.min(x1 - x, 21 + ((i * 11) % 17));
    const r = 5;
    out.push({ d: `M${x + r} ${y + (i % 3 ? 0 : 1)} H${x + w - r - 1} q${r} 0 ${r} ${r} V${y + h - r} q0 ${r - 1} ${-r} ${r - 1} H${x + r} q${-r} 0 ${-r} ${-r} V${y + r} q0 ${-r} ${r} ${-r} Z`, tone: (i * 7) % 4 });
    x += w + 1.4;
    i += 1;
  }
  return out;
}
const LEFT = { low: course(-260, 116, -14, 17, 1), high: course(-256, 111, -30, 15.4, 4), cap: course(-260, 116, -40, 9.6, 9) };
const RIGHT = { low: course(274, 650, -14, 17, 3), high: course(279, 646, -30, 15.4, 2), cap: course(274, 650, -40, 9.6, 6) };

function stones(p: Palette, side: typeof LEFT, x: number) {
  const tones = [p.stone, mix(p.stone, p.stoneShade, 0.28), mix(p.stone, p.path, 0.45), mix(p.stone, p.stoneShade, 0.5)];
  const e = p.look === 'clear' ? edge(p, 1.4) : { stroke: mix(p.stoneShade, p.shadow, 0.35), strokeWidth: 0.9 };
  return (
    <>
      <Path d={`M${x} -34 h372 V2 h-372 Z`} fill={mix(p.stoneShade, p.shadow, 0.35)} />
      {[...side.low, ...side.high, ...side.cap].map((s, i) => <Path key={i} d={s.d} fill={tones[s.tone]} {...e} />)}
      <Path d={`M${x + 3} -39 h366`} stroke={p.wallLight} strokeWidth={2} strokeLinecap="round" opacity={0.45} strokeDasharray="18 9" />
      {soft(p) ? [22, 74, 128, 190, 236, 288, 344].map((at, i) => <Path key={at} d={`M${x + at} 4 q-8 -10 -3 -16 q3 4 4 10 q2 -9 8 -12 q2 8 -4 18 Z`} fill={i % 2 ? p.leaf : p.leafDeep} />) : null}
    </>
  );
}

function lantern(p: Palette, id: string) {
  const on = p.lamp;
  return (
    <>
      <Defs><RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={296} cy={-58} r={78}><Stop offset={0} stopColor={p.marigold} stopOpacity={0.75 * on} /><Stop offset={0.4} stopColor={p.marigold} stopOpacity={0.26 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      {on > 0.02 ? <Circle cx={296} cy={-58} r={78} fill={`url(#${id}g)`} /> : null}
      <Path d="M290 -74 a6 7 0 0 1 12 0" stroke={p.trim} strokeWidth={2} fill="none" />
      <Path d="M287 -73 h18 l2 5 h-22 Z M286 -43 h20 v4 h-20 Z" fill={p.trim} />
      <Path d="M288 -68 h16 l1.5 25 h-19 Z" fill={mix(p.lakeShine, p.sun, on)} opacity={0.85} {...edge(p, 1.4)} />
      <Path d="M296 -47 c-5 -1 -5 -7 0 -13 c5 6 5 12 0 13 Z" fill={mix(p.coral, p.marigold, 0.5)} opacity={0.35 + 0.65 * on} />
    </>
  );
}

/* ---------------- trees and lights ---------------- */

function trunk(p: Palette, id: string) {
  return (
    <>
      <Defs><LinearGradient id={`${id}t`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={p.woodShade} /><Stop offset={1} stopColor={mix(p.wood, p.woodShade, 0.2)} /></LinearGradient></Defs>
      <Path d="M-28 18 C-14 8 -10 -40 -10 -96 C-10 -150 -20 -210 -40 -262 L-26 -268 C-12 -240 -4 -214 0 -190 C6 -214 18 -244 34 -262 L42 -254 C26 -226 16 -190 14 -150 C12 -100 14 -40 18 -10 C22 6 30 12 38 17 C22 14 14 14 8 18 C-4 12 -16 14 -28 18 Z" fill={`url(#${id}t)`} {...edge(p)} />
      <Path d="M13 -190 C22 -196 30 -199 38 -198" stroke={mix(p.wood, p.woodShade, 0.3)} strokeWidth={5} strokeLinecap="round" />
      {soft(p) ? <Path d="M-2 -40 C-4 -80 -2 -120 -4 -150 M7 -20 C4 -60 7 -96 6 -130" stroke={p.woodShade} strokeWidth={2} opacity={0.55} fill="none" strokeLinecap="round" /> : null}
    </>
  );
}

function crown(p: Palette) {
  const e = edge(p);
  const lit = mix(p.leaf, p.treeLight, 0.35);
  return (
    <>
      <Path d="M-150 -236 C-168 -270 -140 -306 -108 -302 C-98 -334 -52 -346 -26 -326 C2 -342 42 -330 46 -302 C70 -294 78 -264 60 -248 C58 -228 34 -220 18 -230 C4 -212 -30 -210 -42 -226 C-62 -206 -96 -208 -106 -224 C-124 -214 -144 -220 -150 -236 Z" fill={mix(p.leafDeep, p.tree, 0.35)} {...e} />
      <Path d="M-132 -258 C-138 -284 -112 -302 -90 -294 C-76 -324 -38 -328 -20 -312 C4 -326 34 -314 34 -292 C50 -284 50 -264 36 -258 C20 -244 -4 -250 -14 -258 C-34 -240 -62 -244 -72 -256 C-92 -240 -124 -242 -132 -258 Z" fill={lit} />
      {soft(p) ? <Path d="M-108 -278 C-100 -290 -86 -290 -78 -284 M-50 -304 C-40 -314 -26 -312 -20 -304 M2 -298 C10 -306 22 -302 24 -294 M-60 -268 C-50 -276 -40 -274 -34 -268 M10 -272 C18 -278 28 -276 30 -270" stroke={mix(p.leaf, p.sun, 0.55)} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.75} /> : null}
      {soft(p) ? <Path d="M-126 -230 q8 8 18 2 M-40 -222 q10 8 22 -4 M44 -240 q8 2 12 -8" stroke={p.leaf} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} /> : null}
    </>
  );
}

const cable = (t: number) => ({ x: 34 + 322 * t, y: -252 + 44 * 4 * t * (1 - t) });
const BULBS = Array.from({ length: 11 }, (_, i) => cable((i + 0.5) / 11));
function lights(p: Palette, id: string) {
  const on = p.lamp;
  const tones = [p.marigold, p.coral, p.teal];
  return (
    <>
      <Defs><RadialGradient id={`${id}g`}><Stop offset={0} stopColor={p.sun} stopOpacity={0.85 * on} /><Stop offset={0.35} stopColor={p.marigold} stopOpacity={0.4 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      <Path d="M34 -252 Q195 -164 356 -252" stroke={mix(p.woodShade, p.shadow, 0.4)} strokeWidth={1.8} fill="none" />
      {on > 0.02 ? BULBS.map((b) => <Circle key={b.x} cx={b.x} cy={b.y + 9} r={25} fill={`url(#${id}g)`} />) : null}
      {BULBS.map((b, i) => (
        <G key={b.x}>
          <Path d={`M${b.x - 2.6} ${b.y} h5.2 v4 h-5.2 Z`} fill={mix(p.woodShade, p.shadow, 0.4)} />
          <Path d={`M${b.x - 2.4} ${b.y + 3.6} C${b.x - 7} ${b.y + 9} ${b.x - 4.6} ${b.y + 15} ${b.x} ${b.y + 15} C${b.x + 4.6} ${b.y + 15} ${b.x + 7} ${b.y + 9} ${b.x + 2.4} ${b.y + 3.6} Z`} fill={mix(tones[i % 3], p.sun, 0.18 + 0.66 * on)} {...edge(p, 1.2)} />
        </G>
      ))}
    </>
  );
}

const flip = (draw: (p: Palette, id: string) => ReactNode) => (p: Palette, id: string) => <G transform="translate(388 0) scale(-1 1)">{draw(p, id)}</G>;
const rightTrunk = flip(trunk);
const rightCrown = flip(crown);

export function OutsideRoom() {
  return (
    <>
      <Flat box={{ x: WORLD.x, y: 498, w: WORLD.w, h: WORLD.down - 498 }} way={{ at: [0, 0.45], y: 500 }} color={(p) => p.meadow} />
      <Piece box={{ x: WORLD.x, y: -44, w: 374, h: 50 }} way={{ at: [0.2, 0.62], x: -300, y: 16, turn: -3, ease: 'back' }}>{(p) => stones(p, LEFT, WORLD.x)}</Piece>
      <Piece box={{ x: 276, y: -44, w: 374, h: 50 }} way={{ at: [0.28, 0.7], x: 300, y: 16, turn: 3, ease: 'back' }}>{(p) => stones(p, RIGHT, 276)}</Piece>
      <Piece box={{ x: WORLD.x, y: -24, w: WORLD.w, h: 524 }} way={{ at: [0, 0.45], y: 500 }}>{ground}</Piece>
      <Piece box={{ x: -130, y: 14, w: 650, h: 96 }} way={{ at: [0.55, 0.9], fade: true, sx: 1.2 }} sway={{ sx: 0.02, turn: 0.25, phase: 0.2, waves: 3 }}>{dapples}</Piece>
      <Piece box={{ x: -44, y: -272, w: 90, h: 294 }} way={{ at: [0.12, 0.58], sy: 0, sx: 0.5, turn: -14, origin: [0.45, 1], ease: 'back' }}>{trunk}</Piece>
      <Piece box={{ x: 342, y: -272, w: 90, h: 294 }} way={{ at: [0.2, 0.66], sy: 0, sx: 0.5, turn: 14, origin: [0.55, 1], ease: 'back' }}>{rightTrunk}</Piece>
      <Piece box={{ x: 8, y: -262, w: 374, h: 90 }} way={{ at: [0.62, 1], sx: 0, sy: 2.4, origin: [0, 0], ease: 'back' }} sway={{ turn: 0.35, sy: 0.05, phase: 0.3 }}>{lights}</Piece>
      <Piece box={{ x: -160, y: -346, w: 236, h: 142 }} way={{ at: [0.34, 0.8], sx: 0, sy: 0, turn: -20, origin: [0.6, 0.9], ease: 'back' }} sway={{ turn: 1.1, sx: 0.012, phase: 0.15 }}>{crown}</Piece>
      <Piece box={{ x: 312, y: -346, w: 236, h: 142 }} way={{ at: [0.42, 0.88], sx: 0, sy: 0, turn: 20, origin: [0.4, 0.9], ease: 'back' }} sway={{ turn: 1.1, sx: 0.012, phase: 0.55 }}>{rightCrown}</Piece>
      <Piece box={{ x: 216, y: -138, w: 160, h: 102 }} way={{ at: [0.72, 0.98], y: -26, turn: 14, origin: [0.5, 1], ease: 'back', fade: true }}>{lantern}</Piece>
    </>
  );
}
