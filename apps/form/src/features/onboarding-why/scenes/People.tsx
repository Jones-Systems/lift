// People: a walk to a good spot. A packed rucksack goes along the path, is lifted over the stile and set down;
// then the blanket is unrolled and the flask comes out. A stitched line shows which part was walk and which was lift.
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, Path } from 'react-native-svg';
import { Cut, useHeadroom, type Pose, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { Cord, part, Part, Rig, span, tone, usePlace, useRun, WIDE, type Spring } from './goalParts';

/** The hill the path climbs. */
function ground(x: number): number { 'worklet'; return 189 - 37 * span(x, 20, 300); }

const START = 74, FOOT = 136, STILE = 176, LANDED = 216, REST = 240, OVER = 54;
/** Two stretches of path, over the stile, on to the spot, and the blanket is out. */
const SPOT = 4;
function stop(p: number): number { 'worklet'; return p < 0.08 ? 0 : p < 0.22 ? 1 : p < 0.38 ? 2 : p < 0.62 ? 3 : p < 0.8 ? 4 : 5; }

/** The underside of the rucksack at step `q`. */
function walk(q: number): { x: number; y: number } {
  'worklet';
  if (q <= 2) { const x = START + ((FOOT - START) * q) / 2; return { x, y: ground(x) }; }
  if (q <= 3) {
    const t = q - 2;
    const x = FOOT + (LANDED - FOOT) * span(t, 0.2, 0.84);
    const up = span(t, 0, 0.42) * (1 - span(t, 0.6, 1));
    const base = ground(FOOT) + (ground(LANDED) - ground(FOOT)) * span(t, 0.2, 0.84);
    return { x, y: base - OVER * up };
  }
  const x = LANDED + (REST - LANDED) * span(q, 3, SPOT);
  return { x, y: ground(x) };
}
/** Carried at a walking pace: two footfalls to a stretch, and a little lean into the lift. */
function carried(q: number): Pose {
  'worklet';
  const { x, y } = walk(q);
  if (q > 2 && q < 3) { const t = q - 2; return { x, y, r: 5 * span(t, 0, 0.3) * (1 - span(t, 0.5, 1)) }; }
  if (q >= SPOT) return { x, y, r: 0 };
  const step = q * 2 * Math.PI;
  return { x, y: y - Math.abs(Math.sin(step)) * 2.6, r: Math.sin(step) * 1.5 };
}
function put(q: number): number { 'worklet'; return q >= 2.97 ? 1 : 0; }
function flaskOut(q: number): number { 'worklet'; return q > SPOT + 0.55 ? 1 : 0; }
function mugsOut(q: number): number { 'worklet'; return q > SPOT + 0.85 ? 1 : 0; }
const STAND: Spring = { stiffness: 170, damping: 15, mass: 1 }, THUD: Spring = { stiffness: 260, damping: 17, mass: 1 };

/** A canvas rucksack on 60 × 60, its blanket rolled on top (from y -14). */
export function RucksackArt() {
  return (
    <>
      <Path d="M8 26Q-4 28 -3 42T7 56ZM52 26Q64 28 63 42T53 56Z" fill="#284c61" />
      <Path d="M8 12Q8 2 18 1H42Q52 2 52 12L55 52Q55 60 47 60H13Q5 60 5 52Z" fill={c.blueDeep} /><Path d="M46 2Q52 4 52 12L55 52Q55 60 47 60H38Q48 36 46 2Z" fill="#284c61" />
      <Path d="M13 36H47V54Q47 57 44 57H16Q13 57 13 54Z" fill="#3f6f8b" /><Path d="M13 36H47V41Q30 45 13 41Z" fill="#284c61" />
      <Path d="M6 8Q8 0 18 0H42Q52 0 54 8L55 26Q30 35 5 26Z" fill="#4a7b96" /><Path d="M5 26Q30 35 55 26L54.8 22.6Q30 31 5.2 22.6Z" fill="#284c61" />
      <Path d="M17 6H22L22.6 41H17.4ZM38 6H43L42.6 41H37.4Z" fill="#a4683a" /><Path d="M15.6 30H24.4V36.6H15.6ZM35.6 30H44.4V36.6H35.6Z" fill="none" stroke={tone.brassPale} strokeWidth={1.8} />
    </>
  );
}
const ROLL = <><Path d="M3 -13H57Q61 -12 61 -6T57 1H3Q-1 0 -1 -6T3 -13Z" fill={tone.terracotta} /><Path d="M3 -4H60.8Q60 1 57 1H3Q0 0 -.6 -4Z" fill="#8f4a2c" /><Ellipse cx={57} cy={-6} rx={4.4} ry={7} fill="#d58a63" /><Path d="M57 -10.4Q60 -6 57 -3T55.6 -6" stroke="#8f4a2c" strokeWidth={1.3} fill="none" /><Path d="M16 -14H21.4V2H16ZM38.6 -14H44V2H38.6Z" fill="#a4683a" /></>;

function Rucksack({ q, reduce }: { q: SharedValue<number>; reduce: boolean }) {
  const pose = useDerivedValue<Pose>(() => carried(q.value));
  const landed = usePlace(q, reduce, put, THUD, { end: SPOT + 1 });
  /** The canvas gives as it is set down, then stands up again. */
  const weight = useDerivedValue<Pose>(() => { const v = landed.value; return { sy: 1 - 0.22 * Math.max(0, v) * (1 - v) - 0.05 * Math.max(0, v - 1), sx: 1 + 0.08 * Math.max(0, v) * (1 - v) }; });
  const roll = useDerivedValue<Pose>(() => ({ o: q.value > SPOT + 0.04 ? 0 : 1 }));
  return (
    <Rig x={0} y={0} w={390} h={206} order={3.4} still={reduce}>
      <Rig x={-30} y={-60} w={60} h={60} still pose={pose} origin={[30, 60]}>
        <Part w={60} h={60} pose={weight} origin={[30, 60]}><Ellipse cx={30} cy={60} rx={32} ry={3.4} fill={c.shadow} /><RucksackArt /></Part>
        <Part w={60} h={60} pose={roll}>{ROLL}</Part>
      </Rig>
    </Rig>
  );
}

/** The way walked so far: along, up and over, and along again. */
function Route({ q }: { q: SharedValue<number> }) {
  const line = useDerivedValue(() => {
    let d = '';
    for (let at = 0; at <= Math.min(q.value, SPOT) + 0.001; at += 0.05) { const { x, y } = walk(at); d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${(y - 3).toFixed(1)}`; }
    return d;
  });
  return <Cord line={line} stroke={c.rust} strokeWidth={2.8} strokeDasharray="6 6" />;
}

/* ---------------- the good spot ---------------- */

const FLASK = <><Path d="M1 14Q1 10 4 9H14Q17 10 17 14V42Q17 45 14 45H4Q1 45 1 42Z" fill={c.pine} /><Path d="M12 9H14Q17 10 17 14V42Q17 45 14 45H10Q14 28 12 9Z" fill="#174636" /><Path d="M1 18H17V21H1ZM1 38H17V40H1Z" fill={tone.brass} /><Path d="M3 0H15V9H3Z" fill={tone.clay} /><Path d="M11 0H15V9H11Z" fill={tone.clayShade} /><Path d="M4 24V34" stroke={c.white} strokeWidth={1.8} strokeLinecap="round" opacity={0.5} /></>;
const MUG = <><Path d="M15 5Q22 4 21 9T14 14" stroke="#fbf6ea" strokeWidth={2.6} fill="none" /><Path d="M1 1H16L15 16Q14.6 17.6 13 17.6H4Q2.4 17.6 2 16Z" fill="#fbf6ea" /><Path d="M12 1H16L15 16Q14.6 17.6 13 17.6H9Q12 9 12 1Z" fill="#dcd3bf" /><Path d="M0.6 0H16.4V2.6H0.6Z" fill={c.blueDeep} /></>;
const LOAF = <><Path d="M1 16Q-1 5 8 2T28 1Q37 4 35 16Z" fill="#c78d4c" /><Path d="M10 3L14 9M18 1.6L22 8M26 1.6L29.4 7.6" stroke="#ecd0a0" strokeWidth={2.4} strokeLinecap="round" /><Path d="M-2 13Q17 8 38 13L36 20H0Z" fill={tone.linen} /><Path d="M-1 16H37" stroke={c.blueDeep} strokeWidth={1.6} /></>;

function Picnic({ q, reduce }: { q: SharedValue<number>; reduce: boolean }) {
  const flask = usePlace(q, reduce, flaskOut, STAND, { end: SPOT + 1 });
  const mugs = usePlace(q, reduce, mugsOut, STAND, { end: SPOT + 1 });
  const out = useDerivedValue(() => span(part(q.value, SPOT, SPOT + 1), 0, 0.7));
  const cloth = useDerivedValue<Pose>(() => ({ sx: Math.max(0.001, out.value), o: out.value > 0.01 ? 1 : 0 }));
  const roll = useDerivedValue<Pose>(() => ({ x: 98 * out.value, s: 1 - 0.75 * out.value, o: out.value > 0.01 && out.value < 0.99 ? 1 : 0 }));
  const tall = useDerivedValue<Pose>(() => ({ sy: Math.max(0.001, flask.value) }));
  const low = useDerivedValue<Pose>(() => ({ sy: Math.max(0.001, mugs.value) }));
  return (
    <Rig x={0} y={0} w={390} h={206} order={3} still={reduce}>
      <Part x={256} y={149} w={108} h={20} pose={cloth} origin={[0, 10]}><Path d="M3 1L92 -2 106 15 8 20Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M3 1L92 -2 106 15 8 20Z" fill={tone.terracotta} /><Path d="M4 5L95.4 2 98 5.2 5 8.6ZM6.6 15L102.6 10.6 104.6 13 7.4 17.6Z" fill={tone.linen} /><Path d="M28 0L36 18.6M58 -1L70 17" stroke="#d58a63" strokeWidth={2} /></Part>
      <Part x={250} y={146} w={16} h={16} pose={roll} origin={[8, 14]}><Circle cx={8} cy={8} r={8} fill={tone.terracotta} /><Circle cx={8} cy={8} r={4} fill="none" stroke="#d58a63" strokeWidth={1.8} /></Part>
      <Part x={278} y={110} w={18} h={46} pose={tall}>{FLASK}</Part>
      <Part x={312} y={134} w={36} h={20} pose={low}>{LOAF}</Part>
      <Part x={300} y={143} w={22} h={18} pose={low}>{MUG}</Part>
    </Rig>
  );
}

/** Two posts, a rail and three steps: a stile through a dry-stone wall. */
function Stile() {
  const y = ground(STILE);
  return (
    <Cut x={STILE - 32} y={y - 62} w={64} h={78} order={2.2}>
      <Path d="M42 20Q100 19 170 12V17Q110 34 48 73Z" fill="#7f8f88" /><Path d="M42 18Q100 17 170 10V13Q100 21 42 26Z" fill="#a9b3aa" /><Path d="M56 26V46M66 41V60M76 25V39M88 32V48M98 24V33M112 22V36M126 20V26M140 18V24M52 48L80 38M84 40L120 27" stroke="#5c6d68" strokeWidth={1.4} />
      <Path d="M20 24H44L49 74H15Z" fill="#8d9a92" /><Path d="M36 24H44L49 74H34Z" fill="#6f7f79" /><Path d="M17 18H47V26H17Z" fill="#a9b3aa" /><Path d="M27 18V26M37 18V26M19 36H45M18 48H46M17 60H47M30 27V36M24 37V48M38 37V48M31 49V60M23 61V73M39 61V73" stroke="#5c6d68" strokeWidth={1.5} />
      <Path d="M2 58H22V63H2ZM42 54H62V59H42ZM8 40H56V45H8Z" fill={tone.oakDeep} /><Path d="M2 57H22V60H2ZM42 53H62V56H42ZM8 39H56V42H8Z" fill={tone.oakPale} />
      <Path d="M5 60H9V76H5ZM55 56H59V72H55Z" fill={tone.oakDeep} /><Path d="M46 -4H51V56H46Z" fill={tone.oakDeep} /><Path d="M46 -4H48.4V56H46Z" fill={tone.oak} />
    </Cut>
  );
}

const crest = Array.from({ length: 24 }, (_, i) => { const x = -280 + i * 42; return `L${x + 280} ${(ground(x) - 140).toFixed(1)}`; }).join('');
/** The footpath: wide in front, and gone by the time it reaches the resting place. */
const track = [...Array.from({ length: 15 }, (_, i) => { const x = -280 + i * 42; return [x + 280, ground(x) - 141]; }), ...Array.from({ length: 15 }, (_, i) => { const x = 308 - i * 42; return [x + 280, ground(x) - 141 + (22 - 9 * span(x, -40, 266)) * (1 - span(x, 170, 308))]; })].map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y.toFixed(1)}`).join('');

function Art({ p, reduce }: SceneProps) {
  const headroom = useHeadroom();
  const q = useRun(p, reduce, stop, 560);
  return (
    <>
      <Cut x={196} y={14 - Math.min(20, headroom * 0.5)} w={92} h={92} order={0}><Circle cx={46} cy={46} r={44} fill="#ffe3a8" /><Circle cx={46} cy={46} r={32} fill="#fff1cd" /></Cut>
      {/* the country beyond: two ranges of hills, a farm and its walls */}
      <Cut x={WIDE.x} y={66} w={WIDE.w} h={170} order={0}><Path d="M0 170V58Q90 20 190 40T390 24Q470 0 560 28T760 36Q860 10 950 34V170Z" fill="#a9bfae" /></Cut>
      <Cut x={WIDE.x} y={98} w={WIDE.w} h={136} order={0.6}>
        <Path d="M0 136V46Q150 10 330 34T600 18Q760 2 950 30V136Z" fill="#a3b77a" /><Path d="M330 34Q380 40 420 66T520 88V136H300Z" fill="#b5c388" />
        <Path d="M600 18Q650 36 700 40" stroke="#7d9468" strokeWidth={2.6} fill="none" strokeDasharray="5 1.4" />
      </Cut>
      <Cut x={62} y={82} w={72} h={54} order={1}>
        <Path d="M52 48Q46 34 54 24 62 18 68 28 76 40 68 48Z" fill="#4b7f60" /><Path d="M10 50V30L24 18H46L58 30V50Z" fill="#f3ead6" /><Path d="M6 31L22 16H48L62 31Z" fill={tone.slate} /><Path d="M14 10H21V22H14Z" fill="#b98a66" /><Path d="M20 37H26V44H20ZM42 37H48V44H42Z" fill={tone.slate} /><Path d="M31 36H38V50H31Z" fill={tone.terracotta} /><Path d="M2 50Q-2 38 6 36 14 38 12 50Z" fill="#4b7f60" />
      </Cut>
      <Tree />
      {/* the hill in front, and the path up it */}
      <Cut x={WIDE.x} y={140} w={WIDE.w} h={100} order={1.6}>
        <Path d={`M0 100${crest}V100Z`} fill="#6f9660" /><Path d={track} fill="#e3cd9d" /><Path d="M300 64l-3 -8M305 64l1 -9M310 64l4 -7M410 66l-3 -8M415 66l1 -9M420 66l4 -7M500 50l-3 -8M505 50l1 -9M510 50l4 -7M610 36l-3 -7M615 36l2 -8" stroke="#547b4c" strokeWidth={2} strokeLinecap="round" />
      </Cut>
      <Cut x={26} y={104} w={64} h={90} order={2}>
        <Path d="M14 6Q17 2 20 6V88H14Z" fill={tone.oakDeep} /><Path d="M14 6Q15.6 3.6 17 3.6V88H14Z" fill={tone.oak} /><Path d="M10 14H46L55 22 46 30H10Z" fill={c.shadow} transform="translate(1 2)" /><Path d="M10 14H46L55 22 46 30H10Z" fill={tone.linen} /><Path d="M17 22H40M36 18.4L41 22 36 25.6" stroke={c.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Cut>
      <Rig x={0} y={0} w={390} h={210} order={2} still={reduce}><Route q={q} /></Rig>
      <Stile />
      <Picnic q={q} reduce={reduce} />
      <Rucksack q={q} reduce={reduce} />
    </>
  );
}

/** One old oak, standing where it has always stood. */
function Tree() {
  return (
    <Cut x={290} y={6} w={150} h={156} order={1.2}>
      <Path d="M66 152Q72 120 68 84L52 62 58 58 71 74 76 48H83L82 72 98 54 104 59 85 86Q84 122 94 152Z" fill="#6b4a2d" /><Path d="M66 152Q72 120 68 84L71 74Q78 110 74 152Z" fill="#87603c" />
      <Path d="M18 78Q-2 72 6 52 2 34 24 28 30 6 54 10 74 -8 96 8 122 6 126 28 148 36 142 56 146 78 122 80 110 92 92 82 78 92 62 82 40 94 18 78Z" fill="#3f7355" /><Path d="M18 78Q-2 72 6 52 2 34 24 28 30 6 54 10 74 -8 96 8 80 10 72 24 50 20 44 40 24 42 26 62 14 66 18 78Z" fill="#5c8f63" /><Path d="M60 40q8 -8 18 -4M92 52q9 -6 18 0M40 62q8 -6 17 -1M100 28q7 -4 14 1" stroke="#2f5c45" strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </Cut>
  );
}

export const people: SceneDef = { Art, mood: mood.sunrise, tab: { label: 'Walk to the picnic spot', from: 'At the start of the path', to: 'Over the stile, blanket out' } };
