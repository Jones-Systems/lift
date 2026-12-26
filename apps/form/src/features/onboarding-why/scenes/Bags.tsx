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
const BEAM: Spring = { stiffness: 46, damping: 6, mass: 1 }, HANG: Spring = { stiffness: 60, damping: 5, mass: 1 }, CLOTH: Spring = { stiffness: 120, damping: 15, mass: 1 };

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
  bread: { w: 20, h: 80, art: <><Path d="M10 0Q20 3 19 40T11 80 1 41 10 0Z" fill="#c78d4c" /><Path d="M10 0Q20 3 19 40T11 80Q13 40 10 0Z" fill="#a9713a" /><Path d="M4.6 17L14 10M3.6 31L16 23M3.6 45L16.4 37M4.6 58L16 51" stroke="#ecd0a0" strokeWidth={2.8} strokeLinecap="round" /></> },
  carrots: { w: 34, h: 72, art: <><Path d="M15 30Q4 20 3 4M16 30Q12 12 15 0M18 30Q20 12 24 2M19 30Q30 20 32 8" stroke={c.leafDeep} strokeWidth={2.6} strokeLinecap="round" fill="none" /><Path d="M3 4l-3 5M3 4l4 5M8 18l-5 1M15 0l-3 6M15 0l3 5M24 2l-4 5M24 2l3 6M32 8l-5 4M30 16l4 3" stroke={c.leaf} strokeWidth={2.2} strokeLinecap="round" /><Path d="M5 32Q10 27 16 31L12 68Q4 50 5 32Z" fill="#c96f34" /><Path d="M14 31Q22 26 28 32 28 52 20 70 14 52 14 31Z" fill="#da8543" /><Path d="M16 40H21M17 48H22" stroke="#b85f2a" strokeWidth={1.4} strokeLinecap="round" /></> },
  cabbage: { w: 42, h: 40, art: <><Path d="M21 1Q40 2 41 20T21 39 1 20 21 1Z" fill="#5f8f5f" /><Path d="M7 10Q20 -1 34 8 24 18 22 39 8 37 3 27 1 17 7 10Z" fill="#8fb383" /><Path d="M33 8Q16 14 20 38M22 18Q14 18 7 13M20 27Q12 27 5 24M27 13Q34 16 39 15" stroke="#c9dcbb" strokeWidth={1.7} fill="none" strokeLinecap="round" /></> },
  orange: { w: 30, h: 31, art: <><Circle cx={15} cy={16} r={14.5} fill="#d5772f" /><Path d="M15 1.5A14.5 14.5 0 0 0 5 26.6Q22 26 26 6.6A14.4 14.4 0 0 0 15 1.5Z" fill="#e5903f" /><Path d="M15 3L12 6.4H18Z" fill={c.pine} /><Path d="M8 12Q9.6 8.6 12.6 7.8" stroke="#f6c48a" strokeWidth={2.2} strokeLinecap="round" fill="none" /></> },
  milk: { w: 28, h: 60, art: <><Path d="M9 8H19V18Q27 25 27 33V54Q27 60 21 60H7Q1 60 1 54V33Q1 25 9 18Z" fill="#dfe9e4" /><Path d="M3 32H25V54Q25 58 21 58H7Q3 58 3 54Z" fill="#fbfaf4" /><Path d="M19 18Q27 25 27 33V54Q27 60 21 60H18Q23 44 19 18Z" fill="#b9cec8" opacity={0.7} /><Path d="M7.6 2H20.4L21 9H7Z" fill={tone.slate} /><Path d="M6 26Q6 23 9 20" stroke={c.white} strokeWidth={2.4} strokeLinecap="round" fill="none" /></> },
  leek: { w: 36, h: 90, art: <><Path d="M17 46Q4 30 1 6 12 12 18 28 17 10 22 -2 28 10 24 30 30 16 36 12 34 34 23 48Z" fill="#4c7f56" /><Path d="M14 44Q8 26 9 12 17 20 19 34M23 40Q30 28 32 18" stroke="#83a97c" strokeWidth={2} fill="none" strokeLinecap="round" /><Path d="M11 44H25L25.6 78Q24 85 18 85T10.6 78Z" fill="#eef0dc" /><Path d="M11 44H25L25.2 57Q18 60 11 57Z" fill="#bcd09b" /><Path d="M20 46Q22 64 19 84" stroke="#d3d6b8" strokeWidth={1.6} fill="none" /><Path d="M13 84L10 90M17 85V91M21 85L24 90" stroke="#cbc6a2" strokeWidth={1.4} strokeLinecap="round" /></> },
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
  const [cloth, shade, trim, inside] = side < 0 ? [tone.linen, tone.linenShade, c.rustDeep, '#a99873'] : [c.blueDeep, '#284c61', tone.oak, c.night];
  if (!front) return <><Path d="M22 44Q25 10 42 6 59 10 62 44" stroke={trim} strokeWidth={4} fill="none" /><Path d="M4 40Q42 34 80 40 42 47 4 40Z" fill={inside} /></>;
  return (
    <>
      <Path d="M4 40Q42 47 80 40L77 96Q76 102 70 102H14Q8 102 7 96Z" fill={cloth} /><Path d="M80 40L77 96Q76 102 70 102H56Q68 74 64 43.4Z" fill={shade} />
      <Path d="M7 96Q42 91 77 96 76 102 70 102H14Q8 102 7 96Z" fill={side < 0 ? c.blueDeep : '#1f3d50'} /><Path d="M4.4 46.4Q42 53.4 79.6 46.4" stroke={side < 0 ? '#b9a67f' : '#7fa0b1'} strokeWidth={1.2} strokeDasharray="3 2.6" fill="none" />
      <Path d="M19 43.6H25L26 60H20.4ZM59 43.6H65L63.6 60H58Z" fill={trim} /><Path d="M21.6 56H24.4M59.6 56H62.4" stroke={tone.brassPale} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M30 66Q34 80 31 92M50 64Q47 78 50 90" stroke={side < 0 ? '#cdbd9b' : '#2b5067'} strokeWidth={2} fill="none" strokeLinecap="round" />
    </>
  );
}

function Beam({ a }: { a: SharedValue<number> }) {
  const pose = useDerivedValue<Pose>(() => ({ r: a.value }));
  return (
    <>
      <Part x={PX - 118} y={PY - 12} w={236} h={26} pose={pose} origin={[118, 12]}>
        <Path d="M6 8Q60 3 118 0 176 3 230 8V15Q176 19 118 23 60 19 6 15Z" fill={tone.oakDeep} transform="translate(0 2)" /><Path d="M6 8Q60 3 118 0 176 3 230 8V13Q176 17 118 20 60 17 6 13Z" fill={tone.oak} />
        <Path d="M26 9Q70 5 104 4.4M136 5Q170 6 206 9.6" stroke={tone.oakPale} strokeWidth={1.7} strokeLinecap="round" fill="none" />
        <Path d="M0 6H16V17H0Q-3 11 0 6ZM236 6H220V17H236Q239 11 236 6Z" fill={tone.brass} /><Path d="M0 13H16V17H0ZM220 13H236V17H220Z" fill={tone.brassDeep} />
        <Path d="M10 16V21Q10 24 13 24M226 16V21Q226 24 223 24" stroke={tone.brassDeep} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      </Part>
      <Part x={PX - 9} y={PY} w={18} h={56} pose={pose} origin={[9, 0]}><Path d="M7 4H11L9.8 50H8.2Z" fill={c.ink} /><Circle cx={9} cy={0} r={9} fill={tone.brass} /><Circle cx={9} cy={0} r={8.2} fill="none" stroke={tone.brassDeep} strokeWidth={1.6} /><Circle cx={9} cy={0} r={3} fill={tone.brassDeep} /></Part>
    </>
  );
}

/** The post, its brass collar and the dial the needle points to. */
function Post() {
  const marks = [-15, -10, -5, 0, 5, 10, 15].map((d) => { const s = Math.sin(d * RAD), k = Math.cos(d * RAD), r = d === 0 ? 49 : 52; return `M${(40 + s * r).toFixed(1)} ${(8 + k * r).toFixed(1)}L${(40 + s * 57).toFixed(1)} ${(8 + k * 57).toFixed(1)}`; }).join('');
  return (
    <Cut x={PX - 40} y={PY - 8} w={80} h={TABLE - PY + 14} order={2}>
      <Ellipse cx={42} cy={131} rx={40} ry={5} fill={c.shadow} />
      <Path d="M33 0Q40 -5 47 0L49 116H31Z" fill={tone.oakDeep} /><Path d="M33 0Q38 -4 41 -2L40 116H31Z" fill="#a67a48" />
      <Path d="M20 46Q40 38 60 46L62 66Q40 76 18 66Z" fill={tone.brassDeep} transform="translate(0 1.6)" /><Path d="M20 46Q40 38 60 46L62 66Q40 76 18 66Z" fill="#f4e6c2" stroke={tone.brass} strokeWidth={2.4} strokeLinejoin="round" /><Path d={marks} stroke={c.ink} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M28 88H52V95H28Z" fill={tone.brass} /><Path d="M28 92.6H52V95H28Z" fill={tone.brassDeep} />
      <Path d="M22 118Q30 108 40 108T58 118L66 128Q40 134 14 128Z" fill={tone.oakDeep} /><Path d="M22 118Q30 108 40 108 40 122 38 131 24 130 14 128Z" fill="#a67a48" />
    </Cut>
  );
}

function Art({ p, reduce }: SceneProps) {
  const headroom = useHeadroom();
  const q = useRun(p, reduce, sent, TRIP);
  const a = usePlace(q, reduce, tip, BEAM, { from: -9, end: 3 });
  const r = useAnswer(q, reduce, filled, 3.4, HANG);
  const full = usePlace(q, reduce, filled, CLOTH, { end: 3 });
  return (
    <>
      <Cut x={168} y={10 - Math.min(26, headroom)} w={210} h={34} order={0} hinge="top"><Path d="M8 26Q2 18 18 16 30 6 52 11 74 0 98 8 122 2 134 12 160 10 168 18 190 18 186 26Z" fill="#dae9bf" /></Cut>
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
        <Path d="M0 130V44Q120 8 250 34T470 22 690 36 950 14V130Z" fill="#a7c4ae" /><Path d="M0 130V70Q140 34 300 58T560 50 760 62 950 48V130Z" fill="#b4c98a" />
        <Path d="M0 130V100Q180 74 360 92T640 84 950 96V130Z" fill="#93b16f" /><Path d="M360 92Q500 70 640 84M300 58Q420 74 470 88M700 62Q690 76 640 84" stroke="#a5bf7e" strokeWidth={2.4} fill="none" />
      </Cut>
      <Cut x={52} y={62} w={70} h={84} order={0.6}>{[[8, 60, 1], [22, 74, 1.1], [38, 66, 0.96], [52, 52, 0.8]].map(([x, h, s]) => <Path key={x} d={`M${x} 82Q${x - 7 * s} ${82 - h * 0.4} ${x} ${82 - h}Q${x + 7 * s} ${82 - h * 0.4} ${x} 82Z`} fill={x === 22 ? c.pine : '#3a6f58'} />)}</Cut>
      <Cut x={222} y={102} w={92} h={50} order={0.8}>
        <Path d="M6 18V48M86 18V48M46 18V48" stroke={tone.oakDeep} strokeWidth={2.6} /><Path d="M6 32H86V46H6Z" fill={tone.oak} /><Path d="M6 32H86V35H6Z" fill={tone.oakDeep} />
        <Path d="M10 4H82L90 20H2Z" fill={tone.linen} /><Path d="M10 4H19L13 20H2ZM28 4H37L35 20H24ZM46 4H55L57 20H46ZM64 4H73L79 20H68Z" fill={tone.terracotta} /><Path d="M2 20H90V24H2Z" fill="#8d4629" />
        <Path d="M12 32Q14 27 18 32M20 32Q22 27 26 32M30 32Q33 26 37 32M52 32Q55 27 59 32M61 32Q64 26 68 32M70 32Q73 27 77 32" stroke="#d5772f" strokeWidth={3.4} strokeLinecap="round" fill="none" />
      </Cut>
    </>
  );
}

export const bags: SceneDef = { Art, mood: mood.meadow, tab: { label: 'Share the shopping between two bags', from: 'All on one side', to: 'Shared and level' } };
