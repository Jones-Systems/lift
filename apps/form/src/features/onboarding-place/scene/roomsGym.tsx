// At a gym: a bright hall with tall arched windows. The windows rise, the beam lowers with its lamps, the floor rolls
// out, and the wall bars and mirror slide into place.
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { edge, Flat, onFloor, Piece, soft, WORLD, type Way } from './roomsKit';

type Arch = { x: number; r: number; spring: number };
const ARCHES: readonly Arch[] = [{ x: 105, r: 39, spring: -250 }, { x: 195, r: 43, spring: -264 }, { x: 285, r: 39, spring: -250 }];
const SILL = -62;
const arch = (a: Arch, grow = 0) => `M${a.x - a.r - grow} ${SILL} V${a.spring} A${a.r + grow} ${a.r + grow} 0 0 1 ${a.x + a.r + grow} ${a.spring} V${SILL} Z`;
const steel = (p: Palette) => mix(p.metalShade, p.teal, 0.62);
const dado = (p: Palette) => mix(p.gymWall, p.teal, 0.36);

function wall(p: Palette, id: string) {
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}w`} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={170} gradientTransform="translate(195 -176) scale(1.6 1)">
          <Stop offset={0.55} stopColor={mix(p.gymWall, p.wallLight, 0.75 - 0.55 * p.lamp)} /><Stop offset={1} stopColor={p.gymWall} />
        </RadialGradient>
      </Defs>
      <Path fillRule="evenodd" d={`M-260 -346 H650 V2 H-260 Z ${ARCHES.map((a) => arch(a)).join(' ')}`} fill={soft(p) ? `url(#${id}w)` : p.gymWall} />
      <Rect x={WORLD.x} y={-58} width={WORLD.w} height={60} fill={dado(p)} />
      <Rect x={WORLD.x} y={-62} width={WORLD.w} height={6} fill={p.coral} />
      <Rect x={WORLD.x} y={-9} width={WORLD.w} height={11} fill={mix(dado(p), p.shadow, 0.3)} />
      {ARCHES.map((a) => (
        <G key={a.x}>
          <Path d={arch(a, -3)} fill="none" stroke={mix(p.gymLine, p.shadow, 0.18)} strokeWidth={7} />
          <Path d={arch(a, 0.5)} fill="none" stroke={steel(p)} strokeWidth={5} strokeLinejoin="round" />
          <Path d={`M${a.x} ${a.spring - a.r} V${SILL} M${a.x - a.r} ${a.spring} H${a.x + a.r} M${a.x - a.r} -150 H${a.x + a.r} M${a.x} ${a.spring} L${a.x - a.r * 0.7} ${a.spring - a.r * 0.7} M${a.x} ${a.spring} L${a.x + a.r * 0.7} ${a.spring - a.r * 0.7}`} stroke={steel(p)} strokeWidth={p.look === 'clear' ? 3 : 2.2} fill="none" />
          <Path d={`M${a.x - a.r - 6} ${SILL - 3} H${a.x + a.r + 6} v6 H${a.x - a.r - 6} Z`} fill={mix(p.gymWall, p.wallLight, 0.8)} {...edge(p, 1.4)} />
        </G>
      ))}
    </>
  );
}

/** The two lamps in view hang on their own, so a draught can move them. The middle of the beam is left for lanterns. */
const HANGING = [60, 326] as const;
const FAR = [-130, -40, 430, 520] as const;
function lamp(p: Palette, id: string, x: number) {
  const on = p.lamp;
  return (
    <>
      <Defs><RadialGradient id={`${id}g`}><Stop offset={0} stopColor={p.marigold} stopOpacity={0.7 * on} /><Stop offset={0.4} stopColor={p.marigold} stopOpacity={0.26 * on} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      {on > 0.02 ? <Circle cx={x} cy={-300} r={62} fill={`url(#${id}g)`} /> : null}
      <Path d={`M${x} -325 v9`} stroke={p.metalShade} strokeWidth={2} />
      <Path d={`M${x - 13} -303 C${x - 12} -313 ${x - 6} -318 ${x} -318 C${x + 6} -318 ${x + 12} -313 ${x + 13} -303 Z`} fill={p.teal} {...edge(p, 1.4)} />
      <Ellipse cx={x} cy={-303} rx={8} ry={3} fill={mix(p.wallLight, p.sun, on)} />
    </>
  );
}

function beam(p: Palette, id: string) {
  const bar = mix(p.gymWall, p.metalShade, 0.3);
  const web = Array.from({ length: 23 }, (_, i) => `M${-260 + i * 40} -326 l20 -16 l20 16`).join('');
  return (
    <>
      <Path d={web} stroke={bar} strokeWidth={2.4} fill="none" strokeLinejoin="round" opacity={0.75} />
      <Path d="M-260 -344 H650 M-260 -325 H650" stroke={bar} strokeWidth={4} />
      {FAR.map((x) => <G key={x}>{lamp(p, `${id}${Math.abs(x)}`, x)}</G>)}
    </>
  );
}

const SEAMS = Array.from({ length: 15 }, (_, i) => 195 + (i - 7) * 74);
function floor(p: Palette, id: string) {
  const at = (x: number, y: number) => `${onFloor(x, y).toFixed(1)} ${y}`;
  const day = Math.max(0, 1 - p.lamp * 2.4);
  return (
    <>
      <Defs>
        <LinearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={115}><Stop offset={0} stopColor={mix(p.gymFloor, p.gymLine, 0.6)} /><Stop offset={0.35} stopColor={mix(p.gymFloor, p.gymLine, 0.18)} /><Stop offset={1} stopColor={p.gymFloor} /></LinearGradient>
        <LinearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={150}><Stop offset={0} stopColor={p.gymLine} stopOpacity={0.8} /><Stop offset={1} stopColor={p.gymLine} stopOpacity={0.3} /></LinearGradient>
        <LinearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1={0} y1={2} x2={0} y2={120}><Stop offset={0} stopColor={p.sun} stopOpacity={0.75 * day} /><Stop offset={1} stopColor={p.sun} stopOpacity={0} /></LinearGradient>
      </Defs>
      <Rect x={WORLD.x} y={0} width={WORLD.w} height={500} fill={`url(#${id}f)`} />
      <Path d={`${SEAMS.map((x) => `M${at(x, 0)} L${at(x, 500)}`).join('')}M-260 34 H650 M-260 92 H650 M-260 190 H650 M-260 340 H650`} stroke={`url(#${id}l)`} strokeWidth={1.4} fill="none" />
      {/* daylight lying on the floor under each window */}
      {soft(p) && day > 0.02 ? <Path d={ARCHES.map((a) => `M${at(a.x - a.r, 3)} L${at(a.x + a.r, 3)} L${at(a.x + a.r * 0.9, 118)} L${at(a.x - a.r * 0.9, 118)} Z`).join('')} fill={`url(#${id}s)`} /> : null}
      <Ellipse cx={195} cy={57} rx={164} ry={41} fill={mix(p.gymFloor, p.teal, 0.24)} opacity={0.8} />
      <Ellipse cx={195} cy={57} rx={164} ry={41} fill="none" stroke={mix(p.gymFloor, p.wallLight, 0.9)} strokeWidth={5} />
      <Path d="M31 57 C31 34 104 16 195 16" stroke={p.coral} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M359 57 C359 80 286 98 195 98" stroke={p.marigold} strokeWidth={5} fill="none" strokeLinecap="round" />
    </>
  );
}

function bars(p: Palette) {
  const e = edge(p, 1.4);
  return (
    <>
      <Path d="M6 -288 h7 V-2 h-7 Z M47 -288 h7 V-2 h-7 Z" fill={p.woodShade} {...e} />
      {Array.from({ length: 12 }, (_, i) => <Rect key={i} x={4} y={-280 + i * 23} width={52} height={5.4} rx={2.7} fill={i % 2 ? p.wood : mix(p.wood, p.wallLight, 0.25)} {...e} />)}
    </>
  );
}

function mirror(p: Palette, id: string) {
  return (
    <>
      <Defs><LinearGradient id={`${id}m`} x1={0} y1={0} x2={1} y2={1}><Stop offset={0} stopColor={mix(p.lake, p.wallLight, 0.55)} /><Stop offset={0.55} stopColor={mix(p.lake, p.gymWall, 0.6)} /><Stop offset={1} stopColor={mix(p.gymFloor, p.lake, 0.4)} /></LinearGradient></Defs>
      <Rect x={336} y={-270} width={120} height={256} rx={9} fill={mix(p.wood, p.wallLight, 0.2)} {...edge(p)} />
      <Rect x={341} y={-265} width={110} height={246} rx={5} fill={`url(#${id}m)`} />
      {soft(p) ? <Path d="M341 -170 L415 -265 H436 L341 -142 Z M341 -124 L451 -264 V-252 L341 -112 Z" fill={p.lakeShine} opacity={0.3} /> : null}
    </>
  );
}

function ballRack(p: Palette) {
  const tones = [p.coral, p.teal, p.marigold, p.leaf, p.clay];
  return (
    <>
      <Path d="M-118 -150 V6 M-22 -150 V6" stroke={p.metalShade} strokeWidth={6} strokeLinecap="round" />
      {[-106, -56, -6].map((y, r) => (
        <G key={y}>
          <Rect x={-122} y={y} width={104} height={6} rx={3} fill={p.metal} {...edge(p, 1.4)} />
          {/* the top shelf keeps room for a rolled mat */}
          {(r ? [0, 1, 2] : [0]).map((i) => {
            const size = 14 + ((i + r) % 2) * 2;
            const x = -102 + i * 32;
            return <G key={i}><Circle cx={x} cy={y - size} r={size} fill={tones[(i + r * 2) % 5]} {...edge(p, 1.4)} /><Path d={`M${x - size * 0.6} ${y - size * 1.4} a${size} ${size} 0 0 1 ${size * 0.7} ${-size * 0.4}`} stroke={p.wallLight} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.55} /></G>;
          })}
        </G>
      ))}
    </>
  );
}

function bigBall(p: Palette, id: string) {
  return (
    <>
      <Defs><RadialGradient id={`${id}b`} cx={0.35} cy={0.3} r={0.8}><Stop offset={0} stopColor={mix(p.coral, p.wallLight, 0.5)} /><Stop offset={0.6} stopColor={p.coral} /><Stop offset={1} stopColor={mix(p.coral, p.shadow, 0.3)} /></RadialGradient></Defs>
      <Circle cx={440} cy={-20} r={38} fill={`url(#${id}b)`} {...edge(p)} />
      <Path d="M404 -30 C420 -22 460 -22 476 -30 M403 -14 C420 -4 460 -4 477 -14" stroke={mix(p.coral, p.shadow, 0.22)} strokeWidth={2} fill="none" />
    </>
  );
}

const BEAM: Way = { at: [0.4, 0.92], y: -420, ease: 'drop' };

export function GymRoom() {
  return (
    <>
      <Flat box={{ x: WORLD.x, y: 498, w: WORLD.w, h: WORLD.down - 498 }} way={{ at: [0.1, 0.5], y: 340 }} color={(p) => p.gymFloor} />
      <Piece box={{ x: WORLD.x, y: -346, w: WORLD.w, h: 350 }} way={{ at: [0.04, 0.56], y: 420 }}>{wall}</Piece>
      <Piece box={{ x: WORLD.x, y: 0, w: WORLD.w, h: 500 }} way={{ at: [0.02, 0.5], sy: 0, origin: [0.5, 0] }}>{floor}</Piece>
      <Flat box={{ x: WORLD.x, y: WORLD.up, w: WORLD.w, h: -344 - WORLD.up }} way={{ at: [0.12, 0.6], y: -560 }} color={(p) => p.gymWall} />
      <Piece box={{ x: 332, y: -274, w: 128, h: 264 }} way={{ at: [0.42, 0.8], x: 170 }}>{mirror}</Piece>
      <Piece box={{ x: 0, y: -292, w: 60, h: 296 }} way={{ at: [0.46, 0.86], x: -90, ease: 'back' }}>{bars}</Piece>
      <Piece box={{ x: -126, y: -156, w: 112, h: 168 }} way={{ at: [0.5, 0.9], x: -140 }}>{ballRack}</Piece>
      <Piece box={{ x: 401, y: -59, w: 78, h: 78 }} way={{ at: [0.5, 1], x: 130, turn: 190 }}>{bigBall}</Piece>
      <Piece box={{ x: WORLD.x, y: -366, w: WORLD.w, h: 130 }} way={BEAM}>{beam}</Piece>
      {HANGING.map((x, i) => <Piece key={x} box={{ x: x - 62, y: -362, w: 124, h: 124 }} way={{ ...BEAM, origin: [0.5, 0.3] }} sway={{ turn: 0.8, phase: i * 0.8, gust: 8 }}>{(p, id) => lamp(p, id, x)}</Piece>)}
    </>
  );
}
