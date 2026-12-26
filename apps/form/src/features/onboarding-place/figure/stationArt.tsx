// What the person sits on, presses against or fixes a band to. Everything belongs to the place: the chair and the
// bench are the ones in the room, and a wall is a wall end at home, a tree outside and a padded rack in the gym.
// Each is drawn from the floor (y = 0) up, round the point the person uses.
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { GEAR_ART } from '../scene/gearArt';
import { edge, soft } from '../scene/roomsKit';
import { ROOM_SCALE } from './figureTokens';
import type { GearArt } from './gearArt';

export type StationKind = 'chair' | 'bench' | 'step' | 'wall' | 'door' | 'tree' | 'rack' | 'column' | 'pouffe' | 'stump' | 'box';

const iron = (p: Palette) => mix(mix(p.metalShade, p.shadow, 0.45), p.metal, 0.75 * p.lamp);
const cream = (p: Palette) => mix(p.wallLight, p.wall, 0.3);
const band = (p: Palette) => mix(p.marigold, p.clay, 0.12);

/** A soft patch of shade where something stands. */
function Ground({ p, x = 0, r }: { p: Palette; x?: number; r: number }) {
  return <><Ellipse cx={x} cy={0.5} rx={r} ry={3.6} fill={p.shadow} opacity={0.13} /><Ellipse cx={x} cy={0.2} rx={r * 0.8} ry={2} fill={p.shadow} opacity={0.14} /></>;
}

/* ---------------- the room's own chair and bench ---------------- */

/** The coral chair from the room, turned to face right: same seat, legs, rail and slats, with its back to the left. */
const chair = (flip: boolean): GearArt => ({
  box: [-33, -94, 66, 99],
  draw: (p) => {
    const e = edge(p, 1.6);
    const back = mix(p.wood, p.woodShade, 0.55);
    return <>
      <Ground p={p} r={29} />
      <G transform={`scale(${flip ? -ROOM_SCALE : ROOM_SCALE} ${ROOM_SCALE})`}>
        <Path d="M-9 -46 L-11 -8 M22 -46 L24 -8" stroke={back} strokeWidth={4.6} strokeLinecap="round" />
        <Path d="M-12 -52 L-17 -92" stroke={p.wood} strokeWidth={5} strokeLinecap="round" />
        <Path d="M-23.6 -78 L-20.4 -49 M-18.6 -82 L-16 -52" stroke={back} strokeWidth={3.2} strokeLinecap="round" />
        <Path d="M-22.5 -44 L-28.6 -86" stroke={p.wood} strokeWidth={5} strokeLinecap="round" />
        <Path d="M-32.4 -86 C-29 -93 -21.6 -98.4 -14.6 -99.4 L-12.4 -85.6 C-18.8 -84.6 -25.4 -80 -29.4 -72.8 Z" fill={p.wood} {...e} />
        <Path d="M-22 -40 V-1 M14 -40 V-1" stroke={p.wood} strokeWidth={5.4} strokeLinecap="round" />
        <Path d="M-21 -20 H13" stroke={back} strokeWidth={3} />
        <Path d="M-25 -43 L-12 -53 H24 a3 3 0 0 1 2.5 4 L18 -38 a4 4 0 0 1 -3 2 H-23 a3.5 3.5 0 0 1 -2 -7 Z" fill={p.wood} {...e} />
        <Path d="M-23 -46 L-11 -56 C2 -59 16 -58 24 -55 C27 -53 26 -51 24 -49 L16 -43 C4 -40 -12 -40 -22 -42 C-25 -43 -25 -45 -23 -46 Z" fill={p.coral} {...e} />
        <Path d="M-14 -50 C-6 -54 6 -55 16 -54" stroke={mix(p.coral, p.wallLight, 0.4)} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </G>
    </>;
  },
});

const room = GEAR_ART.bench;
const bench: GearArt = {
  box: [room.box.x * ROOM_SCALE, room.box.y * ROOM_SCALE, room.box.w * ROOM_SCALE, room.box.h * ROOM_SCALE + 3],
  draw: (p, id) => <><Ground p={p} r={54} /><G transform={`scale(${ROOM_SCALE})`}>{room.draw(p, id)}</G></>,
};

const step = (up: number): GearArt => ({
  box: [-36, -up - 3, 74, up + 8],
  draw: (p) => <>
    <Ground p={p} r={35} />
    <Path fill={mix(p.wood, p.woodShade, 0.45)} d={`M-26 ${4 - up} L27 ${4 - up} L30 0 L20 0 Q18 -10 0 -10 Q-18 -10 -20 0 L-30 0 Z`} {...edge(p, 1.3)} />
    <Rect x={-32} y={-up} width={65} height={7} rx={3.5} fill={p.wood} {...edge(p, 1.3)} />
    <Path stroke={p.sun} strokeWidth={1.4} strokeLinecap="round" opacity={0.4} d={`M-26 ${2 - up} L26 ${2 - up}`} />
  </>,
});

/* ---------------- something to press against ---------------- */

/** Home: the end of an inner wall, plastered above and panelled below like the rest of the room, with a peg rail. */
const wall: GearArt = {
  box: [-6, -236, 88, 242],
  draw: (p, id) => {
    const plaster = mix(p.wall, p.wallShade, 0.55);
    const paint = mix(p.wall, p.teal, 0.34);
    const rail = mix(p.wood, p.wallLight, 0.1);
    const e = edge(p, 1.4);
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={1} y2={0}>
        <Stop offset={0} stopColor={mix(plaster, p.wallLight, 0.75)} /><Stop offset={0.1} stopColor={mix(plaster, p.wallLight, 0.2)} /><Stop offset={1} stopColor={mix(plaster, p.wallShade, 0.4)} />
      </LinearGradient></Defs>
      <Ground p={p} x={37} r={42} />
      <Path d="M62 0 V-226 L74 -222 V-3 Z" fill={mix(p.wallShade, p.woodShade, 0.28)} {...e} />
      <Rect x={0} y={-226} width={62} height={226} fill={`url(#${id})`} {...e} />
      <Path d="M62 -60 L74 -58 V-3 L62 0 Z" fill={mix(paint, p.shadow, 0.24)} />
      <Rect x={0} y={-60} width={62} height={60} fill={paint} />
      <Path d="M8 -48 H28 a4 4 0 0 1 4 4 V-24 H4 V-44 a4 4 0 0 1 4 -4 Z M40 -48 H56 V-24 H36 V-44 a4 4 0 0 1 4 -4 Z" stroke={mix(paint, p.inkSoft, 0.16)} strokeWidth={1.3} fill="none" />
      <Path d="M-1.6 -58 V-61.6 H63 L75 -59.6 V-56.4 L63 -58 Z" fill={cream(p)} {...e} />
      <Path d="M-3 -224 V-229 Q-3 -232 0 -232 H63 L77 -228 V-222 H63 V-224 Z" fill={rail} {...e} />
      <Path d="M-2 0 V-12 Q-2 -14 0 -14 H63 L75 -11.8 V-2.6 L63 0 Z" fill={cream(p)} {...e} />
      <Path d="M-2 -11 H63" stroke={mix(p.wallShade, p.shadow, 0.1)} strokeWidth={1.1} />
      {/* a peg rail with a canvas bag on it */}
      <Rect x={13} y={-180} width={40} height={6} rx={3} fill={rail} {...e} />
      <Path d="M31 -146 C32 -160 35 -170 38 -174 C41 -170 44 -160 45 -146" stroke={mix(p.coral, p.woodShade, 0.25)} strokeWidth={2} fill="none" />
      <Path d="M26 -147 H50 L51.6 -120 Q51.6 -115 47 -115 H29 Q24.4 -115 24.4 -120 Z" fill={mix(p.wallLight, p.marigold, 0.34)} {...e} />
      <Path d="M25 -131 H51 V-125 H24.7 Z" fill={p.coral} /><Path d="M26 -146.4 H50" stroke={mix(p.marigold, p.woodShade, 0.4)} strokeWidth={1.4} />
      <Circle cx={22} cy={-176.6} r={2.6} fill={p.woodShade} /><Circle cx={38} cy={-176.6} r={2.6} fill={p.woodShade} />
    </>;
  },
};

/** Home: a door in its frame. The band is looped round the handle. */
const DOOR_HANDLE = 118;
const door: GearArt = {
  box: [-22, -238, 80, 244],
  draw: (p, id) => {
    const leaf = mix(p.teal, p.wall, 0.3 - 0.2 * p.lamp);
    const low = mix(leaf, p.shadow, 0.2);
    const high = mix(leaf, p.wallLight, 0.32);
    const e = edge(p, 1.4);
    const panel = (y: number, h: number) => <><Rect x={0} y={y} width={32} height={h} rx={2} fill={mix(leaf, p.shadow, 0.08)} /><Path d={`M0 ${y + h} V${y} H32`} stroke={low} strokeWidth={1.4} fill="none" /><Path d={`M0 ${y + h} H32 V${y}`} stroke={high} strokeWidth={1.4} fill="none" /></>;
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={high} /><Stop offset={0.2} stopColor={leaf} /><Stop offset={1} stopColor={leaf} /></LinearGradient></Defs>
      <Ground p={p} x={17} r={38} />
      <Path d="M-17 0 V-229 Q-17 -233 -13 -233 H48 Q52 -233 52 -229 V0 Z" fill={cream(p)} {...e} />
      <Path d="M-13 0 V-229 H48 V0" stroke={mix(p.wallShade, p.shadow, 0.08)} strokeWidth={1.2} fill="none" />
      <Rect x={-9} y={-225} width={53} height={222} fill={`url(#${id})`} {...e} />
      {panel(-215, 74)}{panel(-96, 80)}
      <Path d="M-17 0 V-4 H52 V0 Z" fill={p.wood} {...e} />
      <Rect x={-4.6} y={-DOOR_HANDLE - 13} width={9.2} height={26} rx={4.6} fill={p.marigold} {...edge(p, 1.2)} />
      <Path d={`M0 ${-DOOR_HANDLE} H17`} stroke={mix(p.marigold, p.woodShade, 0.35)} strokeWidth={5.2} strokeLinecap="round" />
      <Path d={`M0 ${-DOOR_HANDLE - 1.2} H16`} stroke={mix(p.marigold, p.sun, 0.6)} strokeWidth={1.6} strokeLinecap="round" />
    </>;
  },
};
/** The band's own loop, where it goes round the handle, the trunk or the upright. */
const loop = (p: Palette, w: number, y: number) => (
  <><Rect x={-1} y={y - 5} width={w} height={10} rx={4} fill={mix(band(p), p.shadow, 0.18)} {...edge(p, 1.1)} /><Rect x={-1} y={y - 5} width={w} height={6} rx={3} fill={band(p)} /></>
);

/** Outside: a small, stout tree, its bark lit from the left like the two that frame the clearing. */
const tree = (tied: boolean): GearArt => ({
  box: [-46, -246, 128, 254],
  draw: (p, id) => {
    const e = edge(p, 1.6);
    const dark = mix(p.leafDeep, p.tree, 0.35);
    const lit = mix(p.leaf, p.treeLight, 0.35);
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={mix(p.wood, p.woodShade, 0.15)} /><Stop offset={0.45} stopColor={mix(p.wood, p.woodShade, 0.5)} /><Stop offset={1} stopColor={p.woodShade} /></LinearGradient></Defs>
      <Ground p={p} x={18} r={36} />
      <Path d="M-17 2 C-6 -3 0.4 -14 0.6 -34 L0 -132 C-1 -156 -8 -172 -19 -190 L-10 -196 C0 -184 6 -172 10 -160 C14 -178 16 -190 15 -206 L25 -206 C25 -190 25 -176 27 -164 C33 -176 42 -186 53 -194 L60 -187 C46 -172 38 -154 37 -132 L36 -36 C36.4 -16 43 -4 54 2 C44 0 37 -1 31 3 C24 -1 14 -1 8 4 C0 -1 -9 0 -17 2 Z" fill={`url(#${id})`} {...e} />
      {soft(p) ? <Path d="M7 -20 C5 -50 9 -74 6 -104 M15 -10 C18 -44 13 -70 17 -98 M14 -112 C16 -126 15 -138 18 -150 M27 -24 C25 -56 30 -84 26 -116 M7 -118 C6 -128 7 -136 5 -146" stroke={mix(p.woodShade, p.shadow, 0.3)} strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.55} /> : null}
      {soft(p) ? <Path d="M19 -78 C23 -84 29 -80 27 -74 C25 -69 19 -71 19 -78 Z" fill={mix(p.woodShade, p.shadow, 0.35)} opacity={0.6} /> : null}
      <Path d="M-38 -186 C-48 -202 -38 -220 -22 -220 C-18 -238 4 -245 18 -236 C32 -246 58 -238 60 -221 C76 -219 80 -200 69 -191 C64 -180 50 -178 42 -184 C32 -176 14 -176 6 -183 C-4 -174 -18 -176 -23 -182 C-29 -179 -35 -181 -38 -186 Z" fill={dark} {...e} />
      <Path d="M-30 -198 C-35 -210 -24 -217 -14 -214 C-10 -230 8 -237 20 -229 C32 -238 52 -231 52 -217 C64 -216 68 -203 60 -198 C50 -190 38 -192 32 -197 C22 -188 6 -189 0 -196 C-10 -188 -26 -189 -30 -198 Z" fill={lit} />
      {soft(p) ? <Path d="M-20 -206 C-16 -211 -10 -211 -6 -208 M2 -222 C7 -227 14 -226 17 -222 M30 -224 C35 -229 42 -227 44 -222 M8 -203 C13 -207 18 -206 21 -203 M42 -206 C46 -209 51 -208 53 -205" stroke={mix(p.leaf, p.sun, 0.55)} strokeWidth={2.6} strokeLinecap="round" fill="none" opacity={0.75} /> : null}
      {/* one low sprig, so the trunk is plainly alive */}
      <Path d="M36 -116 C42 -122 47 -124 53 -124" stroke={mix(p.wood, p.woodShade, 0.5)} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M47 -124 C46 -133 52 -138 58 -138 C59 -131 54 -125 47 -124 Z M52 -123 C57 -129 64 -129 68 -125 C64 -120 57 -119 52 -123 Z" fill={p.leaf} {...edge(p, 1.1)} />
      <Path d="M-15 3 q-5 -7 -3 -13 q4 3 5 9 q2 -8 7 -10 q1 7 -4 14 Z M47 3 q-6 -8 -2 -13 q3 3 4 8 q3 -7 8 -9 q1 8 -5 14 Z" fill={p.leafDeep} />
      {tied ? loop(p, 38.6, -128) : null}
    </>;
  },
});

/** The gym: a rack bolted to the floor, with a padded sleeve at hand height. */
const rack = (tied: boolean): GearArt => ({
  box: [-10, -238, 92, 244],
  draw: (p) => {
    const steel = iron(p);
    const lit = mix(steel, p.metal, 0.35);
    const e = edge(p, 1.4);
    const holes = (x: number) => Array.from({ length: 12 }, (_, i) => <Circle key={i} cx={x} cy={-26 - i * 16} r={1.5} fill={mix(steel, p.shadow, 0.5)} />);
    return <>
      <Ground p={p} x={34} r={44} />
      <Path d="M10 -26 L62 -26 M10 -206 L62 -206" stroke={mix(steel, p.shadow, 0.2)} strokeWidth={7} />
      <Rect x={56} y={-228} width={12} height={226} fill={mix(steel, p.shadow, 0.12)} {...e} />
      {holes(62)}
      <Circle cx={62} cy={-88} r={19} fill={mix(p.teal, p.wallLight, 0.4)} {...e} /><Circle cx={62} cy={-88} r={17.4} fill={p.teal} /><Circle cx={62} cy={-88} r={11} fill={mix(p.teal, p.shadow, 0.16)} /><Circle cx={62} cy={-88} r={4.6} fill={p.metal} />
      <Path d="M16 -9 L30 -2 H16 Z" fill={steel} />
      <Rect x={3} y={-228} width={13} height={226} fill={steel} {...e} />
      <Rect x={3} y={-228} width={2.6} height={226} fill={lit} />
      {holes(10)}
      <Path d="M-2 -226 V-231 Q-2 -235 2 -235 H70 Q74 -235 74 -231 V-226 Z" fill={p.coral} {...e} />
      <Path d="M-6 0 V-4 Q-6 -5.6 -4.4 -5.6 H76 Q77.6 -5.6 77.6 -4 V0 Z" fill={steel} {...e} />
      <Path d="M-1.6 -7.4 h4 M21 -7.4 h4 M47 -7.4 h4 M71 -7.4 h4" stroke={lit} strokeWidth={3.4} strokeLinecap="round" />
      {tied ? loop(p, 19, -128) : <>
        <Rect x={0} y={-166} width={20} height={70} rx={6} fill={p.coral} {...e} />
        <Rect x={0} y={-166} width={6} height={70} rx={3} fill={mix(p.coral, p.sun, 0.28)} />
        <Path d="M0.6 -146 H19.4 M0.6 -116 H19.4" stroke={mix(p.coral, p.shadow, 0.28)} strokeWidth={1.4} />
      </>}
    </>;
  },
});

/** The room's cable tower, with its pulley set at chest height on the near post. */
const TOWER_AT = 24 * ROOM_SCALE;
const plate = (p: Palette, i: number) => <Rect key={i} x={-17} y={-72 + i * 9.5} width={30} height={8.4} rx={2} fill={i < 2 ? p.marigold : mix(p.metalShade, p.metal, i % 2 ? 0.35 : 0.1)} {...edge(p, 1)} />;
const column: GearArt = {
  box: [-16, -216, 76, 222],
  draw: (p) => {
    const frame = iron(p);
    return <>
      <Ground p={p} x={TOWER_AT} r={36} />
      <G transform={`translate(${TOWER_AT} 0) scale(${ROOM_SCALE})`}>
        <Path d="M-34 -3 H34" stroke={frame} strokeWidth={8} strokeLinecap="round" />
        <Path d="M-24 -6 V-226 M20 -6 V-226" stroke={frame} strokeWidth={7} />
        <Path d="M-26 -220 V-8" stroke={mix(frame, p.wallLight, 0.3)} strokeWidth={1.8} />
        <Path d="M-12 -218 V-8 M8 -218 V-8" stroke={p.metal} strokeWidth={2.2} />
        <Path d="M-2 -222 V-74" stroke={p.shadow} strokeWidth={1.6} />
        {[2, 3, 4, 5, 6].map((i) => plate(p, i))}
        <Path d="M-32 -220 V-228 a6 6 0 0 1 6 -6 H24 a8 8 0 0 1 8 8 v6 Z" fill={p.coral} {...edge(p, 1.6)} />
        <Circle cx={-2} cy={-220} r={6} fill={p.metal} {...edge(p, 1.2)} /><Circle cx={-2} cy={-220} r={2} fill={p.metalShade} />
      </G>
      <Rect x={-7} y={-139} width={14} height={22} rx={3} fill={p.coral} {...edge(p, 1.2)} />
      <Circle cx={0} cy={-128} r={6} fill={p.metal} {...edge(p, 1.2)} /><Circle cx={0} cy={-128} r={2.2} fill={p.metalShade} />
    </>;
  },
};
/** The part of the stack that rises with the pull. */
export const STACK: GearArt = {
  box: [4, -68, 32, 21],
  draw: (p) => <G transform={`translate(${TOWER_AT} 0) scale(${ROOM_SCALE})`}>{plate(p, 0)}{plate(p, 1)}</G>,
};

/* ---------------- somewhere low to sit, 38 high ---------------- */

const pouffe: GearArt = {
  box: [-37, -43, 74, 49],
  draw: (p, id) => {
    const cover = mix(p.wallLight, p.wallShade, 0.45);
    const body = 'M-24 -40 C-31 -39.4 -34 -33 -34.4 -20 C-34 -7 -31 -0.6 -24 0 C-10 1.4 10 1.4 24 0 C31 -0.6 34 -7 34.4 -20 C34 -33 31 -39.4 24 -40 C10 -41.6 -10 -41.6 -24 -40 Z';
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={1} y2={0.35}><Stop offset={0} stopColor={mix(cover, p.wallLight, 0.6)} /><Stop offset={0.5} stopColor={cover} /><Stop offset={1} stopColor={mix(cover, p.woodShade, 0.36)} /></LinearGradient></Defs>
      <Ground p={p} r={36} />
      <Path d={body} fill={`url(#${id})`} {...edge(p, 1.4)} />
      {/* a woven stripe round the middle */}
      <Path d="M-34.2 -23.4 Q0 -17 34.2 -23.4 L34 -14.6 Q0 -8.2 -34 -14.6 Z" fill={mix(p.clay, cover, 0.18)} />
      <Path d="M-34.2 -20.6 Q0 -14.2 34.2 -20.6 M-34.1 -17.4 Q0 -11 34.1 -17.4" stroke={mix(cover, p.wallLight, 0.4)} strokeWidth={0.9} fill="none" opacity={0.8} />
      <Path d="M-32.4 -33 Q0 -26.8 32.4 -33 M-32.4 -6.6 Q0 -0.8 32.4 -6.6" stroke={mix(cover, p.woodShade, 0.36)} strokeWidth={1.2} fill="none" />
    </>;
  },
};
const stump: GearArt = {
  box: [-40, -47, 80, 54],
  draw: (p, id) => {
    const cut = mix(p.wood, p.wallLight, 0.5);
    const bark = mix(p.woodShade, p.shadow, 0.35);
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor={mix(p.wood, p.woodShade, 0.2)} /><Stop offset={1} stopColor={mix(p.woodShade, p.shadow, 0.12)} /></LinearGradient></Defs>
      <Ground p={p} r={37} />
      <Path d="M-28 -38 C-27 -20 -29 -8 -37 1 C-28 -1 -20 0 -13 2.4 C-4 -0.4 8 0 14 2.4 C22 0 30 -1 37 1 C29 -8 27 -20 28 -38 Z" fill={`url(#${id})`} {...edge(p, 1.4)} />
      <Path d="M-19 -30 C-18 -18 -20 -10 -22 -4 M-8 -29 C-9 -18 -6 -12 -8 -3 M4 -29 C6 -20 3 -10 5 -3 M16 -30 C15 -18 18 -12 18 -4" stroke={bark} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.55} />
      <Ellipse cx={0} cy={-38} rx={28.6} ry={6.6} fill={cut} {...edge(p, 1.4)} />
      <Ellipse cx={1} cy={-38} rx={19} ry={4.2} stroke={mix(cut, p.woodShade, 0.4)} strokeWidth={1.1} fill="none" /><Ellipse cx={2} cy={-38} rx={9} ry={1.9} stroke={mix(cut, p.woodShade, 0.4)} strokeWidth={1} fill="none" />
      <Path d="M-33 1 q-4 -7 -1 -12 q4 4 4 9 q3 -6 8 -8 q0 7 -5 12 Z M26 2 q-3 -8 1 -11 q3 3 3 7 q3 -5 7 -6 q0 6 -5 11 Z" fill={p.leafDeep} />
    </>;
  },
};
const box: GearArt = {
  box: [-37, -42, 74, 48],
  draw: (p, id) => {
    const ply = mix(p.wood, p.wallLight, 0.34);
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={0} y2={1}><Stop offset={0} stopColor={mix(ply, p.sun, 0.2)} /><Stop offset={1} stopColor={mix(ply, p.woodShade, 0.22)} /></LinearGradient></Defs>
      <Ground p={p} r={35} />
      <Path d="M27 -36 L34 -39 V-2.6 L27 0 Z" fill={mix(p.wood, p.woodShade, 0.6)} {...edge(p, 1.4)} />
      <Rect x={-31} y={-36} width={58} height={36} rx={1.6} fill={`url(#${id})`} {...edge(p, 1.4)} />
      <Path d="M-31 -36 L-24 -40 H34 L27 -36 Z" fill={mix(ply, p.wallLight, 0.4)} {...edge(p, 1.4)} />
      <Rect x={-12} y={-23} width={20} height={6.4} rx={3.2} fill={mix(p.woodShade, p.shadow, 0.45)} />
      <Path d="M-27.4 -31 h0.1 M23.4 -31 h0.1 M-27.4 -5 h0.1 M23.4 -5 h0.1" stroke={p.woodShade} strokeWidth={2.2} strokeLinecap="round" />
    </>;
  },
};

export function stationArt(kind: StationKind, up: number, flip = false, tied = false): GearArt {
  switch (kind) {
    case 'chair': return chair(flip);
    case 'bench': return bench;
    case 'step': return step(up);
    case 'door': return door;
    case 'tree': return tree(tied);
    case 'rack': return rack(tied);
    case 'column': return column;
    case 'pouffe': return pouffe;
    case 'stump': return stump;
    case 'box': return box;
    default: return wall;
  }
}
