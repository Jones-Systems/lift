// You: a brass kitchen balance. Something people already lift stands on one pan; pulling the tab lets a dumbbell
// down on a cord onto the other, and the needle finds the middle. The answer picks what stands on the first pan.
import type { ReactNode } from 'react';
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useDerivedValue } from 'react-native-reanimated';
import { Cut, Paper, useHeadroom, useSpringTo, type SceneDef, type SceneProps } from '../kit';
import type { Lift } from '../model';
import { mood, paint as c } from '../tokens';
import { LivePath, mix, part, Piece, soft, useFollow } from './questionParts';

const MID = 187, PIVOT = 124, ARM = 108;
/** Height of a pan's rim when the scale is level, and how far the beam tips with one side empty. */
const RIM = 104, TIP = 11;
const RIGHT = MID + ARM;
const ORDER: readonly Lift[] = ['kettle', 'bag', 'suitcase'];
const BRASS = '#bb8e50', BRASS_DARK = '#8c6535', BRASS_LIGHT = '#eace94', STEEL = '#d5dcda';

function tipY(deg: number): number {
  'worklet';
  return ARM * Math.sin((deg * Math.PI) / 180);
}
/** Where the dumbbell's underside is: let down on its cord until the pan takes it. */
function restY(p: number, deg: number): number {
  'worklet';
  return Math.min(mix(64, 134, soft(part(p, 0.04, 0.66))), RIM - tipY(deg) + 1);
}

function Pan() {
  return (
    <>
      <Path d="M46 15H54V28H46Z" fill={BRASS_DARK} />
      <Path d="M36 15H64L59 21H41Z" fill={BRASS_DARK} />
      <Path d="M2 2H98Q94 17 50 18T2 2Z" fill={c.shadow} transform="translate(0 3)" />
      <Path d="M2 2H98Q94 17 50 18T2 2Z" fill={BRASS} />
      <Path d="M8 6Q30 14 58 14" stroke={BRASS_LIGHT} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M0 0.600H100V4H0Z" fill={BRASS_LIGHT} />
    </>
  );
}

/** Enamel, with a turned wooden grip. */
function Kettle() {
  return (
    <>
      <Path d="M22 26C20 2 76 2 74 26" stroke={c.night} strokeWidth={3.600} strokeLinecap="round" fill="none" />
      <Path d="M34 9.500Q48 4.500 62 9.500" stroke={c.woodDeep} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M76 52Q88 48 92 31L100 33Q98 60 78 68Z" fill={c.night} />
      <Path d="M22 28Q48 21 74 28 87 50 86 74 86 82 78 82H18Q10 82 10 74 9 50 22 28Z" fill={c.blueDeep} />
      <Path d="M10 72H86V75Q86 82 78 82H18Q10 82 10 75Z" fill={c.night} />
      <Path d="M22 37Q16 50 16 64" stroke={c.blue} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M32 26Q48 21 64 26L62 30Q48 26 34 30Z" fill={c.night} /><Circle cx={48} cy={20.500} r={4} fill={c.woodDeep} />
      <Path d="M96 24q-4 -6 0 -11t0 -11" stroke={c.white} strokeWidth={2.400} strokeLinecap="round" fill="none" opacity={0.75} />
    </>
  );
}
/** A canvas shopper: a loaf, leeks and a paper-wrapped parcel. */
function Shopping() {
  return (
    <>
      <Path d="M62 34L70 -4Q74 -8 77 -4L74 34ZM70 34L84 2Q89 0 90 5L82 34Z" fill={c.leafDeep} /><Path d="M66 34L70 14 74 34ZM74 34L82 16 82 34Z" fill="#dfe9ca" />
      <Path d="M20 34L15 2Q17 -5 24 -4 31 -3 32 3L40 34Z" fill={c.wood} /><Path d="M19 4l8 3M20.500 13l9 3M22 22l10 3" stroke={c.woodDeep} strokeWidth={1.800} strokeLinecap="round" />
      <Path d="M40 14H62V34H40Z" fill="#e7d3b1" /><Path d="M51 14V34M40 22H62" stroke={c.rust} strokeWidth={1.600} />
      <Path d="M28 30C28 8 68 8 68 30" stroke={c.stone} strokeWidth={4} fill="none" />
      <Path d="M8 28Q48 31 88 28L84 78Q84 82 79 82H17Q12 82 12 78Z" fill="#f1e6d2" />
      <Path d="M9.500 46H86.500L85.500 58H10.500Z" fill={c.blueDeep} /><Path d="M9 41.500H87M11 62.500H85" stroke={c.blueDeep} strokeWidth={1.500} />
      <Path d="M8 28Q48 31 88 28L87.700 33Q48 36 8.300 33Z" fill={c.shadow} />
      <Path d="M28 30V48M68 30V48" stroke={c.stone} strokeWidth={5} />
      <Path d="M62 34Q66 60 60 82H79Q84 82 84 78L88 28Z" fill={c.shadowSoft} />
    </>
  );
}
/** A leather case with corners and straps. */
function Suitcase() {
  return (
    <>
      <Path d="M36 14V6Q36 1 41 1H59Q64 1 64 6V14" stroke={c.rustDeep} strokeWidth={5} fill="none" strokeLinejoin="round" />
      <Path d="M8 13H92Q98 13 98 19V76Q98 82 92 82H8Q2 82 2 76V19Q2 13 8 13Z" fill="#af7852" />
      <Path d="M2 70H98V76Q98 82 92 82H8Q2 82 2 76Z" fill={c.shadow} />
      <Path d="M2 26V19Q2 13 8 13H16Q14 24 2 26ZM98 26V19Q98 13 92 13H84Q86 24 98 26ZM2 69V76Q2 82 8 82H16Q14 71 2 69ZM98 69V76Q98 82 92 82H84Q86 71 98 69Z" fill={c.rustDeep} />
      <Path d="M22 13H31V82H22ZM69 13H78V82H69Z" fill={c.rustDeep} /><Path d="M21 40H32V50H21ZM68 40H79V50H68Z" fill={BRASS_LIGHT} /><Path d="M24 43H29V47H24ZM71 43H76V47H71Z" fill={c.rustDeep} />
      <Path d="M2 34H98" stroke={c.rustDeep} strokeWidth={1.600} /><Path d="M46 30H54V39H46Z" fill={BRASS_LIGHT} />
      <Path d="M36 18H64" stroke="#d09f74" strokeWidth={2} strokeLinecap="round" />
    </>
  );
}
const ART: Readonly<Record<Lift, () => ReactNode>> = { kettle: Kettle, bag: Shopping, suitcase: Suitcase };

/** A luggage label: the scale takes no notice of it. */
function Tag({ fill }: { fill: string }) {
  return (
    <>
      <Path d="M8 0Q9 5 8 10" stroke={c.night} strokeWidth={1.300} fill="none" />
      <Path d="M3 13L6 9H10L13 13V32H3Z" fill={fill} /><Circle cx={8} cy={12.800} r={1.500} fill={c.night} />
      <Path d="M5.500 19h5M5.500 23h5M5.500 27h3" stroke={c.night} strokeWidth={1.200} strokeLinecap="round" opacity={0.6} />
    </>
  );
}

const TICKS = Array.from({ length: 17 }, (_, i) => {
  const t = ((i - 8) * 13 * Math.PI) / 180, long = i % 4 === 0;
  const x = Math.sin(t), y = -Math.cos(t);
  return `M${(58 + x * 22).toFixed(1)} ${(56 + y * 22).toFixed(1)}L${(58 + x * (long ? 16 : 19)).toFixed(1)} ${(56 + y * (long ? 16 : 19)).toFixed(1)}`;
}).join('');

function Art({ p, answers }: SceneProps) {
  const head = useHeadroom();
  const up = Math.min(head, 40);
  const lift = answers.lift ?? 'kettle';
  // A new thing's weight lands at once and the dumbbell's a moment later, so the scale dips and finds level again.
  const now = useSpringTo(ORDER.indexOf(lift));
  const late = useFollow(now, 34, 11);
  const aim = useDerivedValue(() => TIP * (1 - soft(part(p.value, 0.34, 0.7))) + (now.value - late.value) * 4.4);
  const tilt = useFollow(aim, 110, 14);
  const sway = useFollow(tilt, 46, 11);
  const beam = [tilt, sway];
  const drop = [p, tilt, sway, late];
  return (
    <>
      <Cut x={60} y={0} w={240} h={200} order={0}>
        <Circle cx={118} cy={98} r={94} fill="#fae1ae" /><Circle cx={118} cy={98} r={68} fill="#fdebc8" /><Circle cx={118} cy={98} r={44} fill="#e6b36e" />
      </Cut>
      <Cut x={-130} y={100} w={650} h={130} order={1}>
        <Path d="M0 56Q80 8 176 38T344 34 500 24 650 44V130H0Z" fill="#e5bc7a" />
        <Path d="M0 82Q120 40 250 70T470 60 650 76V130H0Z" fill="#d3a467" />
        <Path d="M60 66q4 -30 8 0ZM72 68q3.500 -26 7 0ZM82 68q3 -20 6 0ZM560 62q5 -36 10 0ZM574 64q4 -28 8 0ZM332 64q3.500 -22 7 0ZM343 64q3 -18 6 0Z" fill={c.pine} />
        <Path d="M108 56h26v12h-26Z" fill={c.cream} /><Path d="M104 57l5 -8h24l5 8Z" fill={c.rust} />
      </Cut>
      <Cut x={-130} y={178} w={650} h={52} order={1}>
        <Path d="M0 3Q325 -1 650 3V52H0Z" fill={c.shadow} transform="translate(0 -4)" /><Path d="M0 3Q325 -1 650 3V52H0Z" fill="#a1764f" />
        <Path d="M0 14Q325 9 650 14M0 28Q325 23 650 28" stroke={c.woodDeep} strokeWidth={1.600} fill="none" opacity={0.7} />
        <Path d="M190 0.400Q320 -1 450 0.600L476 52H164Z" fill="#f6ecd9" /><Path d="M204 0.200L180 52M212 0.200L190 52M436 0.400L460 52M428 0.400L450 52" stroke={c.blueDeep} strokeWidth={2.400} />
      </Cut>

      <Cut x={214} y={2 - up} w={320} h={60} order={2} hinge="right">
        <Path d="M0 3H320V15H4Z" fill={c.shadow} transform="translate(0 4)" /><Path d="M0 2H320V14H5Z" fill={c.woodDeep} /><Path d="M4 5.500H320" stroke={c.wood} strokeWidth={1.600} opacity={0.7} />
        <Path d="M140 14Q134 26 136 32M140 14Q142 28 141 38M140 14Q148 26 147 33" stroke={c.pine} strokeWidth={1.800} fill="none" />
        <Path d="M136 30Q126 32 128 44 138 42 136 30ZM141 36Q133 44 140 56 149 46 141 36ZM147 31Q144 42 152 48 157 38 147 31ZM137 20Q128 20 126 28 135 30 137 20ZM144 20Q152 18 156 26 147 30 144 20Z" fill={c.leafDeep} /><Path d="M136 12h8v6h-8Z" fill={c.rust} />
        <Path d="M22 2L8 2 6 34 10 34Z" fill={c.woodDeep} />
      </Cut>
      <Cut x={0} y={0} w={390} h={210} order={4}>
        <LivePath inputs={drop} stroke={c.night} strokeWidth={1.800} fill="none" d={(v) => {
          'worklet';
          const gone = soft(part(v[0], 0.76, 0.96));
          const y = restY(v[0], v[1]) - 37, top = 22 - up;
          const slack = soft(part(v[0], 0.52, 0.76)) * 8 * (1 - gone);
          return `M${RIGHT} ${top}Q${RIGHT + slack * 1.6} ${(y + top) / 2} ${RIGHT} ${mix(y, 40 - up, gone)}`;
        }} />
        <LivePath inputs={drop} stroke={c.night} strokeWidth={2.400} strokeLinecap="round" fill="none" d={(v) => {
          'worklet';
          const y = mix(restY(v[0], v[1]) - 37, 40 - up, soft(part(v[0], 0.76, 0.96)));
          return `M${RIGHT} ${y - 1}V${y + 4}A4 4 0 1 1 ${RIGHT - 4} ${y + 8}`;
        }} />
      </Cut>
      <Cut x={RIGHT - 12} y={12 - up} w={24} h={26} order={3} hinge="top">
        <Path d="M9.500 0H14.500V14H9.500Z" fill={c.night} /><Circle cx={12} cy={14} r={9} fill={BRASS} /><Circle cx={12} cy={14} r={5.500} stroke={BRASS_LIGHT} strokeWidth={1.600} fill="none" /><Circle cx={12} cy={14} r={2} fill={c.night} />
      </Cut>

      <Cut x={MID - 58} y={112} w={116} h={100} order={3}>
        <Path d="M4 90H112L108 96H8Z" fill={c.shadow} />
        <Path d="M47 8H69L72 26Q98 32 102 60L105 76H11L14 60Q18 32 44 26Z" fill={c.pine} />
        <Path d="M4 76H112L108 86H8Z" fill={c.night} /><Path d="M11 72H105V77H11Z" fill={BRASS} />
        <Path d="M22 60Q25 40 42 33" stroke={c.teal} strokeWidth={2.600} strokeLinecap="round" fill="none" />
        <Circle cx={58} cy={52} r={29} fill={BRASS} /><Circle cx={58} cy={52} r={25.500} fill={c.cream} /><Path d={TICKS} transform="translate(0 -4)" stroke={c.night} strokeWidth={1.500} strokeLinecap="round" />
        <Path d="M50 66H66" stroke={c.night} strokeWidth={1.400} opacity={0.45} /><Path d="M53 70H63" stroke={c.night} strokeWidth={1.400} opacity={0.45} />
      </Cut>
      <Piece x={MID - 6} y={143} w={12} h={30} order={5} inputs={beam} origin={[6, 21]} drive={(v) => { 'worklet'; return { r: v[0] * -4.6 }; }}>
        <Path d="M6 0L7.800 27H4.200Z" fill={c.rust} /><Circle cx={6} cy={21} r={3.600} fill={c.night} />
      </Piece>

      <Piece x={MID - ARM - 8} y={PIVOT - 12} w={ARM * 2 + 16} h={24} order={4} inputs={beam} origin={[ARM + 8, 12]} drive={(v) => { 'worklet'; return { r: -v[0] }; }}>
        <Path d={`M8 8L${ARM - 14} 3Q${ARM + 8} -4 ${ARM + 30} 3L${ARM * 2 + 8} 8Q${ARM * 2 + 13} 9 ${ARM * 2 + 13} 12T${ARM * 2 + 8} 16L${ARM + 30} 18Q${ARM + 8} 24 ${ARM - 14} 18L8 16Q3 15 3 12T8 8Z`} fill={BRASS} />
        <Path d={`M12 9.500L${ARM - 12} 5Q${ARM + 8} -1 ${ARM + 28} 5L${ARM * 2 + 4} 9.500`} stroke={BRASS_LIGHT} strokeWidth={1.800} strokeLinecap="round" fill="none" />
        <Circle cx={ARM + 8} cy={11} r={6.500} fill={BRASS_DARK} /><Circle cx={ARM + 8} cy={11} r={2.600} fill={BRASS_LIGHT} />
        <Circle cx={8} cy={12} r={2.800} fill={BRASS_DARK} /><Circle cx={ARM * 2 + 8} cy={12} r={2.800} fill={BRASS_DARK} />
      </Piece>
      {[-1, 1].map((side) => (
        <Piece key={side} x={MID + side * ARM - 50} y={RIM - 1} w={100} h={32} order={5} inputs={beam} origin={[50, 22]}
          drive={(v) => { 'worklet'; return { y: tipY(v[0]) * -side, r: (v[0] - v[1]) * -0.3 }; }}><Pan /></Piece>
      ))}

      {ORDER.map((id) => {
        const Thing = ART[id];
        return (
          <Piece key={id} x={MID - ARM - 49} y={RIM - 82} w={98} h={82} order={lift === id ? 6 : 0} on={lift === id} inputs={beam} origin={[49, 104]}
            drive={(v) => { 'worklet'; return { y: tipY(v[0]), r: (v[0] - v[1]) * -0.3 }; }}><Thing /></Piece>
        );
      })}
      <Piece x={MID - ARM - 43} y={RIM - 50} w={16} h={36} order={7} hinge="top" inputs={beam} origin={[8, 0]} drive={(v) => { 'worklet'; return { y: tipY(v[0]), r: 5 + (v[1] - v[0]) * 2.6 }; }}><Tag fill={c.white} /></Piece>

      <Piece x={RIGHT - 48} y={-42} w={96} h={42} order={6} hinge="top" inputs={drop} origin={[48, 41]}
        drive={(v) => { 'worklet'; return { y: restY(v[0], v[1]), r: (v[1] - v[2]) * -0.3, s: 0.8 + v[3] * 0.11 }; }}>
        <Path d="M42 19V12Q42 6 48 6T54 12V19" stroke={c.night} strokeWidth={2} fill="none" />
        <Path d="M26 17.500H70V26.500H26Z" fill={STEEL} /><Path d="M26 24H70V26.500H26Z" fill={c.shadow} />
        <Path d="M36 17.500v9M39 17.500v9M42 17.500v9M45 17.500v9M48 17.500v9M51 17.500v9M54 17.500v9M57 17.500v9M60 17.500v9" stroke={c.blue} strokeWidth={0.900} />
        <Path d="M6 3H24Q28 5 28 10V34Q28 39 24 41H6Q2 39 2 34V10Q2 5 6 3ZM72 3H90Q94 5 94 10V34Q94 39 90 41H72Q68 39 68 34V10Q68 5 72 3Z" fill={c.night} />
        <Path d="M2 14H28V29H2ZM68 14H94V29H68Z" fill={c.blueDeep} /><Path d="M2 14.500H28M68 14.500H94" stroke={c.blue} strokeWidth={1.600} />
      </Piece>
      <Piece x={RIGHT + 12} y={-25} w={16} h={36} order={7} hinge="top" inputs={drop} origin={[8, 0]} drive={(v) => { 'worklet'; return { y: restY(v[0], v[1]), r: -3 + (v[2] - v[1]) * 2.6 }; }}><Tag fill={BRASS_LIGHT} /></Piece>

      <Cut x={30} y={160} w={62} h={38} order={7}>
        <Path d="M4 34Q30 40 58 33L54 37H10Z" fill={c.shadow} />
        <Path d="M2 22Q3 12 14 11 24 9 31 16 35 20 33 26 28 35 16 34 4 33 2 22Z" fill="#e8c673" /><Path d="M8 18Q12 14 18 14" stroke="#f9e7b9" strokeWidth={2} strokeLinecap="round" fill="none" />
        <Path d="M28 24Q32 13 44 14 55 16 59 24 54 35 42 35 30 35 28 24Z" fill="#d9ae5f" /><Path d="M56 22l5 0" stroke={BRASS_DARK} strokeWidth={2} strokeLinecap="round" />
        <Path d="M12 11Q12 1 26 1 26 11 12 11Z" fill={c.pine} />
      </Cut>
      <Cut x={-84} y={144} w={60} h={58} order={6}>
        <Path d="M10 20H44V46Q44 54 36 54H18Q10 54 10 46Z" fill={c.blueDeep} /><Path d="M43 26Q57 24 55 36T42 44" stroke={c.blueDeep} strokeWidth={4.500} fill="none" /><Path d="M10 20Q27 16 44 20 27 24 10 20Z" fill={c.woodDeep} /><G opacity={0.7}><Path d="M27 14q-4 -6 0 -11" stroke={c.white} strokeWidth={2.200} strokeLinecap="round" fill="none" /></G>
      </Cut>
      <Cut x={430} y={140} w={70} h={62} order={6}>
        <Ellipse cx={34} cy={57} rx={30} ry={4} fill={c.shadow} /><Paper d="M4 28H64Q62 54 44 56H24Q6 54 4 28Z" fill="#f1e6d2" dy={1} /><Path d="M4.500 34H63.500" stroke={c.blueDeep} strokeWidth={2} /><Path d="M12 28Q10 14 24 14 30 6 42 12 56 12 56 28Z" fill={c.rust} /><Path d="M24 14q2 -6 8 -7" stroke={c.pine} strokeWidth={2} fill="none" />
      </Cut>
    </>
  );
}

export const you: SceneDef = { Art, mood: mood.sunrise, tab: { label: 'Let the dumbbell down onto the scale', from: 'One side is heavier', to: 'Both sides are level' } };
