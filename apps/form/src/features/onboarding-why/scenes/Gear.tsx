// Gear: a kitchen that opens. Behind a panel in the stairs, the back of the chair and the cupboard door is what
// each is for in a workout, drawn as an object and one arrow. What people have, and where, stands among it.
import { Circle, G, Path } from 'react-native-svg';
import { Cut, useSpringTo, type SceneDef, type SceneProps } from '../kit';
import type { Gear } from '../model';
import { mood, paint as c } from '../tokens';
import { Flap, mix, part, Piece, soft } from './questionParts';

const INSIDE = '#ffe0a1', INSIDE_SHADE = '#e8bd6b', RISER = '#f8ecd9', BRASS = '#c58a2f';

/** Each flap opens a touch past where it stops, then drops back. */
function openAt(p: number, a: number, b: number): number {
  'worklet';
  const t = part(p, a, b);
  return soft(t) + Math.sin(Math.PI * part(t, 0.7, 1)) * 0.045;
}
/** One repetition: there and back. */
function rep(p: number, a: number, b: number): number {
  'worklet';
  const t = part(p, a, b);
  return soft(t < 0.5 ? t * 2 : (1 - t) * 2);
}

const arrow = { stroke: c.rust, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
const ghost = { stroke: c.rustDeep, strokeWidth: 1.8, strokeDasharray: '5 4', strokeLinecap: 'round' as const, fill: 'none' };

/** A leather walking shoe, side on. */
function Shoe({ fill, sole }: { fill: string; sole: string }) {
  return (
    <>
      <Path d="M4 11Q10 12 13 5L23 4Q25 13 35 16.500 44 19 44 26H4Q2 18 4 11Z" fill={fill} /><Path d="M3 25H44.500Q45 30 41 30H15L14 28.500 12 30H5Q3 30 3 25Z" fill={sole} />
      <Path d="M17 9.500l7 -1.500M19 13.500l7 -2M22 17l7 -2.500" stroke={c.cream} strokeWidth={1.600} strokeLinecap="round" /><Path d="M5 20Q14 22 18 26" stroke={c.shadow} strokeWidth={2} fill="none" />
    </>
  );
}

function Art({ p, answers }: SceneProps) {
  const has = (id: Gear) => answers.gear.includes(id);
  const gym = answers.place === 'gym' || answers.place === 'both';
  const home = answers.place !== 'gym';
  const aside = useSpringTo(answers.place === 'both' ? 1 : 0);
  const pull = [p];
  return (
    <>
      <Cut x={-130} y={92} w={650} h={138} order={0}>
        <Path d="M0 8Q325 3 650 8V138H0Z" fill="#adc98a" /><Path d="M0 11Q325 6 650 11" stroke={c.cream} strokeWidth={3} fill="none" opacity={0.65} />
        <Path d={Array.from({ length: 16 }, (_, i) => `M${18 + i * 42} 16V104`).join('')} stroke="#9dbc79" strokeWidth={1.600} />
      </Cut>
      <Cut x={-130} y={184} w={650} h={46} order={0}>
        <Path d="M0 4Q325 -1 650 4V46H0Z" fill={c.shadowSoft} transform="translate(0 -4)" /><Path d="M0 4Q325 -1 650 4V46H0Z" fill="#b9834c" />
        <Path d="M0 15Q325 10 650 15M40 4L20 15M190 1L176 12M330 1L326 12M470 2L480 13M590 3L608 14" stroke={c.woodDeep} strokeWidth={1.500} fill="none" opacity={0.6} />
      </Cut>

      <Piece x={98} y={3} w={76} h={86} order={1} on={home} inputs={[aside]} drive={(v) => { 'worklet'; return { x: v[0] * -72 }; }}>
        <Path d="M4 4H72V80H4Z" fill={c.shadow} transform="translate(3 4)" /><Path d="M4 4H72V80H4Z" fill={c.cream} /><Path d="M10 10H66V74H10Z" fill="#dcebf0" />
        <Path d="M10 52Q28 42 44 50T66 46V74H10Z" fill="#9cc387" /><Path d="M10 62Q34 52 66 60V74H10Z" fill={c.leafDeep} /><Path d="M50 52Q55 40 50 26 45 40 50 52ZM58 54Q62 44 58 34 54 44 58 54Z" fill={c.pine} />
        <Path d="M38 10V74M10 42H66" stroke={c.cream} strokeWidth={3.400} />
        <Path d="M5 0H71V20Q38 23 5 20Z" fill={c.blueDeep} /><Path d="M5 7H71M5 14Q38 16 71 14" stroke={c.mist} strokeWidth={1.500} fill="none" opacity={0.7} />
        <Path d="M-2 79H78V86H-2Z" fill={c.wood} /><Path d="M-2 84H78V86H-2Z" fill={c.woodDeep} />
        <Path d="M11 79L9 67H25L23 79Z" fill={c.rust} /><Path d="M17 67Q6 64 8 53 15 56 17 64 18 50 27 50 27 62 17 67Z" fill={c.pine} />
      </Piece>
      <Piece x={98} y={3} w={84} h={184} order={1} on={gym}>
        <Path d="M8 184V8Q8 2 14 2H70Q76 2 76 8V184" stroke={c.night} strokeWidth={6} fill="none" /><Path d="M17 86V146M67 86V146" stroke={c.stone} strokeWidth={2} />
        <Path d="M42 13V96M42 13Q27 8 27 28V46" stroke={c.ink} strokeWidth={1.800} fill="none" /><Path d="M13 52L20 46H34L41 52" stroke={c.stone} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Path d="M12 52.500l6 -5M42 52.500l-6 -5" stroke={c.ink} strokeWidth={5} strokeLinecap="round" />
        <Circle cx={42} cy={13} r={7} fill={c.blue} /><Circle cx={42} cy={13} r={2.400} fill={c.cream} />
        <Path d="M20 92H64V101H20ZM20 103H64V112H20ZM20 114H64V123H20ZM20 125H64V134H20ZM20 136H64V145H20Z" fill={c.blueDeep} /><Path d="M20 103H64V112H20Z" fill={c.rust} /><Path d="M38 96.500h8M38 107.500h8M38 118.500h8M38 129.500h8" stroke={c.cream} strokeWidth={1.400} strokeLinecap="round" opacity={0.8} />
      </Piece>

      <Cut x={-130} y={18} w={300} h={186} order={2}>
        <Path d="M0 22H160V58H206V94H252V130H298V186H0Z" fill={c.shadow} transform="translate(5 2)" /><Path d="M0 22H160V58H206V94H252V130H298V186H0Z" fill={RISER} />
        <Path d="M12 48H100V170H12ZM112 48H150V170H112Z" stroke="#e5d2b4" strokeWidth={2.400} fill="none" />
        <Path d="M34 66H76V122H34Z" fill={c.night} /><Path d="M38 70H72V118H38Z" fill="#dcebf0" /><Path d="M38 104Q52 92 72 102V118H38Z" fill={c.tealDeep} /><Path d="M38 96Q56 84 72 92V104Q56 94 38 106Z" fill="#8fb8ab" />
        <Path d="M0 30H160V35H0ZM160 66H206V71H160ZM206 102H252V107H206ZM252 138H298V143H252Z" fill={c.shadowSoft} />
        <Path d="M0 21H162V30H0ZM157 57H208V66H157ZM203 93H254V102H203ZM249 129H300V138H249Z" fill={c.woodDeep} /><Path d="M0 21H162V24H0ZM157 57H208V60H157ZM203 93H254V96H203ZM249 129H300V132H249Z" fill={c.wood} />
      </Cut>
      <Cut x={-96} y={2} w={54} h={42} order={3}>
        <Path d="M27 28Q4 24 2 4 22 8 27 28 24 8 34 -2 42 14 28 28 38 12 54 12 50 28 27 28Z" fill={c.pine} /><Path d="M14 24H40L37 38H17Z" fill={c.rust} /><Path d="M13 22H41V27H13Z" fill={c.rustDeep} />
      </Cut>
      <Cut x={34} y={96} w={86} h={98} order={3}>
        <Path d="M2 2H44V38H84V94H2Z" fill={INSIDE} /><Path d="M2 2H44V38H84V44H39V8H7V94H2Z" fill={INSIDE_SHADE} />
        <Path d="M7 72H50V96H7Z" fill={c.woodDeep} /><Path d="M7 72H52V77H7Z" fill={c.wood} /><Path d="M8 93.500H82" stroke={c.woodDeep} strokeWidth={2.400} strokeLinecap="round" />
        <Path {...arrow} d="M67 84V60M60.500 66.500l6.500 -7 6.500 7" />
      </Cut>
      <Piece x={7} y={138} w={48} h={32} order={4} inputs={pull} origin={[24, 30]} drive={(v) => { 'worklet'; const u = rep(v[0], 0.28, 0.9); return { x: 32, y: -u * 17, r: -u * 9 }; }}><Shoe fill={c.blueDeep} sole={c.woodDeep} /></Piece>
      <Flap x={34} y={96} w={86} h={98} side="left" angle={118} order={3} inputs={pull} open={(v) => { 'worklet'; return openAt(v[0], 0.05, 0.36); }}
        front={<><Path d="M2 2H44V38H84V94H2Z" fill="#ecd9b9" /><Path d="M9 9H37V45H77V87H9Z" stroke="#cdb48b" strokeWidth={2} fill="none" /><Path d="M12 12H34V48H74V84H12Z" stroke="#fbf3e2" strokeWidth={1.200} fill="none" /><Circle cx={70} cy={66} r={3.400} fill={BRASS} /></>}
        back={<Path d="M2 2H44V38H84V94H2Z" fill="#e2cda8" />} />

      <Cut x={182} y={54} w={74} h={148} order={4}>
        <Path d="M8 4L5 144H13L18 4ZM66 4L69 144H61L56 4Z" fill={c.woodDeep} />
        <Path d="M6 6Q37 -3 68 6L67 16Q37 8 7 16Z" fill={c.wood} /><Path d="M8 66H66V73H8Z" fill={c.woodDeep} />
      </Cut>
      <Cut x={192} y={64} w={54} h={58} order={5}>
        <Path d="M3 4Q27 -2 51 4L49 58H5Z" fill={INSIDE} /><Path d="M3 4Q27 -2 51 4V9Q27 3 3 9Z" fill={INSIDE_SHADE} />
        <Path {...ghost} d="M9 20Q27 16 45 20" /><Path {...arrow} d="M27 13V36M20.500 19.500l6.500 -7 6.500 7M20.500 29.500l6.500 7 6.500 -7" strokeWidth={3.600} />
      </Cut>
      <Cut x={180} y={118} w={78} h={84} order={5}>
        <Path d="M9 16H69L71 82H63L60 24H18L15 82H7Z" fill={c.wood} /><Path d="M14 54H64V59H14Z" fill={c.wood} /><Path d="M16 24H62V28H16Z" fill={c.shadow} />
        <Path d="M3 10Q39 5 75 10L73 20Q39 23 5 20Z" fill={c.woodDeep} /><Path d="M4 6Q39 0 74 6 77 10 74 14 39 18 4 14 1 10 4 6Z" fill={c.blueDeep} /><Path d="M9 7Q39 2 69 7" stroke={c.blue} strokeWidth={1.800} strokeLinecap="round" fill="none" />
      </Cut>
      <Piece x={194} y={104} w={50} h={20} order={6} inputs={pull} origin={[25, 20]} drive={(v) => { 'worklet'; return { y: -rep(v[0], 0.5, 0.98) * 25 }; }}>
        <Path d="M4 5Q25 1 46 5 50 11 46 17 25 21 4 17 0 11 4 5Z" fill={c.rust} /><Path d="M3 11Q25 15 47 11" stroke={c.rustDeep} strokeWidth={1.600} fill="none" /><Path d="M9 7.500Q25 4.500 41 7.500" stroke={c.clay} strokeWidth={2} strokeLinecap="round" fill="none" />
      </Piece>
      <Flap x={189} y={62} w={60} h={63} side="top" angle={118} order={5} inputs={pull} open={(v) => { 'worklet'; return openAt(v[0], 0.28, 0.58); }}
        front={<><Path d="M4 6Q30 -1 56 6L54 60Q30 63 6 60Z" fill={c.blueDeep} /><Path d="M9 11Q30 5 51 11L49 52Q30 55 11 52Z" stroke={c.blue} strokeWidth={1.500} fill="none" /><Path d="M20 10V53M30 9V54M40 10V53" stroke={c.night} strokeWidth={1.300} opacity={0.6} /></>}
        back={<><Path d="M4 6Q30 -1 56 6L54 60Q30 63 6 60Z" fill="#c9b48e" /><Path d="M12 14H48V50H12Z" stroke={c.woodDeep} strokeWidth={1.300} fill="none" opacity={0.6} /></>} />

      <Cut x={300} y={5} w={230} h={48} order={4} hinge="top">
        <Path d="M0 5H230" stroke={c.night} strokeWidth={3} strokeLinecap="round" /><Path d="M8 5V0M150 5V0" stroke={c.night} strokeWidth={3} />
        <Path d="M20 5V26M42 5V24M84 5V22M120 5V28" stroke={c.night} strokeWidth={2.400} strokeLinecap="round" /><Path d="M11 26H29Q28 36 20 36T11 26Z" fill="#b96a37" /><Path d="M35 23H49L48 40H36Z" fill={c.wood} /><Path d="M40 26V37M44 26V37" stroke={c.woodDeep} strokeWidth={1.400} />
        <Circle cx={84} cy={34} r={13} fill="#b96a37" /><Circle cx={84} cy={34} r={9.500} fill="#d78c55" /><Path d="M108 26H132V44H108Z" fill={c.wood} />
      </Cut>
      <Cut x={270} y={84} w={270} h={120} order={5}>
        <Path d="M8 8H262V120H8Z" fill={c.shadow} transform="translate(-4 0)" /><Path d="M8 8H262V120H8Z" fill={c.tealDeep} />
        <Path d="M106 22H176V106H106ZM186 22H256V106H186Z" fill="#33796a" /><Path d="M114 30H168V98H114ZM194 30H248V98H194Z" stroke="#235a4b" strokeWidth={2} fill="none" /><Circle cx={164} cy={62} r={3} fill={BRASS} /><Circle cx={198} cy={62} r={3} fill={BRASS} />
        <Path d="M8 11H262V17H8Z" fill={c.shadow} /><Path d="M0 0H268V11H2Q0 11 0 9Z" fill={c.wood} /><Path d="M0 7H268V11H2Q0 11 0 9Z" fill={c.woodDeep} /><Path d="M10 3.500H190" stroke="#e2b884" strokeWidth={1.300} strokeLinecap="round" />
      </Cut>
      <Cut x={284} y={102} w={76} h={88} order={6}>
        <Path d="M2 2H74V86H2Z" fill={INSIDE} /><Path d="M2 2H74V8H7V86H2Z" fill={INSIDE_SHADE} />
        <Path d="M50 26H74V86H54V34H50Z" fill={c.tealDeep} /><Path d="M46 24H74V31H46Z" fill={c.wood} /><Path d="M8 66H54" stroke={c.woodDeep} strokeWidth={2.200} strokeLinecap="round" />
        <Path {...ghost} d="M15 64L36 18" /><Path {...arrow} d="M20 26Q29 13 42 15M35 10l7.500 5 -5.500 7" strokeWidth={3.600} />
      </Cut>
      <Piece x={293} y={118} w={54} h={52} order={7} inputs={pull} origin={[6, 48]} drive={(v) => { 'worklet'; return { r: mix(0, -17, rep(v[0], 0.72, 1)) }; }}>
        <Path d="M6 48L43 11" stroke={c.shadow} strokeWidth={7} strokeLinecap="round" transform="translate(1 2.500)" /><Path d="M6 48L43 11" stroke={c.rust} strokeWidth={7} strokeLinecap="round" /><Path d="M10 43L38 15" stroke={c.clay} strokeWidth={1.800} strokeLinecap="round" />
      </Piece>
      <Flap x={284} y={102} w={76} h={88} side="right" angle={114} order={6} inputs={pull} open={(v) => { 'worklet'; return openAt(v[0], 0.5, 0.8); }}
        front={<><Path d="M2 2H74V86H2Z" fill="#33796a" /><Path d="M11 11H65V77H11Z" fill={c.tealDeep} /><Path d="M11 77V11H65" stroke="#1f5244" strokeWidth={2} fill="none" /><Path d="M65 11V77H11" stroke="#4e9387" strokeWidth={1.500} fill="none" /><Circle cx={6.500} cy={44} r={3.200} fill={BRASS} /></>}
        back={<><Path d="M2 2H74V86H2Z" fill="#4e9387" /><Path d="M11 11H65V77H11Z" stroke={c.tealDeep} strokeWidth={1.600} fill="none" /></>} />

      <Cut x={272} y={30} w={48} h={56} order={6}>
        <Path d="M12 17C11 -1 35 -1 34 17" stroke={c.night} strokeWidth={2.600} fill="none" /><Path d="M16 5.500Q23 1.500 30 5.500" stroke={c.woodDeep} strokeWidth={5.400} strokeLinecap="round" fill="none" />
        <Path d="M37 32Q43 30 45 20L49 21Q48 36 38 42Z" fill={c.night} /><Path d="M11 18Q23 14 35 18 42 32 41 48 41 54 36 54H10Q5 54 5 48 4 32 11 18Z" fill="#b96a37" /><Path d="M5 47H41V48Q41 54 36 54H10Q5 54 5 48Z" fill={c.rustDeep} /><Path d="M11 24Q7.500 32 8 42" stroke="#e0a271" strokeWidth={2.800} strokeLinecap="round" fill="none" /><Circle cx={23} cy={14} r={2.400} fill={c.night} />
      </Cut>

      <Piece x={315} y={58} w={48} h={28} order={8} on={has('dumbbells')}>
        <Path d="M4 26H44" stroke={c.shadow} strokeWidth={3} strokeLinecap="round" /><Path d="M14 10.500H34V16.500H14Z" fill="#d5dcda" /><Path d="M3 2H14Q16 3 16 6V21Q16 24 14 25H3Q1 24 1 21V6Q1 3 3 2ZM34 2H45Q47 3 47 6V21Q47 24 45 25H34Q32 24 32 21V6Q32 3 34 2Z" fill={c.night} /><Path d="M1 9H16V17H1ZM32 9H47V17H32Z" fill={c.blueDeep} />
      </Piece>
      <Piece x={33} y={28} w={42} h={48} order={8} on={has('kettlebell')}>
        <Path d="M12.500 22L10 10Q10 3 17 3H25Q32 3 32 10L29.500 22" stroke={c.night} strokeWidth={5.600} strokeLinejoin="round" fill="none" /><Path d="M21 14Q38 15 38 31 38 41 31 46.500H11Q4 41 4 31 4 15 21 14Z" fill={c.night} /><Path d="M10 25Q12 19 18 18" stroke={c.blue} strokeWidth={2.400} strokeLinecap="round" fill="none" /><Circle cx={21} cy={31} r={7} fill={c.blueDeep} /><Path d="M17.500 31H24.500" stroke={c.cream} strokeWidth={1.600} strokeLinecap="round" />
      </Piece>
      <Piece x={250} y={4} w={34} h={84} order={8} hinge="top" on={has('bands')} inputs={pull} origin={[17, 6]} drive={(v) => { 'worklet'; return { r: Math.sin(v[0] * 9) * (1 - v[0]) * 3 }; }}>
        <Path d="M17 7Q7 26 9 56T19 74 25 54 17 7Z" stroke={c.rust} strokeWidth={5} fill="none" /><Path d="M17 7Q12 24 14 44T23 58 27 38 17 7Z" stroke={c.blueDeep} strokeWidth={3.600} fill="none" /><Path d="M12 5H22" stroke={BRASS} strokeWidth={5} strokeLinecap="round" />
      </Piece>
      <Piece x={122} y={116} w={48} h={32} order={8} on={has('body')}><Shoe fill={c.rust} sole={c.cream} /></Piece>
      <Piece x={122} y={154} w={156} h={44} order={8} on={has('barbell')}>
        <Path d="M4 26H152" stroke={c.shadow} strokeWidth={5} strokeLinecap="round" /><Path d="M4 22H152" stroke="#d5dcda" strokeWidth={4} strokeLinecap="round" /><Path d="M46 22H110" stroke={c.stone} strokeWidth={4} strokeDasharray="1.500 1.500" />
        <G><Path d="M17 2H25Q28 2 28 6V38Q28 42 25 42H17Q14 42 14 38V6Q14 2 17 2ZM131 2H139Q142 2 142 6V38Q142 42 139 42H131Q128 42 128 38V6Q128 2 131 2Z" fill={c.night} /><Path d="M30 9H35Q37 9 37 12V32Q37 35 35 35H30ZM126 9H121Q119 9 119 12V32Q119 35 121 35H126Z" fill={c.rust} /><Path d="M17 6V38M131 6V38" stroke={c.blue} strokeWidth={1.500} /></G>
      </Piece>
    </>
  );
}

export const gear: SceneDef = { Art, mood: mood.meadow, tab: { label: 'Open the panels in the kitchen', from: 'The panels are shut', to: 'The panels are open' } };
