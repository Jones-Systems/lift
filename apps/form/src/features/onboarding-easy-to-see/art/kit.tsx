// Things to train with. They stand on a shelf, so every one of them ends at y = 190.
import type { ArtPalette } from '../tokens';
import { steel } from './arttokens';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

export function Chair({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[98, 6], [109, 5], [111, 172], [101, 172]], 2)} fill={a.woodDeep} />
      <Cut d={snip([[168, 108], [179, 108], [177, 172], [169, 172]], 2)} fill={a.woodDeep} />
      <Cut d={snip([[38, 24], [102, 9], [102, 22], [38, 37]], 1.5)} fill={a.wood} />
      <Cut d={snip([[38, 50], [102, 35], [102, 44], [38, 59]], 1.5)} fill={a.wood} />
      <Cut d={snip([[38, 72], [102, 57], [102, 66], [38, 81]], 1.5)} fill={a.wood} />
      <Cut d={snip([[27, 18], [40, 16], [43, 190], [31, 190]], 2)} fill={a.wood}><Mark d="M36 10 H50 V200 H38 Z" color={a.woodDeep} /></Cut>
      <Cut d={snip([[122, 126], [135, 126], [133, 190], [124, 190]], 2)} fill={a.wood}><Mark d="M130 110 H140 V200 H129 Z" color={a.woodDeep} /></Cut>
      <Mark d="M42 160 L125 160" color={a.woodDeep} thick={4} />
      <Cut d={snip([[30, 120], [136, 120], [182, 98], [183, 107], [137, 133], [30, 132]], 2)} fill={a.woodDeep} />
      <Cut d={snip([[29, 113, 5], [90, 91, 6], [178, 90, 6], [186, 97, 4], [139, 121, 6], [33, 122, 5]], 4)} fill={a.plum}>
        <Mark d="M20 118 Q90 117 138 116 L196 88 V136 H20 Z" color={a.plumDeep} />
      </Cut>
    </>
  );
}

/** A hex dumbbell: ground steel grip, two six-sided heads. */
function Hex({ a, x, y, s, turn }: Draw & { x: number; y: number; s: number; turn: number }) {
  return (
    <At x={x} y={y} s={s} turn={turn}>
      <Cut d={block(-34, -6, 68, 12, 2)} fill={steel.main}><Mark d="M-40 1 H40 V10 H-40 Z" color={steel.deep} /></Cut>
      <Mark d={[-24, -18, -12, -6, 0, 6, 12, 18].map((at) => `M${at} 5 L${at + 6} -5 M${at} -5 L${at + 6} 5`).join(' ')} color={steel.dark} thick={0.9} />
      {([-1, 1] as const).map((side) => (
        <HexHead key={side} a={a} side={side} />
      ))}
    </At>
  );
}

function HexHead({ a, side }: Draw & { side: 1 | -1 }) {
  const at = (x: number) => side * x;
  return (
    <>
      <Cut d={block(side < 0 ? -36 : 30, -12, 6, 24, 1.5)} fill={steel.light} />
      <Cut d={snip([[at(36), -17], [at(43), -29], [at(68), -29], [at(76), -17], [at(76), 17], [at(68), 29], [at(43), 29], [at(36), 17]], 2.5)} fill={a.skyDeep}>
        <Mark d="M-90 13 H90 V40 H-90 Z" color={a.shade} />
        <Mark d="M-90 -13 H90 M-90 13 H90" color={a.sky} thick={1.4} />
        <Mark d={`M${at(76)} -40 V40`} color={a.tomatoDeep} thick={7} />
      </Cut>
    </>
  );
}

export function Dumbbells({ a }: Draw) {
  return (
    <>
      <Hex a={a} x={104} y={92} s={1.2} turn={-4} />
      <Hex a={a} x={96} y={155} s={1.2} turn={0} />
    </>
  );
}

/** Two flat loop bands standing on their edges in an easy curve: the inside of the far side, then the near side. */
function Loop({ main, deep, line }: { main: string; deep: string; line: string }) {
  return (
    <>
      <Cut d="M0 34 C0 -2 52 -10 86 4 C120 18 166 -2 166 30 V60 C166 28 120 48 86 34 C52 20 0 28 0 64 Z" fill={deep} />
      <Cut d="M0 34 C0 66 46 50 84 60 C122 70 166 62 166 30 V60 C166 92 122 100 84 90 C46 80 0 96 0 64 Z" fill={main}>
        <Mark d="M0 58 C0 88 46 73 84 83 C122 93 166 85 166 53" color={line} thick={2} />
      </Cut>
    </>
  );
}

export function Band({ a }: Draw) {
  return (
    <>
      <At x={46} y={62} s={0.74} turn={-3}><Loop main={a.tomato} deep={a.tomatoDeep} line={a.creamDeep} /></At>
      <At x={12} y={96}><Loop main={a.leaf} deep={a.leafDeep} line={a.cream} /></At>
    </>
  );
}

export function Kettlebell({ a }: Draw) {
  return (
    <>
      <Cord d="M70 92 C58 52 58 26 74 22 H126 C142 26 142 52 130 92" color={a.plumDeep} thick={15} />
      <Cut d="M62 190 C28 172 26 82 100 80 C174 82 172 172 138 190 Z" fill={a.plumDeep}>
        <Mark d="M142 70 Q166 146 112 196 H200 V70 Z" color={a.shade} />
        <Mark d={round(100, 134, 27)} color={a.creamDeep} thick={2.2} />
        <Mark d={`${round(100, 126.5, 6.5, 7)} ${round(100, 142, 8, 8.5)}`} color={a.creamDeep} thick={3.4} />
      </Cut>
      <Mark d="M63 78 L78 74 M137 78 L122 74" color={a.tomato} thick={4} />
    </>
  );
}

/** A cable tower: a weight stack between two uprights, and a handle on a cable. */
export function Machine({ a }: Draw) {
  return (
    <>
      <Mark d="M66 20 V180 M90 20 V180" color={steel.deep} thick={2.4} />
      <Mark d="M78 24 V100" color={a.ink} thick={1.8} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Cut key={i} d={block(56, 102 + i * 9.6, 44, 8.6, 1)} fill={i < 3 ? a.plum : a.plumDeep} />)}
      <Mark d="M90 125.6 H108" color={a.tomato} thick={4} />
      <Cut d={block(42, 8, 9, 176, 1.5)} fill={steel.main}><Mark d="M47.5 0 H60 V190 H47.5 Z" color={steel.deep} /></Cut>
      <Cut d={block(105, 8, 9, 176, 1.5)} fill={steel.main}><Mark d="M110.5 0 H120 V190 H110.5 Z" color={steel.deep} /></Cut>
      <Cut d={block(36, 6, 118, 11, 1.5)} fill={steel.main}><Mark d="M30 13 H160 V20 H30 Z" color={steel.deep} /></Cut>
      <Cut d={round(150, 22, 12)} fill={a.skyDeep}><Mark d={round(150, 22, 4)} color={steel.light} /></Cut>
      <Mark d="M162 22 V92" color={a.ink} thick={1.8} />
      <Cord d="M162 92 L149 114 M162 92 L175 114" color={steel.deep} thick={3} />
      <Cut d={block(142, 112, 40, 9, 4)} fill={a.tomatoDeep} />
      <Cut d={block(26, 181, 148, 9, 2)} fill={a.skyDeep} />
    </>
  );
}
