// Steady: cups and saucers stacked on a folding stool. With its feet together the stool sways; pulling the tab
// spreads the feet, the seat comes down a little, and the stack settles.
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Cut, type Pose, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { Boards, Cord, Panelling, Part, RAD, Rig, span, tone, usePlace, type Spring } from './goalParts';

const CX = 126, GROUND = 195, LEG = 82, SPREAD = 32, TOP = 11;

/** Feet together it leans and sways; feet apart it is upright and quiet. */
function lean(p: number): number { 'worklet'; return p < 0.3 ? 2.8 : p < 0.68 ? 1.2 : 0; }
function stiff(p: number): Spring { 'worklet'; return p < 0.3 ? { stiffness: 30, damping: 2.4, mass: 1 } : p < 0.68 ? { stiffness: 70, damping: 6, mass: 1 } : { stiffness: 150, damping: 13, mass: 1 }; }
/** The stack answers a moment after the stool. */
function late(p: number): Spring { 'worklet'; return p < 0.3 ? { stiffness: 24, damping: 2, mass: 1 } : p < 0.68 ? { stiffness: 48, damping: 5, mass: 1 } : { stiffness: 95, damping: 9.5, mass: 1 }; }
function splay(p: number): number { 'worklet'; return 5 + (SPREAD - 5) * span(p, 0, 0.92); }
function seatHeight(p: number): number { 'worklet'; return LEG * Math.cos(splay(p) * RAD); }

/** Each cup sits on its own saucer; three pairs make the stack. Same shape, three glazes, as in most cupboards. */
const PAIR_H = 30;
export function Cup({ glaze, shade, band, saucer, flip }: { glaze: string; shade: string; band: string; saucer: string; flip?: boolean }) {
  return (
    <>
      <Path d="M0 23Q38 28 76 23Q66 30 48 30H28Q10 30 0 23Z" fill={saucer} /><Path d="M0 23Q38 28 76 23L73.6 25Q38 29.6 2.4 25Z" fill={c.shadow} />
      <G transform={flip ? 'translate(76 0) scale(-1 1)' : undefined}>
        <Path d="M60 5Q73 4 72 11.4T58 18" fill="none" stroke={shade} strokeWidth={4} strokeLinecap="round" />
        <Path d="M13 0H63Q62 15 51 23Q49 25 45 25H31Q27 25 25 23 14 15 13 0Z" fill={glaze} /><Path d="M63 0Q62 15 51 23Q49 25 45 25H38Q53 18 54 0Z" fill={shade} />
        <Path d="M13.2 4Q38 8 62.8 4L62.4 7Q38 11 13.6 7Z" fill={band} /><Path d="M20 10Q22 16 27 20" stroke={c.white} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.6} />
      </G>
      <Ellipse cx={38} cy={0.4} rx={25} ry={2.2} fill={shade} />
    </>
  );
}
export const CUPS = [
  { glaze: c.blue, shade: c.blueDeep, band: tone.clay, saucer: tone.clayShade },
  { glaze: tone.clay, shade: tone.clayShade, band: tone.terracotta, saucer: c.blueDeep },
  { glaze: tone.celadon, shade: tone.celadonDeep, band: tone.clay, saucer: tone.clay },
] as const;

/** Where the saucer of pair `i` is, as an offset from the ground under the stool. */
function stackPose(i: number, p: number, a: number, b: number): Pose {
  'worklet';
  const base = a * 0.6;
  const height = seatHeight(p) + TOP;
  let x = Math.sin(base * RAD) * height;
  let y = -Math.cos(base * RAD) * height;
  let turn = base;
  for (let n = 0; n <= i; n += 1) {
    turn = base + b * 0.3 * (n + 1);
    if (n < i) { x += Math.sin(turn * RAD) * (PAIR_H - 1); y -= Math.cos(turn * RAD) * (PAIR_H - 1); }
  }
  return { x: x + (i === 1 ? 1.6 : 0), y, r: turn };
}

function Leg({ p, side }: { p: SharedValue<number>; side: -1 | 0 | 1 }) {
  const pose = useDerivedValue<Pose>(() => ({ y: -seatHeight(p.value), r: -side * splay(p.value), sy: side === 0 ? seatHeight(p.value) / LEG : 1 }));
  return (
    <Part x={CX + side * 15 - 10} y={GROUND} w={20} h={LEG} pose={pose} origin={[10, 0]}>
      <Path d={`M5 0H15L13.4 ${LEG - 9}H6.6Z`} fill={side === 0 ? '#74512f' : tone.oakDeep} />
      {side === 0 ? null : <Path d={`M5.6 0H10L9.6 ${LEG - 9}H7Z`} fill={tone.oak} />}
      <Path d={`M6 ${LEG - 9}H14V${LEG - 1}Q10 ${LEG + 1} 6 ${LEG - 1}Z`} fill={side === 0 ? tone.brassDeep : tone.brass} />
      <Circle cx={10} cy={5} r={2.2} fill={tone.brassPale} />
    </Part>
  );
}

/** The stay between the legs: slack while they are together, straight when they can go no further. */
function Stay({ p }: { p: SharedValue<number> }) {
  const line = useDerivedValue(() => {
    const reach = 15 + Math.sin(splay(p.value) * RAD) * LEG * 0.6;
    const drop = Math.sqrt(Math.max(0, 41.4 * 41.4 - reach * reach)) * 0.62;
    const y = GROUND - seatHeight(p.value) + Math.cos(splay(p.value) * RAD) * LEG * 0.6;
    return `M${CX - reach} ${y}Q${CX} ${y + drop * 2} ${CX + reach} ${y}`;
  });
  return <Cord line={line} stroke={c.ink} strokeWidth={2.2} />;
}

function Stool({ p, a, reduce }: { p: SharedValue<number>; a: SharedValue<number>; reduce: boolean }) {
  const rock = useDerivedValue<Pose>(() => ({ r: a.value * 0.6 }));
  const seat = useDerivedValue<Pose>(() => ({ y: -seatHeight(p.value) }));
  const shade = useDerivedValue<Pose>(() => ({ sx: 0.42 + 0.58 * span(p.value, 0, 0.92) }));
  return (
    <>
      <Rig x={CX - 72} y={GROUND - 5} w={144} h={12} order={2} still={reduce} pose={shade} origin={[72, 6]}><Part w={144} h={12}><Ellipse cx={72} cy={6} rx={70} ry={5} fill={c.shadow} /></Part></Rig>
      <Rig x={0} y={0} w={390} h={GROUND} order={2} still={reduce} pose={rock} origin={[CX, GROUND]}>
        <Leg p={p} side={0} /><Stay p={p} /><Leg p={p} side={-1} /><Leg p={p} side={1} />
        <Part x={CX - 50} y={GROUND - TOP} w={100} h={TOP + 2} pose={seat}>
          <Path d="M2 1H98Q101 6 97 11 50 14 3 11 -1 6 2 1Z" fill={tone.oakDeep} /><Path d="M2 1H98Q100 4 98 7.4 50 10 2 7.4 0 4 2 1Z" fill={tone.oak} /><Path d="M12 4H44M56 4.6H88" stroke={tone.oakPale} strokeWidth={1.6} strokeLinecap="round" />
        </Part>
      </Rig>
    </>
  );
}

function Pair({ i, p, a, b, reduce }: { i: number; p: SharedValue<number>; a: SharedValue<number>; b: SharedValue<number>; reduce: boolean }) {
  const pose = useDerivedValue<Pose>(() => stackPose(i, p.value, a.value, b.value));
  return <Rig x={CX - 38} y={GROUND - PAIR_H} w={76} h={PAIR_H} order={3.4 + i} still={reduce} pose={pose}><Part w={76} h={PAIR_H}><Cup {...CUPS[i]} flip={i === 1} /></Part></Rig>;
}

function Art({ p, reduce }: SceneProps) {
  const a = usePlace(p, reduce, lean, stiff, { from: -5 });
  const b = usePlace(p, reduce, lean, late, { from: -5 });
  return (
    <>
      <Panelling y={112} fill="#bfd6cb" line="#a9c5b8" rail="#dfece5" />
      <Window />
      <Counter />
      <Boards y={184} fill="#c6a47a" line="#b28f63" edge="#a98659" />
      <Cut x={-14} y={184} w={280} h={46} order={0.6}><Ellipse cx={140} cy={23} rx={138} ry={20} fill={c.shadow} /><Ellipse cx={140} cy={21} rx={138} ry={20} fill={c.blueDeep} /><Ellipse cx={140} cy={21} rx={128} ry={17} fill={tone.linen} /><Ellipse cx={140} cy={21} rx={114} ry={13.6} fill={c.blue} /><Ellipse cx={140} cy={21} rx={104} ry={11.4} fill={tone.linen} /></Cut>
      <Stool p={p} a={a} reduce={reduce} />
      {CUPS.map((cup, i) => <Pair key={cup.glaze} i={i} p={p} a={a} b={b} reduce={reduce} />)}
    </>
  );
}

/** A sash window with a linen half curtain, and the hills beyond. */
function Window() {
  return (
    <Cut x={186} y={0} w={96} h={122} order={0.4}>
      <Path d="M2 2H92V112H2Z" fill={c.shadow} transform="translate(3 4)" /><Path d="M2 2H92V112H2Z" fill="#fbfaf4" /><Path d="M9 9H85V106H9Z" fill="#f3ead0" />
      <Path d="M9 60Q30 42 52 54T85 48V106H9Z" fill="#a9bfa0" /><Path d="M9 74Q38 60 62 72T85 68V106H9Z" fill="#7d9c84" />
      <Path d="M44 9H50V106H44ZM9 54H85V59H9Z" fill="#fbfaf4" />
      <Path d="M6 62H88" stroke={tone.brass} strokeWidth={2.6} strokeLinecap="round" /><Path d="M9 63H85V106H9Z" fill={tone.linen} opacity={0.94} />
      <Path d="M20 66V100M34 66V102M48 66V100M62 66V102M75 66V100" stroke={tone.linenShade} strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M-4 112H98V119H-4Z" fill="#fbfaf4" /><Path d="M-4 119H98V121.5H-4Z" fill="#a9c5b8" />
    </Cut>
  );
}

/** The solid thing in the room: a stone worktop, with the kettle on it and a cloth over the rail. */
function Counter() {
  return (
    <>
      <Cut x={244} y={100} w={440} h={112} order={1}>
        <Path d="M8 8H440V84H8Z" fill={c.blueDeep} /><Path d="M18 18H92V74H18ZM102 18H176V74H102ZM186 18H260V74H186Z" fill="none" stroke="#4d7690" strokeWidth={2.4} />
        <Path d="M78 30H86M108 30H116" stroke={tone.brass} strokeWidth={3} strokeLinecap="round" /><Path d="M14 84H440V90H14Z" fill={c.night} />
        <Path d="M-4 0H440V9H-3Q-7 5 -4 0Z" fill={tone.clay} /><Path d="M-4 7H440V10H-3Z" fill={tone.clayShade} />
        <Path d="M36 14H70V60Q53 65 36 60Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M36 13H70V60Q53 65 36 60Z" fill={tone.linen} /><Path d="M36 48Q53 52 70 48V52Q53 56 36 52Z" fill={tone.terracotta} /><Path d="M47 16V58M59 16V60" stroke={tone.linenShade} strokeWidth={1.8} />
      </Cut>
      <Cut x={272} y={42} w={86} h={62} order={2}>
        <Path d="M18 20Q16 0 40 0T62 20" fill="none" stroke={tone.oakDeep} strokeWidth={5} /><Path d="M17 19V27M63 19V27" stroke={c.ink} strokeWidth={3} strokeLinecap="round" />
        <Path d="M62 36L80 20 84 23 68 48Z" fill={tone.terracotta} /><Path d="M14 58Q8 26 26 22H54Q72 26 66 58Z" fill={tone.terracotta} /><Path d="M54 22Q72 26 66 58H48Q58 40 54 22Z" fill="#94492a" />
        <Path d="M28 22Q40 14 52 22Z" fill="#94492a" /><Circle cx={40} cy={16} r={3} fill={c.ink} /><Path d="M20 48Q17 34 24 29" stroke={c.white} strokeWidth={2.6} strokeLinecap="round" fill="none" opacity={0.5} /><Path d="M13 57H67V60H13Z" fill={c.ink} />
      </Cut>
    </>
  );
}

export const steady: SceneDef = { Art, mood: mood.mist, tab: { label: 'Spread the stool’s feet', from: 'Feet together, swaying', to: 'Feet apart, steady' } };
