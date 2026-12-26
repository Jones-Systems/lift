// What the person sits on, presses against or fixes a band to. Everything belongs to the place: the chair and the
// bench are the ones in the room, and a wall is the end of a pale inner wall at home, a tree outside and a rack in
// the gym. Each is drawn from the floor (y = 0) up, round the point the person uses.
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { CHAIR_SIDE, GEAR_ART, type Art } from '../scene/gearArt';
import { edge, soft } from '../scene/roomsKit';
import { BOARD, ROOM_SCALE } from './figureTokens';
import { bandColor, iron, steel, type GearArt } from './gearArt';

export type StationKind = 'chair' | 'bench' | 'step' | 'wall' | 'tree' | 'rack' | 'column' | 'stool' | 'plank' | 'box';

/** A soft patch of shade where something stands. */
function Ground({ p, x = 0, r }: { p: Palette; x?: number; r: number }) {
  return <><Ellipse cx={x} cy={0.5} rx={r} ry={3.2} fill={p.shadow} opacity={0.1} /><Ellipse cx={x} cy={0.2} rx={r * 0.82} ry={1.7} fill={p.shadow} opacity={0.12} /></>;
}

/* ---------------- the room's own chair, bench and cable tower ---------------- */

const fromRoom = (art: Art, r: number, flip: boolean): GearArt => {
  const { x, y, w, h } = art.box;
  return {
    box: [(flip ? -(x + w) : x) * ROOM_SCALE, y * ROOM_SCALE, w * ROOM_SCALE, h * ROOM_SCALE + 4],
    draw: (p, id) => <><Ground p={p} r={r} /><G transform={`scale(${flip ? -ROOM_SCALE : ROOM_SCALE} ${ROOM_SCALE})`}>{art.draw(p, id)}</G></>,
  };
};

/** The tower stands so that its near post carries the pulley, set at chest height. */
const TOWER_AT = 22 * ROOM_SCALE;
const LIFTED = 3;
const plate = (p: Palette, i: number) => <Rect key={i} x={-15.5} y={-65 + i * 6} width={27} height={5} rx={0.9} fill={mix(iron(p), p.wallLight, i % 2 ? 0.1 : 0.04)} {...edge(p, 0.7)} />;
const column: GearArt = {
  box: [-12, -216, 66, 221],
  draw: (p) => {
    const frame = steel(p);
    return <>
      <Ground p={p} x={TOWER_AT} r={33} />
      <G transform={`translate(${TOWER_AT} 0) scale(${ROOM_SCALE})`}>
        <Path d="M-32 -1.8 H33" stroke={frame} strokeWidth={3.8} strokeLinecap="round" />
        <Path d="M-22 -3 V-230 M18 -3 V-230" stroke={frame} strokeWidth={4} />
        <Path d="M-23.6 -230 V-4 M16.4 -230 V-4" stroke={mix(frame, p.wallLight, 0.3)} strokeWidth={1} />
        <Path d="M-24 -232 H22" stroke={frame} strokeWidth={4.4} strokeLinecap="round" />
        <Path d="M-11 -228 V-6 M7 -228 V-6" stroke={p.metal} strokeWidth={1.4} />
        <Path d="M-2 -222 V-66" stroke={p.shadow} strokeWidth={1} />
        {[3, 4, 5, 6, 7, 8, 9].map((i) => plate(p, i))}
        <Circle cx={-2} cy={-225} r={4.2} fill={mix(p.metal, p.metalShade, 0.3)} {...edge(p, 0.9)} />
      </G>
      <Rect x={-4.4} y={-137} width={8.8} height={18} rx={1.6} fill={iron(p)} {...edge(p, 1)} />
      <Circle cx={0} cy={-128} r={3.8} fill={mix(p.metal, p.metalShade, 0.3)} {...edge(p, 0.9)} /><Circle cx={0} cy={-128} r={1.2} fill={frame} />
    </>;
  },
};
/** The part of the stack that rises with the pull. */
export const STACK: GearArt = {
  box: [5, -61, 27, 18],
  draw: (p) => <G transform={`translate(${TOWER_AT} 0) scale(${ROOM_SCALE})`}>
    {Array.from({ length: LIFTED }, (_, i) => plate(p, i))}<Path d="M-2 -50.4 H15" stroke={bandColor(p)} strokeWidth={1.6} strokeLinecap="round" />
  </G>,
};

const step = (up: number): GearArt => ({
  box: [-34, -up - 2, 68, up + 7],
  draw: (p) => {
    const dark = mix(p.wood, p.woodShade, 0.6);
    return <>
      <Ground p={p} r={33} />
      <Path d={`M-25 ${4 - up} L-28 -0.4 M25 ${4 - up} L28 -0.4`} stroke={p.wood} strokeWidth={4} strokeLinecap="round" />
      <Path d="M-27 -8 H27" stroke={dark} strokeWidth={2.4} />
      <Rect x={-32} y={-up} width={64} height={4.6} rx={1.4} fill={p.wood} {...edge(p, 1.1)} />
      <Path d={`M-31 ${4 - up} H31`} stroke={dark} strokeWidth={0.9} />
    </>;
  },
});

/* ---------------- something to press against or pull from ---------------- */

/** How far up the screen the back of the room lies behind the person's own floor line. */
const BACK = 62 * ROOM_SCALE;
/** The band's own loop, where it goes round a trunk or an upright. */
const loop = (p: Palette, x: number, w: number) => (
  <><Rect x={x} y={-131.4} width={w} height={6.8} rx={2.4} fill={mix(bandColor(p), p.shadow, 0.24)} {...edge(p, 0.9)} /><Rect x={x} y={-131.4} width={w} height={4.2} rx={2} fill={bandColor(p)} /></>
);

/** Home: the end of an inner wall that comes forward from the back of the room and runs up out of sight. */
const WALL = { tall: 366, solid: 306, thick: 15 } as const;
const wall = (at: number, tied: boolean): GearArt => {
  // Seen from the middle of the room, its far end sits a little nearer the middle.
  const lean = (at - BOARD.w / 2) * 0.267;
  return {
    box: [-lean - 6, -WALL.tall, lean + WALL.thick + 12, WALL.tall + 5],
    draw: (p, id) => {
      const face = mix(p.wall, p.wallShade, 0.42);
      const end = mix(p.wall, p.wallShade, 0.12);
      const foot = mix(p.wallLight, p.wall, 0.4);
      const line = mix(p.wallShade, p.woodShade, 0.22);
      const fading = (key: string, c: string) => <LinearGradient id={`${id}${key}`} x1={0} y1={-WALL.tall} x2={0} y2={-WALL.solid} gradientUnits="userSpaceOnUse"><Stop offset={0} stopColor={c} stopOpacity={0} /><Stop offset={1} stopColor={c} stopOpacity={1} /></LinearGradient>;
      const e = edge(p, 1);
      return <>
        <Defs>{fading('f', face)}{fading('e', end)}{fading('l', line)}</Defs>
        <Path d={`M${WALL.thick} 1.6 L${WALL.thick + 5} -1 L${WALL.thick - 1} -3 Z`} fill={p.shadow} opacity={0.1} />
        <Path d={`M0 0 L${-lean} ${-BACK} V${-WALL.tall} H0 Z`} fill={`url(#${id}f)`} />
        <Path d={`M0 0 L${-lean} ${-BACK} V${-BACK - 9} L0 -10 Z`} fill={mix(foot, p.wallShade, 0.34)} />
        <Path d={`M0 -10 L${-lean} ${-BACK - 9}`} stroke={line} strokeWidth={0.7} />
        <Rect x={0} y={-WALL.tall} width={WALL.thick} height={WALL.tall} fill={`url(#${id}e)`} />
        <Path d={`M0 -10 V${-WALL.tall} M${WALL.thick} 0 V${-WALL.tall}`} stroke={e.stroke ?? `url(#${id}l)`} strokeWidth={e.stroke ? 1.1 : 0.7} opacity={0.9} />
        <Path d={`M-0.8 0 V-10 H${WALL.thick + 0.8} V0 Z`} fill={foot} {...e} />
        <Path d={`M-0.8 -10 H${WALL.thick + 0.8}`} stroke={line} strokeWidth={0.7} />
        <Rect x={4.8} y={-124} width={5.4} height={8.4} rx={0.9} fill={mix(p.wallLight, p.wall, 0.2)} stroke={line} strokeWidth={0.6} /><Path d="M7.5 -121.4 V-118.4" stroke={line} strokeWidth={0.9} />
        {tied ? <><Rect x={-2.6} y={-135} width={2.8} height={14} rx={0.8} fill={steel(p)} /><Circle cx={-3.6} cy={-128} r={3} fill="none" stroke={steel(p)} strokeWidth={1.5} /></> : null}
      </>;
    },
  };
};

/** The ragged outline of a mass of leaves: many small lobes of uneven size round an ellipse. */
function leaves(cx: number, cy: number, rx: number, ry: number, lobes: number, seed: number): string {
  const wobble = (i: number) => { const v = Math.sin((i + seed) * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const at = (i: number, out: number) => {
    const a = ((i + (wobble(i % lobes) - 0.5) * 0.5) / lobes) * Math.PI * 2;
    const r = out * (0.86 + 0.2 * wobble((i % lobes) + 40));
    return `${(cx + Math.cos(a) * rx * r).toFixed(1)} ${(cy + Math.sin(a) * ry * r).toFixed(1)}`;
  };
  let d = `M${at(0, 1)}`;
  for (let i = 0; i < lobes; i += 1) d += ` Q${at(i + 0.5, 1.2)} ${at(i + 1 === lobes ? 0 : i + 1, 1)}`;
  return `${d} Z`;
}
const LEAF_BACK = [leaves(-14, -226, 34, 22, 19, 3), leaves(38, -232, 38, 24, 21, 8), leaves(12, -262, 40, 24, 21, 5)].join(' ');
const LEAF_MID = [leaves(-20, -236, 25, 14, 17, 11), leaves(20, -274, 30, 15, 17, 14), leaves(48, -244, 24, 14, 17, 17), leaves(10, -238, 18, 9, 15, 23)].join(' ');
const LEAF_LIT = [leaves(-26, -241, 15, 7, 13, 21), leaves(12, -280, 20, 8, 15, 27), leaves(44, -251, 15, 7, 13, 31)].join(' ');
/** Outside: a grown tree with a slim trunk, its crown just above head height. */
const tree = (tied: boolean): GearArt => ({
  box: [-54, -296, 138, 302],
  draw: (p, id) => {
    const bark = mix(p.woodShade, p.stoneShade, 0.34);
    const dark = mix(p.tree, p.leafDeep, 0.5);
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={0} x2={22} y2={0} gradientUnits="userSpaceOnUse"><Stop offset={0} stopColor={mix(bark, p.wallLight, 0.16)} /><Stop offset={0.5} stopColor={bark} /><Stop offset={1} stopColor={mix(bark, p.shadow, 0.3)} /></LinearGradient></Defs>
      <Ground p={p} x={11} r={26} />
      <Path d={LEAF_BACK} fill={dark} {...edge(p, 1.2)} />
      <Path d="M-10 1.4 C-4 -1.6 -0.4 -8 0.2 -22 C1 -52 -0.6 -96 0 -132 C0.2 -154 -3.4 -178 -14 -206 L-9.6 -208 C-1.6 -190 3 -178 6.4 -166 C8 -186 7.6 -206 5.4 -226 L10.4 -226.6 C13 -206 13.4 -188 13.6 -172 C19 -186 26.4 -200 36 -212 L39.8 -208.6 C29.6 -192 22.4 -174 21 -150 C19.4 -112 20.8 -60 21.6 -24 C22 -9 26 -2 33 1.4 C26 1 21.6 1.4 17.6 3 C13 0.6 6 0.6 2 3 C-2 1 -6 0.8 -10 1.4 Z" fill={`url(#${id})`} {...edge(p, 1.2)} />
      {soft(p) ? <Path d="M4 -14 C4.6 -34 3 -52 4.4 -74 M8.6 -6 C9.4 -34 7.4 -60 9 -92 M13.4 -16 C12.6 -46 14.6 -72 13 -104 M17.4 -10 C17 -36 18.2 -56 17.2 -80 M5 -92 C4.4 -112 5.4 -128 4.2 -146 M11 -112 C11.8 -130 10.4 -146 12 -162 M16.4 -96 C17 -116 15.8 -132 17.6 -150" stroke={mix(bark, p.shadow, 0.42)} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.6} /> : null}
      <Path d={LEAF_MID} fill={mix(dark, p.treeLight, 0.42)} />
      {soft(p) ? <Path d={LEAF_LIT} fill={mix(dark, p.treeLight, 0.78)} opacity={0.75} /> : null}
      {soft(p) ? <Path d="M-14 2 L-16.6 -5 M-13 2 L-12.4 -7 M-12 2 L-9.4 -4.6 M31 2 L28.8 -5.4 M32 2 L33 -7.4 M33 2 L36.4 -4.4" stroke={mix(p.meadowDeep, p.tree, 0.55)} strokeWidth={0.9} strokeLinecap="round" /> : null}
      {tied ? loop(p, -0.8, 21.8) : null}
    </>;
  },
});

/** The gym: a steel rack bolted to the floor, with a foam sleeve at hand height. */
const rack = (tied: boolean): GearArt => ({
  box: [-10, -232, 84, 237],
  draw: (p) => {
    const frame = steel(p);
    const lit = mix(frame, p.wallLight, 0.26);
    const far = mix(frame, p.shadow, 0.16);
    const pad = mix(iron(p), p.wallLight, 0.06);
    const e = edge(p, 1.1);
    return <>
      <Ground p={p} x={32} r={40} />
      <Path d="M9 -20 H58 M9 -210 H58" stroke={far} strokeWidth={4.2} />
      <Rect x={54} y={-229} width={7.6} height={227} fill={far} {...e} />
      <Circle cx={58} cy={-84} r={17.4} fill={iron(p)} {...e} /><Circle cx={58} cy={-84} r={15.2} fill="none" stroke={mix(iron(p), p.wallLight, 0.24)} strokeWidth={0.8} /><Circle cx={58} cy={-84} r={7} fill="none" stroke={mix(iron(p), p.shadow, 0.5)} strokeWidth={0.8} /><Circle cx={58} cy={-84} r={2.8} fill={p.metalShade} />
      <Rect x={5} y={-229} width={7.6} height={227} fill={frame} {...e} />
      <Path d="M5.6 -229 V-2" stroke={lit} strokeWidth={1} />
      <Path d="M9 -40 V-90 M9 -172 V-222 M58 -112 V-222" stroke={mix(frame, p.shadow, 0.55)} strokeWidth={1.8} strokeLinecap="round" strokeDasharray="0.1 8" />
      <Path d="M3 -230 H63.6" stroke={frame} strokeWidth={4.4} strokeLinecap="round" />
      <Path d="M-6 -1.6 H72" stroke={frame} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M-1 -3.9 h2.6 M17 -3.9 h2.6 M48 -3.9 h2.6 M66 -3.9 h2.6" stroke={lit} strokeWidth={1.8} strokeLinecap="round" />
      {tied ? loop(p, 3.8, 10) : <>
        <Rect x={0} y={-168} width={17.6} height={72} rx={4.4} fill={pad} {...e} />
        <Path d="M2.4 -163 V-101" stroke={mix(pad, p.wallLight, 0.26)} strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M0.6 -160 H17 M0.6 -104 H17" stroke={mix(pad, p.shadow, 0.5)} strokeWidth={0.9} />
      </>}
    </>;
  },
});

/* ---------------- somewhere to sit ---------------- */

/** Home: an upholstered stool on turned-out oak legs. */
const stool = (up: number): GearArt => ({
  box: [-29, -up - 3, 58, up + 8],
  draw: (p, id) => {
    const cloth = mix(p.wallLight, p.path, 0.5);
    const dark = mix(p.wood, p.woodShade, 0.6);
    return <>
      <Defs><LinearGradient id={id} x1={0} y1={-up} x2={0} y2={10 - up} gradientUnits="userSpaceOnUse"><Stop offset={0} stopColor={mix(cloth, p.wallLight, 0.35)} /><Stop offset={1} stopColor={mix(cloth, p.stoneShade, 0.34)} /></LinearGradient></Defs>
      <Ground p={p} r={26} />
      <Path d={`M-12 ${11 - up} L-14.6 -4 M12 ${11 - up} L14.6 -4`} stroke={dark} strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M-19 -13 H19" stroke={dark} strokeWidth={1.8} />
      <Path d={`M-18.4 ${11 - up} L-21.6 -0.8 M18.4 ${11 - up} L21.6 -0.8`} stroke={p.wood} strokeWidth={3.2} strokeLinecap="round" />
      <Rect x={-22} y={9.4 - up} width={44} height={3.4} fill={p.wood} {...edge(p, 1)} />
      <Path d={`M-22.4 ${10 - up} C-24 ${6.6 - up} -23.6 ${1.6 - up} -20.4 ${0.6 - up} C-8 ${-0.6 - up} 8 ${-0.6 - up} 20.4 ${0.6 - up} C23.6 ${1.6 - up} 24 ${6.6 - up} 22.4 ${10 - up} Z`} fill={`url(#${id})`} {...edge(p, 1.1)} />
      <Path d={`M-22.8 ${8 - up} H22.8`} stroke={mix(cloth, p.woodShade, 0.34)} strokeWidth={0.8} />
    </>;
  },
});
/** Outside: a weathered timber bench on two stone blocks. */
const plank = (up: number): GearArt => ({
  box: [-50, -up - 2, 98, up + 7],
  draw: (p) => {
    const timber = mix(p.wood, p.stone, 0.42);
    const e = edge(p, 1.1);
    return <>
      <Ground p={p} x={-1} r={46} />
      <Path d={`M-37 ${6 - up} H-23 L-22 0 H-38.4 Z M21 ${6 - up} H35 L36.4 0 H20 Z`} fill={mix(p.stone, p.stoneShade, 0.42)} {...e} />
      <Path d={`M-37 ${6 - up} H-23 L-22.9 ${10 - up} H-37.2 Z M21 ${6 - up} H35 L35.2 ${10 - up} H20.9 Z`} fill={mix(p.stoneShade, p.shadow, 0.3)} opacity={0.6} />
      <Rect x={-47} y={-up} width={92} height={6.6} rx={1.2} fill={timber} {...e} />
      <Path d={`M-46.4 ${0.9 - up} H44.4`} stroke={mix(timber, p.wallLight, 0.45)} strokeWidth={1.1} />
      <Path d={`M-40 ${3.4 - up} C-24 ${2.6 - up} -10 ${4.2 - up} 6 ${3.3 - up} M12 ${4.4 - up} C24 ${3.6 - up} 32 ${4.6 - up} 41 ${3.8 - up}`} stroke={mix(timber, p.woodShade, 0.5)} strokeWidth={0.6} strokeLinecap="round" fill="none" />
    </>;
  },
});
/** The gym: a plywood box. */
const box = (up: number): GearArt => ({
  box: [-30, -up - 5, 62, up + 10],
  draw: (p) => {
    const ply = mix(p.wood, p.wallLight, 0.34);
    const seam = mix(ply, p.woodShade, 0.5);
    const e = edge(p, 1.1);
    return <>
      <Ground p={p} r={28} />
      <Path d={`M22 ${2 - up} L28 ${-1 - up} V-2.4 L22 0 Z`} fill={mix(ply, p.woodShade, 0.42)} {...e} />
      <Path d={`M-26 ${2 - up} H22 V0 H-26 Z`} fill={ply} {...e} />
      <Path d={`M-26 ${2 - up} L-20 ${-1 - up} H28 L22 ${2 - up} Z`} fill={mix(ply, p.wallLight, 0.4)} {...e} />
      <Path d={`M-23.4 ${2 - up} V0 M19.4 ${2 - up} V0`} stroke={seam} strokeWidth={0.7} />
      <Rect x={-9} y={15 - up} width={14} height={3.8} rx={1.9} fill={mix(p.woodShade, p.shadow, 0.45)} />
    </>;
  },
});

const CHAIR = { left: fromRoom(CHAIR_SIDE, 24, false), right: fromRoom(CHAIR_SIDE, 24, true) };
const BENCH = fromRoom(GEAR_ART.bench, 52, false);

export function stationArt({ kind, x, up, flip, tied }: Readonly<{ kind: StationKind; x: number; up: number; flip?: boolean; tied?: boolean }>): GearArt {
  switch (kind) {
    case 'chair': return flip ? CHAIR.right : CHAIR.left;
    case 'bench': return BENCH;
    case 'step': return step(up);
    case 'tree': return tree(!!tied);
    case 'rack': return rack(!!tied);
    case 'column': return column;
    case 'stool': return stool(up);
    case 'plank': return plank(up);
    case 'box': return box(up);
    default: return wall(x, !!tied);
  }
}
