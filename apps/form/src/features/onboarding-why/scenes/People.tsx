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
  return { x, y: y - Math.abs(Math.sin(step)) * 1.8, r: Math.sin(step) * 1 };
}
function put(q: number): number { 'worklet'; return q >= 2.97 ? 1 : 0; }
function flaskOut(q: number): number { 'worklet'; return q > SPOT + 0.55 ? 1 : 0; }
function mugsOut(q: number): number { 'worklet'; return q > SPOT + 0.85 ? 1 : 0; }
const STAND: Spring = { stiffness: 140, damping: 20, mass: 1 }, THUD: Spring = { stiffness: 220, damping: 24, mass: 1 };

/** A canvas rucksack on 60 × 60, its blanket rolled on top (from y -14). */
export function RucksackArt() {
  return (
    <>
      <Path d="M8 28Q0 29 0 42T7 56ZM52 28Q60 29 60 42T53 56Z" fill="#2d4c5e" />
      <Path d="M8 12Q8 2 18 1H42Q52 2 52 12L55 52Q55 60 47 60H13Q5 60 5 52Z" fill={c.blueDeep} /><Path d="M46 2Q52 4 52 12L55 52Q55 60 47 60H38Q48 36 46 2Z" fill="#2d4c5e" />
      <Path d="M13 36H47V54Q47 57 44 57H16Q13 57 13 54Z" fill="#476e86" /><Path d="M13 36H47V41Q30 45 13 41Z" fill="#2d4c5e" />
      <Path d="M6 8Q8 0 18 0H42Q52 0 54 8L55 26Q30 35 5 26Z" fill="#527a91" /><Path d="M5 26Q30 35 55 26L54.8 22.6Q30 31 5.2 22.6Z" fill="#2d4c5e" />
      <Path d="M18.4 5H21.6L22 40H18.6ZM38.4 5H41.6L41.4 40H38Z" fill="#9c6c49" /><Path d="M17 31H23.6V36H17ZM36.4 31H43V36H36.4Z" fill="none" stroke={tone.brassPale} strokeWidth={1.2} />
    </>
  );
}
const ROLL = <><Path d="M3 -13H57Q61 -12 61 -6T57 1H3Q-1 0 -1 -6T3 -13Z" fill={tone.terracotta} /><Path d="M3 -4H60.8Q60 1 57 1H3Q0 0 -.6 -4Z" fill="#865039" /><Ellipse cx={57} cy={-6} rx={4.4} ry={7} fill="#ca8f71" /><Path d="M57 -10.4Q60 -6 57 -3T55.6 -6" stroke="#865039" strokeWidth={1.3} fill="none" /><Path d="M18 -14H21.6V2H18ZM38.4 -14H42V2H38.4Z" fill="#9c6c49" /></>;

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
  return <Cord line={line} stroke={c.rust} strokeWidth={2} strokeDasharray="5 5" />;
}

/* ---------------- the good spot ---------------- */

const FLASK = <><Path d="M1 14Q1 10 4 9H14Q17 10 17 14V42Q17 45 14 45H4Q1 45 1 42Z" fill={c.pine} /><Path d="M12 9H14Q17 10 17 14V42Q17 45 14 45H10Q14 28 12 9Z" fill="#1e4537" /><Path d="M1 18H17V21H1ZM1 38H17V40H1Z" fill={tone.brass} /><Path d="M3 0H15V9H3Z" fill={tone.clay} /><Path d="M11 0H15V9H11Z" fill={tone.clayShade} /><Path d="M4 24V34" stroke={c.white} strokeWidth={1.8} strokeLinecap="round" opacity={0.5} /></>;
const MUG = <><Path d="M15 5Q22 4 21 9T14 14" stroke="#fbf6ea" strokeWidth={2.6} fill="none" /><Path d="M1 1H16L15 16Q14.6 17.6 13 17.6H4Q2.4 17.6 2 16Z" fill="#fbf6ea" /><Path d="M12 1H16L15 16Q14.6 17.6 13 17.6H9Q12 9 12 1Z" fill="#dcd3bf" /><Path d="M0.6 0H16.4V2.6H0.6Z" fill={c.blueDeep} /></>;
const LOAF = <><Path d="M1 16Q-1 5 8 2T28 1Q37 4 35 16Z" fill="#be9160" /><Path d="M10 3L14 9M18 1.6L22 8M26 1.6L29.4 7.6" stroke="#e8d1a9" strokeWidth={2.4} strokeLinecap="round" /><Path d="M-2 13Q17 8 38 13L36 20H0Z" fill={tone.linen} /><Path d="M-1 16H37" stroke={c.blueDeep} strokeWidth={1.6} /></>;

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
      <Part x={256} y={149} w={108} h={20} pose={cloth} origin={[0, 10]}><Path d="M3 1L92 -2 106 15 8 20Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M3 1L92 -2 106 15 8 20Z" fill={tone.terracotta} /><Path d="M4 5L95.4 2 98 5.2 5 8.6ZM6.6 15L102.6 10.6 104.6 13 7.4 17.6Z" fill={tone.linen} /><Path d="M28 0L36 18.6M58 -1L70 17" stroke="#ca8f71" strokeWidth={2} /></Part>
      <Part x={250} y={146} w={16} h={16} pose={roll} origin={[8, 14]}><Circle cx={8} cy={8} r={8} fill={tone.terracotta} /><Circle cx={8} cy={8} r={4} fill="none" stroke="#ca8f71" strokeWidth={1.8} /></Part>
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
      <Cut x={196} y={14 - Math.min(20, headroom * 0.5)} w={92} h={92} order={0}><Circle cx={46} cy={46} r={44} fill="#fbe4b4" /><Circle cx={46} cy={46} r={32} fill="#fef1d1" /></Cut>
      {/* the country beyond: two ranges of hills, a farm and its walls */}
      <Cut x={WIDE.x} y={66} w={WIDE.w} h={170} order={0}><Path d="M0 170V58Q90 20 190 40T390 24Q470 0 560 28T760 36Q860 10 950 34V170Z" fill="#a9bfae" /></Cut>
      <Cut x={WIDE.x} y={98} w={WIDE.w} h={136} order={0.6}>
        <Path d="M0 136V46Q150 10 330 34T600 18Q760 2 950 30V136Z" fill="#a5b585" /><Path d="M330 34Q380 40 420 66T520 88V136H300Z" fill="#b6c292" />
        <Path d="M600 18Q650 36 700 40" stroke="#7f936e" strokeWidth={2.6} fill="none" strokeDasharray="5 1.4" />
      </Cut>
      <Cut x={66} y={92} w={72} h={44} order={1}>
        <Path d="M46 40Q42 28 48 20 53 14 57 20 63 28 58 40ZM58 40Q55 31 60 25 66 22 68 30T66 40Z" fill="#537d63" /><Path d="M12 40V24H46V40Z" fill="#ece3d0" /><Path d="M38 24H46V40H38Z" fill="#d6cbb4" /><Path d="M10 25L14 14H44L48 25Z" fill={tone.slate} /><Path d="M14.6 9H18.4V16H14.6ZM39.6 9H43.4V16H39.6Z" fill="#a5866d" /><Path d="M16 29H19V34H16ZM23 29H26V34H23ZM33 29H36V34H33Z" fill={tone.slate} /><Path d="M28 30H31.4V40H28Z" fill={tone.terracotta} /><Path d="M46 34H62V40H46Z" fill="#cbbfa6" /><Path d="M2 40Q1 33 5 31 10 33 9 40Z" fill="#537d63" />
      </Cut>
      <Tree />
      {/* the hill in front, and the path up it */}
      <Cut x={WIDE.x} y={140} w={WIDE.w} h={100} order={1.6}>
        <Path d={`M0 100${crest}V100Z`} fill="#749469" /><Path d={track} fill="#e0cda5" /><Path d="M300 64l-3 -8M305 64l1 -9M310 64l4 -7M410 66l-3 -8M415 66l1 -9M420 66l4 -7M500 50l-3 -8M505 50l1 -9M510 50l4 -7M610 36l-3 -7M615 36l2 -8" stroke="#5a7953" strokeWidth={2} strokeLinecap="round" />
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
      <Path d="M66 152Q72 120 68 84L52 62 58 58 71 74 76 48H83L82 72 98 54 104 59 85 86Q84 122 94 152Z" fill="#684b33" /><Path d="M66 152Q72 120 68 84L71 74Q78 110 74 152Z" fill="#826245" />
      <Path d="M16 80Q6 82 3 74 -4 66 4 59 -1 48 8 43 7 32 18 30 21 19 32 19 38 8 49 11 58 0 70 5 82 -3 92 6 104 3 109 13 121 13 123 24 134 26 134 37 145 42 141 53 149 61 142 69 141 79 130 79 122 88 112 83 103 91 93 85 84 92 75 85 64 91 56 84 45 91 37 84 26 89 16 80Z" fill="#477158" />
      <Path d="M16 80Q6 82 3 74 -4 66 4 59 -1 48 8 43 7 32 18 30 21 19 32 19 38 8 49 11 58 0 70 5 82 -3 92 6 88 14 79 13 80 23 70 25 60 24 58 34 48 36 50 46 40 50 30 49 31 60 24 66 16 68 16 80Z" fill="#648c69" />
      <Path d="M64 48q6 -6 13 -4M96 34q7 -5 14 -1M92 60q8 -5 15 0M112 52q6 -4 12 0M48 70q7 -5 14 -1M74 72q6 -4 12 0M116 70q6 -3 10 0" stroke="#355b47" strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <Path d="M16 48q6 -5 12 -2M36 32q6 -5 12 -2M58 16q6 -4 12 -1M14 64q5 -4 10 -1" stroke="#83a782" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </Cut>
  );
}

export const people: SceneDef = { Art, mood: mood.sunrise, tab: { label: 'Walk to the picnic spot', from: 'At the start of the path', to: 'Over the stile, blanket out' } };
