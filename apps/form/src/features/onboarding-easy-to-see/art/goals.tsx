// Pictures for the reasons people come: a staircase, the shopping, a racket, an armchair, a dumbbell, a compass. Their
// outlines are in middle tones, so they hold on a pale tile, on a dark green chosen one and on a gold one.
import type { ArtPalette } from '../tokens';
import { steel } from './arttokens';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

/** A training shoe seen from the side, toe to the right, in a 100 × 50 box. */
export function Trainer({ main, deep, sole, trim }: { main: string; deep: string; sole: string; trim: string }) {
  return (
    <>
      <Cut d="M5 13 C9 7 18 7 23 11 C30 16 38 14 43 8 L50 5 L68 20 C80 26 96 26 98 37 V43 H4 C2 32 3 20 5 13 Z" fill={main}>
        <Mark d="M0 0 H16 C18 18 14 30 15 48 H0 Z M78 50 C76 38 84 30 100 26 V50 Z" color={deep} />
        <Mark d="M46 16 L55 10 M51 21 L60 15 M57 26 L66 19" color={trim} thick={2.2} />
        <Mark d="M26 40 C36 34 42 26 44 18" color={trim} thick={2.6} />
      </Cut>
      <Cut d="M3 41 H99 C100 46 98 49 93 49 H9 C4 49 2 46 3 41 Z" fill={sole} />
    </>
  );
}

const STEPS = [0, 1, 2, 3, 4];
export function Stairs({ a }: Draw) {
  return (
    <At x={1} y={5} s={0.975}>
      <Cut d={snip([[14, 188], [14, 164], [49, 164], [49, 140], [84, 140], [84, 116], [119, 116], [119, 92], [154, 92], [154, 68], [188, 68], [188, 110], [76, 188]], 1)} fill={a.creamDeep}>
        <Mark d="M49 140 H56 V170 H49 Z M84 116 H91 V146 H84 Z M119 92 H126 V122 H119 Z M154 68 H161 V98 H154 Z M188 98 L62 190 H200 V98 Z" color={a.wood} />
      </Cut>
      {STEPS.map((i) => <Cut key={i} d={block(9 + 35 * i, 159 - 24 * i, i === 4 ? 41 : 42, 6, 1.5)} fill={a.woodDeep} />)}
      <Mark d={STEPS.map((i) => `M${29 + 35 * i} ${159 - 24 * i} V${105 - 24 * i}`).join(' ')} color={a.leaf} thick={3.4} />
      <Cord d="M18 113 L180 2" color={a.leaf} thick={7} />
    </At>
  );
}

export function Bag({ a }: Draw) {
  return (
    <>
      <At x={136} y={96} turn={13}>
        <Cut d="M-13 30 V-60 C-13 -78 -6 -88 0 -88 C6 -88 13 -78 13 -60 V30 Z" fill={a.wood}>
          <Mark d="M5 -92 H20 V34 H5 Z" color={a.woodDeep} />
          <Mark d="M-7 -58 L5 -66 M-7 -38 L5 -46 M-7 -18 L5 -26" color={a.creamDeep} thick={3} />
        </Cut>
      </At>
      <At x={66} y={96} turn={-7}>
        <Cut d="M-8 14 V-28 C-24 -48 -32 -66 -30 -82 C-18 -72 -9 -58 -4 -42 C-6 -62 -4 -80 4 -92 C11 -78 11 -58 6 -42 C12 -56 20 -66 32 -72 C32 -56 22 -40 9 -28 V14 Z" fill={a.leaf}>
          <Mark d="M4 -96 C8 -60 6 -40 2 20 H40 V-96 Z" color={a.leafDeep} />
          <Mark d="M-12 -14 H14 V20 H-12 Z" color={a.creamDeep} />
        </Cut>
      </At>
      <Cut d={round(98, 78, 17)} fill={a.tomato}><Mark d="M104 58 Q113 80 98 98 H120 V58 Z" color={a.tomatoDeep} /></Cut>
      <Mark d="M97 62 Q97 56 101 52" color={a.woodDeep} thick={3} />
      <Cut d={snip([[32, 88], [168, 88], [161, 190], [39, 190]], 4)} fill={a.creamDeep}>
        <Mark d="M150 80 H176 V196 H144 Z" color={a.wood} />
        <Mark d="M28 98 H172" color={a.wood} thick={1.8} />
        <Mark d="M96 158 V134 C82 134 78 124 78 116 C90 116 96 124 96 132 C96 122 102 112 116 110 C116 124 110 134 96 134" color={a.plumDeep} thick={2.6} />
      </Cut>
      <Cord d="M70 104 V74 C70 44 130 44 130 74 V104" color={a.plumDeep} thick={5.5} />
    </>
  );
}

export function Racket({ a }: Draw) {
  return (
    <>
      <At x={86} y={82} turn={-40}>
        <Cord d="M-25 20 Q-9 36 -3 62 M25 20 Q9 36 3 62" color={a.tomato} thick={6} />
        <Cut bare d={round(0, -30, 40, 52)} fill={a.cream}>
          <Mark d={`${[-32, -24, -16, -8, 0, 8, 16, 24, 32].map((x) => `M${x} -90 V30`).join(' ')} ${[-74, -64, -54, -44, -34, -24, -14, -4, 6, 16].map((y) => `M-46 ${y} H46`).join(' ')}`} color={steel.deep} thick={1.3} />
        </Cut>
        <Cord d={round(0, -30, 41, 53)} color={a.tomato} thick={7} />
        <Cut d={block(-7, 56, 14, 80, 3)} fill={a.woodDeep}>
          <Mark d="M-12 74 L12 66 M-12 84 L12 76 M-12 94 L12 86 M-12 104 L12 96 M-12 114 L12 106 M-12 124 L12 116" color={a.wood} thick={2} />
        </Cut>
        <Cut d={block(-9, 132, 18, 6, 2)} fill={a.tomato} />
      </At>
      <Cut d={round(54, 166, 21)} fill={a.sun}>
        <Mark d="M64 142 Q82 170 50 192 H82 V142 Z" color={a.sunDeep} />
        <Mark d="M38 150 Q56 160 48 190 M56 142 Q58 160 78 166" color={a.cream} thick={2.4} />
      </Cut>
    </>
  );
}

export function Armchair({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[40, 162], [50, 162], [45, 192], [40, 192]], 1.5)} fill={a.woodDeep} />
      <Cut d={snip([[150, 162], [160, 162], [160, 192], [155, 192]], 1.5)} fill={a.woodDeep} />
      <Cut d={snip([[52, 20, 16], [148, 20, 16], [156, 132], [44, 132]], 8)} fill={a.sky}>
        <Mark d="M36 106 H164 V140 H36 Z" color={a.shade} />
        <Mark d="M130 10 H166 V140 H138 Q142 70 130 10 Z" color={a.shade} />
        <Mark d="M84 14 Q80 70 81 132 M116 14 Q120 70 119 132" color={a.skyDeep} thick={1.6} />
      </Cut>
      <Cut d={block(34, 140, 132, 25, 4)} fill={a.sky}><Mark d="M20 157 H180 V172 H20 Z" color={a.shade} /></Cut>
      <Cut d={snip([[42, 118], [158, 118], [159, 142], [41, 142]], 6)} fill={a.sky}><Mark d="M30 136 H170 V150 H30 Z" color={a.skyDeep} /></Cut>
      <Cut d="M80 78 Q102 73 128 78 Q126 98 129 117 Q104 121 79 117 Q82 98 80 78 Z" fill={a.creamDeep}>
        <Mark d="M88 60 V130 M96 60 V130 M104 60 V130 M112 60 V130 M120 60 V130" color={a.tomatoDeep} thick={1.5} />
      </Cut>
      <Cut d={snip([[16, 88, 9], [44, 87, 9], [46, 168], [21, 168]], 5)} fill={a.sky}><Mark d="M38 80 H54 V176 H36 Q41 124 38 80 Z" color={a.skyDeep} /></Cut>
      <Cut d={snip([[156, 87, 9], [184, 88, 9], [179, 168], [154, 168]], 5)} fill={a.sky}><Mark d="M174 80 H192 V176 H171 Q177 124 174 80 Z" color={a.skyDeep} /></Cut>
      <Cut d={snip([[14, 89, 8], [46, 87, 8], [46, 132], [18, 134]], 2)} fill={a.cream}>
        <Mark d="M8 119 L54 116 M8 124 L54 121" color={a.tomatoDeep} thick={1.8} />
      </Cut>
    </>
  );
}

/** A loadable dumbbell from the side: a slim steel bar with a ground grip, two thin plates and a collar on each end. */
export function Dumbbell({ a }: Draw) {
  return (
    <At x={100} y={100} turn={-18}>
      <Cut d={block(-98, -5, 196, 10, 2)} fill={steel.main}><Mark d="M-100 1 H100 V8 H-100 Z" color={steel.deep} /></Cut>
      <Mark d={[-30, -24, -18, -12, -6, 0, 6, 12, 18, 24].map((x) => `M${x} 4 L${x + 6} -4 M${x} -4 L${x + 6} 4`).join(' ')} color={steel.dark} thick={0.9} />
      {([-1, 1] as const).map((side) => {
        const at = (x: number, w: number) => (side < 0 ? -x - w : x);
        return [
          <Cut key="ring" d={block(at(40, 7), -13, 7, 26, 2)} fill={steel.light} />,
          <Cut key="big" d={block(at(47, 14), -62, 14, 124, 3)} fill={a.sky}><Mark d={`M${at(47, 14) + 3} -70 V70 M${at(47, 14) + 11} -70 V70`} color={a.skyDeep} thick={1.6} /></Cut>,
          <Cut key="mid" d={block(at(62, 12), -46, 12, 92, 3)} fill={a.tomato}><Mark d={`M${at(62, 12) + 3} -70 V70 M${at(62, 12) + 9} -70 V70`} color={a.tomatoDeep} thick={1.4} /></Cut>,
          <Cut key="low" d={block(at(75, 6), -30, 6, 60, 2)} fill={steel.main} />,
          <Cut key="nut" d={block(at(82, 7), -11, 7, 22, 2)} fill={steel.light} />,
        ];
      })}
    </At>
  );
}

export function Compass({ a }: Draw) {
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const turn = (i * Math.PI) / 12, from = i % 6 ? 53 : 47;
    return `M${100 + from * Math.sin(turn)} ${108 - from * Math.cos(turn)} L${100 + 58 * Math.sin(turn)} ${108 - 58 * Math.cos(turn)}`;
  }).join(' ');
  return (
    <>
      <Cord d={round(100, 17, 9)} color={a.sunDeep} thick={4.5} />
      <Cut d={block(94, 24, 12, 12, 2)} fill={a.sunDeep} />
      <Cut d={round(100, 108, 78)} fill={a.sun}><Mark d="M150 30 Q190 130 70 190 L200 200 V30 Z" color={a.sunDeep} /></Cut>
      <Cut d={round(100, 108, 67)} fill={a.cream}><Mark d={ticks} color={a.ink} thick={1.8} /></Cut>
      <At x={100} y={108} turn={32}>
        <Cut d="M0 -46 L8 0 L-8 0 Z" fill={a.tomato}><Mark d="M0 -50 H12 V0 H0 Z" color={a.tomatoDeep} /></Cut>
        <Cut d="M0 46 L8 0 L-8 0 Z" fill={a.skyDeep} />
        <Cut d={round(0, 0, 5)} fill={a.sun} />
      </At>
    </>
  );
}
