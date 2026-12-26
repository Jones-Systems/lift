// Bags: a market balance with all the shopping in one bag. Pulling the tab moves things across one at a time;
// the beam has real weight, so it passes level once and settles, and the needle comes to rest at the middle.
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, Path } from 'react-native-svg';
import { Cut, useHeadroom, type Pose, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { part, Part, RAD, Rig, span, tone, useAnswer, usePlace, useRun, WIDE, type Spring } from './goalParts';

const PX = 190, PY = 62, ARM = 108, STRAP = 34, TABLE = 186;
/** Three things go across, one to each stop of the tab, so nothing is ever left hanging in the air. */
function sent(p: number): number { 'worklet'; return p < 0.1 ? 0 : p < 0.45 ? 1 : p < 0.8 ? 2 : 3; }
const TRIP = 780;

/** The beam's resting angle: how much more is on the left than on the right. A thing in the air pulls on neither. */
function tip(q: number): number {
  'worklet';
  const gone = Math.floor(q + 0.82) + Math.floor(q + 0.1);
  return -14.5 * Math.pow(Math.max(0, 6 - gone) / 6, 0.85);
}
function filled(q: number): number { 'worklet'; return Math.floor(q + 0.1); }
const BEAM: Spring = { stiffness: 46, damping: 8.6, mass: 1 }, HANG: Spring = { stiffness: 60, damping: 8, mass: 1 }, CLOTH: Spring = { stiffness: 120, damping: 20, mass: 1 };

/** Where a bag's opening hangs, and how far it swings. `side` -1 is the left bag. */
function bagAt(side: number, a: number, r: number): { x: number; y: number } {
  'worklet';
  const hx = PX + Math.cos(a * RAD) * ARM * side - Math.sin(a * RAD) * 6;
  const hy = PY + Math.sin(a * RAD) * ARM * side + Math.cos(a * RAD) * 6;
  return { x: hx - Math.sin(r * RAD) * STRAP, y: hy + Math.cos(r * RAD) * STRAP };
}

type Slot = readonly [x: number, y: number, r: number];
/** A thing's place in a bag, on the canvas. */
function slotAt(side: number, slot: Slot, a: number, r: number): Slot {
  'worklet';
  const bag = bagAt(side, a, r);
  const cos = Math.cos(r * RAD), sin = Math.sin(r * RAD);
  return [bag.x + slot[0] * cos - slot[1] * sin, bag.y + slot[0] * sin + slot[1] * cos, r + slot[2]];
}

/* ---------------- shopping ---------------- */

export const FOOD = {
  bread: { w: 20, h: 80, art: <><Path d="M10 0Q20 3 19 40T11 80 1 41 10 0Z" fill="#be9160" /><Path d="M10 0Q20 3 19 40T11 80Q13 40 10 0Z" fill="#a1754c" /><Path d="M4.6 17L14 10M3.6 31L16 23M3.6 45L16.4 37M4.6 58L16 51" stroke="#e8d1a9" strokeWidth={2.8} strokeLinecap="round" /></> },
  carrots: { w: 34, h: 72, art: <><Path d="M15 30Q4 20 3 4M16 30Q12 12 15 0M18 30Q20 12 24 2M19 30Q30 20 32 8" stroke={c.leafDeep} strokeWidth={2.6} strokeLinecap="round" fill="none" /><Path d="M3 4l-3 5M3 4l4 5M8 18l-5 1M15 0l-3 6M15 0l3 5M24 2l-4 5M24 2l3 6M32 8l-5 4M30 16l4 3" stroke={c.leaf} strokeWidth={2.2} strokeLinecap="round" /><Path d="M5 32Q10 27 16 31L12 68Q4 50 5 32Z" fill="#bc774e" /><Path d="M14 31Q22 26 28 32 28 52 20 70 14 52 14 31Z" fill="#cd8c5d" /><Path d="M16 40H21M17 48H22" stroke="#ab6743" strokeWidth={1.4} strokeLinecap="round" /></> },
  cabbage: { w: 42, h: 40, art: <><Path d="M21 1Q40 2 41 20T21 39 1 20 21 1Z" fill="#668c66" /><Path d="M7 10Q20 -1 34 8 24 18 22 39 8 37 3 27 1 17 7 10Z" fill="#93b18a" /><Path d="M33 8Q16 14 20 38M22 18Q14 18 7 13M20 27Q12 27 5 24M27 13Q34 16 39 15" stroke="#cadbbd" strokeWidth={1.7} fill="none" strokeLinecap="round" /></> },
  orange: { w: 30, h: 31, art: <><Circle cx={15} cy={16} r={14.5} fill="#c6804f" /><Path d="M15 1.5A14.5 14.5 0 0 0 5 26.6Q22 26 26 6.6A14.4 14.4 0 0 0 15 1.5Z" fill="#d7975f" /><Path d="M15 3L12 6.4H18Z" fill={c.pine} /><Path d="M8 12Q9.6 8.6 12.6 7.8" stroke="#ecc496" strokeWidth={2.2} strokeLinecap="round" fill="none" /></> },
  milk: { w: 28, h: 60, art: <><Path d="M9 8H19V18Q27 25 27 33V54Q27 60 21 60H7Q1 60 1 54V33Q1 25 9 18Z" fill="#dfe9e4" /><Path d="M3 32H25V54Q25 58 21 58H7Q3 58 3 54Z" fill="#fbfaf4" /><Path d="M19 18Q27 25 27 33V54Q27 60 21 60H18Q23 44 19 18Z" fill="#b9cec8" opacity={0.7} /><Path d="M7.6 2H20.4L21 9H7Z" fill={tone.slate} /><Path d="M6 26Q6 23 9 20" stroke={c.white} strokeWidth={2.4} strokeLinecap="round" fill="none" /></> },
  leek: { w: 36, h: 90, art: <><Path d="M17 46Q4 30 1 6 12 12 18 28 17 10 22 -2 28 10 24 30 30 16 36 12 34 34 23 48Z" fill="#547d5b" /><Path d="M14 44Q8 26 9 12 17 20 19 34M23 40Q30 28 32 18" stroke="#88a782" strokeWidth={2} fill="none" strokeLinecap="round" /><Path d="M11 44H25L25.6 78Q24 85 18 85T10.6 78Z" fill="#eef0dc" /><Path d="M11 44H25L25.2 57Q18 60 11 57Z" fill="#becfa3" /><Path d="M20 46Q22 64 19 84" stroke="#d3d6b9" strokeWidth={1.6} fill="none" /><Path d="M13 84L10 90M17 85V91M21 85L24 90" stroke="#cac6a5" strokeWidth={1.4} strokeLinecap="round" /></> },
} as const;

/** Heavy side first: what stays, then what travels. y is how far a thing's middle sits below the bag's rim. */
const STAYS = [['bread', [-22, -10, -11]], ['carrots', [23, -9, 12]], ['cabbage', [8, -7, 6]]] as const;
const TRAVELS = [['orange', [-9, -10, -8], [21, 0, 6]], ['milk', [-4, -13, -4], [0, -9, 4]], ['leek', [12, -25, 7], [-20, -16, -10]]] as const;

type Hanging = { a: SharedValue<number>; r: SharedValue<number> };

function Food({ kind, pose }: { kind: keyof typeof FOOD; pose: SharedValue<Pose> }) {
  const { w, h, art } = FOOD[kind];
  return <Part x={-w / 2} y={-h / 2} w={w} h={h} pose={pose} origin={[w / 2, h / 2]}>{art}</Part>;
}
function Stays({ kind, slot, a, r }: Hanging & { kind: keyof typeof FOOD; slot: Slot }) {
  const pose = useDerivedValue<Pose>(() => { const [x, y, turn] = slotAt(-1, slot, a.value, r.value); return { x, y, r: turn }; });
  return <Food kind={kind} pose={pose} />;
}
/** Lifted straight out, carried across and lowered in, the way a hand would do it. */
function Travels({ i, q, a, r }: Hanging & { i: 0 | 1 | 2; q: SharedValue<number> }) {
  const [kind, from, to] = TRAVELS[i];
  const pose = useDerivedValue<Pose>(() => {
    const t = part(q.value, i, i + 1);
    const one = slotAt(-1, from, a.value, r.value), two = slotAt(1, to, a.value, -r.value);
    const across = span(t, 0.16, 0.84);
    const up = span(t, 0.02, 0.34) * (1 - span(t, 0.62, 0.98));
    const base = one[1] + (two[1] - one[1]) * across;
    return { x: one[0] + (two[0] - one[0]) * across, y: base + (30 - base) * up, r: one[2] + (two[2] - one[2]) * across + (i === 2 ? 58 * up : 0) };
  });
  return <Food kind={kind} pose={pose} />;
}

/* ---------------- the balance and its bags ---------------- */

function Bag({ side, a, r, full, front }: Hanging & { side: -1 | 1; full: SharedValue<number>; front?: boolean }) {
  const pose = useDerivedValue<Pose>(() => { const { x, y } = bagAt(side, a.value, -side * r.value); return { x, y, r: -side * r.value, sx: side < 0 ? 1 : 0.85 + full.value * 0.05 }; });
  return <Part x={-42} y={-40} w={84} h={104} pose={pose} origin={[42, 40]}><BagArt side={side} front={front} /></Part>;
}
/** The canvas bag on 84 × 104: its handles and dark inside, or its front. Things go between the two. */
export function BagArt({ side, front }: { side: -1 | 1; front?: boolean }) {
  const [cloth, shade, trim, inside] = side < 0 ? [tone.linen, tone.linenShade, c.rustDeep, '#a79878'] : [c.blueDeep, '#2d4c5e', tone.oak, c.night];
  if (!front) return <><Path d="M22 44Q25 10 42 6 59 10 62 44" stroke={trim} strokeWidth={2.8} fill="none" /><Path d="M4 40Q42 34 80 40 42 47 4 40Z" fill={inside} /></>;
  return (
    <>
      <Path d="M4 40Q42 47 80 40L77 96Q76 102 70 102H14Q8 102 7 96Z" fill={cloth} /><Path d="M80 40L77 96Q76 102 70 102H56Q68 74 64 43.4Z" fill={shade} />
      <Path d="M7 96Q42 91 77 96 76 102 70 102H14Q8 102 7 96Z" fill={side < 0 ? c.blueDeep : '#223d4e'} /><Path d="M4.4 46.4Q42 53.4 79.6 46.4" stroke={side < 0 ? '#b7a684' : '#81a0b0'} strokeWidth={1.2} strokeDasharray="3 2.6" fill="none" />
      <Path d="M20 43.8H24.6L25.2 58H21ZM59.4 43.8H64L63 58H58.8Z" fill={trim} /><Path d="M22 54.6H24.2M59.8 54.6H62" stroke={tone.brassPale} strokeWidth={1.3} strokeLinecap="round" />
      <Path d="M30 66Q34 80 31 92M50 64Q47 78 50 90" stroke={side < 0 ? '#ccbd9e' : '#305064'} strokeWidth={2} fill="none" strokeLinecap="round" />
    </>
  );
}

function Beam({ a }: { a: SharedValue<number> }) {
  const pose = useDerivedValue<Pose>(() => ({ r: a.value }));
  return (
    <>
      <Part x={PX - 118} y={PY - 12} w={236} h={26} pose={pose} origin={[118, 12]}>
        <Path d="M6 8.6Q60 5 118 2 176 5 230 8.6V14.4Q176 17 118 20 60 17 6 14.4Z" fill={tone.oakDeep} transform="translate(0 2)" /><Path d="M6 8.6Q60 5 118 2 176 5 230 8.6V12.8Q176 15 118 17.4 60 15 6 12.8Z" fill={tone.oak} />
        <Path d="M26 9.6Q70 6.6 104 5.6M136 6Q170 7 206 10" stroke={tone.oakPale} strokeWidth={1.2} strokeLinecap="round" fill="none" />
        <Path d="M2 7H15V16H2Q0 11.4 2 7ZM234 7H221V16H234Q236 11.4 234 7Z" fill={tone.brass} /><Path d="M1.6 13H15V16H2ZM221 13H234.4L234 16H221Z" fill={tone.brassDeep} />
        <Path d="M10 16V21Q10 24 13 24M226 16V21Q226 24 223 24" stroke={tone.brassDeep} strokeWidth={1.9} fill="none" strokeLinecap="round" />
      </Part>
      <Part x={PX - 9} y={PY} w={18} h={56} pose={pose} origin={[9, 0]}><Path d="M7.8 4H10.2L9.4 50H8.6Z" fill={c.ink} /><Circle cx={9} cy={0} r={7.4} fill={tone.brass} /><Circle cx={9} cy={0} r={6.6} fill="none" stroke={tone.brassDeep} strokeWidth={1.2} /><Circle cx={9} cy={0} r={2} fill={tone.brassDeep} /></Part>
    </>
  );
}

/** The post, its brass collar and the dial the needle points to. */
function Post() {
  const marks = [-15, -10, -5, 0, 5, 10, 15].map((d) => { const s = Math.sin(d * RAD), k = Math.cos(d * RAD), r = d === 0 ? 49 : 52; return `M${(40 + s * r).toFixed(1)} ${(8 + k * r).toFixed(1)}L${(40 + s * 57).toFixed(1)} ${(8 + k * 57).toFixed(1)}`; }).join('');
  return (
    <Cut x={PX - 40} y={PY - 8} w={80} h={TABLE - PY + 14} order={2}>
      <Ellipse cx={42} cy={131} rx={40} ry={5} fill={c.shadow} />
      <Path d="M34.6 0Q40 -4 45.4 0L47 116H33Z" fill={tone.oakDeep} /><Path d="M34.6 0Q38 -3 41 -1.6L40 116H33Z" fill="#a07c55" />
      <Path d="M20 46Q40 38 60 46L62 66Q40 76 18 66Z" fill={tone.brassDeep} transform="translate(0 1.6)" /><Path d="M20 46Q40 38 60 46L62 66Q40 76 18 66Z" fill="#f3e6c6" stroke={tone.brass} strokeWidth={1.8} strokeLinejoin="round" /><Path d={marks} stroke={c.ink} strokeWidth={1.2} strokeLinecap="round" />
      <Path d="M30 88H50V93H30Z" fill={tone.brass} /><Path d="M30 91.4H50V93H30Z" fill={tone.brassDeep} />
      <Path d="M24 121Q32 116 33 106H47Q48 116 56 121H64V130H16V121Z" fill={tone.oakDeep} /><Path d="M24 121Q32 116 33 106H40V130H16V121Z" fill="#a07c55" />
    </Cut>
  );
}

function Art({ p, reduce }: SceneProps) {
  const headroom = useHeadroom();
  const q = useRun(p, reduce, sent, TRIP);
  const a = usePlace(q, reduce, tip, BEAM, { from: -9, end: 3 });
  const r = useAnswer(q, reduce, filled, 2.4, HANG);
  const full = usePlace(q, reduce, filled, CLOTH, { end: 3 });
  return (
    <>
      <Cut x={168} y={10 - Math.min(26, headroom)} w={210} h={34} order={0} hinge="top"><Path d="M8 26Q2 18 18 16 30 6 52 11 74 0 98 8 122 2 134 12 160 10 168 18 190 18 186 26Z" fill={c.white} opacity={0.35} /></Cut>
      <Country />
      {/* the counter everything stands on */}
      <Cut x={WIDE.x} y={TABLE - 8} w={WIDE.w} h={60} order={1}><Path d={`M0 6H${WIDE.w}V60H0Z`} fill={tone.oakDeep} /><Path d={`M0 0H${WIDE.w}V16H0Z`} fill={tone.oak} /><Path d="M60 5H200M260 9H330M430 5H560M640 10H760" stroke={tone.oakPale} strokeWidth={1.6} strokeLinecap="round" /></Cut>
      <Post />
      <Rig x={0} y={0} w={390} h={TABLE + 2} order={3} still={reduce}><Beam a={a} /><Bag side={-1} a={a} r={r} full={full} /><Bag side={1} a={a} r={r} full={full} /></Rig>
      <Rig x={0} y={0} w={390} h={TABLE + 2} order={4.4} still={reduce}>
        {STAYS.map(([kind, slot]) => <Stays key={kind} kind={kind} slot={slot} a={a} r={r} />)}
        <Travels i={2} q={q} a={a} r={r} /><Travels i={1} q={q} a={a} r={r} /><Travels i={0} q={q} a={a} r={r} />
      </Rig>
      <Rig x={0} y={0} w={390} h={TABLE + 2} order={3} still={reduce}><Bag front side={-1} a={a} r={r} full={full} /><Bag front side={1} a={a} r={r} full={full} /></Rig>
    </>
  );
}

/** Fields, a line of poplars and a market stall. */
function Country() {
  return (
    <>
      <Cut x={WIDE.x} y={64} w={WIDE.w} h={130} order={0}>
        <Path d="M0 130V44Q120 8 250 34T470 22 690 36 950 14V130Z" fill="#a8c3af" /><Path d="M0 130V70Q140 34 300 58T560 50 760 62 950 48V130Z" fill="#b6c795" />
        <Path d="M0 130V100Q180 74 360 92T640 84 950 96V130Z" fill="#97af7b" /><Path d="M360 92Q500 70 640 84M300 58Q420 74 470 88M700 62Q690 76 640 84" stroke="#a8bd8a" strokeWidth={2.4} fill="none" />
      </Cut>
      <Cut x={52} y={62} w={70} h={84} order={0.6}>{[[8, 60, 1], [22, 74, 1.1], [38, 66, 0.96], [52, 52, 0.8]].map(([x, h, s]) => <Path key={x} d={`M${x} 82Q${x - 7 * s} ${82 - h * 0.4} ${x} ${82 - h}Q${x + 7 * s} ${82 - h * 0.4} ${x} 82Z`} fill={x === 22 ? c.pine : '#426d5a'} />)}</Cut>
      <Cut x={222} y={102} w={92} h={50} order={0.8}>
        <Path d="M6 18V48M86 18V48M46 18V48" stroke={tone.oakDeep} strokeWidth={2.6} /><Path d="M6 32H86V46H6Z" fill={tone.oak} /><Path d="M6 32H86V35H6Z" fill={tone.oakDeep} />
        <Path d="M10 4H82L90 20H2Z" fill={tone.linen} /><Path d="M10 4H19L13 20H2ZM28 4H37L35 20H24ZM46 4H55L57 20H46ZM64 4H73L79 20H68Z" fill={tone.terracotta} /><Path d="M2 20H90V24H2Z" fill="#844c36" />
        <Path d="M12 32Q14 27 18 32M20 32Q22 27 26 32M30 32Q33 26 37 32M52 32Q55 27 59 32M61 32Q64 26 68 32M70 32Q73 27 77 32" stroke="#c6804f" strokeWidth={3.4} strokeLinecap="round" fill="none" />
      </Cut>
    </>
  );
}

export const bags: SceneDef = { Art, mood: mood.meadow, tab: { label: 'Share the shopping between two bags', from: 'All on one side', to: 'Shared and level' } };
