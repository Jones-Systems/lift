// Outside: nothing between you and the view. The ground swells up, a low stone wall stacks itself, two trees lean in
// from the sides and a string of lights is thrown across.
import type { ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge, Flat, Piece, soft, WORLD } from './roomsKit';
import { cable } from './roomsLanterns';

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

/** The crown hangs low on the outer side, so it still reads as a tree when the words cover the top of the view. */
const CROWN = 'M-196 -186 C-216 -222 -194 -264 -156 -268 C-152 -310 -98 -334 -56 -317 C-20 -342 36 -333 46 -304 C76 -298 86 -266 66 -249 C60 -228 36 -219 18 -231 C10 -214 -8 -206 -20 -210 C-10 -186 -28 -158 -52 -160 C-52 -128 -92 -108 -120 -124 C-148 -104 -190 -120 -188 -150 C-204 -156 -208 -176 -196 -186 Z';
function crown(p: Palette) {
  const e = edge(p);
  const shade = mix(p.leafDeep, p.tree, 0.35);
  const lit = mix(p.leaf, p.treeLight, 0.35);
  return (
    <>
      <Path d={CROWN} fill={shade} {...e} />
      <Path d="M-184 -196 C-200 -226 -178 -254 -148 -254 C-142 -294 -90 -314 -52 -300 C-22 -322 28 -314 34 -290 C54 -282 54 -262 38 -257 C22 -243 -4 -249 -14 -257 C-32 -238 -62 -240 -74 -252 C-84 -226 -118 -222 -134 -236 C-140 -204 -168 -188 -184 -196 Z" fill={lit} />
      <Path d="M-170 -150 C-172 -176 -140 -186 -124 -170 C-112 -190 -76 -190 -70 -168 C-58 -170 -50 -162 -56 -154 C-66 -138 -90 -136 -100 -146 C-118 -128 -160 -128 -170 -150 Z" fill={mix(shade, lit, 0.62)} />
      {soft(p) ? <Path d="M-124 -272 C-114 -284 -100 -284 -92 -278 M-58 -291 C-48 -301 -32 -299 -26 -292 M0 -294 C8 -302 20 -298 22 -290 M-160 -226 C-152 -236 -140 -236 -134 -230 M-70 -266 C-60 -274 -48 -272 -42 -266 M10 -270 C18 -276 28 -274 30 -268 M-146 -164 C-138 -172 -128 -170 -122 -164 M-98 -168 C-90 -176 -78 -174 -74 -168" stroke={mix(p.leaf, p.sun, 0.5)} strokeWidth={3.4} strokeLinecap="round" fill="none" opacity={0.62} /> : null}
      {soft(p) ? <Path d="M-176 -134 q12 8 24 -2 M-128 -138 q12 8 26 -3 M-52 -222 q10 8 22 -4 M46 -240 q8 2 12 -8" stroke={p.leaf} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.6} /> : null}
    </>
  );
}

/** Thick planting behind the wall on both sides: it closes the view gently where the land runs out. */
function copse(p: Palette) {
  const back = mix(p.tree, p.hillNear, 0.35);
  const front = mix(p.leafDeep, p.tree, 0.55);
  return (
    <>
      <Path d="M-262 0 V-214 C-248 -232 -218 -230 -210 -208 C-190 -222 -160 -212 -158 -188 C-138 -194 -118 -180 -122 -160 C-104 -160 -92 -144 -100 -128 C-88 -118 -90 -98 -100 -92 V0 Z" fill={back} {...edge(p)} />
      <Path d="M-262 0 V-132 C-246 -150 -216 -148 -208 -126 C-190 -142 -158 -134 -154 -110 C-136 -120 -108 -108 -108 -86 C-88 -90 -68 -76 -72 -58 C-58 -52 -56 -34 -64 -28 V0 Z" fill={front} {...edge(p)} />
      {soft(p) ? <Path d="M-250 -122 C-242 -130 -232 -130 -226 -124 M-196 -116 C-188 -124 -176 -122 -170 -116 M-146 -92 C-138 -100 -126 -98 -122 -90 M-104 -70 C-98 -76 -88 -74 -84 -68 M-232 -86 C-224 -92 -214 -90 -210 -84 M-172 -72 C-164 -80 -152 -78 -148 -70" stroke={mix(p.leaf, front, 0.25)} strokeWidth={3.4} strokeLinecap="round" fill="none" opacity={0.7} /> : null}
    </>
  );
}

/** Between the bulbs there is always a free place on the string for a lantern. */
const BULBS = Array.from({ length: 10 }, (_, i) => cable((i + 0.5) / 10));
function lights(p: Palette, id: string) {
  const on = p.lamp;
  const tones = [p.marigold, p.coral, p.teal];
  return (
    <>
      <Defs><RadialGradient id={`${id}g`}><Stop offset={0} stopColor={p.sun} stopOpacity={0.85 * on} /><Stop offset={0.35} stopColor={p.marigold} stopOpacity={0.4 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      <Path d="M36 -260 Q194 -212 352 -260" stroke={mix(p.woodShade, p.shadow, 0.4)} strokeWidth={1.8} fill="none" />
      {on > 0.02 ? BULBS.map((b) => <Circle key={b.x} cx={b.x} cy={b.y + 9} r={20} fill={`url(#${id}g)`} />) : null}
      {BULBS.map((b, i) => (
        <G key={b.x} transform={`translate(${b.x} ${b.y}) scale(0.72) translate(${-b.x} ${-b.y})`}>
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
