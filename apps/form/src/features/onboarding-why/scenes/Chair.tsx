// Chair: three seats of different heights. A folded blanket is lifted off each one in turn, always by the same
// height, and set down on the next. A dashed line stays above each seat to show the rise, and a slate keeps count.
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, Path } from 'react-native-svg';
import { Cut, type Pose, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { Boards, clamp, part, Part, Rig, span, tone, usePlace, useRun, WIDE, type Spring } from './goalParts';

const FLOOR = 193, RISE = 46;
/** Middle and height of each seat, and last the chest where the blanket is put away. */
const SEATS = [[90, 42], [174, 80], [240, 54], [320, 86]] as const;
const STAND = 880;

function stop(p: number): number { 'worklet'; return p < 0.1 ? 0 : p < 0.45 ? 1 : p < 0.8 ? 2 : 3; }

/** Up, across, and down onto the next seat. Every rise is the same. */
function blanketAt(q: number): Pose {
  'worklet';
  // A run can start a hair below its first stop, so the seat number is held to the seats there are.
  const i = clamp(Math.floor(q), 0, 2), t = q - i;
  const [x0, h0] = SEATS[i], [x1, h1] = SEATS[i + 1];
  const up = span(t, 0.06, 0.42), over = span(t, 0.36, 0.86), down = span(t, 0.62, 0.98);
  const top = h0 + RISE;
  return { x: x0 + (x1 - x0) * over, y: -(h0 + RISE * up + (h1 - top) * down), r: (over - down) * 5 - up * (1 - over) * 2 };
}
/** 1 while the blanket's weight is on seat `i`. */
function sat(i: number, q: number): number { 'worklet'; return Math.abs(q - i) < 0.09 ? 1 : 0; }
function onLow(q: number): number { 'worklet'; return sat(0, q); }
function onStool(q: number): number { 'worklet'; return sat(1, q); }
function onChair(q: number): number { 'worklet'; return sat(2, q); }
const SOFT: Spring = { stiffness: 150, damping: 21, mass: 1 };

/* ---------------- seats ---------------- */

/** A low easy chair in oak and denim, on 104 × 106. */
function LowChair({ q, reduce }: { q: SharedValue<number>; reduce: boolean }) {
  const give = usePlace(q, reduce, onLow, SOFT, { end: 3 });
  const cushion = useDerivedValue<Pose>(() => ({ sy: 1 - give.value * 0.16 }));
  return (
    <Rig x={38} y={FLOOR - 106} w={104} h={106} order={2} still={reduce}>
      <Part w={104} h={106}>
        <Ellipse cx={56} cy={105} rx={50} ry={4} fill={c.shadow} /><Path d="M76 60L84 104H80L70 62Z" fill="#6b4e33" />
        <Path d="M28 74L10 12Q8 3 16 2T28 8L48 70Z" fill={c.night} /><Path d="M24 73L7 14Q5 5 13 4T24 10L43 70Z" fill={c.blueDeep} /><Path d="M14 12Q18 40 31 70" stroke="#5f8095" strokeWidth={2} strokeLinecap="round" fill="none" />
      </Part>
      <Part x={22} y={62} w={74} h={22} pose={cushion} origin={[40, 21]}><Path d="M4 6Q36 -2 68 1 74 2 73 9T67 19Q36 18 6 22 0 21 0 14T4 6Z" fill={c.blueDeep} /><Path d="M3 14Q36 9 73 9 72 18 67 19 36 18 6 22 1 21 3 14Z" fill={c.night} /><Path d="M4 13.4Q36 8.4 72 8.6" stroke="#5f8095" strokeWidth={1.6} fill="none" /></Part>
    </Rig>
  );
}
/** Its near arm and legs, drawn last, so the blanket comes up from behind them. */
function LowChairArm({ reduce }: { reduce: boolean }) {
  return (
    <Rig x={38} y={FLOOR - 106} w={104} h={106} order={2} still={reduce}>
      <Part w={104} h={106}>
        <Path d="M21 82.6L92 77V81L21 86.6Z" fill={tone.oakDeep} /><Path d="M25 42L17.4 104H21.4L30 44Z" fill={tone.oak} /><Path d="M85.4 40L93.4 104H97.2L90.6 39Z" fill={tone.oak} />
        <Path d="M12 41Q14 37.4 22 37.2L88 34.4Q96 34.4 98.6 38.4T93 41.8L18 43.6Q11 44 12 41Z" fill={tone.oakDeep} transform="translate(0 1.4)" /><Path d="M12 41Q14 37.4 22 37.2L88 34.4Q96 34.4 98.6 38.4T93 41L18 43Q11 43.4 12 41Z" fill={tone.oak} /><Path d="M22 39.4L86 36.6" stroke={tone.oakPale} strokeWidth={1.1} strokeLinecap="round" />
      </Part>
    </Rig>
  );
}

/** A tall kitchen stool with a woven seat, on 56 × 84. */
function Stool({ q, reduce }: { q: SharedValue<number>; reduce: boolean }) {
  const give = usePlace(q, reduce, onStool, SOFT, { end: 3 });
  const seat = useDerivedValue<Pose>(() => ({ y: give.value * 2.2 }));
  return (
    <Rig x={146} y={FLOOR - 82} w={56} h={82} order={2.4} still={reduce}>
      <Part w={56} h={82}>
        <Ellipse cx={29} cy={81} rx={28} ry={3.4} fill={c.shadow} /><Path d="M20 8L16 80H18.6L24 8ZM36 8L40 80H37.4L32 8Z" fill="#6b4e33" /><Path d="M8 58.6H48V61.2H8Z" fill={tone.oakDeep} /><Path d="M12 35H44V37H12Z" fill={tone.oakDeep} />
        <Path d="M8.6 6L2 81H5.4L13 6ZM47.4 6L54 81H50.6L43 6Z" fill={tone.oak} /><Path d="M11.8 8L4.6 81H5.4L13 8ZM44.2 8L51.4 81H50.6L43 8Z" fill={tone.oakDeep} />
      </Part>
      <Part w={56} h={12} pose={seat}><Path d="M4 0H52Q56 1 55 6T50 11H6Q2 11 1 6T4 0Z" fill="#c7aa78" /><Path d="M1 6Q28 9 55 6 54 11 50 11H6Q2 11 1 6Z" fill="#9d7e50" /><Path d="M12 1V10M20 1.4V10.6M28 1.4V11M36 1.4V10.6M44 1V10" stroke="#8a6d44" strokeWidth={1.3} /></Part>
    </Rig>
  );
}

/** A bent-wood dining chair seen from the side, on 66 × 100. */
export function DiningChair({ frame = c.pine, light = '#578877', dark = '#2b4a44' }: { frame?: string; light?: string; dark?: string }) {
  return (
    <>
      <Ellipse cx={32} cy={99} rx={32} ry={3.6} fill={c.shadow} />
      <Path d="M13 50L16 98H18.4L18 50Z" fill={dark} /><Path d="M45 50Q47 74 43.6 98H46Q50.4 74 48.6 50Z" fill={dark} />
      <Path d="M7 48L4 98H7L11.4 48Z" fill={frame} /><Path d="M6 74H52V76.4H6Z" fill={frame} />
      <Path d="M60 98Q50 74 50 52T60 8" stroke={frame} strokeWidth={3.9} fill="none" strokeLinecap="round" /><Path d="M22 24Q40 20 52 12T64 4" stroke={frame} strokeWidth={4.6} fill="none" strokeLinecap="round" /><Path d="M24 22.6Q40 18.6 51 11T62 4" stroke={light} strokeWidth={1.2} fill="none" strokeLinecap="round" /><Path d="M27 25Q29 36 24 48" stroke={frame} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    </>
  );
}
export const SEAT_PAD = <><Path d="M3 1H53Q57 2 56 6T52 10H5Q1 10 0 6T3 1Z" fill="#d2b27e" /><Path d="M0 6Q28 9 56 6 56 10 52 10H5Q1 10 0 6Z" fill="#a58455" /><Path d="M9 2L15 9M19 1.4L25 9.6M29 1.4L35 9.6M39 1.4L45 9.6" stroke="#917248" strokeWidth={1.2} /></>;

function Dining({ q, reduce }: { q: SharedValue<number>; reduce: boolean }) {
  const give = usePlace(q, reduce, onChair, SOFT, { end: 3 });
  const seat = useDerivedValue<Pose>(() => ({ y: give.value * 1.8 }));
  return (
    <Rig x={212} y={FLOOR - 100} w={66} h={100} order={2.8} still={reduce}>
      <Part w={66} h={100}><DiningChair /></Part><Part x={1} y={45} w={56} h={12} pose={seat}>{SEAT_PAD}</Part>
    </Rig>
  );
}

/** A wool blanket folded in three, its fringe falling over the front of the seat. 60 × 20. */
export const BLANKET = (
  <>
    <Path d="M7 13Q0 13 0 16.6T7 20H54Q60 20 60 16.4T54 13Z" fill="#865039" /><Path d="M7 13Q0 13 0 16.6 0 13.6 7 13.4H54V20H50Q56 16 50 13Z" fill="#6e3e2a" />
    <Path d="M8 6.6Q1 6.6 1 10T8 13.6H54Q59.6 13.4 59.4 10T53 6.6Z" fill={tone.terracotta} />
    <Path d="M6 0H51Q59 0 58.8 3.4T52 7H8Q0 7.2 0 3.6T6 0Z" fill="#bd7d5f" /><Path d="M6 0H51Q55 0 57.4 1Q30 3 1 2Q2.6 0 6 0Z" fill="#cf9476" />
    <Path d="M10 0Q8 8 12 17L10 24 13.6 21 16 25 18.6 21 21.4 25 24 21 27 25 29 21 32 24 31 17Q27 8 29 0Z" fill="#bd7d5f" /><Path d="M13.4 0Q11.4 8 15 18.6M18 0Q16.4 8 19.6 19M22.6 0Q21 8 24 19" stroke={tone.linen} strokeWidth={1.6} fill="none" /><Path d="M29 0Q27 8 31 17L32 24 34 18Q30 8 32 0Z" fill={c.shadow} />
  </>
);

/* ---------------- the count ---------------- */

/** The rise above one seat: the same dashed length every time. It is drawn as the blanket goes up. */
function Rise({ i, q }: { i: 0 | 1 | 2; q: SharedValue<number> }) {
  const [x, h] = SEATS[i];
  const seen = useDerivedValue<Pose>(() => ({ o: q.value > i + 0.02 ? 1 : 0, sy: clamp(span(part(q.value, i, i + 1), 0.06, 0.42), 0.02, 1) }));
  const cap = useDerivedValue<Pose>(() => ({ o: span(part(q.value, i, i + 1), 0.4, 0.5) }));
  return (
    <>
      <Part x={x - 4} y={FLOOR - h - RISE} w={8} h={RISE} pose={seen} origin={[4, RISE]}><Path d={`M4 ${RISE - 3}V3`} stroke={c.rust} strokeWidth={1.9} strokeLinecap="round" strokeDasharray="4 4.6" /></Part>
      <Part x={x - 12} y={FLOOR - h - RISE - 2} w={24} h={12} pose={cap}><Path d="M7 7L12 2L17 7" stroke={c.rust} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Part>
    </>
  );
}

const STROKES = ['M20.6 16L19.4 39', 'M32.4 15L31.4 38.4', 'M44.4 16.4L43 39'] as const;
function Mark({ i, q }: { i: 0 | 1 | 2; q: SharedValue<number> }) {
  const pose = useDerivedValue<Pose>(() => { const on = span(part(q.value, i, i + 1), 0.3, 0.46); return { sy: Math.max(0.01, on), o: on > 0.02 ? 1 : 0 }; });
  return <Part w={64} h={52} pose={pose} origin={[32, 16]}><Path d={STROKES[i]} stroke="#f7f1e2" strokeWidth={2.6} strokeLinecap="round" fill="none" /></Part>;
}

function Art({ p, reduce }: SceneProps) {
  const q = useRun(p, reduce, stop, STAND);
  const blanket = useDerivedValue<Pose>(() => blanketAt(q.value));
  return (
    <>
      <Room />
      <Cut x={108} y={8} w={46} h={58} order={1.2} hinge="top"><Path d="M2 2H42V54H2Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M2 2H42V54H2Z" fill="#fbfaf4" /><Path d="M2 2H42V54H2Z" fill="none" stroke={tone.oakDeep} strokeWidth={2.6} /><Path d="M22 46Q20 30 24 14" stroke={c.pine} strokeWidth={1.8} fill="none" /><Path d="M21 38Q11 36 10 27 20 28 21 38ZM21.4 32Q32 31 34 21 23 22 21.4 32ZM22 24Q13 22 13 14 21 15 22 24Z" fill={c.teal} /></Cut>
      <Chest />
      <Rig x={262} y={6} w={64} h={54} order={1.6} hinge="top" still={reduce}>
        <Part w={64} h={54}><Path d="M18 6L32 -4L46 6" stroke={tone.brassDeep} strokeWidth={1.8} fill="none" /><Path d="M2 5H62V51H2Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M2 5H62V51H2Z" fill={tone.oak} /><Path d="M7 10H57V46H7Z" fill="#2b423f" /><Path d="M7 10H57V46Q40 20 7 14Z" fill="#33504b" /></Part>
        <Mark i={0} q={q} /><Mark i={1} q={q} /><Mark i={2} q={q} />
      </Rig>
      <LowChair q={q} reduce={reduce} /><Stool q={q} reduce={reduce} /><Dining q={q} reduce={reduce} />
      <Rig x={0} y={0} w={390} h={FLOOR} order={3.4} still={reduce}>
        <Rise i={0} q={q} /><Rise i={1} q={q} /><Rise i={2} q={q} />
        <Part x={-30} y={FLOOR - 20} w={60} h={20} pose={blanket} origin={[30, 20]}>{BLANKET}</Part>
      </Rig>
      <LowChairArm reduce={reduce} />
    </>
  );
}

/** A plain room: a rail, a tall window with a long curtain, and a reading lamp by the easy chair. */
function Room() {
  return (
    <>
      <Cut x={WIDE.x} y={128} w={WIDE.w} h={104} order={0}><Path d={`M0 0H${WIDE.w}V104H0Z`} fill="#99c9c4" /><Path d={`M0 0H${WIDE.w}V5H0Z`} fill="#d9f0ec" /><Path d={`M0 5H${WIDE.w}V7.4H0Z`} fill="#84b6b1" /></Cut>
      <Cut x={-116} y={8} w={110} h={178} order={0.4}><Path d="M10 0H104V150H10Z" fill="#fbfaf4" /><Path d="M17 7H97V143H17Z" fill="#f3ead0" /><Path d="M17 96Q50 76 97 90V143H17Z" fill="#90b09b" /><Path d="M54 7H60V143H54ZM17 70H97V75H17Z" fill="#fbfaf4" /><Path d="M76 -4H112Q108 80 112 174H84Q90 80 76 -4Z" fill={tone.linen} /><Path d="M88 0Q96 80 92 172M100 0Q103 80 101 172" stroke={tone.linenShade} strokeWidth={2.4} fill="none" /></Cut>
      <Boards y={180} fill="#ba9b76" line="#a48660" edge="#957854" />
      <Cut x={16} y={12} w={46} h={180} order={1}>
        <Path d="M22.2 34H24.4V174H22.2Z" fill={c.ink} /><Path d="M8 176Q23 168 39 176V179H8Z" fill={c.ink} /><Path d="M12 0H35L45 36H2Z" fill="#f3e2b7" /><Path d="M35 0L45 36H32L26 0Z" fill="#d4bd89" /><Path d="M2 36H45V39H2Z" fill={tone.brassDeep} /><Path d="M33 39V52" stroke={tone.brassDeep} strokeWidth={1.6} /><Circle cx={33} cy={54} r={2} fill={tone.brass} />
      </Cut>
      <Cut x={18} y={186} w={300} h={40} order={0.8}><Path d="M20 3H282L302 32H0Z" fill="#e9dcc1" /><Path d="M17.6 7H284.6L287.4 11H14.6Z" fill={tone.terracotta} /></Cut>
    </>
  );
}

/** A chest of drawers in oak, with a lamp-lit bowl on it. */
function Chest() {
  return (
    <Cut x={284} y={FLOOR - 88} w={180} h={92} order={1.8}>
      <Path d="M10 84H18V91H12ZM164 84H172L170 91H164Z" fill="#6b4e33" /><Path d="M4 6H176V86H4Z" fill={tone.oak} /><Path d="M4 6H176V10H4Z" fill={tone.oakDeep} /><Path d="M0 0H180V6H0Z" fill={tone.oakPale} />
      <Path d="M11 16H86V46H11ZM94 16H169V46H94ZM11 52H86V80H11ZM94 52H169V80H94Z" fill="none" stroke={tone.oakDeep} strokeWidth={1.8} /><Path d="M42 30H54M126 30H138M42 65H54M126 65H138" stroke={tone.brassDeep} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M92 -26H136Q134 -6 122 -3V0H106V-3Q94 -6 92 -26Z" fill={tone.clay} /><Path d="M136 -26Q134 -6 122 -3V0H114Q126 -10 127 -26Z" fill={tone.clayShade} />
    </Cut>
  );
}

export const chair: SceneDef = { Art, mood: mood.aqua, tab: { label: 'Stand up from each seat', from: 'Sitting down', to: 'Stood up three times' } };
