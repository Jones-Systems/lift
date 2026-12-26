// Outside: nothing between you and the view. The ground swells up, a low stone wall stacks itself, two trees lean in
// from the sides and a string of lights is thrown across.
import type { ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge, Flat, Piece, soft, WORLD } from './roomsKit';
import { hand, tuft } from './landscapeShapes';
import { cable } from './roomsLanterns';
import { foliage } from './roomsShapes';

const GROUND = 'M-260 -12 C-140 -22 -40 -6 40 -4 C100 -2 150 -8 195 -7 C250 -6 300 -1 350 -4 C430 -8 520 -20 650 -10 V500 H-260 Z';
const grass = (list: readonly (readonly [number, number, number])[], seed: number) => { const rand = hand(seed); return list.map(([x, y, h]) => tuft(x, y, h, 5, rand)).join(''); };
const GRASS = grass([[18, 40, 11], [36, 92, 13], [372, 46, 11], [350, 96, 14], [-30, 60, 13], [-90, 90, 16], [420, 74, 14], [480, 50, 12], [6, 128, 13], [384, 136, 13], [-150, 50, 12], [560, 66, 13], [-60, 34, 10], [452, 34, 10]], 5);
const FLOWERS: readonly (readonly [number, number])[] = [[30, 30], [12, 70], [372, 72], [384, 26], [-24, 34], [-62, 60], [446, 80], [366, 116]];

function ground(p: Palette, id: string) {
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
          <Path d={GRASS} fill={mix(p.meadowDeep, p.leafDeep, 0.4)} />
          <Path d={FLOWERS.map(([x, y]) => `M${x} ${y + 7} V${y}`).join('')} stroke={mix(p.meadowDeep, p.leafDeep, 0.5)} strokeWidth={1} />
          {FLOWERS.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={2} fill={mix(p.wallLight, p.meadow, 0.12)} />)}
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
const FOOT = [12, 30, 74, 88, 130, 168, 196, 236, 262, 300, 340, 362].map((x, i) => [x, 4, 9 + (i * 5) % 8] as const);
const LEFT = { low: course(-260, 116, -14, 17, 1), high: course(-256, 111, -30, 15.4, 4), cap: course(-260, 116, -40, 9.6, 9), foot: grass(FOOT, 8) };
const RIGHT = { low: course(274, 650, -14, 17, 3), high: course(279, 646, -30, 15.4, 2), cap: course(274, 650, -40, 9.6, 6), foot: grass(FOOT, 15) };

function stones(p: Palette, side: typeof LEFT, x: number) {
  const tones = [p.stone, mix(p.stone, p.stoneShade, 0.18), mix(p.stone, p.path, 0.2), mix(p.stone, p.stoneShade, 0.34)];
  const e = p.look === 'clear' ? edge(p, 1.4) : {};
  return (
    <>
      <Path d={`M${x} -34 h372 V2 h-372 Z`} fill={mix(p.stoneShade, p.shadow, 0.2)} />
      {[...side.low, ...side.high, ...side.cap].map((s, i) => <Path key={i} d={s.d} fill={tones[s.tone]} {...e} />)}
      <Path d={`M${x + 3} -39 h366`} stroke={p.wallLight} strokeWidth={2} strokeLinecap="round" opacity={0.28} />
      {soft(p) ? <Path d={side.foot} transform={`translate(${x} 0)`} fill={mix(p.leafDeep, p.meadowDeep, 0.3)} /> : null}
    </>
  );
}

function lantern(p: Palette, id: string) {
  const on = p.lamp;
  return (
    <>
      <Defs><RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={296} cy={-58} r={78}><Stop offset={0} stopColor={p.marigold} stopOpacity={0.75 * on} /><Stop offset={0.4} stopColor={p.marigold} stopOpacity={0.26 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      {on > 0.02 ? <Circle cx={296} cy={-58} r={78} fill={`url(#${id}g)`} /> : null}
      <Path d="M291 -73 a5 6.4 0 0 1 10 0" stroke={p.trim} strokeWidth={1.2} fill="none" />
      <Path d="M290 -72.6 h12 l1.8 3.6 h-15.6 Z M288.4 -41.6 h15.2 v2.6 h-15.2 Z" fill={p.trim} />
      <Path d="M289.8 -69 h12.4 v27.4 h-12.4 Z" fill={mix(p.lakeShine, p.sun, on)} opacity={0.7} {...edge(p, 1.2)} />
      <Path d="M289.8 -69 v27.4 M302.2 -69 v27.4" stroke={p.trim} strokeWidth={1.1} />
      <Path d="M294.2 -41.6 h3.6 v-8 h-3.6 Z" fill={p.wallLight} opacity={0.9} />
      <Path d="M296 -50 c-2.4 -0.6 -2.4 -3.4 0 -6.8 c2.4 3.4 2.4 6.2 0 6.8 Z" fill={mix(p.marigold, p.sun, 0.3)} opacity={on} />
    </>
  );
}

/* ---------------- trees and lights ---------------- */

function trunk(p: Palette, id: string) {
  const bark = mix(mix(p.wood, p.woodShade, 0.55), p.stoneShade, 0.28);
  return (
    <>
      <Defs><LinearGradient id={`${id}t`} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={mix(mix(p.woodShade, p.stoneShade, 0.2), p.shadow, 0.25)} /><Stop offset={1} stopColor={bark} /></LinearGradient></Defs>
      <Path d="M-20 18 C-10 8 -7 -40 -7 -96 C-7 -150 -14 -210 -34 -262 L-25 -266 C-12 -238 -3 -214 0 -192 C6 -216 18 -246 33 -264 L39 -259 C26 -230 13 -192 10 -150 C8 -100 9 -40 13 -8 C16 6 22 13 29 17 C16 14 10 14 5 18 C-3 13 -11 14 -20 18 Z" fill={`url(#${id}t)`} {...edge(p, 1.6)} />
      <Path d="M9 -184 C18 -191 28 -196 38 -197" stroke={bark} strokeWidth={3.2} strokeLinecap="round" fill="none" />
      {soft(p) ? <Path d="M-2 -30 C-4 -80 -1 -120 -3 -160 M4 -16 C2 -60 5 -100 4 -140" stroke={p.woodShade} strokeWidth={1.1} opacity={0.45} fill="none" strokeLinecap="round" /> : null}
    </>
  );
}

/** The crown hangs low on the outer side, so it still reads as a tree when the words cover the top of the view. */
const CROWN = foliage([[-150, -222, 42], [-104, -272, 46], [-46, -288, 42], [12, -290, 34], [46, -276, 26], [-6, -254, 28], [-66, -238, 40], [-126, -178, 38], [-166, -176, 30], [-74, -190, 30], [-100, -146, 26]], 21);
const HEDGE = foliage([[-238, -150, 44], [-194, -160, 42], [-150, -138, 38], [-114, -106, 32], [-92, -72, 24], [-220, -88, 46], [-168, -78, 42], [-120, -50, 34], [-250, -46, 40]], 34);
function crown(p: Palette) {
  const shade = mix(p.leafDeep, p.tree, 0.4);
  return (
    <>
      {p.look === 'clear' ? <Path d={CROWN.body} {...edge(p, 2.8)} /> : null}
      <Path d={CROWN.body} fill={shade} />
      <Path d={CROWN.lit} fill={mix(shade, p.leaf, 0.15)} />
      <Path d={CROWN.leaves} fill={mix(shade, p.treeLight, 0.42)} opacity={0.7} />
    </>
  );
}

/** Thick planting behind the wall on both sides: it closes the view gently where the land runs out. */
function copse(p: Palette) {
  const shade = mix(p.tree, p.hillNear, 0.3);
  return (
    <>
      <Path d={`${HEDGE.body}M-262 0 V-140 H-160 L-92 -70 V0 Z`} fill={shade} />
      <Path d={HEDGE.lit} fill={mix(shade, p.leafDeep, 0.4)} />
      <Path d={HEDGE.leaves} fill={mix(shade, p.leaf, 0.4)} opacity={0.75} />
    </>
  );
}

/** Between the bulbs there is always a free place on the string for a lantern. */
const BULBS = Array.from({ length: 10 }, (_, i) => cable((i + 0.5) / 10));
function lights(p: Palette, id: string) {
  const on = p.lamp;
  const cord = mix(p.woodShade, p.shadow, 0.45);
  return (
    <>
      <Defs><RadialGradient id={`${id}g`}><Stop offset={0} stopColor={p.sun} stopOpacity={0.7 * on} /><Stop offset={0.35} stopColor={p.marigold} stopOpacity={0.26 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      <Path d="M36 -260 Q194 -212 352 -260" stroke={cord} strokeWidth={1.1} fill="none" />
      {on > 0.02 ? BULBS.map((b) => <Circle key={b.x} cx={b.x} cy={b.y + 5} r={13} fill={`url(#${id}g)`} />) : null}
      <Path d={BULBS.map((b) => `M${b.x} ${b.y} v3`).join('')} stroke={cord} strokeWidth={1.8} />
      {BULBS.map((b) => <Circle key={b.x} cx={b.x} cy={b.y + 5.2} r={2.4} fill={mix(p.wallLight, p.sun, on)} stroke={mix(cord, p.wallLight, 0.55 - 0.3 * on)} strokeWidth={p.look === 'clear' ? 1 : 0.6} />)}
    </>
  );
}

const flip = (draw: (p: Palette, id: string) => ReactNode) => (p: Palette, id: string) => <G transform="translate(388 0) scale(-1 1)">{draw(p, id)}</G>;
const rightTrunk = flip(trunk);
const rightCrown = flip(crown);
const rightCopse = flip(copse);

export function OutsideRoom() {
  return (
    <>
      <Flat box={{ x: WORLD.x, y: 498, w: WORLD.w, h: WORLD.down - 498 }} way={{ at: [0, 0.45], y: 500 }} color={(p) => p.meadow} />
      <Piece box={{ x: -262, y: -234, w: 206, h: 236 }} way={{ at: [0.08, 0.5], x: -120, y: 60 }} sway={{ skew: 0.35, phase: 0, gust: 3 }}>{copse}</Piece>
      <Piece box={{ x: 444, y: -234, w: 206, h: 236 }} way={{ at: [0.14, 0.56], x: 120, y: 60 }} sway={{ skew: 0.35, phase: 1, gust: 3 }}>{rightCopse}</Piece>
      <Piece box={{ x: WORLD.x, y: -44, w: 374, h: 50 }} way={{ at: [0.2, 0.62], x: -300, y: 16, turn: -3, ease: 'back' }}>{(p) => stones(p, LEFT, WORLD.x)}</Piece>
      <Piece box={{ x: 276, y: -44, w: 374, h: 50 }} way={{ at: [0.28, 0.7], x: 300, y: 16, turn: 3, ease: 'back' }}>{(p) => stones(p, RIGHT, 276)}</Piece>
      <Piece box={{ x: WORLD.x, y: -24, w: WORLD.w, h: 524 }} way={{ at: [0, 0.45], y: 500 }}>{ground}</Piece>
      <Piece box={{ x: -130, y: 14, w: 650, h: 96 }} way={{ at: [0.55, 0.9], fade: true, sx: 1.2 }} sway={{ sx: 0.02, turn: 0.25, phase: 0.2, waves: 3 }}>{dapples}</Piece>
      <Piece box={{ x: -44, y: -272, w: 90, h: 294 }} way={{ at: [0.12, 0.58], sy: 0, sx: 0.6, turn: -4, origin: [0.45, 1] }}>{trunk}</Piece>
      <Piece box={{ x: 342, y: -272, w: 90, h: 294 }} way={{ at: [0.2, 0.66], sy: 0, sx: 0.6, turn: 4, origin: [0.55, 1] }}>{rightTrunk}</Piece>
      <Piece box={{ x: 14, y: -264, w: 360, h: 62 }} way={{ at: [0.6, 0.9], sx: 0, origin: [0, 0] }} sway={{ sy: 0.03, phase: 0.3, gust: 2 }}>{lights}</Piece>
      <Piece box={{ x: -212, y: -342, w: 296, h: 234 }} way={{ at: [0.34, 0.8], sx: 0.3, sy: 0.3, fade: true, origin: [0.72, 0.6] }} sway={{ turn: 0.8, sx: 0.01, phase: 0.1, gust: 3.4 }}>{crown}</Piece>
      <Piece box={{ x: 304, y: -342, w: 296, h: 234 }} way={{ at: [0.42, 0.88], sx: 0.3, sy: 0.3, fade: true, origin: [0.28, 0.6] }} sway={{ turn: 0.8, sx: 0.01, phase: 0.8, gust: 3.4 }}>{rightCrown}</Piece>
      <Piece box={{ x: 216, y: -138, w: 160, h: 102 }} way={{ at: [0.72, 0.98], y: -14, origin: [0.5, 1], fade: true }}>{lantern}</Piece>
    </>
  );
}
