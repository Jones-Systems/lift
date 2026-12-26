// Goal: a hallway on an ordinary morning. The table, the chair, the bag, the rucksack and the stairs are the six
// everyday things on the cards below. The front door opens once and the light comes in.
import { useEffect } from 'react';
import { Easing, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Cut, type SceneDef, type SceneProps } from '../kit';
import { mood, move, paint as c } from '../tokens';
import { BagArt, FOOD } from './Bags';
import { DiningChair, SEAT_PAD } from './Chair';
import { Boards, Panelling, tone } from './goalParts';
import { RucksackArt } from './People';
import { Cup, CUPS } from './Steady';
import { JarArt } from './Stronger';

const FLOOR = 184;

function Art({ reduce }: SceneProps) {
  const day = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { day.value = reduce ? 1 : withDelay(move.demoDelay, withTiming(1, { duration: move.demo, easing: Easing.inOut(Easing.cubic) })); }, [day, reduce]);
  return (
    <>
      <Panelling y={112} fill="#e6b397" line="#d49e81" rail="#f8dfcc" />
      <Boards y={FLOOR - 4} fill="#b38c67" line="#9d7855" edge="#876443" />
      {/* the doorway, the morning outside, and the door */}
      <Cut x={174} y={6} w={86} h={180} order={0.6}>
        <Path d="M0 4H84V178H0Z" fill="#fbf4e6" /><Path d="M-4 0H88V7H-4Z" fill="#fbf4e6" /><Path d="M-4 7H88V9H-4Z" fill="#d49e81" /><Path d="M9 14H75V176H9Z" fill="#fbe4b8" />
        <Circle cx={52} cy={62} r={14} fill="#fff4d7" /><Path d="M9 104Q30 84 50 96T75 88V176H9Z" fill="#aabea2" /><Path d="M9 126Q40 108 75 122V176H9Z" fill="#7f9b85" /><Path d="M30 176Q46 150 40 138T50 118L54 118Q46 128 52 138T62 176Z" fill="#ead9b3" /><Path d="M9 172H75V178H9Z" fill={tone.clayShade} />
      </Cut>
      <Cut x={183} y={20} w={66} h={164} order={0.9} value={day} origin={[0, 82]} drive={(v) => { 'worklet'; return { sx: 1 - 0.66 * v }; }}>
        <Path d="M0 0H66V162H0Z" fill={c.pine} /><Path d="M9 10H29V62H9ZM37 10H57V62H37Z" fill="#fce9c4" /><Path d="M9 10H29V62H9ZM37 10H57V62H37Z" fill="none" stroke="#1e4537" strokeWidth={2} /><Path d="M9 74H57V108H9ZM9 118H57V152H9Z" fill="none" stroke="#1e4537" strokeWidth={2.4} /><Circle cx={60} cy={90} r={3.4} fill={tone.brass} /><Path d="M22 91H44V95H22Z" fill={tone.brass} />
      </Cut>
      <Cut x={64} y={FLOOR} w={200} h={46} order={1} value={day} origin={[152, 0]} drive={(v) => { 'worklet'; return { sx: 0.3 + 0.7 * v, o: 0.75 * v }; }}><Path d="M120 0H184L150 44H8Z" fill="#fce7c0" /></Cut>
      <Stairs />
      <Cut x={296} y={8} w={44} h={42} order={1.4} hinge="top"><Path d="M2 2H40V36H2Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M2 2H40V36H2Z" fill="#fbf4e6" /><Path d="M7 7H35V31H7Z" fill="#cfe0dc" /><Path d="M7 24Q16 15 24 21T35 17V31H7Z" fill={c.blue} /><Path d="M7 28Q20 21 35 27V31H7Z" fill={c.blueDeep} /><Circle cx={28} cy={13} r={2.6} fill={c.marigold} /><Path d="M2 2H40V36H2Z" fill="none" stroke={tone.oakDeep} strokeWidth={2.4} /></Cut>
      <Cut x={60} y={6} w={62} h={76} order={1.2}><Ellipse cx={33} cy={40} rx={28} ry={35} fill={c.shadow} /><Ellipse cx={31} cy={37} rx={28} ry={35} fill={tone.brass} /><Ellipse cx={31} cy={37} rx={23.6} ry={30.6} fill="#fbeedd" /><Path d="M10 48L34 9Q24 5 16 14T8 40ZM22 63L49 19 52 27 30 66Z" fill="#fffaf0" /></Cut>
      <Table />
      {/* packed the night before, on its hook by the door */}
      <Cut x={122} y={20} w={48} h={64} order={2} hinge="top">
        <Path d="M4 2H42V9H4Z" fill={tone.oakDeep} /><Path d="M4 2H42V5H4Z" fill={tone.oak} /><Path d="M23 8V13Q23 17 27 16" stroke={tone.brassDeep} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <Path d="M18 24Q18 13 23 13T28 24" stroke="#9c6c49" strokeWidth={1.8} fill="none" /><G transform="translate(5 23) scale(0.64)"><Path d="M4 8Q-6 30 2 58H14L18 8Z" fill={c.shadow} /><RucksackArt /></G>
      </Cut>
      <Cut x={118} y={FLOOR - 92} w={66} h={102} order={2.6}><G transform="translate(0 2)"><DiningChair frame={c.blueDeep} light="#7194a8" dark={c.night} /><G transform="translate(1 45)">{SEAT_PAD}</G></G></Cut>
      <Cut x={58} y={FLOOR - 74} w={76} h={86} order={3}>
        <G transform="scale(0.8)"><Ellipse cx={44} cy={103} rx={44} ry={4} fill={c.shadow} /><BagArt side={-1} /><G transform="translate(12 -12) rotate(-10 10 40)">{FOOD.bread.art}</G><G transform="translate(27 12)">{FOOD.cabbage.art}</G><G transform="translate(52 18) scale(0.8)">{FOOD.orange.art}</G><BagArt side={-1} front /></G>
      </Cut>
    </>
  );
}

/** A slim console table with a jar and two cups. */
function Table() {
  return (
    <>
      <Cut x={34} y={112} w={102} h={78} order={1.8}><Path d="M9 14L7.4 76H10.6L14.6 14ZM89 14L90.6 76H87.4L83.4 14Z" fill={tone.oakDeep} /><Path d="M5 5H95V17H5Z" fill={tone.oak} /><Path d="M40 11H60" stroke={tone.brassDeep} strokeWidth={2.6} strokeLinecap="round" /><Path d="M0 0H100V6H0Z" fill={tone.oakPale} /></Cut>
      <Cut x={40} y={58} w={44} h={56} order={2.2}><G transform="translate(0 12) scale(0.4)"><JarArt /></G><Path d="M4 6H42V14H4Z" fill={c.pine} /><Path d="M4 6H42V8.6H4Z" fill="#3d7361" /></Cut>
      <Cut x={88} y={78} w={44} h={36} order={2.4}><G transform="translate(0 17) scale(0.56)"><Cup {...CUPS[0]} /></G><G transform="translate(0.8 0.8) scale(0.56)"><Cup {...CUPS[2]} flip /></G></Cut>
    </>
  );
}

const STEP_W = 27, STEP_H = 19;
/** The bottom of the staircase: painted risers, oak treads and a runner. */
function Stairs() {
  const steps = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <>
      <Cut x={272} y={FLOOR - 190} w={240} h={196} order={1}>
        {steps.map((n) => <Path key={n} d={`M${n * STEP_W} ${190 - n * STEP_H}H240V${190 - (n + 1) * STEP_H}H${n * STEP_W}Z`} fill={n % 2 ? '#f6e4d2' : '#f9ebdc'} />)}
        {steps.map((n) => <Path key={n} d={`M${n * STEP_W - 3} ${190 - (n + 1) * STEP_H}h${STEP_W + 3}v4h${-STEP_W - 3}Z`} fill={tone.oak} />)}
        {steps.map((n) => <Path key={n} d={`M${n * STEP_W} ${194 - (n + 1) * STEP_H}h${STEP_W}v2h${-STEP_W}Z`} fill={c.shadow} />)}
      </Cut>
      <Cut x={272} y={FLOOR - 190} w={240} h={196} order={1.6}>
        {steps.map((n) => <Path key={n} d={`M${n * STEP_W + 6} ${190 - (n + 1) * STEP_H}V${128 - (n + 1) * STEP_H}`} stroke="#fbf4e6" strokeWidth={2.2} />)}
        <Path d={`M4 112L${8 * STEP_W} ${112 - 8 * STEP_H}`} stroke={tone.oakDeep} strokeWidth={4.4} strokeLinecap="round" />
      </Cut>
      <Cut x={264} y={FLOOR - 96} w={16} h={100} order={1.4}><Path d="M4 10H12V98H4Z" fill={tone.oakDeep} /><Path d="M4 10H7V98H4Z" fill={tone.oak} /><Path d="M2 6H14V10H2ZM4 2L8 0 12 2V6H4Z" fill={tone.oakDeep} /><Path d="M2 6H7V8H2Z" fill={tone.oak} /><Path d="M3 78H13V98H3Z" fill="#705134" /></Cut>
    </>
  );
}

export const goal: SceneDef = { Art, mood: mood.clay, tab: null };
