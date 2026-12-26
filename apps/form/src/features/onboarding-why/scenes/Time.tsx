// Time: a canvas holdall, cut away so the packing shows. The four big things go in first and the small ones fill
// the gaps. The answer sets the size of the bag, how much goes in, and how much of the wall clock is taken up.
import type { ReactNode } from 'react';
import { Circle, Path } from 'react-native-svg';
import { useDerivedValue } from 'react-native-reanimated';
import { Cut, useHeadroom, type SceneDef, type SceneProps } from '../kit';
import type { Minutes } from '../model';
import { mood, paint as c } from '../tokens';
import { LivePath, mix, part, Piece, soft, useFollow, useSettle } from './questionParts';

const FLOOR = 194, MID = 230;
const SIZE: Readonly<Record<Minutes, number>> = { 20: 0, 30: 1, 45: 2 };
/** How many small things go in beside the four big ones, for each bag. */
const EXTRAS = [0, 1, 3] as const;
/** Half the width of the bag at its foot, and how tall it stands, for the three sizes. */
const HALF = [79, 94, 114] as const, TALL = [94, 108, 120] as const;
const LIP = 19;
const BRASS = '#c58a2f', LEATHER = '#a5683a', LEATHER_DARK = '#7a4826', CANVAS = '#3d6781';

function at(list: readonly number[], size: number): number {
  'worklet';
  const s = Math.min(2, Math.max(0, size));
  return s <= 1 ? list[0] + (list[1] - list[0]) * s : list[1] + (list[2] - list[1]) * (s - 1);
}

type Spot = readonly [number, number, number];
type Thing = { w: number; h: number; art: ReactNode; wait: Spot; in: readonly [Spot, Spot, Spot]; small?: boolean };
/** `wait` is a place on the hall bench or the floor; `in` is measured from the bag's middle and floor, per size. */
const THINGS: readonly Thing[] = [
  { w: 88, h: 48, wait: [92, 114, 0], in: [[-24, -40, 0], [-41, -40, 0], [-58, -40, 0]], art: (
    <>
      <Path d="M22 1H66Q87 4 87 24T66 47H22Z" fill="#d9a441" /><Path d="M40 1.500Q58 6 58 24T40 46.500M46 1.500Q64 6 64 24T46 46.500M62 1Q80 6 80 24T62 47" stroke={c.rustDeep} strokeWidth={2} fill="none" />
      <Circle cx={24} cy={24} r={23} fill="#c08a2c" /><Path d="M24 7.500a16.500 16.500 0 1 1 -16.500 16.500a12.500 12.500 0 0 1 12.500 -12.500a10 10 0 0 1 10 10a7.500 7.500 0 0 1 -7.500 7.500a5 5 0 0 1 -5 -5" stroke="#f3ddae" strokeWidth={2.600} strokeLinecap="round" fill="none" />
    </>
  ) },
  { w: 64, h: 60, wait: [100, 164, 0], in: [[37, -45, 3], [38, -45, 0], [4, -45, 0]], art: (
    <>
      <Path d="M14 5L36 4 37 27Q56 30 61 41 63 52 60 53H9Q7 30 14 5Z" fill={LEATHER} /><Path d="M9 40Q16 44 18 53H9ZM46 32Q58 34 61 43L60 53H48Q52 42 46 32Z" fill={LEATHER_DARK} />
      <Path d="M7 51H61.500Q63 59 58 59H27L25 56.500 22 59H10Q6 59 7 51Z" fill={c.night} /><Path d="M12 6Q24 0 37.500 4L37 11Q24 7 11.500 13Z" fill={c.rustDeep} />
      <Path d="M26 15l10 -1M26 20.500l10.500 -1M28 26l10.500 -1.500M32 31l10 -2.500" stroke="#f3ddae" strokeWidth={1.700} strokeLinecap="round" />
    </>
  ) },
  { w: 32, h: 82, wait: [134, 153, 0], in: [[-36, -90, -50], [-42, -79, -84], [-58, -79, -85]], art: (
    <>
      <Path d="M8 1H24Q27 1 27 4V20H5V4Q5 1 8 1Z" fill="#d5dcda" /><Path d="M20 1H24Q27 1 27 4V20H21Z" fill={c.shadow} /><Path d="M5 18H27V23H5Z" fill={c.night} />
      <Path d="M5 23H27Q31 27 31 34V76Q31 81 26 81H6Q1 81 1 76V34Q1 27 5 23Z" fill={c.pine} /><Path d="M1 70H31V76Q31 81 26 81H6Q1 81 1 76Z" fill={c.shadow} /><Path d="M7 32V68" stroke={c.teal} strokeWidth={2.400} strokeLinecap="round" /><Path d="M14 40H26V52H14Z" fill={c.cream} /><Path d="M17 44h6M17 48h4" stroke={c.night} strokeWidth={1.300} strokeLinecap="round" />
    </>
  ) },
  { w: 70, h: 38, wait: [62, 175, 0], in: [[24, -91, -4], [22, -94, 0], [68, -37, 0]], art: (
    <>
      <Path d="M4 6Q35 0 66 6 71 13 68 20 71 28 66 35 35 39 4 35 -1 28 2 20 -1 13 4 6Z" fill={c.rust} /><Path d="M2 20Q35 25 68 20" stroke={c.rustDeep} strokeWidth={2} fill="none" />
      <Path d="M22 4Q35 13 48 4" stroke={c.rustDeep} strokeWidth={4} fill="none" /><Path d="M8 27V34M14 28V35M20 28.500V35.500M26 29V36M32 29V36M38 29V36M44 29V36M50 28.500V35.500M56 28V35M62 27V34" stroke={c.clay} strokeWidth={1.500} strokeLinecap="round" /><Path d="M9 10Q14 8 20 7" stroke={c.clay} strokeWidth={2} strokeLinecap="round" fill="none" />
    </>
  ) },
  { w: 28, h: 30, small: true, wait: [106, 123, 0], in: [[60, -62, 0], [66, -61, 4], [36, -70, 0]], art: (
    <>
      <Path d="M14 9Q4 4 2 14T11 29Q14 27.500 17 29 26 25 26 14T14 9Z" fill="#7fa65b" /><Path d="M19 8Q27 10 26 18 24 27 17 29 26 20 19 8Z" fill={c.shadow} /><Path d="M14 9Q13.500 4 16 0" stroke={c.woodDeep} strokeWidth={2} strokeLinecap="round" fill="none" /><Path d="M6.500 13q2 -3 4.500 -2.500" stroke="#dfe9c8" strokeWidth={2} strokeLinecap="round" fill="none" />
    </>
  ) },
  { w: 44, h: 18, small: true, wait: [64, 109, 0], in: [[0, -60, 0], [0, -60, 0], [78, -66, -3]], art: (
    <><Path d="M9 1H35Q43 1 43 9T35 17H9Q1 17 1 9T9 1Z" fill={c.night} /><Path d="M1.500 8Q22 11 42.500 8" stroke={c.blue} strokeWidth={1.500} fill="none" /><Path d="M10 4.500H28" stroke={c.blue} strokeWidth={1.600} strokeLinecap="round" /><Path d="M20 8.500h4v3h-4Z" fill={BRASS} /></>
  ) },
  { w: 46, h: 20, small: true, wait: [62, 128, 0], in: [[0, -60, 0], [0, -60, 0], [-6, -86, -3]], art: (
    <><Path d="M5 3H45V17H5Z" fill="#fbf3e2" /><Path d="M8 7H45M8 10H45M8 13H45" stroke={c.stone} strokeWidth={0.900} /><Path d="M46 0V3.500H8Q4.500 3.500 4.500 10T8 16.500H46V20H6Q0 20 0 10T6 0Z" fill={c.tealDeep} /></>
  ) },
];

/** When each thing lands: the big ones with room between them, the small ones close behind. */
function landsAt(i: number): number {
  'worklet';
  return i < 4 ? 0.22 + i * 0.16 : 0.78 + (i - 4) * 0.07;
}

/** The bag from the front. With `lip` it is only the band along the bottom, which hides the feet of what's inside. */
function body(size: number, squash: number, lip: number): string {
  'worklet';
  const w = at(HALF, size) + squash * 1.1;
  const h = at(TALL, size) - squash * 1.2;
  const top = FLOOR - (lip || h), t = lip ? w + 2 : w - 8;
  const side = lip ? w + 2 : w + 6, sideY = lip ? FLOOR - lip * 0.7 : FLOOR - h * 0.4;
  return `M${MID - t} ${top}Q${MID} ${top + (lip ? 7 : 4)} ${MID + t} ${top}Q${MID + side} ${sideY} ${MID + w} ${FLOOR - 11}Q${MID + w - 2} ${FLOOR + 1} ${MID + w - 15} ${FLOOR + 1}H${MID - w + 15}Q${MID - w + 2} ${FLOOR + 1} ${MID - w} ${FLOOR - 11}Q${MID - side} ${sideY} ${MID - t} ${top}Z`;
}
function rim(size: number, squash: number, dy: number): string {
  'worklet';
  const w = at(HALF, size) - 6, y = FLOOR - at(TALL, size) + squash * 1.2 + dy;
  return `M${MID - w} ${y}Q${MID} ${y + 4} ${MID + w} ${y}`;
}
/** The carrying handles, which dip a little as each thing lands. */
function handle(size: number, dip: number, reach: number): string {
  'worklet';
  const w = at(HALF, size) * 0.4, top = FLOOR - at(TALL, size), up = reach + size * 2 - dip * 2.4;
  return `M${MID - w} ${top + 14}L${MID - w + 3} ${top - up * 0.5}Q${MID - w + 6} ${top - up} ${MID} ${top - up}T${MID + w - 3} ${top - up * 0.5}L${MID + w} ${top + 14}`;
}

const HOURS = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, r = i % 3 ? 22.5 : 20; return `M${(33 + 25 * Math.sin(a)).toFixed(1)} ${(33 - 25 * Math.cos(a)).toFixed(1)}L${(33 + r * Math.sin(a)).toFixed(1)} ${(33 - r * Math.cos(a)).toFixed(1)}`; }).join('');

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const minutes = answers.minutes ?? 30;
  const index = SIZE[minutes];
  const size = useSettle(index);
  const turn = useSettle(minutes);
  const landed = useDerivedValue(() => {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += part(p.value, landsAt(i), landsAt(i) + 0.02) * (i < 4 ? 1 : 0.3);
    return sum;
  });
  const quick = useFollow(landed, 260, 21), slow = useFollow(landed, 80, 18);
  const bag = [size, quick, slow];
  const air = Math.min(head, 100);
  return (
    <>
      <Cut x={-130} y={100} w={650} h={130} order={0}>
        <Path d="M0 6Q325 0 650 6V130H0Z" fill="#eeae88" /><Path d="M0 9Q325 3 650 9" stroke={c.cream} strokeWidth={3.600} fill="none" opacity={0.75} />
        <Path d={Array.from({ length: 9 }, (_, i) => `M${14 + i * 72} 20H${70 + i * 72}V78H${14 + i * 72}Z`).join('')} stroke="#dc956c" strokeWidth={1.800} fill="none" />
      </Cut>
      <Cut x={-130} y={186} w={650} h={44} order={0}>
        <Path d="M0 3Q325 -1 650 3V44H0Z" fill="#a56a44" /><Path d="M0 13Q325 9 650 13M70 2L50 13M230 1L220 12M400 1L406 12M560 2L576 13" stroke="#85522f" strokeWidth={1.500} fill="none" />
      </Cut>
      <Cut x={34} y={6 - air * 0.5} w={128} h={112} order={1} hinge="top">
        <Path d="M2 4H126V13H2Z" fill={c.shadow} transform="translate(0 3)" /><Path d="M2 3H126V13H2Z" fill={c.woodDeep} /><Path d="M6 5.500H122" stroke={c.wood} strokeWidth={1.400} />
        <Path d="M22 11v6q0 5 5 5M64 11v6q0 5 5 5M106 11v6q0 5 5 5" stroke={BRASS} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Path d="M62 20Q52 23 49 34L38 80 48 83 53 62 51 100H87L85 62 90 83 100 80 89 34Q86 23 76 20 69 26 62 20Z" fill="#5f8296" /><Path d="M69 26V100" stroke={c.night} strokeWidth={1.500} /><Path d="M62 20Q69 27 76 20L79 30 69 34 59 30Z" fill={CANVAS} /><Path d="M55 74H65M73 74H83" stroke={c.night} strokeWidth={2} strokeLinecap="round" /><Circle cx={72.500} cy={44} r={1.700} fill={c.cream} /><Circle cx={72.500} cy={56} r={1.700} fill={c.cream} /><Circle cx={72.500} cy={68} r={1.700} fill={c.cream} />
        <Path d="M8 27Q10 18 24 18 36 18 38 25L46 29Q46 32 40 31.500L9 31Q6 30 8 27Z" fill={c.night} /><Path d="M9 27Q24 24 38 26" stroke={c.blueDeep} strokeWidth={1.600} fill="none" />
        <Path d="M104 22H112L113 66H105ZM111 22H119L122 58H114Z" fill={c.rust} /><Path d="M105 58H113M105 61.500H113M114 50.500H121.500M114.500 54H122" stroke="#f3ddae" strokeWidth={1.500} /><Path d="M106 66v4M109 66v4M112 66v4M116 58v4M119 58v4" stroke={c.rust} strokeWidth={1.500} strokeLinecap="round" />
      </Cut>
      <Cut x={air > 30 ? 276 : 286} y={10 - air * 0.6} w={66} h={70} order={2} hinge="top">
        <Circle cx={34} cy={37} r={32} fill={c.shadow} /><Circle cx={33} cy={33} r={32} fill={c.night} /><Circle cx={33} cy={33} r={27.500} fill={c.cream} />
        <LivePath inputs={[turn]} fill="#f1c069" d={(v) => {
          'worklet';
          const a = (Math.max(1, v[0]) / 60) * Math.PI * 2;
          return `M33 33V8A25 25 0 ${a > Math.PI ? 1 : 0} 1 ${33 + 25 * Math.sin(a)} ${33 - 25 * Math.cos(a)}Z`;
        }} />
        <Path d={HOURS} stroke={c.night} strokeWidth={1.800} strokeLinecap="round" />
        <LivePath inputs={[turn]} stroke={c.night} strokeWidth={2.800} strokeLinecap="round" fill="none" d={(v) => { 'worklet'; const a = (v[0] / 60) * Math.PI * 2; return `M33 33L${33 + 18.500 * Math.sin(a)} ${33 - 18.500 * Math.cos(a)}M33 33V16`; }} />
        <Circle cx={33} cy={33} r={3} fill={c.rust} />
      </Cut>
      <Cut x={34} y={136} w={108} h={62} order={2}>
        <Path d="M10 8H20L18 58H11ZM88 8H98L97 58H90Z" fill={c.woodDeep} /><Path d="M14 38H94V43H14Z" fill={c.woodDeep} /><Path d="M0 2H108V11H0Z" fill={c.wood} /><Path d="M0 8H108V11H0Z" fill={c.woodDeep} /><Path d="M6 4.500H98" stroke="#e2b884" strokeWidth={1.300} strokeLinecap="round" />
      </Cut>

      <Cut x={0} y={0} w={390} h={210} order={3}>
        <LivePath inputs={bag} fill={c.shadow} d={(v) => { 'worklet'; const w = at(HALF, v[0]); return `M${MID - w - 8} ${FLOOR + 1}Q${MID} ${FLOOR - 6} ${MID + w + 12} ${FLOOR + 1}Q${MID} ${FLOOR + 8} ${MID - w - 8} ${FLOOR + 1}Z`; }} />
        <LivePath inputs={bag} stroke={LEATHER_DARK} strokeWidth={5} strokeLinecap="round" fill="none" d={(v) => { 'worklet'; return handle(v[0], v[1] - v[2], 25); }} />
        <LivePath inputs={bag} fill={CANVAS} d={(v) => { 'worklet'; return body(v[0], v[1] - v[2], 0); }} />
        <LivePath inputs={bag} fill="#fbeedb" transform={`translate(${MID * 0.07} ${FLOOR * 0.07 - 3}) scale(0.93)`} d={(v) => { 'worklet'; return body(v[0], v[1] - v[2], 0); }} />
        <LivePath inputs={bag} stroke={c.shadow} strokeWidth={9} fill="none" d={(v) => { 'worklet'; return rim(v[0], v[1] - v[2], 9); }} />
      </Cut>
      {THINGS.map((thing, i) => <Packed key={i} i={i} thing={thing} packed={!thing.small || i - 4 < EXTRAS[index]} p={p} size={size} bag={quick} slow={slow} />)}
      <Cut x={0} y={0} w={390} h={210} order={4}>
        <LivePath inputs={bag} fill={CANVAS} d={(v) => { 'worklet'; return body(v[0], v[1] - v[2], LIP); }} />
        <LivePath inputs={bag} stroke="#a9c3cf" strokeWidth={1.300} strokeDasharray="4 3" fill="none" d={(v) => { 'worklet'; const w = at(HALF, v[0]) - 5; return `M${MID - w} ${FLOOR - 14}Q${MID} ${FLOOR - 7} ${MID + w} ${FLOOR - 14}`; }} />
        <LivePath inputs={bag} fill={LEATHER} d={(v) => {
          'worklet';
          // Leather: the two straps where they cross the base, and a patch at each corner.
          const w = at(HALF, v[0]), s = w * 0.4;
          const strap = (x: number) => `M${x - 5} ${FLOOR - LIP + 2}H${x + 5}V${FLOOR + 1}H${x - 5}Z`;
          return `${strap(MID - s)}${strap(MID + s)}M${MID - w - 1} ${FLOOR - 13}Q${MID - w + 13} ${FLOOR - 11} ${MID - w + 15} ${FLOOR + 1}Q${MID - w + 2} ${FLOOR + 1} ${MID - w - 1} ${FLOOR - 13}ZM${MID + w + 1} ${FLOOR - 13}Q${MID + w - 13} ${FLOOR - 11} ${MID + w - 15} ${FLOOR + 1}Q${MID + w - 2} ${FLOOR + 1} ${MID + w + 1} ${FLOOR - 13}Z`;
        }} />
        <LivePath inputs={bag} stroke={CANVAS} strokeWidth={9} strokeLinecap="round" fill="none" d={(v) => { 'worklet'; return rim(v[0], v[1] - v[2], 0); }} />
        <LivePath inputs={bag} stroke="#e8bd6b" strokeWidth={2} strokeDasharray="1.800 1.800" fill="none" d={(v) => { 'worklet'; return rim(v[0], v[1] - v[2], -1); }} />
        <LivePath inputs={bag} stroke={LEATHER} strokeWidth={5.500} strokeLinecap="round" strokeLinejoin="round" fill="none" d={(v) => { 'worklet'; return handle(v[0], v[1] - v[2], 31); }} />
        <LivePath inputs={bag} fill={BRASS} d={(v) => { 'worklet'; const s = at(HALF, v[0]) * 0.4, y = FLOOR - at(TALL, v[0]) + 11; const stud = (x: number) => `M${x - 3} ${y}a3 3 0 1 1 6 0a3 3 0 1 1 -6 0Z`; return `${stud(MID - s)}${stud(MID + s)}`; }} />
      </Cut>
    </>
  );
}

function Packed({ i, thing, packed, p, size, bag, slow }: { i: number; thing: Thing; packed: boolean; p: SceneProps['p']; size: SceneProps['p']; bag: SceneProps['p']; slow: SceneProps['p'] }) {
  const going = useSettle(packed ? 1 : 0);
  const xs = thing.in.map((spot) => spot[0]), ys = thing.in.map((spot) => spot[1]), rs = thing.in.map((spot) => spot[2]);
  const [wx, wy, wr] = thing.wait;
  const rise = thing.small ? 40 : wy > 150 ? 104 : 52;
  return (
    <Piece x={wx - thing.w / 2} y={wy - thing.h / 2} w={thing.w} h={thing.h} order={4 + i} inputs={[p, size, going, bag, slow]} origin={[thing.w / 2, thing.h / 2]}
      drive={(v) => {
        'worklet';
        const land = landsAt(i);
        const t = part(v[0], land - (i < 4 ? 0.2 : 0.17), land) * Math.min(1, Math.max(0, v[2]));
        const e = soft(t);
        const dx = MID + at(xs, v[1]) - wx, dy = FLOOR + at(ys, v[1]) - wy;
        // Lifted over the edge of the bag, then set down; the load settles by a point or two as each one arrives.
        return { x: dx * e, y: dy * e - Math.sin(Math.PI * Math.pow(t, 0.8)) * rise + (v[3] - v[4]) * e * 1.2, r: mix(wr, at(rs, v[1]), e) + Math.sin(Math.PI * t) * (i % 2 ? 6 : -6) };
      }}>
      {thing.art}
    </Piece>
  );
}

export const time: SceneDef = { Art, mood: mood.clay, tab: { label: 'Pack the bag', from: 'The bag is empty', to: 'The bag is packed' } };
