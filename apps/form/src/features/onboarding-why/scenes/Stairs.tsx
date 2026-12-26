// Stairs: a pair of walking shoes climbs to the landing, one lifting at a time. The step the standing shoe is on
// takes the evening light and gives by a hair, because for that moment one leg holds everything.
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { SharedValue } from 'react-native-reanimated';
import { Cut, useHeadroom, type Pose, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { part, Piece, soft, useFollow } from './questionParts';

/** One step: how deep and how high (17 cm by 27 cm, near enough), where the first riser stands, and the floor. */
const GO = 35, RISE = 21.5, FIRST = 112, FLOOR = 194, STEPS = 4;
/** The width of the flight, drawn at a slant: from the near edge back to the banister. */
const BACK_X = -12, BACK_Y = -9;
/** Four strides to the landing, and the heel just leaving the step for a fifth. */
const WALK = STEPS + 0.17;
const GIVE = 1.3;

const PAINT = '#f6ebda', PAINT_SHADE = '#e9d9c0', PAINT_LINE = '#d8c4a4', RISER = '#e6d3ba';
const RUNNER = '#486a80', RUNNER_SHADE = '#36556a', RUNNER_LINE = '#c9d5d6', OAK = '#cda97f', BRASS = '#bb8e50', LIGHT = '#fff0cc';

const riserX = (n: number) => FIRST + (n - 1) * GO;
const treadY = (n: number) => FLOOR - n * RISE;
/** A point `f` of the way back across the stairs. */
const at = (x: number, y: number, f: number) => `${(x + BACK_X * f).toFixed(1)} ${(y + BACK_Y * f).toFixed(1)}`;
const across = (x1: number, y1: number, x2: number, y2: number, f1: number, f2: number) => `M${at(x1, y1, f1)}L${at(x2, y2, f1)}L${at(x2, y2, f2)}L${at(x1, y1, f2)}Z`;

/** Evens out the tab's slow start and stop, so the strides keep a walking pace instead of rushing in the middle. */
function pace(p: number): number {
  'worklet';
  const half = (v: number) => (Math.cbrt(v * 2 + 0.05) - 0.3684) / 1.2960;
  const v = Math.min(1, Math.max(0, p));
  return WALK * (v < 0.5 ? half(v) : 1 - half(1 - v));
}

type Foot = { x: number; y: number; r: number; air: number; load: number; on: number };
/** One shoe, `walk` strides in. `turn` 0 takes the odd strides and 1 the even ones; `on` is the step it belongs to. */
function foot(walk: number, turn: number): Foot {
  'worklet';
  const stride = Math.min(STEPS, Math.floor(walk));
  const t = walk - stride;
  const own = stride % 2 === turn;
  // The step this shoe last landed on: strides 1, 3 for the first shoe and 2, 4 for the other.
  const from = Math.max(0, own ? stride - 1 : stride);
  const leave = soft(part(t, 0, 0.18)), arrive = soft(part(t, 0.84, 1));
  if (!own) return { x: from * GO, y: -from * RISE, r: 0, air: 0, load: 0.5 + 0.5 * (leave - arrive), on: from };
  // Heel first, then straight up to clear the next edge, then forward, and down flat.
  const swing = part(t, 0.2, 0.88);
  const gap = stride + 1 - from;
  const over = soft(part(swing, 0.16, 1)), up = soft(part(swing, 0, 0.78));
  return {
    x: (from + gap * over) * GO,
    y: -(from + gap * up) * RISE - Math.sin(Math.PI * swing) * 8,
    r: 24 * soft(part(t, 0.02, 0.26)) * (1 - soft(part(swing, 0.12, 0.62))) - 6 * Math.sin(Math.PI * part(swing, 0.5, 1)),
    air: soft(part(t, 0.12, 0.3)) * (1 - soft(part(t, 0.8, 0.9))),
    load: 0.5 * (1 - leave + arrive),
    on: swing < 0.5 ? from : stride + 1,
  };
}
/** How much weight is on step `n`. */
function loadOn(walk: number, n: number): number {
  'worklet';
  const a = foot(walk, 0), b = foot(walk, 1);
  return Math.min(1, (a.on === n ? a.load : 0) + (b.on === n ? b.load : 0));
}

/** A leather walking shoe, side on: stitched toe and heel, padded collar, cushioned sole. */
function Shoe({ far }: { far?: boolean }) {
  const leather = far ? '#7a452e' : '#ae6944', dark = far ? '#5b3122' : '#84482e';
  return (
    <>
      <Path d="M4 18.600Q2.600 13 4 8.500 4.200 5 5.400 3.400 7.600 3.800 9.400 5.200 12 5.800 14.400 3.400L17.400 1.800Q19.600 2.800 21 5.400L27.600 10Q31 11.200 35.600 11.800 41.400 13 42.600 18.600Z" fill={leather} />
      <Path d="M4 18.600Q2.600 13 4 8.500 9 9.400 11 13L12.400 18.600ZM33.600 11.500Q39 11.800 41 14.200 42.200 16 42.600 18.600H32.400Q31.400 14.600 33.600 11.500Z" fill={dark} opacity={0.75} />
      <Path d="M4.600 6Q8.400 6.400 10.400 7.400 13.600 7.400 15.600 5.400L14.400 3.400Q12 5.800 9.400 5.200 7.600 3.800 5.400 3.400Z" fill={dark} />
      <Path d="M15 7.600L20 12.200 27.400 14.200Q24 17.200 18.600 18" stroke={dark} strokeWidth={0.900} fill="none" />
      <Path d="M17.200 6.600l4 -1.200M19.200 9l4 -1.300M21.800 11l4 -1.500" stroke="#f3e4c8" strokeWidth={1.300} strokeLinecap="round" />
      <Path d="M3.300 17.800H42.700Q44 19 42.800 20.400L3.400 20.800Q2.400 19.400 3.300 17.800Z" fill="#efe1c8" />
      <Path d="M3 20H39Q42 19.800 43.700 18.600 44 21 41 21.700 38 22.400 34 22.400H19.600L18 21.200H14L13 22.400H4.600Q2.800 22.200 3 20Z" fill="#3b3a36" />
    </>
  );
}

/** A turned spindle: square at both ends, with a long taper from the swelling near its foot. */
function spindle(x: number, y: number, top: number): string {
  const half = (side: 1 | -1) => ({ out: (x + 1.700 * side).toFixed(1), neck: (x + side).toFixed(1), full: (x + 3.200 * side).toFixed(1) });
  const l = half(-1), r = half(1), t = Number(top.toFixed(1));
  return `M${l.out} ${y}V${y - 11}L${l.neck} ${y - 12.400}Q${l.full} ${y - 20} ${l.neck} ${y - 34}V${t + 14}L${l.out} ${t + 12.600}V${t}H${r.out}V${t + 12.600}L${r.neck} ${t + 14}V${y - 34}Q${r.full} ${y - 20} ${r.neck} ${y - 12.400}L${r.out} ${y - 11}V${y}Z`;
}

function Newel({ x, top, foot: base }: { x: number; top: number; foot: number }) {
  return (
    <G>
      <Path d={`M${x + 2} ${top + 9}h11v${base - top - 9}h-11Z`} fill={c.shadow} />
      <Path d={`M${x} ${top + 7}h10V${top + 32}l-1.600 3V${base - 38}l1.600 3V${base}h-10V${base - 35}l1.600 -3V${top + 35}l-1.600 -3Z`} fill={c.woodDeep} />
      <Path d={`M${x} ${top + 7}h4V${top + 32}l0 3V${base - 38}l0 3V${base}h-4V${base - 35}l1.600 -3V${top + 35}l-1.600 -3Z`} fill={c.wood} />
      <Path d={`M${x - 1.500} ${top + 5}h13v2.600h-13ZM${x + 0.500} ${top + 5}Q${x + 0.500} ${top} ${x + 5} ${top}T${x + 9.500} ${top + 5}Z`} fill={c.woodDeep} />
      <Path d={`M${x - 0.500} ${top + 34}h11M${x - 0.500} ${base - 37}h11`} stroke="#6f5135" strokeWidth={1.300} />
    </G>
  );
}

const BOARD = { x: 0, y: 0, w: 390, h: FLOOR, order: 1 } as const;
const PITCH = RISE / GO;
/** How far the hall runs either side, for a small screen with large text. */
const FAR = 680, NEAR = -260, WIDE = FAR - NEAR;

function Art({ p }: SceneProps) {
  const head = useHeadroom();
  const lift = Math.min(head, 16), tall = Math.min(head, 30);
  const walk = useFollow(p, 13, 7.4);
  // The banister: its line runs a constant height above the edges of the steps.
  const rail = (x: number) => treadY(1) + BACK_Y - 86 - lift - (x - (FIRST + BACK_X)) * PITCH;
  const spindles = [1, 2, 3].flatMap((n) => [7, 24].map((dx) => ({ x: riserX(n) + BACK_X + dx, y: treadY(n) + BACK_Y, top: rail(riserX(n) + BACK_X + dx) + 2 })));
  return (
    <>
      <Cut x={NEAR} y={104} w={WIDE} h={76} order={0}>
        <Path d={`M0 4H${WIDE}V76H0Z`} fill="#dcb8a0" /><Path d={`M0 2H${WIDE}V6H0Z`} fill={PAINT} /><Path d={`M0 6H${WIDE}V7.600H0Z`} fill={c.shadow} />
        <Path d={Array.from({ length: 16 }, (_, i) => `M${8 + i * 60} 16H${58 + i * 60}V62H${8 + i * 60}Z`).join('')} stroke="#cba48b" strokeWidth={1.400} fill="none" />
        <Path d={`M0 68H${WIDE}V76H0Z`} fill={PAINT} />
      </Cut>
      <Cut x={NEAR} y={178} w={WIDE} h={52} order={0} hinge="none">
        <Path d={`M0 0H${WIDE}V52H0Z`} fill="#ab7f59" /><Path d={`M0 0H${WIDE}V2H0Z`} fill={c.shadow} /><Path d={`M0 5.500H${WIDE}M0 27H${WIDE}`} stroke="#946a46" strokeWidth={1.200} />
        <Path d={`M-10 ${16 + BACK_Y * 0.8}H364L236 ${16 - 1.400}H-10Z`} fill={RUNNER} /><Path d={`M-10 ${16 + BACK_Y * 0.68}H364M-10 ${16 - 2.600}H366`} stroke={RUNNER_LINE} strokeWidth={0.900} />
      </Cut>

      <Cut x={-112} y={22} w={72} h={158} order={0.5}>
        <Path d="M0 0H72V158H0Z" fill={PAINT} /><Path d="M7 7H65V158H7Z" fill={c.pine} /><Path d="M15 16H33V66H15ZM39 16H57V66H39ZM15 76H33V146H15ZM39 76H57V146H39Z" stroke="#1f4538" strokeWidth={1.800} fill="none" /><Circle cx={60} cy={84} r={2.800} fill={BRASS} />
      </Cut>
      <Cut x={42} y={24 - lift} w={42} h={54} order={1.4} hinge="top">
        <Path d="M2 3H42V55H2Z" fill={c.shadow} /><Path d="M0 0H40V52H0Z" fill={c.woodDeep} /><Path d="M0 0H40V1.600H1.600V52H0Z" fill={c.wood} /><Path d="M3.400 3.400H36.600V48.600H3.400Z" fill="#f7efe0" />
        <Path d="M8 9H32V43H8Z" fill="#c9d6d4" /><Path d="M8 27L17 17 23 24 27 20 32 26V43H8Z" fill={c.blue} /><Path d="M8 33Q19 25 32 32V43H8Z" fill={c.tealDeep} /><Path d="M18 43Q24 38 20 35T23 30" stroke="#ead9b4" strokeWidth={1.600} fill="none" />
      </Cut>
      <Cut x={34} y={108} w={26} h={74} order={1.8}>
        <Path d="M8 46L4 8Q4 1 9 2 13 3 12 8" stroke={c.woodDeep} strokeWidth={2.600} strokeLinecap="round" fill="none" /><Path d="M12 48L15 14 19 6 20 14 18 48Z" fill={c.night} /><Path d="M19 7V1" stroke={c.night} strokeWidth={1.600} strokeLinecap="round" />
        <Path d="M2 40H23L21 72H4Z" fill="#54726a" /><Path d="M16 40H23L21 72H15Z" fill={c.shadow} /><Path d="M1.500 38.600H23.500V42H1.500Z" fill={BRASS} />
      </Cut>

      <Window tall={tall} />
      <Cut x={334} y={36} w={54} h={70} order={2.4}>
        <Path d="M22 52Q20 26 8 12M23 52Q26 24 38 6M23 52Q30 34 46 28M21 52Q12 38 2 36" stroke={c.pine} strokeWidth={1.600} fill="none" />
        <Path d="M8 12Q-2 14 2 26 12 26 14 22 14 15 8 12ZM38 6Q26 8 27 20 35 26 40 18 42 11 38 6ZM46 28Q36 22 30 32 34 42 43 38 48 34 46 28ZM2 36Q8 30 16 38 14 46 6 44 1 41 2 36ZM17 27Q24 22 26 34 22 42 16 36 14 31 17 27Z" fill={c.leafDeep} />
        <Path d="M11 50H35L32 69H14Z" fill={c.blueDeep} /><Path d="M27 50H35L32 69H26Z" fill={c.shadow} /><Path d="M9.500 47H36.500V52H9.500Z" fill={c.blue} />
      </Cut>
      <Cut x={408} y={22} w={56} h={44} order={2}><Path d="M2 3H56V45H2Z" fill={c.shadow} /><Path d="M0 0H54V42H0Z" fill={c.woodDeep} /><Path d="M3 3H51V39H3Z" fill="#f7efe0" /><Path d="M9 9H45V33H9Z" fill="#ecd2ab" /><Path d="M9 24Q26 14 45 23V33H9Z" fill={c.leafDeep} /></Cut>

      {/* the banister, on the far side so nothing stands in front of the shoes */}
      <Cut {...BOARD}>
        <Path d={spindles.map((s) => spindle(s.x + 1.800, s.y, s.top)).join('')} fill={c.shadow} /><Path d={spindles.map((s) => spindle(s.x, s.y, s.top)).join('')} fill={PAINT} />
        <Path d={spindles.map((s) => `M${s.x - 2} ${s.y - 11.700}h4M${s.x - 1.700} ${(s.top + 14).toFixed(1)}h3.400`).join('')} stroke={PAINT_LINE} strokeWidth={1.200} />
        <Path d={`M98 ${rail(98) + 3}L208 ${rail(208) + 3}`} stroke={c.shadow} strokeWidth={5} /><Path d={`M98 ${rail(98)}L208 ${rail(208)}`} stroke={c.woodDeep} strokeWidth={5.600} /><Path d={`M98 ${rail(98) - 1.600}L208 ${rail(208) - 1.600}`} stroke={c.wood} strokeWidth={1.900} />
        <Newel x={204} top={rail(209) - 7} foot={treadY(4) + BACK_Y + 1} />
        <Newel x={90} top={rail(95) - 11} foot={FLOOR + BACK_Y + 1} />
      </Cut>

      {/* the landing, the painted side of the stairs, and each step with its runner and rod */}
      <Cut {...BOARD}><Path d={across(riserX(4) + 1, treadY(4), FAR, treadY(4), 0.9, 1.25)} fill={OAK} /></Cut>
      {[4, 3, 2, 1].map((n) => <Step key={n} n={n} walk={walk} />)}
      <Cut {...BOARD}><Path d="M254 98.500H280L290 107.500H262ZM285 98.500H311L325 107.500H295Z" fill={LIGHT} opacity={0.5} /><Side /></Cut>

      <Footprint walk={walk} turn={1} f={0.78} /><Walker walk={walk} turn={1} f={0.78} />
      <Footprint walk={walk} turn={0} f={0.3} /><Walker walk={walk} turn={0} f={0.3} />
    </>
  );
}

function Window({ tall }: { tall: number }) {
  const h = 82 + tall;
  return (
    <Cut x={238} y={6 - tall} w={92} h={h + 8} order={1.6}>
      <Path d={`M4 4H92V${h}H4Z`} fill={c.shadow} /><Path d={`M3 1H87V${h}H3Z`} fill={PAINT} /><Path d={`M10 8H80V${h - 4}H10Z`} fill="#a9c2c8" />
      <G transform={`translate(0 ${tall})`}>
        <Path d="M10 30Q44 25 80 30V78H10Z" fill="#d9cdb8" /><Path d="M10 40Q44 34 80 40V78H10Z" fill="#f0cf9c" /><Circle cx={27} cy={46} r={8.500} fill="#fdf0cc" />
        <Path d="M10 52Q28 42 48 50T80 44V78H10Z" fill={c.blue} /><Path d="M10 62Q38 45 80 59V78H10Z" fill={c.tealDeep} /><Path d="M60 78Q72 72 63 67T66 57" stroke="#e8d8b2" strokeWidth={2} fill="none" />
      </G>
      <Path d={`M45 8V${h - 4}M10 ${(h + 4) / 2}H80`} stroke={PAINT} strokeWidth={3.400} /><Path d={`M10 ${(h + 4) / 2 + 2.200}H80M10 8.800H80`} stroke={c.shadow} strokeWidth={1.200} />
      <Path d={`M-2 -3H92V3H-2Z`} fill={PAINT} /><Path d="M0 3H90V4.600H0Z" fill={c.shadow} />
      <Path d={`M-3 ${h - 2}H93V${h + 4}H-3Z`} fill={PAINT} /><Path d={`M0 ${h + 4}H90V${h + 6}H0Z`} fill={c.shadow} />
    </Cut>
  );
}

/** The near side: tread brackets, the sloping string and the panelling under it. */
function Side() {
  const steps = [1, 2, 3, 4];
  const slope = (x: number, by: number) => (FLOOR - (x - 128) * PITCH + by).toFixed(1);
  let edge = `M${FIRST} ${FLOOR + 40}`;
  for (const n of steps) edge += `V${treadY(n) + 4}H${n < 4 ? riserX(n + 1) : FAR}`;
  return (
    <>
      <Path d={`${edge}V${FLOOR + 40}Z`} fill={PAINT} />
      <Path d={`M128 ${FLOOR}L${128 + 64 / PITCH} ${FLOOR - 64}H${FAR}V${FLOOR + 40}H128Z`} fill={PAINT_SHADE} />
      <Path d={`M128 ${FLOOR}L${128 + 64 / PITCH} ${FLOOR - 64}H${FAR}`} stroke={PAINT_LINE} strokeWidth={1.600} fill="none" /><Path d={`M125 ${FLOOR}L${127 + 64 / PITCH} ${FLOOR - 66.400}H${FAR}`} stroke="#fffaf0" strokeWidth={1.200} fill="none" />
      <Path d={`M170 ${slope(170, 9)}L202 ${slope(202, 9)}V${FLOOR - 13}H170ZM210 ${slope(210, 9)}L${128 + 64 / PITCH + 3} ${FLOOR - 55}H248V${FLOOR - 13}H210ZM256 ${FLOOR - 55}H304V${FLOOR - 13}H256Z${[312, 368, 424, 480, 536, 592].map((x) => `M${x} ${FLOOR - 55}H${x + 48}V${FLOOR - 13}H${x}Z`).join('')}`} fill={PAINT} stroke={PAINT_LINE} strokeWidth={1.400} />
      <Path d={`M138 ${FLOOR - 6}H${FAR}V${FLOOR + 40}H128V${FLOOR}Z`} fill={PAINT} /><Path d={`M138 ${FLOOR - 6}H${FAR}`} stroke={PAINT_LINE} strokeWidth={1.300} />
      {steps.map((n) => <Path key={n} d={`M${riserX(n)} ${treadY(n) + 4}H${n < 4 ? riserX(n + 1) : FAR}v2H${riserX(n)}Z`} fill={c.shadow} />)}
      {steps.map((n) => <Path key={n} d={`M${riserX(n) + 1.500} ${treadY(n) + 5}h27q-1.500 3.600 -6 3.600 -4.500 0 -5.500 3.800 -1.500 4 -6.500 3.200 -6.500 -.600 -9 4.800Z`} fill="#efe0c7" stroke={PAINT_LINE} strokeWidth={1.100} strokeLinejoin="round" />)}
      {steps.map((n) => <Circle key={n} cx={riserX(n) + 9} cy={treadY(n) + 9.600} r={1.500} fill={PAINT_LINE} />)}
    </>
  );
}

function Step({ n, walk }: { n: number; walk: SharedValue<number> }) {
  const x = riserX(n), y = treadY(n), below = treadY(n - 1), lit = x + GO + (n === STEPS ? 6 : 0), end = n === STEPS ? FAR : x + GO;
  const give = n === STEPS ? 0 : GIVE;
  return (
    <>
      <Cut {...BOARD}>
        <Path d={across(x, below + 3, x, y, 0, 1)} fill={RISER} /><Path d={across(x, below + 3, x, y, 0.16, 0.84)} fill={RUNNER_SHADE} />
        <Path d={`M${at(x, below, 0.27)}L${at(x, y, 0.27)}M${at(x, below, 0.73)}L${at(x, y, 0.73)}`} stroke={RUNNER_LINE} strokeWidth={0.900} opacity={0.75} />
        <Path d={across(x, y + 7, x, y, 0, 1)} fill={c.shadow} />
        <Path d={`M${at(x - 1.200, below - 2, 0.06)}L${at(x - 1.200, below - 2, 0.94)}`} stroke={BRASS} strokeWidth={2} strokeLinecap="round" /><Path d={`M${at(x - 1.600, below - 2.500, 0.2)}L${at(x - 1.600, below - 2.500, 0.8)}`} stroke="#ecd09a" strokeWidth={0.700} />
      </Cut>
      <Piece {...BOARD} inputs={[walk]} drive={(v) => { 'worklet'; return { y: loadOn(pace(v[0]), n) * give }; }}>
        <Path d={across(x - 3, y, end, y, 0, 1)} fill={OAK} /><Path d={across(x - 3, y, end, y, 0.16, 0.84)} fill={RUNNER} />
        <Path d={`M${at(x - 3, y, 0.27)}L${at(end, y, 0.27)}M${at(x - 3, y, 0.73)}L${at(end, y, 0.73)}`} stroke={RUNNER_LINE} strokeWidth={0.900} />
        <Path d={across(x - 3, y + 4, x - 3, y, 0, 1)} fill={c.woodDeep} /><Path d={across(x - 3, y + 4, x - 3, y, 0.16, 0.84)} fill={RUNNER_SHADE} />
        <Path d={`M${x - 1.500} ${y}H${end}V${y + 4}H${x - 1.500}Q${x - 3.400} ${y + 4} ${x - 3.400} ${y + 2}T${x - 1.500} ${y}Z`} fill={c.wood} /><Path d={`M${x - 1.500} ${y + 0.600}H${end}`} stroke="#e3c79e" strokeWidth={1.200} />
      </Piece>
      <Piece {...BOARD} inputs={[walk]} drive={(v) => { 'worklet'; const load = loadOn(pace(v[0]), n); return { y: load * give, o: part(load, 0.55, 1) }; }}>
        {(n === STEPS ? [0, 6, 12] : [0]).map((less, _, all) => (
          <G key={less} opacity={1 / all.length}><Path d={across(x - 3, y, lit - less, y, 0, 1)} fill={LIGHT} opacity={0.76} /><Path d={`M${x - 3} ${y}H${lit - less}V${y + 4}H${x - 3}Z`} fill={LIGHT} /></G>
        ))}
<Path d={across(x - 3, y + 4, x - 3, y, 0, 1)} fill={LIGHT} opacity={0.8} />
        <Path d={across(x, below, x, y + 4, 0, 1)} fill={LIGHT} opacity={0.26} />
      </Piece>
    </>
  );
}

const SHOE_W = 42;
/** Where a shoe's box sits on the hall floor; the far one waits half a pace behind. */
const homeX = (f: number) => FIRST - 1.500 - SHOE_W + BACK_X * f;
const homeY = (f: number) => FLOOR + BACK_Y * f;
function lag(x: number, turn: number): number {
  'worklet';
  return turn ? -13 * (1 - Math.min(1, x / (2 * GO))) : 0;
}

function Walker({ walk, turn, f }: { walk: SharedValue<number>; turn: number; f: number }) {
  return (
    <Piece x={homeX(f)} y={homeY(f) - 22} w={44} h={23} order={3 + turn} inputs={[walk]} origin={[32, 22.400]}
      drive={(v): Pose => {
        'worklet';
        const s = foot(pace(v[0]), turn);
        return { x: s.x + lag(s.x, turn), y: s.y + (s.on > 0 ? s.load * (s.on === STEPS ? 0 : GIVE) : 0), r: s.r, sy: 1 - 0.05 * part(s.load, 0.5, 1) };
      }}>
      <Shoe far={turn === 1} />
    </Piece>
  );
}
/** The shadow stays on the step and goes as the shoe leaves it. */
function Footprint({ walk, turn, f }: { walk: SharedValue<number>; turn: number; f: number }) {
  return (
    <Piece x={homeX(f)} y={homeY(f) - 4} w={44} h={8} hinge="none" inputs={[walk]} drive={(v) => {
      'worklet';
      const s = foot(pace(v[0]), turn);
      const x = s.on * GO;
      return { x: x + lag(x, turn), y: -s.on * RISE, o: (1 - s.air) * (0.55 + 0.45 * s.load) };
    }}>
      <Ellipse cx={23} cy={4} rx={19.500} ry={2.200} fill={c.inkSlot} />
    </Piece>
  );
}

export const stairs: SceneDef = { Art, mood: mood.clay, tab: { label: 'Climb the stairs', from: 'At the bottom', to: 'At the top' } };
