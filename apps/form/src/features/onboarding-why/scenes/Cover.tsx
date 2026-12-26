// The cover: an ordinary morning. The sun comes up behind the house, the washing moves in a light wind, and the
// shopping and the bicycle are by the door.
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import { Cut, useHeadroom, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';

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
      <Cut x={148} y={-14 - room * 0.62} w={176} h={176} order={0} value={p} origin={[88, 88]} drive={(v) => { 'worklet'; return { y: 74 - v * 74 }; }}>
        <Circle cx={88} cy={88} r={84} fill="#ffdf98" />
        <Circle cx={88} cy={88} r={66} fill="#ffe9b9" />
        <Circle cx={88} cy={88} r={48} fill="#f5a14a" />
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
      <Cut x={2} y={6} w={84} h={184} order={2} value={p} origin={[42, 176]} drive={(v) => { 'worklet'; return { r: breeze(v, 0.4, 2.4) }; }}>
        <Path d="M38 176V80H47V176Z" fill={c.woodDeep} />
        <Path d="M42 0Q70 4 72 30 90 44 78 68 74 96 44 96 12 98 8 72 -6 48 12 32 14 4 42 0Z" fill={c.leafDeep} />
        <Path d="M42 0Q64 3 70 24 52 14 36 30 20 44 24 70 10 66 8 72 -6 48 12 32 14 4 42 0Z" fill="#6aa75c" />
      </Cut>
      {/* the house */}
      <Cut x={36} y={18} w={130} h={184} order={3}>
        <Path d="M92 44V6H108V58Z" fill={c.rustDeep} /><Path d="M89 3H111V11H89Z" fill={c.clay} />
        <Path d="M10 182V74L64 28 118 74V182Z" fill="#fffaf0" /><Path d="M118 74V182H104V62Z" fill="#efdfc4" />
        <Path d="M-2 80L58 26Q64 21 70 26L130 80 122 88 64 38 6 88Z" fill={c.rust} /><Path d="M6 88L64 38 122 88 118 92 64 46 10 92Z" fill={c.rustDeep} opacity={0.35} />
        <Path d="M54 62H74V84H54Z" fill={c.blueDeep} /><Path d="M64 62V84M54 73H74" stroke="#fffaf0" strokeWidth={2} /><Path d="M51 84H77V88H51Z" fill="#dcc9a6" />
        <Path d="M69 106H96V140H69Z" fill="#ffd98f" /><Path d="M82.5 106V140M69 122H96" stroke="#fffaf0" strokeWidth={2.4} /><Path d="M60 104H68V142H60ZM97 104H105V142H97Z" fill={c.teal} />
        <Path d="M60 110H68M60 116H68M60 122H68M60 128H68M60 134H68M97 110H105M97 116H105M97 122H105M97 128H105M97 134H105" stroke={c.tealDeep} strokeWidth={1.4} />
        <Path d="M66 142H99V150H66Z" fill={c.woodDeep} /><Path d="M66 142Q66 132 73 137 75 129 81 136 85 128 89 136 97 131 99 142Z" fill={c.leafDeep} />
        <Path d="M20 182V118Q20 104 36 104T52 118V182Z" fill="#dcc9a6" /><Path d="M14 178H58V184H14Z" fill="#cdb995" />
      </Cut>
      {/* the door stands open as the light comes up */}
      <Cut x={60} y={126} w={26} h={74} order={4} value={p} origin={[0, 74]} drive={(v) => { 'worklet'; return { sx: 1 - v * 0.4 }; }}>
        <Path d="M0 72V12Q0 0 13 0T26 12V72Z" fill={c.tealDeep} /><Path d="M5 26V14Q5 6 13 6T21 14V26ZM5 32H21V64H5Z" fill={c.teal} />
        <Circle cx={21} cy={44} r={2} fill={c.marigold} />
      </Cut>
      {/* the washing line */}
      <Cut x={160} y={62} w={190} h={140} order={4}>
        <Path d="M2 18Q92 42 178 10" stroke={c.ink} strokeWidth={2} fill="none" /><Path d="M175 2H182V138H175Z" fill={c.woodDeep} />
        <Path d="M160 8Q163 -4 172 0L178 3 173 7Q172 12 164 11Z" fill={c.blueDeep} /><Path d="M162 9l-9 4 8 0Z" fill={c.blueDeep} />
      </Cut>
      <Washing i={0} x={184} y={83} w={62} h={52} order={6} p={p}>
        <Path d="M0 0Q30 8 62 6L60 48Q30 54 2 46Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M0 0Q30 8 62 6L60 48Q30 54 2 46Z" fill="#f5fbf8" /><Path d="M1 34Q30 42 61 37V42Q30 47 2 39Z" fill={c.teal} />
        <Path d="M20 6Q17 28 22 49M42 8Q45 28 40 50" stroke="#d3e6de" strokeWidth={2} fill="none" />
      </Washing>
      <Washing i={1} x={256} y={87} w={40} h={46} order={7} p={p}>
        <Path d="M10 0L30 -2 42 12 35 19 31 15 32 44 9 45 9 17 5 21 -2 14Z" fill={c.shadow} transform="translate(2 3)" /><Path d="M10 0L30 -2 42 12 35 19 31 15 32 44 9 45 9 17 5 21 -2 14Z" fill={c.blue} />
        <Path d="M15 0L20 6 25 -1M20 6V44" stroke={c.blueDeep} strokeWidth={1.8} fill="none" />
      </Washing>
      <Washing i={2} x={304} y={77} w={26} h={42} order={8} p={p}><Path d="M0 3L26 -2V36L0 41Z" fill="#f1bd86" /><Path d="M0 28L26 23V27L0 32Z" fill={c.rust} /></Washing>
      {/* the near ground, with a path down from the door */}
      <Cut x={-130} y={164} w={650} h={90} order={2}>
        <Path d="M0 90V38Q110 6 230 28T460 26Q560 10 650 30V90Z" fill="#8dbb74" />
        <Path d="M209 29Q224 27 239 29 250 48 322 60T392 90H262Q250 66 226 52 212 42 209 29Z" fill="#fff0cf" />
        <Path d="M238 46q8 5 18 6M268 62q10 6 22 7" stroke="#e8cf9f" strokeWidth={3} strokeLinecap="round" fill="none" />
        <Path d="M168 34l3-9 3 8 4-7 1 9ZM430 34l3-10 3 9 4-8 1 10ZM148 48l3-9 3 8 4-7 1 9Z" fill={c.leafDeep} />
      </Cut>
      {/* the shopping, home */}
      <Cut x={146} y={122} w={62} h={86} order={7} value={p} origin={[31, 84]} drive={(v) => { 'worklet'; return { r: breeze(v, 1.7, 3) }; }}>
        <Ellipse cx={31} cy={83} rx={30} ry={4} fill={c.shadow} />
        <Path d="M40 40L50 4Q56 -3 60 5L53 42Z" fill="#dba35a" /><Path d="M50 9l6 3M48 18l6 3M46 27l6 2" stroke={c.woodDeep} strokeWidth={2} />
        <Path d="M12 40Q0 18 8 8 18 12 17 22 20 4 30 6 33 18 26 26 38 22 36 40Z" fill={c.leafDeep} />
        <Circle cx={36} cy={35} r={9} fill={c.rust} /><Circle cx={24} cy={36} r={8} fill={c.marigoldDeep} />
        <Path d="M4 38H60L55 80Q54 84 50 84H14Q10 84 9 80Z" fill="#fffaf0" /><Path d="M4 38H60L59 46H5Z" fill="#f0dfc0" />
        <Path d="M20 46Q20 66 32 66T44 46" stroke={c.rust} strokeWidth={4} fill="none" strokeLinecap="round" />
      </Cut>
      {/* the bicycle, ready to go */}
      <Cut x={204} y={130} w={104} h={74} order={8} value={p} origin={[52, 72]} drive={(v) => { 'worklet'; return { x: (1 - v) * -9 }; }}>
        <Ellipse cx={52} cy={71} rx={50} ry={3} fill={c.shadow} />
        <Circle cx={22} cy={50} r={20} fill="none" stroke={c.ink} strokeWidth={3} /><Circle cx={82} cy={50} r={20} fill="none" stroke={c.ink} strokeWidth={3} />
        <Path d="M22 30V70M2 50H42M8 36L36 64M36 36L8 64M82 30V70M62 50H102M68 36L96 64M96 36L68 64" stroke={c.inkSoft} strokeWidth={0.8} opacity={0.6} />
        <Path d="M22 50L36 22H70L48 50ZM36 22L48 50M70 22L66 10M70 20L82 50" fill="none" stroke={c.tealDeep} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        <Path d="M34 22L32 15M24 14H40" stroke={c.woodDeep} strokeWidth={4.4} strokeLinecap="round" /><Path d="M66 10Q74 5 80 12" fill="none" stroke={c.ink} strokeWidth={3.4} strokeLinecap="round" />
        <Path d="M74 14H98L95 31H77Z" fill={c.wood} /><Path d="M74 14H98V18H74ZM80 18L82 31M87 18V31M94 18L91 31" stroke={c.woodDeep} strokeWidth={1.6} fill="none" />
        <Circle cx={48} cy={50} r={5} fill={c.marigoldDeep} />
      </Cut>
      <Cut x={-130} y={196} w={650} h={50} order={3} hinge="none"><G><Path d="M0 50V10Q120 -4 240 10T470 8 650 6V50Z" fill="#6fa562" /></G></Cut>
    </>
  );
}
export const cover: SceneDef = { Art, mood: mood.sunrise, tab: { label: 'Raise the sun', from: 'Low sun', to: 'Sun up' } };
