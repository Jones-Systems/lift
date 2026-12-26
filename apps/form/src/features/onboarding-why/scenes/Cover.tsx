// The cover: everyday things standing up out of the page, one after another.
import { Circle, Ellipse, Path } from 'react-native-svg';
import { Cut, type SceneDef, type SceneProps } from '../kit';
import { mood, paint as c } from '../tokens';

function Art({ p }: SceneProps) {
  return (
    <>
      <Cut x={118} y={-34} w={154} h={154} order={0} value={p} origin={[77, 154]} drive={(v) => { 'worklet'; return { y: 26 - v * 26 }; }}>
        <Circle cx={77} cy={77} r={70} fill="#fff3c4" /><Circle cx={77} cy={77} r={52} fill="#ff9d5c" />
      </Cut>
      <Cut x={-90} y={96} w={330} h={120} order={0}><Path d="M0 120Q60 8 176 34T330 120Z" fill="#f7a72b" /></Cut>
      <Cut x={150} y={84} w={330} h={130} order={1}><Path d="M0 130Q90 6 210 24T330 130Z" fill="#f08c4a" /></Cut>
      <Cut x={28} y={66} w={104} h={140} order={2}>
        <Path d="M4 140V52L52 8 100 52V140Z" fill={c.cream} /><Path d="M-4 56L52 2 108 56 98 64 52 20 6 64Z" fill={c.tomato} />
        <Path d="M38 140V96Q38 82 52 82T66 96V140Z" fill={c.teal} /><Path d="M14 74H30V92H14ZM74 74H90V92H74Z" fill={c.marigold} />
      </Cut>
      <Cut x={134} y={126} w={128} h={80} order={3}>
        <Path d="M0 80V60H32V40H64V20H96V0H128V80Z" fill="#fff" /><Path d="M0 60H32V67H0ZM32 40H64V47H32ZM64 20H96V27H64ZM96 0H128V7H96Z" fill={c.tomato} />
      </Cut>
      <Cut x={250} y={112} w={82} h={98} order={4} value={p} origin={[41, 98]} drive={(v) => { 'worklet'; return { r: Math.sin(v * Math.PI * 3) * (1 - v) * 9 }; }}>
        <Path d="M26 34C26 4 56 4 56 34" stroke={c.leafDeep} strokeWidth={6} fill="none" strokeLinecap="round" />
        <Path d="M18 34C12 10 30 6 34 20 36 6 54 8 50 34Z" fill={c.tomato} /><Path d="M50 34L58 6 66 10 60 34Z" fill={c.marigold} />
        <Path d="M4 32H78L72 98H10Z" fill={c.leaf} /><Path d="M4 32H78L77 44H5Z" fill={c.leafDeep} />
      </Cut>
      <Cut x={326} y={142} w={50} h={66} order={5}>
        <Ellipse cx={25} cy={62} rx={22} ry={4} fill={c.shadow} /><Path d="M4 62V20Q4 14 10 14H40Q46 14 46 20V62Z" fill={c.pinkDeep} /><Path d="M1 4H49V16H1Z" fill={c.plum} />
      </Cut>
    </>
  );
}
export const cover: SceneDef = { Art, mood: mood.marigold, tab: { label: 'Raise the sun', from: 'Low sun', to: 'Sun up' } };
