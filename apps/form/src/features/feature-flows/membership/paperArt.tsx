// Cut-paper drawings for the pop-up book. Every piece is flat colour with a pale cut edge and a soft copy of itself
// underneath, like the paper figure they stand beside. Drawing only: PopUpScene moves the pieces as whole views.
import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { friendly } from '../friendly/tokens';
import { blank, book } from './tokens';

const c = friendly.color;
const art = book.art;

/** One layer of paper: its soft shadow, then the shape with its cut edge. */
function Paper({ d, fill, drop = 2.5, edge = 1.4 }: { d: string; fill: string; drop?: number; edge?: number }) {
  return (
    <>
      <Path d={d} fill={c.shade} transform={`translate(${drop * 0.35} ${drop})`} />
      <Path d={d} fill={fill} stroke={c.cut} strokeWidth={edge} strokeLinejoin="round" />
    </>
  );
}

const roundRect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;

/* ---------------- the landscape and the open book ---------------- */

// Each hill ends behind the one in front of it, so no edge shows through at the foot of the scene.
const FAR = 'M-120 150 C-80 176 -34 178 -6 158 C30 124 84 118 132 146 C168 164 206 124 262 118 C314 113 352 132 396 146 C430 154 470 138 510 150 V272 H-120 Z';
const MID = 'M-120 184 C-80 206 -36 208 -6 190 C44 158 98 162 150 182 C208 202 262 166 318 160 C352 157 376 162 396 170 C436 184 474 172 510 176 V272 H-120 Z';
const NEAR = 'M-120 214 C-80 222 -38 218 -6 208 C54 190 118 200 182 208 C246 216 318 194 396 204 C436 210 474 206 510 204 V290 H-120 Z';
const FRONT = 'M-120 250 C-80 256 -40 252 -6 246 C58 232 128 240 196 246 C266 252 330 234 396 242 C436 248 474 246 510 244 V306 H-120 Z';
const PAGES = 'M44 214 C94 203 152 204 195 213 C238 204 296 203 346 214 L381 279 C328 274 250 275 195 285 C140 275 62 274 9 279 Z';
const COVER = 'M36 218 L354 218 L390 286 C328 281 248 282 195 294 C142 282 62 281 0 286 Z';

function Tree({ x, y, s, tone }: { x: number; y: number; s: number; tone: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Path d="M-2 0 L-1.6 -20 L1.8 -20 L2.4 0 Z" fill={art.hairWarm} />
      <Paper d="M0 -58 C13 -56 18 -42 15 -30 C12 -19 -11 -18 -15 -29 C-19 -42 -12 -57 0 -58 Z" fill={tone} />
      <Path d="M0 -50 C1 -40 0 -30 0.6 -20" stroke={c.cut} strokeWidth={1.1} strokeOpacity={0.55} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Paper d="M-34 10 C-40 0 -30 -8 -21 -5 C-18 -18 0 -21 7 -10 C16 -16 28 -8 25 0 C36 0 37 11 28 11 Z" fill={c.white} drop={3} />
    </G>
  );
}

/** The land runs past both edges of the stage, so a smaller book still stands in a full landscape. */
const LAND = `${-book.reach} 0 ${book.stage.width + book.reach * 2} ${book.stage.height}`;

export function SkyArt({ width, height }: { width: number; height: number }) {
  const { sun } = book.heaven;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${book.stage.width} ${book.heaven.height}`}>
      <Circle cx={sun.x} cy={sun.y} r={sun.halo} fill={c.sunSoft} />
      <Circle cx={sun.x + 1} cy={sun.y + 3} r={sun.r} fill={c.shade} />
      <Circle cx={sun.x} cy={sun.y} r={sun.r} fill={c.sun} stroke={c.cut} strokeWidth={1.6} />
      <Cloud x={226} y={18} s={0.78} />
      <Cloud x={48} y={50} s={0.72} />
    </Svg>
  );
}

/** The furthest hill. It stands higher when there is more sky above the book. */
export function RidgeArt({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={LAND}>
      <Paper d={FAR} fill={c.hillFar} drop={-3} />
      <Tree x={248} y={141} s={0.42} tone={c.hillNear} />
      <Tree x={264} y={139} s={0.55} tone={c.hillNear} />
      <Tree x={64} y={146} s={0.44} tone={c.hillNear} />
      <Tree x={82} y={143} s={0.58} tone={c.hillNear} />
      <Tree x={-52} y={176} s={0.5} tone={c.hillNear} />
      <Tree x={446} y={156} s={0.5} tone={c.hillNear} />
    </Svg>
  );
}

/** The hill in the middle, which rises a little with it. */
export function HillArt({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={LAND}>
      <Paper d={MID} fill={c.hillMid} drop={-3} />
      <Tree x={22} y={188} s={0.82} tone={c.grass} />
      <Tree x={48} y={186} s={0.58} tone={c.leaf} />
      <Tree x={372} y={180} s={0.74} tone={c.grass} />
      <Tree x={-40} y={206} s={0.7} tone={c.leaf} />
      <Tree x={428} y={190} s={0.62} tone={c.leaf} />
    </Svg>
  );
}

/** The nearest hill and the open book. The front paper is the page colour, so the scene runs on into the page below it. */
export function LandArt({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={LAND}>
      <Paper d={NEAR} fill={c.hillNear} drop={-3} />
      {/* Only its top edge casts a shadow: at the foot of the scene it has to be the page's own colour and nothing else. */}
      <Path d={FRONT.replace('V306', 'V272')} fill={c.shade} transform="translate(0 -3)" />
      <Path d={FRONT} fill={c.day} stroke={c.cut} strokeWidth={1.2} />

      <Path d={COVER} fill={c.shade} transform="translate(0 5)" />
      <Path d={COVER} fill={c.blue} stroke={c.cut} strokeWidth={1.2} strokeLinejoin="round" />
      <Path d={PAGES} fill={art.pageEdge} transform="translate(0 5.6)" />
      <Path d={PAGES} fill={art.pageShade} transform="translate(0 3)" />
      <Path d={PAGES} fill={art.page} />
      <Path d="M195 213 L195 285 C185 281 176 279 166 277.5 C178 257 187 236 195 213 Z" fill={c.shade} fillOpacity={0.45} />
      <Path d="M195 213 L195 285" stroke={art.pageEdge} strokeWidth={1.6} />
      <Slot x={48} y={240} w={58} /><Slot x={330} y={235} w={92} />
    </Svg>
  );
}

/** The figure's mat, drawn in the figure's own units so the two always move and scale together. */
export function MatArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240">
      <Paper d="M4 228 C2 218 48 213.5 122 213.5 C196 213.5 240 218 240 226.500 C240 236 192 240 122 240 C50 240 6 236 4 228 Z" fill={c.aqua} drop={2} />
    </Svg>
  );
}

/** The cut in the page an extra folds out of. */
function Slot({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <>
      <Rect x={x - w / 2} y={y} width={w} height={3.2} rx={1.6} fill={art.pageEdge} />
      <Rect x={x - w / 2} y={y + 1.4} width={w} height={1.8} rx={0.9} fill={c.white} />
    </>
  );
}

/** The soft shade a standing piece leaves on the page. */
export function CastShadow() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 10" preserveAspectRatio="none"><Ellipse cx={50} cy={5} rx={50} ry={5} fill={c.shade} /></Svg>
  );
}

/* ---------------- people ---------------- */

type Look = {
  skin: string; shirt: string; trousers: string; shoe: string; hair: string; edge?: string; style: 'bun' | 'cap' | 'short' | 'curly' | 'bob';
};
type Pose = { spine?: number; neck?: number; nearArm?: number; nearElbow?: number; farArm?: number; farElbow?: number; nearLeg?: number; farLeg?: number };

const LIMB = {
  upperArm: 'M-6 -56 C-7 -44 -6.5 -28 -5 -17 L5.5 -17 C6 -30 7 -44 6.5 -56 C3 -59.5 -3 -59 -6 -56 Z',
  forearm: 'M-4.5 -21 C-1.5 -22.5 2.5 -22 4.5 -20.5 C4.5 -8 4.2 4 3.8 12.5 L-4 12.5 C-4.4 4 -4.7 -8 -4.5 -21 Z',
  hand: 'M-4 10.5 C-6 16 -5 22 -1 25 C3 25.5 6 21 5 16 L4 10.5 Z',
  leg: 'M-9 -3 C-10.5 14 -8.5 34 -6.8 50 C-6 66 -5.4 80 -5 93 L5.2 93 C5.8 80 6.6 66 7.4 50 C8.5 34 10.5 14 9.5 -3 Z',
  shoe: 'M-6 87.5 L5.5 87.5 C9 91.5 18 91.5 23 93.5 C26.5 95 26 98 24 98 L-7 98 C-8.5 95 -8 91 -6 87.5 Z',
  torso: 'M-11 -2 C-13.5 -20 -14 -44 -10 -58 C-4 -63.5 6 -63 10.5 -57 C14.5 -46 13 -24 11.5 -2 Z',
  hips: 'M-12 -8 L12 -8 C14 -2 13.5 6 9.5 10.5 L-10 10 C-14 4 -14.5 -2 -12 -8 Z',
  head: 'M-5 -53 L-4.5 -58.5 C-14.5 -61 -13.5 -82.5 0.5 -82 C12 -81.5 14 -71 12.5 -67 L14.5 -63.5 L11.5 -62 C10.5 -58.5 7 -57.5 4.5 -57.5 L5 -53 Z',
};
const HAIR: Record<Look['style'], string> = {
  short: 'M-13 -64 C-17 -79 -9 -87 2 -86.5 C11 -86 15 -79.5 12.5 -74.5 C7 -78.5 1 -78 -3 -74.5 C-4 -69 -7 -65 -13 -64 Z',
  bun: 'M-12 -64 C-16 -70 -15 -76 -13 -78 C-21 -78 -23 -90 -14 -90.5 C-9 -91 -6 -88 -5.5 -85.5 C2 -88.5 13 -86 12.5 -74.5 C6 -79 0 -78 -4 -74 C-4 -69 -7 -65 -12 -64 Z',
  curly: 'M-12 -61 C-19 -63 -19 -70 -15.5 -73 C-20 -79 -14 -86 -8.5 -84.5 C-7 -91 3 -92 5.5 -87 C12 -89 17 -82 13 -76 C9 -74 6 -78 2.5 -76 C-1 -79 -4 -74 -3.5 -70 C-6 -69 -6 -62 -12 -61 Z',
  bob: 'M-12.5 -54 C-20 -72 -12 -87.5 2 -87 C11.5 -86.5 15.5 -79.5 12.8 -74.5 C7 -78.5 1 -77.5 -2.5 -73 C-2 -66 -3.5 -58 -6.5 -53 Z',
  cap: 'M-13.5 -71.5 C-15 -85 -6 -88 2 -87.5 C11 -87 14.5 -80 13.8 -75.5 L25 -73.4 C27 -71 23 -69.6 14.5 -70.6 L-13.5 -71 Z',
};

function Cut({ d, fill, edge = c.cut }: { d: string; fill: string; edge?: string }) {
  return <Path d={d} fill={fill} stroke={edge} strokeWidth={1.7} strokeLinejoin="round" />;
}

function Arm({ look, raise, bend }: { look: Look; raise: number; bend: number }) {
  return (
    <G transform={`rotate(${-raise} 0 -52)`}>
      <G transform={`rotate(${-bend} 0 -18)`}><Cut d={LIMB.forearm} fill={look.skin} edge={look.edge} /><Cut d={LIMB.hand} fill={look.skin} edge={look.edge} /></G>
      <Cut d={LIMB.upperArm} fill={look.shirt} edge={look.edge} />
    </G>
  );
}

/** A standing paper person in the figure's own proportions, feet at (x, y). `flip` faces left. */
function Person({ x, y, s, flip, look, pose = {}, wears }: {
  x: number; y: number; s: number; flip?: boolean; look: Look; pose?: Pose; wears?: ReactNode;
}) {
  const { spine = 0, neck = 0, nearArm = 4, nearElbow = 6, farArm = -4, farElbow = 6, nearLeg = -4, farLeg = 5 } = pose;
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s}) translate(0 -98)`}>
      <G transform={`rotate(${spine} 0 -6)`}><Arm look={look} raise={farArm} bend={farElbow} /></G>
      <G transform={`rotate(${-farLeg} 0 2)`}><Cut d={LIMB.leg} fill={look.trousers} edge={look.edge} /><Cut d={LIMB.shoe} fill={look.shoe} edge={look.edge} /></G>
      <G transform={`rotate(${spine} 0 -6)`}>
        <Cut d={LIMB.torso} fill={look.shirt} edge={look.edge} />
        <G transform={`rotate(${neck} 0 -56)`}><Cut d={LIMB.head} fill={look.skin} edge={look.edge} /><Cut d={HAIR[look.style]} fill={look.hair} edge={look.edge} /></G>
        {wears}
      </G>
      <Cut d={LIMB.hips} fill={look.trousers} edge={look.edge} />
      <G transform={`rotate(${-nearLeg} 0 2)`}><Cut d={LIMB.leg} fill={look.trousers} edge={look.edge} /><Cut d={LIMB.shoe} fill={look.shoe} edge={look.edge} /></G>
      <G transform={`rotate(${spine} 0 -6)`}><Arm look={look} raise={nearArm} bend={nearElbow} /></G>
    </G>
  );
}

const paperLook = (style: Look['style']): Look =>
  ({ skin: blank.b, shirt: blank.a, trousers: blank.c, shoe: blank.d, hair: blank.c, edge: blank.edge, style });

/* ---------------- the three extras ---------------- */

/** `plain` draws the piece in blank paper: an extra we haven't confirmed yet. */
export type ArtProps = { width: number; height: number; plain?: boolean };
const view = (id: keyof typeof book.piece) => `0 0 ${book.piece[id].w} ${book.piece[id].h}`;

export function CoachArt({ width, height, plain }: ArtProps) {
  const look: Look = plain ? paperLook('cap')
    : { skin: c.skin, shirt: c.leaf, trousers: c.ink, shoe: c.ink, hair: art.gold, style: 'cap' };
  return (
    <Svg width={width} height={height} viewBox={view('coach')}>
      <Person x={36} y={156} s={0.73} look={look} pose={{ spine: 17, neck: -12, nearArm: 66, nearElbow: 42, farArm: -34, farElbow: 74, nearLeg: -6, farLeg: 9 }}
        wears={(
          <>
            <Path d="M-5 -57 C-2 -46 3 -40 7 -36" stroke={plain ? blank.d : c.sun} strokeWidth={2.4} fill="none" strokeLinecap="round" />
            <Circle cx={8} cy={-33} r={4.4} fill={plain ? blank.d : c.sun} stroke={c.cut} strokeWidth={1.2} />
          </>
        )} />
    </Svg>
  );
}

const WAVE = [8, 15, 22, 13, 19, 9, 16];

export function BubbleArt({ width, height }: ArtProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 84 50">
      <Paper d="M18 2 H66 C76 2 81 8 81 17 V24 C81 33 76 38 67 38 H33 C30 43 25 46 17 47 C20 43 21 41 21 38 H18 C9 38 3 33 3 24 V17 C3 8 9 2 18 2 Z" fill={c.white} drop={2.4} />
      {WAVE.map((tall, index) => (
        <Rect key={index} x={13 + index * 5.4} y={20 - tall / 2} width={3} height={tall} rx={1.5} fill={index < 5 ? c.leaf : c.grass} />
      ))}
      <Rect x={56} y={13} width={16} height={3.8} rx={1.9} fill={c.blue} />
      <Rect x={56} y={20} width={12} height={3.8} rx={1.9} fill={c.blue} fillOpacity={0.55} />
      <Rect x={56} y={27} width={14} height={3.8} rx={1.9} fill={c.blue} fillOpacity={0.55} />
    </Svg>
  );
}

/** Smooths the measured points into one drawn line. */
const curve = (xs: readonly number[], ys: readonly number[], end: number) => {
  let d = `M${xs[0]} ${ys[0]}`;
  for (let i = 1; i < end; i += 1) d += ` Q${xs[i]} ${ys[i]} ${(xs[i] + xs[i + 1]) / 2} ${(ys[i] + ys[i + 1]) / 2}`;
  return `${d} L${xs[end]} ${ys[end]}`;
};
const { squat } = book;
const DOWN = 7;
const HIP_PATH = curve(squat.hipX, squat.hipY, DOWN);
const KNEE_PATH = curve(squat.kneeX, squat.kneeY, DOWN);

/** A clear frame on two feet, like a camera screen: the figure stays in full colour behind it, with its path drawn over. */
export function ReviewArt({ width, height, plain }: ArtProps) {
  const { w, h } = book.piece.review;
  const frame = roundRect(5, 4, w - 10, h - 22, 22);
  const mark = plain ? blank.d : c.leaf;
  return (
    <Svg width={width} height={height} viewBox={view('review')}>
      <Paper d={`M26 ${h - 20} L36 ${h - 20} L40 ${h - 3} L20 ${h - 3} Z`} fill={plain ? blank.c : c.blue} />
      <Paper d={`M${w - 36} ${h - 20} L${w - 26} ${h - 20} L${w - 20} ${h - 3} L${w - 40} ${h - 3} Z`} fill={plain ? blank.c : c.blue} />
      {plain ? <Path d={frame} fill={blank.b} /> : (
        <Path d={`M${w * 0.62} 7 H${w * 0.76} L${w * 0.3} ${h - 21} H${w * 0.16} Z M${w * 0.82} 7 H${w * 0.87} L${w * 0.41} ${h - 21} H${w * 0.36} Z`} fill={c.white} fillOpacity={art.glint} />
      )}
      <Path d={frame} fill="none" stroke={c.shade} strokeWidth={7.5} transform="translate(1 2.4)" />
      {plain ? <Path d={frame} fill="none" stroke={blank.edge} strokeWidth={8.5} /> : null}
      <Path d={frame} fill="none" stroke={c.white} strokeWidth={6.5} />
      <Path d={`M18 40 V29 Q18 18 29 18 H40 M${w - 40} 18 H${w - 29} Q${w - 18} 18 ${w - 18} 29 V40 M18 ${h - 62} V${h - 51} Q18 ${h - 40} 29 ${h - 40} H40 M${w - 40} ${h - 40} H${w - 29} Q${w - 18} ${h - 40} ${w - 18} ${h - 51} V${h - 62}`}
        stroke={mark} strokeWidth={3.4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** The way the hip and the knee travel. On its own layer, because it is only there while the figure is bending. */
export function PathArt({ width, height }: ArtProps) {
  return (
    <Svg width={width} height={height} viewBox={view('review')}>
      <Path d={HIP_PATH} stroke={c.white} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={HIP_PATH} stroke={c.leaf} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={KNEE_PATH} stroke={c.white} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={KNEE_PATH} stroke={c.coral} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const FRIENDS: readonly { x: number; y: number; s: number; look: Look; pose: Pose }[] = [
  { x: 52, y: 125, s: 0.61, look: { skin: art.skinDeep, shirt: c.blue, trousers: art.khaki, shoe: c.ink, hair: art.hairDark, style: 'curly' },
    pose: { nearArm: 10, nearElbow: 14, neck: 4 } },
  { x: 23, y: 128, s: 0.63, look: { skin: art.skinLight, shirt: c.coral, trousers: c.ink, shoe: c.blue, hair: art.hairGrey, style: 'bun' },
    pose: { nearArm: 6, nearElbow: 22, neck: -3 } },
  { x: 86, y: 128, s: 0.66, look: { skin: c.skin, shirt: c.grass, trousers: c.blue, shoe: c.ink, hair: art.hairWarm, style: 'bob' },
    pose: { nearArm: -22, nearElbow: 66, neck: 3, farArm: 8, farElbow: 20 } },
];

export function GroupArt({ width, height, plain }: ArtProps) {
  return (
    <Svg width={width} height={height} viewBox={view('group')}>
      {FRIENDS.map((friend) => (
        <Person key={friend.x} x={friend.x} y={friend.y} s={friend.s} flip pose={friend.pose} look={plain ? paperLook(friend.look.style) : friend.look} />
      ))}
    </Svg>
  );
}

/* ---------------- what form gives everyone ---------------- */

/** Your plan: a desk calendar with this week's sessions on it. */
export function PlanArt({ width, height }: ArtProps) {
  const days = [c.grass, c.grass, c.sun, c.hillMid, c.sun, c.hillMid];
  return (
    <Svg width={width} height={height} viewBox="0 0 66 68">
      <Path d="M10 64 L16 14 L52 14 L62 66 Z" fill={c.blue} />
      <Paper d="M6 11 L58 9 C59.5 28 60.5 46 61.5 62 L3 64 C4 46 5 28 6 11 Z" fill={c.white} />
      <Path d="M6 11 L58 9 L59 22.5 L5.2 24 Z" fill={c.coral} />
      {[18, 32, 46].map((x) => <Path key={x} d={`M${x} 4 V14`} stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" />)}
      {days.map((fill, index) => (
        <Rect key={index} x={11 + (index % 3) * 15.4} y={30 + Math.floor(index / 3) * 15} width={12} height={11} rx={4} fill={fill} />
      ))}
      {[17, 32.4].map((x) => (
        <Path key={x} d={`M${x - 2.6} 35.6 L${x - 0.4} 38 L${x + 3.4} 33`} stroke={c.white} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/** Your history: a page of paper bars, each one a little different. */
export function HistoryArt({ width, height }: ArtProps) {
  const bars: readonly (readonly [number, number, string])[] = [[12, 15, c.aqua], [24, 23, c.sun], [36, 19, c.coral], [48, 32, c.grass]];
  return (
    <Svg width={width} height={height} viewBox="0 0 66 66">
      <Paper d="M8 8 C24 4 44 4 59 8 C61 26 61.5 44 62 60 L3 61 C4 42 5 26 8 8 Z" fill={c.sunSoft} />
      <Path d="M9 54 H56" stroke={c.white} strokeWidth={3} strokeLinecap="round" />
      {bars.map(([x, tall, fill]) => (
        <Path key={x} d={`M${x} 53 V${57 - tall - 4} Q${x} ${53 - tall} ${x + 4.5} ${53 - tall} Q${x + 9} ${53 - tall} ${x + 9} ${57 - tall - 4} V53 Z`} fill={fill}
          stroke={c.cut} strokeWidth={1.2} />
      ))}
    </Svg>
  );
}

/** A dumbbell resting beside the mat. */
export function BellArt({ width, height }: ArtProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 48 27">
      <Paper d="M13 10.5 H35 V15.5 H13 Z" fill={art.pageEdge} drop={2} />
      <Paper d="M6 5 Q6 2.5 9 2.5 H13 Q16 2.5 16 5 V21 Q16 23.5 13 23.5 H9 Q6 23.5 6 21 Z" fill={c.blue} drop={2} />
      <Paper d="M32 5 Q32 2.5 35 2.5 H39 Q42 2.5 42 5 V21 Q42 23.5 39 23.5 H35 Q32 23.5 32 21 Z" fill={c.blue} drop={2} />
      <Paper d="M2.5 9 Q2.5 7 4.5 7 H6 V19 H4.5 Q2.5 19 2.5 17 Z" fill={art.gold} drop={1.4} />
      <Paper d="M45.5 9 Q45.5 7 43.5 7 H42 V19 H43.5 Q45.5 19 45.5 17 Z" fill={art.gold} drop={1.4} />
    </Svg>
  );
}

/* ---------------- small drawings on the page ---------------- */

/** The same three extras, small, for the pieces under the scene. */
export function ExtraGlyph({ id, size }: { id: 'coach' | 'review' | 'group'; size: number }) {
  return (
    <Svg width={size * 1.3} height={size} viewBox="0 0 52 40">
      {id === 'coach' ? (
        <>
          <Paper d="M14 4 H38 C46 4 49 9 49 16 C49 24 45 28 38 28 H24 C21 33 17 36 10 37 C13 33 14 30 13 28 C7 27 3 23 3 16 C3 9 7 4 14 4 Z" fill={c.white} drop={2} />
          {[8, 15, 11, 17, 7].map((tall, index) => (
            <Rect key={index} x={13.5 + index * 5.6} y={16 - tall / 2} width={3.4} height={tall} rx={1.7} fill={c.leaf} />
          ))}
        </>
      ) : id === 'review' ? (
        <>
          <Paper d={roundRect(5, 4, 42, 31, 9)} fill={c.white} drop={2} />
          <Path d="M11 15 V13 Q11 10 14 10 H16 M36 10 H38 Q41 10 41 13 V15 M11 24 V26 Q11 29 14 29 H16 M36 29 H38 Q41 29 41 26 V24" stroke={c.leaf} strokeWidth={2.4}
            fill="none" strokeLinecap="round" />
          <Path d="M29 12 C22 14 20 19 22 26" stroke={c.coral} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Circle cx={22} cy={26} r={3.6} fill={c.coral} stroke={c.white} strokeWidth={1.4} />
        </>
      ) : (
        <>
          {([[13, c.blue, art.skinDeep, art.hairDark], [39, c.grass, c.skin, art.hairWarm], [26, c.coral, art.skinLight, art.hairGrey]] as const).map(([x, shirt, skin, hair]) => {
            const near = x === 26 ? 0 : 3;
            return (
              <G key={x} transform={`translate(${x} ${near})`}>
                <Paper d="M-11 36 C-11 26 -7 21 0 21 C7 21 11 26 11 36 Z" fill={shirt} drop={1.4} />
                <Circle cx={0} cy={13} r={7.6} fill={skin} stroke={c.cut} strokeWidth={1.4} />
                <Path d="M-7.8 12 C-8 3 8 3 7.8 12 C4 8.6 -3 8.4 -7.8 12 Z" fill={hair} />
              </G>
            );
          })}
        </>
      )}
    </Svg>
  );
}

/** One loose calendar leaf, or a year's pad of them. */
export function LeafArt({ id, size }: { id: 'monthly' | 'yearly'; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      {id === 'yearly' ? (
        <>
          <Paper d={roundRect(11, 11, 28, 28, 7)} fill={c.aqua} drop={1.6} />
          <Paper d={roundRect(8.5, 8.5, 28, 28, 7)} fill={c.sun} drop={1.6} />
        </>
      ) : null}
      <Paper d={roundRect(6, 6, 28, 28, 7)} fill={c.white} drop={1.8} />
      <Path d="M6.8 13 Q6.8 6.8 13 6.8 H27 Q33.2 6.8 33.2 13 V15 H6.8 Z" fill={id === 'yearly' ? c.grass : c.coral} />
      {(id === 'yearly' ? [[13, 20], [20, 20], [27, 20], [13, 27], [20, 27], [27, 27]] : [[20, 24]]).map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={id === 'yearly' ? 2.4 : 5.4} fill={id === 'yearly' ? c.grass : c.sun} />
      ))}
    </Svg>
  );
}

/** Two paper hills along the bottom of the page. Their trees grow with their height. */
export function PaperGround({ width, height }: { width: number; height: number }) {
  const grown = Math.max(1, height / book.ground);
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Paper d={`M-6 ${height * 0.52} C${width * 0.2} ${height * 0.2} ${width * 0.42} ${height * 0.3} ${width * 0.6} ${height * 0.46} C${width * 0.78} ${height * 0.6} ${width * 0.9} ${height * 0.34} ${width + 6} ${height * 0.4} V${height + 6} H-6 Z`}
        fill={c.hillMid} drop={-2.5} />
      <Tree x={width * 0.9} y={height * 0.72} s={0.74 * grown} tone={c.grass} />
      <Tree x={width * 0.82} y={height * 0.76} s={0.5 * grown} tone={c.leaf} />
      <Paper d={`M-6 ${height * 0.86} C${width * 0.24} ${height * 0.68} ${width * 0.5} ${height * 0.92} ${width * 0.72} ${height * 0.8} C${width * 0.86} ${height * 0.72} ${width * 0.95} ${height * 0.78} ${width + 6} ${height * 0.82} V${height + 6} H-6 Z`}
        fill={c.hillNear} drop={-2.5} />
    </Svg>
  );
}

/** A paper ticket: notched where the stub tears off, with a scalloped outer edge. */
export function TicketArt({ width, height, stub, notch, radius, tooth, sun }: {
  width: number; height: number; stub: number; notch: number; radius: number; tooth: number; sun: number;
}) {
  const fold = width - stub;
  const inset = 6;
  const teeth = Math.max(3, Math.floor((height - inset * 2 - tooth) / (tooth * 2)));
  const step = (height - inset * 2) / teeth;
  let edge = '';
  for (let i = 0; i < teeth; i += 1) edge += ` q${-tooth} ${step / 2} 0 ${step}`;
  const right = width - 4;
  const d = `M${4 + radius} 3 H${fold - notch} a${notch} ${notch} 0 0 0 ${notch * 2} 0 H${right} V${inset}${edge} V${height - 5} H${fold + notch} a${notch} ${notch} 0 0 0 ${-notch * 2} 0 H${4 + radius} Q4 ${height - 5} 4 ${height - 5 - radius} V${3 + radius} Q4 3 ${4 + radius} 3 Z`;
  const holes = Math.max(3, Math.floor((height - notch * 2 - 16) / 12));
  const from = notch + 12;
  const gap = (height - from * 2) / (holes - 1);
  return (
    <Svg width={width} height={height}>
      <Path d={d} fill={c.shade} transform="translate(1.5 4)" />
      <Path d={d} fill={c.sunSoft} stroke={c.cut} strokeWidth={2} strokeLinejoin="round" />
      {Array.from({ length: holes }, (_, index) => <Circle key={index} cx={fold} cy={from + index * gap} r={2.4} fill={c.dawn} />)}
      <Circle cx={fold + stub / 2 - 2} cy={height / 2 + 1.5} r={sun / 2} fill={c.shade} />
      <Circle cx={fold + stub / 2 - 2} cy={height / 2} r={sun / 2} fill={c.sun} stroke={c.cut} strokeWidth={1.6} />
    </Svg>
  );
}
