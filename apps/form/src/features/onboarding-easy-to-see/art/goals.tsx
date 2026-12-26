// Pictures for the reasons people come: stairs, shopping, play, a comfortable chair, a proud dumbbell, a compass.
import type { ArtPalette } from '../tokens';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

/** A trainer seen from the side, toe to the right, in a 100 × 62 box. */
export function Trainer({ main, deep, sole, trim }: { main: string; deep: string; sole: string; trim: string }) {
  return (
    <>
      <Cut d="M5 16 Q4 3 16 4 Q26 15 38 8 Q45 1 52 8 L70 25 Q97 29 98 47 L98 54 L5 54 Q3 34 5 16 Z" fill={main}>
        <Mark d="M-4 0 H20 Q15 30 26 60 H-4 Z" color={deep} />
        <Mark d="M74 60 Q70 38 84 26 L110 30 V60 Z" color={trim} />
        <Mark d="M44 24 L55 15 M54 33 L65 24" color={trim} thick={5} />
      </Cut>
      <Cut d={block(0, 46, 101, 16, 7)} fill={sole} />
    </>
  );
}

export function Stairs({ a }: Draw) {
  return (
    <>
      <Cord d="M32 164 V110 M124 108 V56 M170 80 V30" color={a.skyDeep} thick={13} />
      <Cord d="M16 118 L184 17" color={a.sky} thick={19} />
      <Cut d={snip([[9, 193], [10, 168], [55, 168], [55, 140], [100, 140], [100, 112], [146, 112], [146, 84], [190, 84], [191, 134], [104, 193]], 6)} fill={a.tomato}>
        <Mark d="M191 122 L84 196 H200 Z M55 140 H67 V172 H55 Z M100 112 H112 V144 H100 Z M146 84 H158 V116 H146 Z" color={a.tomatoDeep} />
      </Cut>
      <Cut d={block(3, 160, 58, 17, 7)} fill={a.sun} />
      <Cut d={block(48, 132, 59, 17, 7)} fill={a.sun} />
      <Cut d={block(93, 104, 60, 17, 7)} fill={a.sun} />
      <Cut d={block(139, 76, 58, 17, 7)} fill={a.sun} />
    </>
  );
}

export function Bag({ a }: Draw) {
  return (
    <>
      <At x={138} y={104} turn={16}>
        <Cut d={snip([[-19, 20], [-18, -80], [-7, -94], [9, -94], [19, -80], [19, 20]], 14)} fill={a.wood}>
          <Mark d="M9 -100 H26 V30 H9 Z" color={a.woodDeep} />
          <Mark d="M-10 -62 L6 -75 M-10 -36 L8 -51 M-10 -10 L8 -25" color={a.cream} thick={8} />
        </Cut>
      </At>
      <At x={60} y={100} turn={-9}>
        <Cut d="M-10 -44 C-38 -54 -46 -74 -38 -92 C-22 -86 -10 -72 -3 -56 C-9 -76 -4 -90 10 -100 C22 -84 20 -68 10 -52 C18 -68 28 -76 42 -76 C42 -58 32 -46 12 -40 Z" fill={a.leaf}>
          <Mark d="M2 -38 L10 -106 L54 -86 L24 -30 Z" color={a.leafDeep} />
        </Cut>
        <Cut d={snip([[-13, -46], [15, -46], [14, 20], [-12, 20]], 4)} fill={a.cream}><Mark d="M-20 -50 H20 V-36 L10 -28 L1 -36 L-7 -28 L-20 -36 Z" color={a.leaf} /></Cut>
      </At>
      <Cut d={round(98, 80, 26)} fill={a.tomato}><Mark d="M108 50 Q122 84 96 110 H130 V50 Z" color={a.tomatoDeep} /><Mark d="M84 74 Q87 64 95 62" color={a.cream} thick={7} /></Cut>
      <Cut d={snip([[22, 92], [178, 88], [167, 192], [36, 192]], 13)} fill={a.sky}>
        <Mark d="M150 76 H194 V200 H141 Z" color={a.skyDeep} />
        <Mark d="M16 128 L184 124 V138 L16 143 Z M16 156 L184 153 V167 L16 171 Z" color={a.cream} />
      </Cut>
      <Cord d="M64 112 C64 64 136 62 136 110" color={a.skyDeep} thick={11} />
    </>
  );
}

export function Racket({ a }: Draw) {
  return (
    <>
      <At x={84} y={84} turn={-40} s={0.98}>
        <Cord d="M-30 18 Q-10 38 -3 66 M30 18 Q10 38 3 66" color={a.tomatoDeep} thick={10} />
        <Cut bare d={round(0, -28, 44, 55)} fill={a.cream}>
          <Mark d={[-33, -22, -11, 0, 11, 22, 33].map((x) => `M${x} -90 V34`).join(' ') + [-72, -58, -44, -30, -16, -2, 12].map((y) => ` M-50 ${y} H50`).join('')} color={a.skyDeep} thick={2.6} />
        </Cut>
        <Cord d={round(0, -28, 45, 56)} color={a.tomato} thick={12} />
        <Cut d={snip([[-9, 58], [9, 58], [11, 134], [-11, 134]], 5)} fill={a.woodDeep}>
          <Mark d="M-16 78 L16 68 M-16 93 L16 83 M-16 108 L16 98 M-16 123 L16 113" color={a.wood} thick={4} />
        </Cut>
        <Cut d={block(-14, 128, 28, 10, 4)} fill={a.plumDeep} />
      </At>
      <Cut d={round(56, 160, 27)} fill={a.sun}>
        <Mark d="M70 126 Q94 164 52 192 H92 V126 Z" color={a.sunDeep} />
        <Mark d="M34 140 Q58 152 50 188 M58 130 Q60 152 86 160" color={a.cream} thick={4.5} />
      </Cut>
    </>
  );
}

export function Armchair({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[36, 160], [52, 160], [46, 193], [37, 193]], 3)} fill={a.woodDeep} />
      <Cut d={snip([[148, 160], [164, 160], [163, 193], [154, 193]], 3)} fill={a.woodDeep} />
      <Cut d={snip([[52, 14, 26], [148, 12, 26], [158, 132], [42, 132]], 14)} fill={a.leafDeep}>
        <Mark d="M124 0 H170 V140 H138 Q142 70 124 0 Z" color={a.plumDeep} />
        <Mark d="M82 6 Q76 70 78 130 M118 6 Q124 70 122 130" color={a.leaf} thick={2.6} />
      </Cut>
      <Cut d={block(34, 138, 132, 28, 7)} fill={a.leafDeep}><Mark d="M20 156 H180 V176 H20 Z" color={a.plumDeep} /></Cut>
      <Cut d={snip([[42, 114], [158, 112], [160, 140], [40, 142]], 11)} fill={a.leaf}><Mark d="M30 132 H170 V150 H30 Z" color={a.leafDeep} /></Cut>
      <At x={104} y={88} turn={-9}>
        <Cut d="M-31 -24 Q0 -30 31 -24 Q28 0 31 25 Q0 30 -31 25 Q-28 0 -31 -24 Z" fill={a.sun}>
          <Mark d="M-20 -40 V40 M0 -40 V40 M20 -40 V40" color={a.tomatoDeep} thick={4} />
          <Mark d="M-26 -40 V40 M-14 -40 V40 M-6 -40 V40 M6 -40 V40 M14 -40 V40 M26 -40 V40" color={a.tomatoDeep} thick={1.7} />
        </Cut>
      </At>
      <Cut d={snip([[14, 84, 15], [46, 82, 15], [48, 168], [20, 168]], 9)} fill={a.leaf}><Mark d="M38 70 H60 V180 H35 Q42 120 38 70 Z" color={a.leafDeep} /></Cut>
      <Cut d={snip([[154, 82, 15], [186, 84, 15], [180, 168], [152, 168]], 9)} fill={a.leaf}><Mark d="M174 70 H200 V180 H170 Q178 120 174 70 Z" color={a.leafDeep} /></Cut>
      <Cut d={snip([[11, 86, 13], [49, 83, 13], [49, 138], [16, 140]], 3)} fill={a.cream}>
        <Mark d="M4 122 L60 119 M4 130 L60 127" color={a.tomatoDeep} thick={3.4} />
        <Mark d="M4 100 L60 97" color={a.tomatoDeep} thick={2} />
      </Cut>
      <Mark d="M20 143 V148 M27 143 V149 M34 142 V148 M41 142 V148" color={a.cream} thick={2.6} />
    </>
  );
}

export function Dumbbell({ a }: Draw) {
  return (
    <At x={100} y={100} turn={-20}>
      <Cut d={block(-100, -14, 200, 28, 9)} fill={a.sky}><Mark d="M-110 2 H110 V20 H-110 Z" color={a.skyDeep} /></Cut>
      <Cut d={block(-28, -17, 56, 34, 9)} fill={a.sun}><Mark d="M-40 5 H40 V24 H-40 Z" color={a.sunDeep} /></Cut>
      <Cut d={snip([[-92, -44], [-60, -46], [-60, 45], [-91, 43]], 14)} fill={a.plum}><Mark d="M-100 18 H-50 V60 H-100 Z" color={a.plumDeep} /></Cut>
      <Cut d={snip([[60, -45], [92, -43], [91, 44], [60, 46]], 14)} fill={a.plum}><Mark d="M50 18 H100 V60 H50 Z" color={a.plumDeep} /></Cut>
      <Cut d={snip([[-68, -70], [-31, -68], [-32, 69], [-68, 71]], 17)} fill={a.tomato}>
        <Mark d="M-80 34 H-20 V80 H-80 Z" color={a.tomatoDeep} /><Mark d="M-55 -50 V-26" color={a.cream} thick={9} />
      </Cut>
      <Cut d={snip([[31, -69], [68, -71], [68, 70], [32, 68]], 17)} fill={a.tomato}>
        <Mark d="M20 34 H80 V80 H20 Z" color={a.tomatoDeep} /><Mark d="M45 -50 V-26" color={a.cream} thick={9} />
      </Cut>
    </At>
  );
}

export function Compass({ a }: Draw) {
  return (
    <>
      <Cord d={round(100, 22, 13)} color={a.tomato} thick={9} />
      <Cut d={round(100, 112, 80, 79)} fill={a.sky}><Mark d="M150 20 Q196 130 60 190 L200 200 V20 Z" color={a.skyDeep} /></Cut>
      <Cut d={round(99, 111, 60, 59)} fill={a.cream}>
        <Mark d="M99 62 V70 M99 152 V160 M50 111 H58 M140 111 H148" color={a.plum} thick={9} />
      </Cut>
      <At x={99} y={111} turn={36}>
        <Cut d="M0 -52 Q5 -50 17 0 L-17 0 Q-5 -50 0 -52 Z" fill={a.tomato}><Mark d="M0 -60 H20 V0 H0 Z" color={a.tomatoDeep} /></Cut>
        <Cut d="M0 52 Q5 50 17 0 L-17 0 Q-5 50 0 52 Z" fill={a.sun}><Mark d="M0 60 H20 V0 H0 Z" color={a.sunDeep} /></Cut>
        <Cut d={round(0, 0, 9)} fill={a.plum} />
      </At>
    </>
  );
}
