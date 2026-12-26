// Things to train with. They stand on a shelf, so every one of them ends at y = 190.
import type { ArtPalette } from '../tokens';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

export function Chair({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[88, 4], [108, 2], [110, 174], [93, 174]], 6)} fill={a.woodDeep} />
      <Cut d={snip([[166, 104], [184, 104], [182, 174], [169, 174]], 5)} fill={a.woodDeep} />
      <Cut d={snip([[36, 30], [100, 11], [100, 36], [36, 55]], 5)} fill={a.wood} />
      <Cut d={snip([[36, 67], [100, 48], [100, 71], [36, 90]], 5)} fill={a.wood} />
      <Cut d={snip([[17, 20], [40, 17], [45, 190], [23, 190]], 7)} fill={a.wood}><Mark d="M35 10 H54 V200 H38 Z" color={a.woodDeep} /></Cut>
      <Cut d={snip([[114, 124], [137, 124], [135, 190], [117, 190]], 6)} fill={a.wood}><Mark d="M129 110 H140 V200 H129 Z" color={a.woodDeep} /></Cut>
      <Cut d={snip([[22, 120], [138, 120], [186, 95], [188, 110], [140, 139], [22, 138]], 6)} fill={a.woodDeep} />
      <Cut d={snip([[23, 112, 10], [84, 86, 12], [180, 85, 12], [192, 96, 8], [143, 124, 12], [28, 125, 10]], 9)} fill={a.tomato}>
        <Mark d="M10 118 Q90 116 140 114 L200 84 V140 H10 Z" color={a.tomatoDeep} />
        <Mark d="M66 106 L86 98" color={a.cream} thick={7} />
      </Cut>
    </>
  );
}

function Weight({ a, x, y, s, turn }: Draw & { x: number; y: number; s: number; turn: number }) {
  return (
    <At x={x} y={y} s={s} turn={turn}>
      <Cut d={block(-34, -11, 68, 22, 4)} fill={a.sun}><Mark d="M-40 2 H40 V14 H-40 Z" color={a.sunDeep} /></Cut>
      <Cut d={snip([[-74, -16], [-61, -33], [-38, -33], [-25, -16], [-25, 16], [-38, 33], [-61, 33], [-74, 16]], 7)} fill={a.sky}><Mark d="M-80 9 H-20 V40 H-80 Z" color={a.skyDeep} /><Mark d="M-60 -18 V-7" color={a.cream} thick={8} /></Cut>
      <Cut d={snip([[25, -16], [38, -33], [61, -33], [74, -16], [74, 16], [61, 33], [38, 33], [25, 16]], 7)} fill={a.sky}><Mark d="M20 9 H80 V40 H20 Z" color={a.skyDeep} /><Mark d="M39 -18 V-7" color={a.cream} thick={8} /></Cut>
    </At>
  );
}

export function Dumbbells({ a }: Draw) {
  return (
    <>
      <Weight a={a} x={106} y={73} s={1.17} turn={-3} />
      <Weight a={a} x={94} y={150} s={1.21} turn={0} />
    </>
  );
}

export function Band({ a }: Draw) {
  return (
    <>
      <Cord d="M58 128 C54 84 166 100 166 50 C166 8 34 8 34 50 C34 100 146 84 142 128" color={a.leaf} thick={19} />
      <Mark d="M36 40 C44 20 80 18 106 19" color={a.leafDeep} thick={7} />
      <Grip a={a} x={52} turn={7} />
      <Grip a={a} x={148} turn={-7} />
    </>
  );
}

/** A band handle: an open strap with a fat padded grip. */
function Grip({ a, x, turn }: Draw & { x: number; turn: number }) {
  return (
    <At x={x} y={178} turn={turn}>
      <Cord d="M-28 0 L4 -48 L30 0" color={a.skyDeep} thick={10} />
      <Cut d={block(-9, -58, 26, 20, 6)} fill={a.leafDeep} />
      <Cut d={block(-41, -12, 84, 24, 12)} fill={a.tomato}><Mark d="M-50 2 H50 V20 H-50 Z" color={a.tomatoDeep} /></Cut>
    </At>
  );
}

export function Kettlebell({ a }: Draw) {
  return (
    <>
      <Cord d="M66 92 C46 34 58 20 100 20 C142 20 154 34 134 92" color={a.tomatoDeep} thick={25} />
      <Cut d="M60 190 C10 168 20 74 100 72 C180 74 190 168 140 190 Z" fill={a.tomato}>
        <Mark d="M146 60 Q174 140 108 200 H210 V60 Z" color={a.tomatoDeep} />
        <Mark d="M0 126 Q100 146 200 122 V148 Q100 172 0 152 Z" color={a.sun} />
        <Mark d="M50 112 Q56 98 72 90" color={a.cream} thick={10} />
      </Cut>
    </>
  );
}

export function Machine({ a }: Draw) {
  return (
    <>
      <Cord d="M146 34 V78" color={a.skyDeep} thick={9} />
      <Cut d={block(134, 130, 22, 50, 4)} fill={a.skyDeep} />
      <Cut d={block(8, 172, 184, 18, 8)} fill={a.skyDeep} />
      <Cut d={block(12, 8, 156, 26, 11)} fill={a.sky} />
      <Cut d={block(12, 8, 84, 172, 11)} fill={a.sky}><Mark d="M84 34 H110 V190 H84 Z" color={a.skyDeep} /></Cut>
      <Cut d={block(26, 38, 50, 60, 7)} fill={a.cream}><Mark d="M51 30 V100" color={a.skyDeep} thick={9} /></Cut>
      {[80, 102, 124, 146].map((y, i) => <Cut key={y} d={block(19, y, 64, 22, 7)} fill={i === 1 ? a.sun : i === 0 ? a.tomato : a.plum} />)}
      <Cut d={round(146, 30, 21)} fill={a.sun}><Mark d={round(146, 30, 8)} color={a.sunDeep} /></Cut>
      <Cord d="M108 94 Q112 80 126 80 H168 Q182 80 186 94" color={a.tomato} thick={17} />
      <Cut d={block(104, 122, 84, 26, 12)} fill={a.tomato}><Mark d="M100 137 H190 V152 H100 Z" color={a.tomatoDeep} /></Cut>
    </>
  );
}
