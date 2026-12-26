// Experience: a plank across two stools. Pulling the tab slides thin books onto the pile one at a time;
// the plank gives a little under each and settles. Experience sets how many are there already.
import { Circle, G, Path } from 'react-native-svg';
import { useDerivedValue } from 'react-native-reanimated';
import { Cut, Paper, useHeadroom, type SceneDef, type SceneProps } from '../kit';
import type { Experience } from '../model';
import { mood, paint as c } from '../tokens';
import { glide, LivePath, part, Piece, soft, useFollow, useSettle } from './questionParts';

const TOP = 140, LEFT = 50, RIGHT = 338, MID = 194;
const THIN = 13.5;
const ALREADY: Readonly<Record<Experience, number>> = { new: 1, returning: 3, regular: 5 };
const ADDED = 3;

type Look = { w: number; dx: number; r: number; fill: string; edge: string; kind: 'spine' | 'pages'; label?: string };
const OCHRE = '#d2a35e', LINEN = '#efe3cd';
const HERE: readonly Look[] = [
  { w: 152, dx: 0, r: 0, fill: c.night, edge: OCHRE, kind: 'spine', label: LINEN },
  { w: 138, dx: 5, r: 0.3, fill: c.pine, edge: c.mist, kind: 'pages' },
  { w: 144, dx: -4, r: -0.4, fill: c.rust, edge: c.apricot, kind: 'spine' },
  { w: 126, dx: 6, r: 0.4, fill: LINEN, edge: c.blueDeep, kind: 'spine', label: c.blueDeep },
  { w: 138, dx: -2, r: -0.2, fill: c.blueDeep, edge: OCHRE, kind: 'pages' },
];
const NEXT: readonly Look[] = [
  { w: 128, dx: 5, r: -0.5, fill: OCHRE, edge: c.rustDeep, kind: 'spine', label: c.cream },
  { w: 134, dx: -5, r: 0.6, fill: c.tealDeep, edge: c.cream, kind: 'pages' },
  { w: 118, dx: 3, r: -0.8, fill: c.clay, edge: c.cream, kind: 'spine' },
];

/** A thin closed book lying flat: some turn their spine to us, some the edge of their pages. */
function Book({ w, fill, edge, kind, label }: Look) {
  const h = THIN;
  return (
    <>
      <Path d={`M4 ${h}H${w - 2}V${h + 2.6}H6Z`} fill={c.shadow} />
      {kind === 'spine' ? (
        <>
          <Path d={`M3.4 0H${w - 3.4}Q${w} 0 ${w} 3V${h - 3}Q${w} ${h} ${w - 3.4} ${h}H3.4Q0 ${h} 0 ${h - 3}V3Q0 0 3.4 0Z`} fill={fill} />
          <Path d={`M1 ${h - 3.4}H${w - 1}V${h - 3}Q${w} ${h} ${w - 3.4} ${h}H3.4Q0 ${h} 0 ${h - 3}Z`} fill={c.shadow} />
          <Path d={`M12 0V${h}M15.4 0V${h}M${w * 0.27} 0V${h}M${w * 0.74} 0V${h}M${w - 15.4} 0V${h}M${w - 12} 0V${h}`} stroke={edge} strokeWidth={1.3} />
          {label ? <Path d={`M${w * 0.33} 2.6H${w * 0.67}V${h - 2.6}H${w * 0.33}Z`} fill={label} /> : null}
          <Path d={`M${w * 0.37} ${h / 2}H${w * 0.63}`} stroke={label ? (label === c.blueDeep ? c.cream : c.night) : edge} strokeWidth={1.8} strokeLinecap="round" />
          <Path d={`M${w * 0.8} ${h / 2}h5`} stroke={edge} strokeWidth={1.8} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Path d={`M7 2H${w - 3.4}V${h - 2}H7Z`} fill="#fbf3e2" />
          <Path d={`M10 4.6H${w - 3.4}M9 6.8H${w - 3.4}M10 9H${w - 3.4}`} stroke={c.stone} strokeWidth={0.8} />
          <Path d={`M${w - 0.4} 0V2.4H8Q5 2.4 5 ${h / 2}T8 ${h - 2.4}H${w - 0.4}V${h}H6Q0 ${h} 0 ${h / 2}T6 0Z`} fill={fill} />
        </>
      )}
    </>
  );
}

function Stool({ flip }: { flip?: boolean }) {
  return (
    <G transform={flip ? 'translate(72 0) scale(-1 1)' : undefined}>
      <Path d="M17 10L6 60H14L25 10ZM47 10L58 60H50L40 10Z" fill={c.woodDeep} />
      <Path d="M13 38H51V43.5H12Z" fill={c.woodDeep} />
      <Paper d="M6 3Q32 -2 60 3 65 4 64 9T58 14Q32 17 7 14 1 13 1 8T6 3Z" fill={c.wood} dy={2} />
      <Path d="M10 7Q32 4 55 7" stroke={c.woodDeep} strokeWidth={1.4} fill="none" opacity={0.5} />
    </G>
  );
}

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const already = useSettle(answers.experience ? ALREADY[answers.experience] : 0);
  // What the plank carries: the books already there plus however much of each new one has landed.
  const load = useDerivedValue(() => {
    let sum = already.value;
    for (let i = 0; i < ADDED; i++) sum += part(p.value, landAt(i), landAt(i) + 0.03);
    return sum;
  });
  const give = useFollow(load, 210, 19);
  const slow = useFollow(load, 60, 15);
  const shelf = [give, slow];
  const hang = Math.min(head, 90);
  return (
    <>
      <Cut x={-130} y={116} w={650} h={114} order={0}>
        <Path d="M0 9Q90 1 190 6T402 4 560 7 650 2V114H0Z" fill={c.teal} opacity={0.28} />
        <Path d="M0 12Q90 4 190 9T402 7 560 10 650 5" stroke={c.cream} strokeWidth={5} fill="none" opacity={0.7} />
      </Cut>
      <Cut x={250} y={Math.max(-18, 2 - head)} w={100} h={122} order={1}>
        <Paper d="M4 120V48Q4 2 50 2T96 48V120Z" fill={c.cream} dx={2} dy={4} />
        <Path d="M12 112V50Q12 11 50 11T88 50V112Z" fill="#d9f1ee" />
        <Circle cx={66} cy={56} r={10} fill="#fae3b1" />
        <Path d="M12 76Q32 66 52 74T88 70V112H12Z" fill={c.teal} />
        <Path d="M12 90Q34 82 56 88T88 86V112H12Z" fill={c.blue} />
        <Path d="M31 80h9l-2 3h-5ZM35.500 68l5 10.500h-5ZM34.500 71v7.500h-4Z" fill={c.white} />
        <Path d="M50 11V112M12 60H88" stroke={c.cream} strokeWidth={4.5} />
        <Path d="M-2 111H102L99 121H1Z" fill={c.wood} />
      </Cut>
      <Cut x={-130} y={186} w={650} h={44} order={0}>
        <Path d="M0 10Q120 -2 260 5T520 3 650 8V44H0Z" fill="#93bcb4" />
        <Path d="M120 22Q300 8 540 20L560 44H100Z" fill={c.blueDeep} /><Path d="M128 26Q300 12 536 24" stroke={c.mist} strokeWidth={1.800} fill="none" opacity={0.8} />
      </Cut>

      <Piece x={44} y={6 - hang} w={66} h={118} order={3} hinge="top" inputs={shelf} origin={[33, 0]} drive={(v) => { 'worklet'; return { r: (v[0] - v[1]) * 1.4 }; }}>
        <Path d="M33 0L14 52M33 0L52 52" stroke={c.cream} strokeWidth={2.4} />
        <Circle cx={33} cy={2} r={3.4} fill={c.woodDeep} />
        <Path d="M20 54Q2 60 6 92 12 98 13 88 14 72 24 60ZM46 54Q64 62 60 80 56 88 53 78 52 68 42 60ZM30 58Q26 84 33 108 40 104 38 90 37 72 38 58Z" fill={c.leafDeep} />
        <Path d="M22 48Q8 38 6 28 20 28 27 44 24 28 33 18 42 28 39 44 46 28 60 30 57 42 44 48Z" fill={c.leaf} />
        <Path d="M12 48H54Q52 72 33 73T12 48Z" fill={c.clay} />
        <Path d="M12 48H54L53 55H13Z" fill={c.rust} />
      </Piece>

      {head > 24 ? (
        <Piece x={146} y={-32 - Math.min(40, head - 24)} w={64} h={70} order={3} hinge="top" inputs={shelf} origin={[32, 2]} drive={(v) => { 'worklet'; return { r: (v[0] - v[1]) * 0.8 }; }}>
          <Path d="M12 12L32 2 52 12" stroke={c.woodDeep} strokeWidth={1.200} fill="none" />
          <Path d="M8 14H58V70H8Z" fill={c.shadow} /><Path d="M6 11H58V67H6Z" fill={c.woodDeep} /><Path d="M10 15H54V63H10Z" fill="#fbf3e2" />
          <Path d="M32 57Q30 40 33 22" stroke={c.pine} strokeWidth={1.600} fill="none" /><Path d="M33 22Q28 26 31 32 36 28 33 22ZM32 32Q22 28 18 34 26 39 32 36ZM32 38Q42 33 46 39 39 45 32 42ZM31 45Q22 42 18 48 26 52 31 49Z" fill={c.leafDeep} />
        </Piece>
      ) : null}
      <Cut x={44} y={144} w={66} h={62} order={2}><Stool /></Cut>
      <Cut x={284} y={144} w={66} h={62} order={2}><Stool flip /></Cut>

      <Cut x={118} y={154} w={92} h={50} order={4}>
        <Path d="M8 14Q46 6 84 14L82 24Q46 18 10 24Z" fill={c.rustDeep} />
        <Path d="M12 12Q30 2 50 6 70 2 80 12 78 24 66 26 30 26 14 24Z" fill={c.blueDeep} /><Path d="M18 9Q34 4 48 9T76 9M15 16Q34 11 48 16T80 16" stroke={c.mist} strokeWidth={1.8} fill="none" opacity={0.8} />
        <Path d="M54 14L72 13 70 36 56 36Z" fill={c.blueDeep} /><Path d="M55 30H70M56 33H70" stroke={c.mist} strokeWidth={1.6} /><Path d="M57 36v4M61 36v4M65 36v4M69 36v4" stroke={c.blueDeep} strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M6 20Q46 26 86 20L80 46Q46 51 12 46Z" fill={c.wood} />
        <Path d="M8 27Q46 33 84 27M9.600 33.500Q46 39 82 33.500M11 40Q46 45 81 40" stroke={c.woodDeep} strokeWidth={1.500} fill="none" opacity={0.7} />
        <Path d="M18 22l3 25M30 23.500l2 25M42 24.500v25M52 24.500v25M64 23.500l-2 25M76 22l-3 25" stroke={c.woodDeep} strokeWidth={1.500} opacity={0.55} />
        <Path d="M4 20Q46 27 88 20" stroke={c.woodDeep} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M54 24.500L56 37H70L71 23Z" fill={c.blueDeep} /><Path d="M55.500 32H70.500" stroke={c.mist} strokeWidth={1.600} />
      </Cut>

      <Cut x={0} y={0} w={390} h={210} order={3}>
        <LivePath inputs={shelf} fill={c.shadow} d={(v) => { 'worklet'; return plank(v[0], 5); }} />
        <LivePath inputs={shelf} fill={c.wood} d={(v) => { 'worklet'; return plank(v[0], 0); }} />
        <LivePath inputs={shelf} fill="none" stroke={c.woodDeep} strokeWidth={4} strokeLinecap="round" d={(v) => { 'worklet'; const g = sag(v[0]); return `M${LEFT + 2} ${TOP + 9}Q${MID} ${TOP + 9 + 2 * g} ${RIGHT - 2} ${TOP + 9}`; }} />
        <LivePath inputs={shelf} fill="none" stroke={c.woodDeep} strokeWidth={1.3} strokeLinecap="round" opacity={0.5} d={(v) => { 'worklet'; const g = sag(v[0]); return `M${LEFT + 26} ${TOP + 4 + g * 0.36}Q${MID} ${TOP + 3 + 1.9 * g} ${RIGHT - 60} ${TOP + 4 + g * 0.66}`; }} />
      </Cut>

      <Piece x={290} y={TOP - 27} w={34} h={30} order={6} inputs={shelf} origin={[14, 28]} drive={(v) => { 'worklet'; return { y: sag(v[0]) * 0.38, r: -sag(v[0]) * 0.32 - (v[0] - v[1]) * 2 }; }}>
        <Path d="M24 10Q34 9 32.500 17T23 22" stroke={c.night} strokeWidth={3.600} fill="none" />
        <Path d="M3 5H25V22Q25 28 19 28H9Q3 28 3 22Z" fill={c.night} /><Path d="M3 5H25V10Q14 13 3 10Z" fill={c.blue} /><Path d="M3 5Q14 2.500 25 5 14 7.500 3 5Z" fill={c.woodDeep} />
        <Path d="M14 0q-3 -5 0 -9t0 -9" stroke={c.white} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.7} />
      </Piece>

      {HERE.map((book, i) => (
        <Piece key={i} x={MID - book.w / 2 + book.dx} y={TOP - THIN} w={book.w} h={THIN + 3} order={3 + i} inputs={[already, give]} origin={[book.w / 2, THIN]}
          drive={(v) => { 'worklet'; const on = part(v[0], i, i + 0.8); return { x: (on - 1) * 430, y: -Math.min(i, v[0]) * THIN + sag(v[1]) * 0.8, r: book.r }; }}>
          <Book {...book} />
        </Piece>
      ))}
      {NEXT.map((book, i) => (
        <Piece key={i} x={MID - book.w / 2 + book.dx} y={TOP - THIN} w={book.w} h={THIN + 3} hinge="none" inputs={[p, already, give]} origin={[book.w / 2, THIN]}
          drive={(v) => {
            'worklet';
            const land = landAt(i);
            const along = glide(part(v[0], land - 0.24, land - 0.02));
            const drop = soft(part(v[0], land - 0.07, land));
            return { x: (along - 1) * 430, y: -(v[1] + i) * THIN + sag(v[2]) * 0.8 - (1 - drop) * 12, r: book.r + (1 - drop) * -2.4 };
          }}>
          <Book {...book} />
        </Piece>
      ))}
    </>
  );
}

function landAt(i: number): number {
  'worklet';
  return 0.3 + i * 0.26;
}
/** How far the middle of the plank gives under a number of books. */
function sag(load: number): number {
  'worklet';
  return 2 + load * 1.9;
}
function plank(load: number, dy: number): string {
  'worklet';
  const g = sag(load);
  const a = TOP + dy, b = TOP + 11 + dy;
  return `M${LEFT} ${a}Q${MID} ${a + 2 * g} ${RIGHT} ${a}Q${RIGHT + 4} ${a + 5} ${RIGHT} ${b}Q${MID} ${b + 2 * g} ${LEFT} ${b}Q${LEFT - 4} ${a + 5} ${LEFT} ${a}Z`;
}

export const experience: SceneDef = { Art, mood: mood.aqua, tab: { label: 'Add books to the shelf', from: 'Only the first books', to: 'Three thin books added' } };
