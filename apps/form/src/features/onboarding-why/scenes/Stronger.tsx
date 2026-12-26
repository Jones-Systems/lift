// Stronger: a jar of marmalade on the good shelf. The lid resists, then gives in four short clicks, riding up its
// thread a little each time; the last part of the pull lifts one edge and the lid rests open on the rim.
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, Path } from 'react-native-svg';
import { Cut, type Pose, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';
import { Hole, Part, RAD, Rig, span, tone, usePlace, useRun, WIDE, type Spring } from './goalParts';

const JX = 152, SHELF = 177, JAR_H = 104, RIM = SHELF - JAR_H, LID_W = 96, LID_H = 22;
const CLICKS = 4, TURN = 31;

/** Four clicks, then open. */
function stop(p: number): number { 'worklet'; return p < 0.08 ? 0 : p < 0.26 ? 1 : p < 0.44 ? 2 : p < 0.6 ? 3 : p < 0.78 ? 4 : 5; }
/** Within a click it holds for half the time, then gives all at once. */
function turned(q: number): number { 'worklet'; const n = Math.min(CLICKS, q); const whole = Math.floor(n); return whole + span(n - whole, 0.56, 0.86); }
/** How hard it is being held: builds up and lets go with the click. */
function strain(q: number): number { 'worklet'; if (q >= CLICKS) return 0; const t = q - Math.floor(q); return span(t, 0.05, 0.5) * (1 - span(t, 0.56, 0.7)); }
function open(q: number): number { 'worklet'; return q >= CLICKS + 0.4 ? 1 : 0; }
const LIFT: Spring = { stiffness: 130, damping: 17, mass: 1 };

/** The lid, hinged on the left edge of the rim. */
function Lid({ q, lift, reduce }: { q: SharedValue<number>; lift: SharedValue<number>; reduce: boolean }) {
  const pose = useDerivedValue<Pose>(() => ({ x: -3 * lift.value, y: -turned(q.value) * 0.9 + 2 * lift.value, r: -strain(q.value) * 0.5 - lift.value * 13 }));
  const ridges = useDerivedValue<Pose>(() => ({ x: turned(q.value) * 23 }));
  const mark = useDerivedValue<Pose>(() => { const angle = (turned(q.value) - CLICKS / 2) * TURN * RAD; return { x: Math.sin(angle) * (LID_W / 2 - 2), sx: Math.cos(angle) }; });
  return (
    <Rig x={JX - LID_W / 2} y={RIM - LID_H + 6} w={LID_W} h={LID_H} order={3.4} still={reduce} pose={pose} origin={[4, LID_H]}>
      <Part w={LID_W} h={LID_H}><Path d={`M4 0H${LID_W - 4}Q${LID_W} 0 ${LID_W} 5V${LID_H - 2}H0V5Q0 0 4 0Z`} fill={c.pine} /></Part>
      <Hole x={1} y={6} w={LID_W - 2} h={LID_H - 10}>
        <Part x={-104} w={204} h={LID_H - 10} pose={ridges}><Path d={Array.from({ length: 42 }, (_, i) => `M${i * 4.86} 0V${LID_H - 10}`).join('')} stroke="#1e453a" strokeWidth={2} /></Part>
      </Hole>
      <Part x={LID_W / 2 - 4} y={5} w={8} h={LID_H - 7} pose={mark} origin={[4, 0]}><Path d={`M1 0H7V${LID_H - 8}H1Z`} fill={tone.brassPale} /></Part>
      <Part w={LID_W} h={LID_H + 6}>
        <Path d={`M4 0H${LID_W - 4}Q${LID_W} 0 ${LID_W} 5H0Q0 0 4 0Z`} fill="#3d7361" /><Path d={`M0 ${LID_H - 4}H${LID_W}V${LID_H - 1}Q${LID_W} ${LID_H} ${LID_W - 1} ${LID_H}H1Q0 ${LID_H} 0 ${LID_H - 1}Z`} fill="#3d7361" />
        <Path d={`M${LID_W - 14} 0H${LID_W - 4}Q${LID_W} 0 ${LID_W} 5V${LID_H}H${LID_W - 10}Z`} fill={c.shadow} />
      </Part>
    </Rig>
  );
}

/** Glass, marmalade with its peel, and a plain printed label. */
export function JarArt() {
  return (
    <>
      <Path d="M14 2H102V15Q115 19 115 30V98Q115 104 109 104H7Q1 104 1 98V30Q1 19 14 15Z" fill="#dfe6dc" />
      <Path d="M4.6 32Q4.6 24 16 20H100Q111.4 24 111.4 32V95Q111.4 100 106 100H10Q4.6 100 4.6 95Z" fill="#ba7243" />
      <Path d="M4.6 32Q4.6 24 16 20H100Q111.4 24 111.4 32V35Q58 41 4.6 35Z" fill="#d09157" /><Path d="M16 20H100L104 22Q58 26 12 22Z" fill="#deaa6e" />
      <Path d="M14 48q8 -6 15 1M20 88q7 5 14 -1M84 47q8 6 15 -2M92 88q6 -7 13 -1M9 66q5 6 3 12M103 62q-4 7 1 13M40 92q9 -4 16 1M66 90q8 5 14 -1M50 33q7 3 13 -1M24 34q6 -3 11 1M80 32q8 -2 12 3" stroke="#e5bd82" strokeWidth={1.9} strokeLinecap="round" fill="none" />
      <Path d="M100 20Q111.4 24 111.4 32V95Q111.4 100 106 100H94Q103 60 97 20Z" fill="#854b2b" opacity={0.35} />
      <Path d="M27 46H89V88H27Z" fill="#854b2b" opacity={0.3} transform="translate(1.5 2.5)" /><Path d="M27 46H89V88H27Z" fill="#faf4e6" /><Path d="M30 49H86V85H30Z" fill="none" stroke={c.blueDeep} strokeWidth={1.4} />
      <Circle cx={58} cy={61} r={8.6} fill="#d59c61" /><Circle cx={58} cy={61} r={6.6} fill="#f4deb8" /><Path d="M58 54.6V67.4M52.4 57.8L63.6 64.2M63.6 57.8L52.4 64.2" stroke="#d59c61" strokeWidth={1.5} /><Path d="M66.4 55q5 -5 9 -1 -4 4 -9 1Z" fill={c.leafDeep} />
      <Path d="M40 75H76M47 80H69" stroke={c.ink} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M11 28Q8.4 31 8.4 38V74" stroke={c.white} strokeWidth={2.6} strokeLinecap="round" fill="none" opacity={0.6} /><Path d="M8.6 82V88" stroke={c.white} strokeWidth={2.6} strokeLinecap="round" opacity={0.45} />
      <Path d="M17 7H99M17 12H99" stroke="#b7c4b8" strokeWidth={1.8} strokeLinecap="round" /><Ellipse cx={58} cy={2.4} rx={44} ry={2.6} fill="#c3cfc3" />
    </>
  );
}

function Art({ p, reduce }: SceneProps) {
  const q = useRun(p, reduce, stop, 330);
  const lift = usePlace(q, reduce, open, LIFT, { end: CLICKS + 1 });
  const hold = useDerivedValue<Pose>(() => ({ r: strain(q.value) * 0.5 }));
  return (
    <>
      <Wall />
      <Shelf />
      <Cut x={34} y={70} w={54} h={110} order={2}>
        <Path d="M4 14H48V20Q52 24 52 30V100Q52 107 45 107H7Q0 107 0 100V30Q0 24 4 20Z" fill="#e6e7da" /><Path d="M4 44Q26 39 48 45V98Q48 103 43 103H9Q4 103 4 98Z" fill="#d4bc90" /><Path d="M40 43Q48 43 48 45V98Q48 103 43 103H34Q42 74 40 43Z" fill="#b39568" opacity={0.6} />
        <Path d="M11 54l3 2M22 50l3 1M32 56l3 -2M14 68l3 -1M26 64l3 2M36 70l3 1M12 82l3 1M24 80l3 -2M34 86l3 1M18 94l3 -1M30 96l3 1" stroke="#9a7d52" strokeWidth={2} strokeLinecap="round" />
        <Path d="M2 4H50V16H2Z" fill={tone.oakDeep} /><Path d="M2 4H50V8H2Z" fill={tone.oak} /><Path d="M20 0H32V5H20Z" fill={tone.oakDeep} /><Path d="M7 34V72" stroke={c.white} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
      </Cut>
      <Cut x={228} y={104} w={98} h={76} order={2.4}>
        <Path d="M14 2H84Q82 22 64 28V32H34V28Q16 22 14 2Z" fill={tone.celadon} /><Path d="M84 2Q82 22 64 28V32H50Q68 22 70 2Z" fill={tone.celadonDeep} /><Path d="M14.6 7Q49 12 83.4 7L83 10Q49 15 15 10Z" fill={tone.clay} />
        <Path d="M4 28H94Q92 54 70 63V69H28V63Q6 54 4 28Z" fill={c.blueDeep} /><Path d="M94 28Q92 54 70 63V69H54Q76 56 78 28Z" fill={c.night} /><Path d="M5 34Q49 40 93 34L92 38Q49 44 6 38Z" fill={tone.clay} /><Path d="M12 45Q18 55 27 59" stroke={c.white} strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.45} />
        <Path d="M30 69H68V73H30Z" fill={c.night} /><Ellipse cx={49} cy={2} rx={35} ry={2.6} fill={tone.celadonDeep} /><Path d="M4 28Q49 24 94 28 49 33 4 28Z" fill={c.night} />
      </Cut>
      <Cut x={338} y={72} w={62} h={108} order={2.6}>
        <Path d="M18 52L12 6Q10 -4 17 -4T22 5L26 52Z" fill={tone.oak} /><Path d="M32 52L36 10Q28 6 30 -5 34 -14 42 -10T46 4Q44 10 40 11L38 52Z" fill={tone.oakDeep} />
        <Path d="M4 44H54Q60 74 52 105H6Q-2 74 4 44Z" fill={tone.terracotta} /><Path d="M54 44Q60 74 52 105H36Q48 74 42 44Z" fill="#865039" /><Path d="M2 40H56V50H2Z" fill="#bd7d5f" /><Path d="M3 72Q28 78 55 72V77Q28 83 3 77Z" fill={tone.linen} />
      </Cut>
      <Cloth />
      <Rig x={JX - 58} y={RIM} w={116} h={JAR_H + 2} order={3} still={reduce} pose={hold} origin={[58, JAR_H]}><Part w={116} h={JAR_H}><JarArt /></Part></Rig>
      <Lid q={q} lift={lift} reduce={reduce} />
    </>
  );
}

/** Glazed tiles behind the shelf, and the pan rail above it. */
function Wall() {
  const rows = [0, 26, 52, 78, 104];
  return (
    <>
      <Cut x={WIDE.x} y={82} w={WIDE.w} h={150} order={0}>
        <Path d={`M0 0H${WIDE.w}V150H0Z`} fill="#f5e3c8" /><Path d={rows.map((y, r) => `M0 ${y + 5}H${WIDE.w}${Array.from({ length: 24 }, (_, i) => `M${i * 42 + (r % 2) * 21} ${y + 5}V${y + 31}`).join('')}`).join('')} stroke="#dfc7a5" strokeWidth={1.8} />
        <Path d="M273 5H315V31H273ZM441 5H483V31H441ZM567 31H609V57H567ZM651 57H693V83H651ZM105 57H147V83H105Z" fill="#cfd9cb" /><Path d={`M0 0H${WIDE.w}V5H0Z`} fill={tone.celadonDeep} />
      </Cut>
      <Cut x={222} y={14} w={420} h={90} order={1} hinge="top">
        <Path d="M4 6H420" stroke={c.ink} strokeWidth={2.4} strokeLinecap="round" /><Path d="M14 -3H18V7H14ZM208 -3H212V7H208Z" fill={c.ink} /><Circle cx={3} cy={6} r={2.6} fill={tone.brass} />
        <Path d="M50 6V14M106 6V14M170 6V14M230 6V14" stroke={tone.brassDeep} strokeWidth={1.8} strokeLinecap="round" />
        <Path d="M47 13H53L54 40H46Z" fill={tone.oakDeep} /><Circle cx={50} cy={60} r={24} fill="#865039" /><Circle cx={49} cy={59} r={22} fill="#ad7050" /><Circle cx={49} cy={59} r={16.6} fill="#bf8564" /><Path d="M38 50Q43 44 51 44" stroke="#e4bb9c" strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Path d="M104.4 13H107.6V50H104.4Z" fill={tone.slate} /><Path d="M92 50H120Q120 66 106 66T92 50Z" fill={c.ink} /><Path d="M92 50H120V53H92Z" fill={tone.slate} />
        <Path d="M168 13H172V44H168Z" fill={tone.oakDeep} /><Path d="M156 44H184V74Q170 80 156 74Z" fill={tone.slate} /><Path d="M220 14H240L238 66Q230 70 222 66Z" fill={tone.linen} /><Path d="M221.6 52H238.6L238.2 57H221.8Z" fill={c.blueDeep} />
      </Cut>
    </>
  );
}

function Shelf() {
  return (
    <Cut x={WIDE.x} y={SHELF - 6} w={WIDE.w} h={62} order={1.4}>
      <Path d={`M0 20H${WIDE.w}V62H0Z`} fill="#a17c58" /><Path d={`M0 20H${WIDE.w}V28H0Z`} fill="#7c5a3a" />
      <Path d={`M0 0H${WIDE.w}V8H0Z`} fill={tone.oakPale} /><Path d={`M0 8H${WIDE.w}V21H0Z`} fill={tone.oak} /><Path d="M30 14H190M250 13H300M330 16H440M560 13H640M690 16H860" stroke="#a27c56" strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M300 5H350M362 6H470M506 5H594M610 5H680" stroke={c.shadow} strokeWidth={4} strokeLinecap="round" />
    </Cut>
  );
}

/** A folded linen cloth under the jar, falling over the front of the shelf. */
function Cloth() {
  return (
    <Cut x={78} y={SHELF - 5} w={152} h={46} order={2.8} hinge="top">
      <Path d="M10 1Q76 -1 142 2 150 4 146 8 100 12 74 9L2 11 -2 7Q2 2 10 1Z" fill="#fbf4e4" /><Path d="M74 9Q112 12 146 8L147 10Q110 14.4 72 12Z" fill={tone.linenShade} />
      <Path d="M-2 7Q24 12 50 9T78 9Q74 24 80 42 62 48 44 43T-8 45Q0 26 -2 7Z" fill={c.shadow} transform="translate(3 2)" /><Path d="M-2 7Q24 12 50 9T78 9Q74 24 80 42 62 48 44 43T-8 45Q0 26 -2 7Z" fill="#fbf4e4" />
      <Path d="M-2.2 15Q24 20 50 17T76.4 17L76.2 21Q62 24 50 21T-2.6 19ZM-2.8 22Q24 27 50 24T76.2 24V25.6Q62 28.4 50 25.6T-3 23.8Z" fill={c.blueDeep} /><Path d="M16 10Q12 28 18 45M34 11Q38 28 33 43M58 9Q54 26 60 44" stroke={tone.linenShade} strokeWidth={2.2} fill="none" />
    </Cut>
  );
}

export const stronger: SceneDef = { Art, mood: mood.apricot, tab: { label: 'Turn the jar lid', from: 'Lid on tight', to: 'Lid open' } };
