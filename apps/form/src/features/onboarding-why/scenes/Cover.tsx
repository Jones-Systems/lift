// The cover: an ordinary morning. The sun comes up behind the house, the washing swings, the shopping is home,
// and the dog has noticed you.
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Cut, useHeadroom, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';

/** A disc with a softly scalloped edge, like a sun cut out with small scissors. */
function scallops(cx: number, cy: number, r: number, n: number): string {
  const at = (i: number, radius: number) => `${(cx + radius * Math.cos((i / n) * Math.PI * 2)).toFixed(1)} ${(cy + radius * Math.sin((i / n) * Math.PI * 2)).toFixed(1)}`;
  return `M${at(0, r)}${Array.from({ length: n }, (_, i) => `Q${at(i + 0.5, r * 1.2)} ${at(i + 1, r)}`).join('')}Z`;
}

/** A light breeze: swings while the tab moves and hangs still at both ends. */
function breeze(p: number, phase: number, size: number): number {
  'worklet';
  return Math.sin(p * Math.PI * 4 + phase) * size * Math.sin(p * Math.PI);
}

function Washing({ i, x, y, w, h, order, p, children }: { i: number; x: number; y: number; w: number; h: number; order: number; p: SceneProps['p']; children: React.ReactNode }) {
  return <Cut x={x} y={y} w={w} h={h} order={order} hinge="top" value={p} origin={[w / 2, 0]} drive={(v) => { 'worklet'; return { r: breeze(v, i * 0.9, 13) }; }}>{children}</Cut>;
}

function Art({ p }: SceneProps) {
  const headroom = useHeadroom();
  const room = Math.min(100, headroom);
  return (
    <>
      <Cut x={148} y={-14 - room * 0.62} w={176} h={176} order={0} value={p} origin={[88, 88]} drive={(v) => { 'worklet'; return { y: 74 - v * 74, r: v * 34 }; }}>
        <Path d={scallops(88, 88, 72, 14)} fill="#ffe7a6" />
        <Circle cx={88} cy={88} r={60} fill="#ffb45e" />
        <Circle cx={88} cy={88} r={47} fill="#f98f4c" />
      </Cut>
      {headroom > 62 ? (
        <Cut x={-130} y={8 - room} w={300} h={50} order={1} hinge="none" value={p} drive={(v) => { 'worklet'; return { x: v * 26 }; }}>
          <Path d="M178 40Q172 24 190 22 196 6 214 14 226 2 238 16 258 14 256 32 254 42 240 42H190Q182 44 178 40Z" fill="#fff4d6" />
        </Cut>
      ) : null}
      {/* far hills */}
      <Cut x={-130} y={74} w={650} h={160} order={0}>
        <Path d="M0 160V74Q70 20 160 46T330 44Q420 -8 520 30T650 40V160Z" fill="#9ccdb9" />
        <Path d="M352 32l7-17 7 14M371 25l8-22 8 20M392 20l6-15 6 14" fill="#6fae98" />
      </Cut>
      <Cut x={-130} y={104} w={650} h={130} order={1}>
        <Path d="M0 130V52Q90 4 210 40T430 34Q520 2 650 34V130Z" fill="#f0a75a" />
        <Path d="M392 130Q420 92 398 72T420 32L430 34Q412 54 430 72T440 130Z" fill="#ffd9a0" />
      </Cut>
      {/* the tree behind the house */}
      <Cut x={18} y={14} w={84} h={176} order={2} value={p} origin={[42, 176]} drive={(v) => { 'worklet'; return { r: breeze(v, 0.4, 2.4) }; }}>
        <Path d="M38 176V80H47V176Z" fill={c.woodDeep} />
        <Path d="M42 0Q70 4 72 30 90 44 78 68 74 96 44 96 12 98 8 72 -6 48 12 32 14 4 42 0Z" fill={c.leafDeep} />
        <Path d="M42 0Q64 3 70 24 52 14 36 30 20 44 24 70 10 66 8 72 -6 48 12 32 14 4 42 0Z" fill="#6aa75c" />
      </Cut>
      {/* the house */}
      <Cut x={56} y={26} w={112} h={174} order={3}>
        <Path d="M78 40V8H92V52Z" fill={c.rustDeep} /><Path d="M75 5H95V13H75Z" fill={c.clay} />
        <Path d="M8 172V66L56 22 106 68V172Z" fill="#fffaf0" />
        <Path d="M106 68V172H94V57Z" fill="#f3e3c9" />
        <Path d="M-6 74Q-2 66 6 60L50 18Q56 13 62 18L112 64Q118 70 116 77L104 78 56 36 8 78Z" fill={c.rust} />
        <Circle cx={56} cy={60} r={10} fill={c.blueDeep} /><Path d="M56 50V70M46 60H66" stroke="#fffaf0" strokeWidth={2.4} />
        <Path d="M66 92Q66 84 74 84T82 92V116H66Z" fill={c.marigold} /><Path d="M74 84V116M66 101H82" stroke="#fffaf0" strokeWidth={2.4} />
        <Path d="M67 116Q66 104 71 103L70 98 74 101 78 98 77 103Q82 106 81 116Z" fill={c.ink} />
        <Path d="M62 116H86L83 126H65Z" fill={c.clay} /><Path d="M64 116Q67 108 70 116 73 107 76 116 80 109 84 116Z" fill={c.leafDeep} />
        <Path d="M20 172V112Q20 94 37 94T54 112V172Z" fill="#f3e3c9" />
      </Cut>
      {/* the door swings open as the sun comes up */}
      <Cut x={79} y={123} w={30} h={75} order={4} value={p} origin={[0, 75]} drive={(v) => { 'worklet'; return { sx: 1 - v * 0.42 }; }}>
        <Path d="M0 75V16Q0 0 15 0T30 16V75Z" fill={c.teal} /><Path d="M6 30V18Q6 8 15 8T24 18V30Z" fill={c.marigold} />
        <Circle cx={24} cy={46} r={2.6} fill={c.marigold} />
      </Cut>
      {/* the washing line */}
      <Cut x={160} y={62} w={190} h={140} order={4}>
        <Path d="M2 18Q92 42 178 10" stroke={c.ink} strokeWidth={2} fill="none" /><Path d="M175 2H182V138H175Z" fill={c.woodDeep} />
        <Path d="M160 8Q163 -4 172 0L178 3 173 7Q172 12 164 11Z" fill={c.blueDeep} /><Path d="M162 9l-9 4 8 0Z" fill={c.blueDeep} />
      </Cut>
      <Washing i={0} x={186} y={84} w={40} h={44} order={6} p={p}>
        <Path d="M4 1H36L42 14 33 18V42H7V18L-2 14Z" fill={c.shadow} transform="translate(0 3)" /><Path d="M4 1H36L42 14 33 18V42H7V18L-2 14Z" fill={c.marigold} />
        <Path d="M13 1Q20 9 27 1Z" fill="#fff4d6" /><Path d="M7 25H33V30H7ZM7 34H33V38H7Z" fill={c.rust} />
      </Washing>
      <Washing i={1} x={238} y={90} w={16} h={34} order={7} p={p}><Path d="M2 0H13V17Q21 20 20 26T10 29Q2 28 2 18Z" fill={c.rust} /><Path d="M2 0H13V6H2Z" fill="#fff4d6" /></Washing>
      <Washing i={2} x={262} y={88} w={16} h={34} order={8} p={p}><Path d="M2 0H13V17Q21 20 20 26T10 29Q2 28 2 18Z" fill={c.rust} /><Path d="M2 0H13V6H2Z" fill="#fff4d6" /></Washing>
      <Washing i={3} x={286} y={80} w={36} h={40} order={9} p={p}><Path d="M0 2L36 -5V34L30 31 24 36 18 33 12 38 6 35 0 40Z" fill="#f5fbf8" /><Path d="M0 12L36 5V12L0 19Z" fill={c.teal} /></Washing>
      {/* the near ground, with a path down from the door */}
      <Cut x={-130} y={164} w={650} h={90} order={2}>
        <Path d="M0 90V38Q110 6 230 28T460 26Q560 10 650 30V90Z" fill="#8dbb74" />
        <Path d="M209 29Q224 27 239 29 250 48 322 60T392 90H262Q250 66 226 52 212 42 209 29Z" fill="#fff0cf" />
        <Path d="M238 46q8 5 18 6M268 62q10 6 22 7" stroke="#e8cf9f" strokeWidth={3} strokeLinecap="round" fill="none" />
        <Path d="M168 34l3-9 3 8 4-7 1 9ZM430 34l3-10 3 9 4-8 1 10ZM148 48l3-9 3 8 4-7 1 9Z" fill={c.leafDeep} />
      </Cut>
      {/* the shopping, home */}
      <Cut x={148} y={122} w={62} h={86} order={7} value={p} origin={[31, 84]} drive={(v) => { 'worklet'; return { r: breeze(v, 1.7, 3) }; }}>
        <Ellipse cx={31} cy={83} rx={30} ry={4} fill={c.shadow} />
        <Path d="M40 40L52 2Q58 -4 61 4L53 42Z" fill="#e9b46a" /><Path d="M51 8l6 3M48 17l7 3M46 26l6 2" stroke="#c98a45" strokeWidth={2} />
        <Path d="M12 40Q0 18 8 8 18 12 17 22 20 4 30 6 33 18 26 26 38 22 36 40Z" fill={c.leafDeep} />
        <Circle cx={36} cy={35} r={9} fill={c.rust} /><Circle cx={24} cy={36} r={8} fill={c.marigoldDeep} />
        <Path d="M4 38H60L55 80Q54 84 50 84H14Q10 84 9 80Z" fill="#fffaf0" /><Path d="M4 38H60L59 46H5Z" fill="#f0dfc0" />
        <Path d="M20 46Q20 66 32 66T44 46" stroke={c.rust} strokeWidth={4} fill="none" strokeLinecap="round" />
      </Cut>
      {/* the dog has noticed you */}
      <Cut x={212} y={134} w={16} h={30} order={9} value={p} origin={[14, 28]} drive={(v) => { 'worklet'; return { y: 36, r: Math.sin(v * Math.PI * 10) * 20 * (1 - v * 0.7) - 14 }; }}>
        <Path d="M16 28Q2 24 2 6 3 0 8 4 8 18 18 20Z" fill={c.woodDeep} />
      </Cut>
      <Cut x={216} y={132} w={56} h={76} order={8}>
        <Ellipse cx={27} cy={73} rx={26} ry={4} fill={c.shadow} />
        <Path d="M4 72Q0 48 18 38L40 40Q46 54 44 72Z" fill={c.wood} /><Path d="M28 72V54M44 72Q48 72 50 68 48 64 42 65" stroke={c.woodDeep} strokeWidth={2.4} fill="none" />
        <Path d="M20 42Q30 50 42 44L41 38 22 36Z" fill={c.teal} /><Circle cx={33} cy={48} r={3.4} fill={c.marigold} />
      </Cut>
      <Cut x={226} y={118} w={50} h={44} order={9} value={p} origin={[18, 38]} drive={(v) => { 'worklet'; return { r: v < 0.5 ? -v * 20 : -10 + (v - 0.5) * 8 }; }}>
        <Path d="M6 12Q12 0 26 4 38 6 40 18L50 23Q53 32 44 35L30 38Q8 40 5 26Z" fill={c.wood} />
        <Path d="M8 8Q-4 12 0 30 4 36 10 30 14 18 8 8Z" fill={c.woodDeep} />
        <Circle cx={29} cy={17} r={2.6} fill={c.ink} /><Ellipse cx={49} cy={24} rx={4} ry={3.2} fill={c.ink} /><Path d="M35 30Q40 33 45 29" stroke={c.woodDeep} strokeWidth={2} fill="none" strokeLinecap="round" />
      </Cut>
      <Cut x={-130} y={196} w={650} h={50} order={3} hinge="none"><G><Path d="M0 50V10Q120 -4 240 10T470 8 650 6V50Z" fill="#6fa562" /></G></Cut>
    </>
  );
}
export const cover: SceneDef = { Art, mood: mood.sunrise, tab: { label: 'Raise the sun', from: 'Low sun', to: 'Sun up' } };
