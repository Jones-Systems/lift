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

function Bow({ a, x, y, turn, color, deep }: Draw & { x: number; y: number; turn: number; color: string; deep: string }) {
  return (
    <At x={x} y={y} turn={turn} s={1.22}>
      <Cut d="M0 0 C-8 -14 -18 -16 -22 -12 C-25 -4 -25 6 -21 12 C-15 15 -7 12 0 0 Z" fill={color} />
      <Cut d="M0 0 C8 -14 18 -16 22 -12 C25 -4 25 6 21 12 C15 15 7 12 0 0 Z" fill={deep} />
      <Cut d={round(0, 0, 6.5)} fill={a.sun} />
    </At>
  );
}

export function Kite({ a }: Draw) {
  return (
    <>
      <Cord d="M70 132 C34 158 54 186 96 172 C124 162 144 164 176 176" color={a.plum} thick={8} />
      <Cut d={snip([[144, 4], [184, 86], [68, 142], [56, 30]], 9)} fill={a.plum}>
        <Mark d="M176 80 L70 134 L74 160 L200 100 Z" color={a.plumDeep} />
      </Cut>
      <Cut bare d={snip([[139, 17], [171, 81], [75, 127], [66, 37]], 4)} fill={a.sun}>
        <Mark d="M139 17 L116 62 L60 34 L70 10 Z" color={a.tomato} />
        <Mark d="M116 62 L56 32 L56 160 L72 135 Z" color={a.sky} />
        <Mark d="M116 62 L186 89 L176 140 L72 135 Z" color={a.tomato} />
        <Mark d="M143 8 L70 138 M56 32 L184 88" color={a.cream} thick={6} />
      </Cut>
      <Bow a={a} x={57} y={160} turn={58} color={a.tomato} deep={a.tomatoDeep} />
      <Bow a={a} x={113} y={167} turn={-14} color={a.sky} deep={a.skyDeep} />
      <Bow a={a} x={169} y={173} turn={18} color={a.leaf} deep={a.leafDeep} />
    </>
  );
}

export function Armchair({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[44, 160], [62, 160], [58, 192], [44, 192]], 4)} fill={a.woodDeep} />
      <Cut d={snip([[138, 160], [156, 160], [158, 192], [144, 192]], 4)} fill={a.woodDeep} />
      <Cut d={snip([[38, 18, 34], [160, 14, 34], [168, 140], [32, 140]], 20)} fill={a.leaf}>
        <Mark d="M128 0 H180 V150 H140 Q150 70 128 0 Z" color={a.leafDeep} />
        <Mark d="M58 38 Q64 30 78 29" color={a.cream} thick={8} />
      </Cut>
      <Cut d={block(34, 128, 132, 46, 10)} fill={a.leafDeep} />
      <Cut d={snip([[46, 112], [154, 110], [156, 142], [44, 144]], 14)} fill={a.leaf} />
      <At x={104} y={88} turn={-12}>
        <Cut d="M-32 -30 Q0 -22 32 -30 Q26 0 32 30 Q0 23 -32 30 Q-25 0 -32 -30 Z" fill={a.sun}>
          <Mark d="M-40 -12 L-12 -40 M-40 16 L16 -40 M-32 36 L40 -36 M-8 40 L40 -8" color={a.tomato} thick={7} />
        </Cut>
      </At>
      <Cut d={snip([[8, 80], [54, 78], [56, 178], [14, 178]], 22)} fill={a.leaf}>
        <Mark d="M40 60 H70 V190 H36 Q46 130 40 60 Z" color={a.leafDeep} />
      </Cut>
      <Cut d={snip([[146, 78], [192, 80], [186, 178], [144, 178]], 22)} fill={a.leaf}>
        <Mark d="M174 60 H200 V190 H170 Q180 130 174 60 Z" color={a.leafDeep} />
      </Cut>
      <Cut d={snip([[4, 86, 14], [58, 82, 14], [56, 140], [8, 144]], 5)} fill={a.plum}>
        <Mark d="M0 104 L64 100 M0 126 L64 122" color={a.sun} thick={8} />
      </Cut>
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
