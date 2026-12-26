// Pictures for where someone moves: at home, at a gym, or both. Plain fronts, drawn straight on.
import type { ArtPalette } from '../tokens';
import { steel } from './arttokens';
import { At, Cut, Mark } from './pen';
import { block, snip } from './shapes';

type Draw = { a: ArtPalette };

/** A sash window with a stone sill. */
function Sash({ a, x, y, h = 30 }: Draw & { x: number; y: number; h?: number }) {
  return (
    <>
      <Cut d={block(x, y, 20, h, 1)} fill={a.skyDeep}>
        <Mark d={`M${x} ${y + h} L${x + 14} ${y} H${x + 20} L${x + 7} ${y + h} Z`} color={a.sky} />
        <Mark d={`M${x + 10} ${y} V${y + h} M${x} ${y + h / 2} H${x + 20}`} color={a.cream} thick={1.6} />
      </Cut>
      <Cut d={block(x - 2.5, y + h - 0.5, 25, 3.5, 0.8)} fill={a.cream} />
    </>
  );
}

export function House({ a }: Draw) {
  return (
    <>
      <Cut d={block(130, 14, 15, 30, 1)} fill={a.woodDeep}><Mark d="M126 12 H150 V18 H126 Z" color={a.wood} /></Cut>
      <Cut d={block(42, 62, 116, 126, 1)} fill={a.creamDeep}><Mark d="M40 60 H160 V70 H40 Z M146 60 H160 V190 H146 Z" color={a.wood} /></Cut>
      <Cut d={snip([[58, 30], [142, 30], [166, 64], [34, 64]], 2)} fill={a.tomatoDeep}><Mark d="M50 41 H150 M44 50 H156" color={a.tomato} thick={1.4} /></Cut>
      <Cut d={block(34, 62, 132, 4.5, 1)} fill={a.cream} />
      <Sash a={a} x={55} y={80} /><Sash a={a} x={90} y={80} /><Sash a={a} x={125} y={80} />
      <Sash a={a} x={55} y={132} h={34} /><Sash a={a} x={125} y={132} h={34} />
      <Cut d={block(86, 124, 28, 64, 1)} fill={a.cream} />
      <Cut d={block(89.5, 138, 21, 50, 0.8)} fill={a.plumDeep}><Mark d="M94 143 H106 V156 H94 Z M94 161 H106 V180 H94 Z" color={a.plum} thick={1.4} /><Mark d="M107.5 164 V165" color={a.sun} thick={2.4} /></Cut>
      <Mark d="M91 134 V130 Q100 122 109 130 V134 Z" color={a.skyDeep} />
      <Cut d={block(80, 186, 40, 5, 1)} fill={steel.main} />
      <Cut d={block(40, 172, 36, 18, 4)} fill={a.leafDeep}><Mark d="M38 170 H80 V176 H38 Z" color={a.leaf} /></Cut>
      <Cut d={block(124, 172, 36, 18, 4)} fill={a.leafDeep}><Mark d="M120 170 H164 V176 H120 Z" color={a.leaf} /></Cut>
    </>
  );
}

export function Gym({ a }: Draw) {
  return (
    <>
      <Cut d={block(14, 52, 172, 138, 1)} fill={a.plumDeep}><Mark d="M172 50 H190 V192 H172 Z" color={a.shade} /></Cut>
      <Cut d={block(10, 46, 180, 8, 1)} fill={a.creamDeep} />
      <Mark d="M82 72 H118" color={a.creamDeep} thick={3} />
      <Mark d="M84 64 V80 M89 61 V83 M111 61 V83 M116 64 V80" color={a.creamDeep} thick={3.4} />
      <Cut d={block(26, 94, 96, 78, 1)} fill={a.skyDeep}>
        <Mark d="M20 180 L74 90 H100 L46 180 Z" color={a.sky} />
        <Mark d="M48 108 V176 M98 108 V176" color={a.cream} thick={2.4} /><Mark d="M34 122 H112" color={a.cream} thick={2} />
        <Mark d="M38 108 V136 M43 112 V132 M103 112 V132 M108 108 V136" color={a.sun} thick={2.8} />
        <Mark d="M74 90 V176" color={a.creamDeep} thick={1.6} />
      </Cut>
      <Mark d="M26 94 H122 V172 H26 Z" color={a.creamDeep} thick={2} />
      <Cut d={block(134, 94, 38, 95, 1)} fill={a.skyDeep}><Mark d="M130 192 L160 90 H176 L146 192 Z" color={a.sky} /><Mark d="M153 94 V190" color={a.creamDeep} thick={2} /><Mark d="M149 138 V150 M157 138 V150" color={a.sun} thick={2.2} /></Cut>
      <Mark d="M134 188 V94 H172 V188" color={a.creamDeep} thick={2} />
      <Cut d={block(20, 187, 160, 4, 1)} fill={steel.main} />
    </>
  );
}

export function HouseAndGym({ a }: Draw) {
  return (
    <>
      <At x={82} y={64} s={0.63}><Gym a={a} /></At>
      <At x={-22} y={42} s={0.745}><House a={a} /></At>
    </>
  );
}
