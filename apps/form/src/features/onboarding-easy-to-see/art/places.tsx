// Pictures for where someone moves: at home, at a gym, or both.
import type { ArtPalette } from '../tokens';
import { At, Cut, Mark } from './pen';
import { block, snip } from './shapes';

type Draw = { a: ArtPalette };

/** A window with a sill, two panes across. */
function Pane({ a, x, y, w, h }: Draw & { x: number; y: number; w: number; h: number }) {
  return (
    <>
      <Cut d={block(x, y, w, h, 2)} fill={a.skyDeep}>
        <Mark d={`M${x} ${y + h} L${x + w * 0.7} ${y} H${x + w} L${x + w * 0.3} ${y + h} Z`} color={a.sky} />
        <Mark d={`M${x + w / 2} ${y} V${y + h} M${x} ${y + h * 0.42} H${x + w}`} color={a.cream} thick={3} />
      </Cut>
      <Cut d={block(x - 4, y + h - 1, w + 8, 6, 2)} fill={a.wood} />
    </>
  );
}

export function House({ a }: Draw) {
  return (
    <>
      <Cut d={block(46, 18, 20, 46, 3)} fill={a.woodDeep}><Mark d="M40 14 H72 V25 H40 Z" color={a.wood} /></Cut>
      <Cut d={snip([[24, 92], [176, 92], [175, 190], [25, 190]], 3)} fill={a.creamDeep}><Mark d="M20 88 H180 V108 H20 Z M156 88 H180 V194 H152 Z" color={a.wood} /></Cut>
      <Cut d={snip([[46, 42], [154, 42], [193, 98], [7, 98]], 6)} fill={a.tomatoDeep}>
        <Mark d="M38 58 H162 M28 72 H172 M18 86 H182" color={a.tomato} thick={3} />
      </Cut>
      <Pane a={a} x={38} y={120} w={34} h={34} />
      <Pane a={a} x={128} y={120} w={34} h={34} />
      <Cut d={block(85, 120, 30, 70, 3)} fill={a.plum}><Mark d="M104 114 H120 V196 H104 Z" color={a.plumDeep} /><Mark d="M92 128 H108 V142 H92 Z" color={a.sun} /><Mark d="M108 160 V163" color={a.sun} thick={5} /></Cut>
      <Cut d={block(78, 184, 44, 8, 2)} fill={a.wood} />
      <Cut d="M24 191 Q20 172 34 170 Q46 164 56 170 Q70 172 68 191 Z" fill={a.leafDeep}><Mark d="M30 180 Q40 174 50 177" color={a.leaf} thick={4} /></Cut>
      <Cut d="M132 191 Q130 174 142 172 Q154 164 166 171 Q180 172 178 191 Z" fill={a.leafDeep}><Mark d="M140 181 Q150 174 162 178" color={a.leaf} thick={4} /></Cut>
    </>
  );
}

export function Gym({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[14, 44], [186, 44], [185, 190], [15, 190]], 3)} fill={a.plum}><Mark d="M168 40 H200 V200 H164 Z M0 40 H200 V56 H0 Z" color={a.plumDeep} /></Cut>
      <Cut d={block(8, 34, 184, 14, 3)} fill={a.wood} />
      <Cut d={block(56, 62, 88, 28, 4)} fill={a.cream}>
        <Mark d="M78 76 H122" color={a.tomatoDeep} thick={5} /><Mark d="M84 69 V83 M116 69 V83" color={a.tomatoDeep} thick={7} /><Mark d="M76 72 V80 M124 72 V80" color={a.tomatoDeep} thick={5} />
      </Cut>
      <Cut d={block(27, 102, 90, 68, 3)} fill={a.skyDeep}>
        <Mark d="M20 176 L76 96 H106 L50 176 Z" color={a.sky} />
        <Mark d="M46 116 V180 M98 116 V180" color={a.cream} thick={4} /><Mark d="M32 130 H112" color={a.cream} thick={4} />
        <Mark d="M37 118 V142 M107 118 V142" color={a.sun} thick={7} />
      </Cut>
      <Cut d={block(22, 168, 100, 7, 2)} fill={a.wood} />
      <Cut d={block(130, 102, 42, 88, 3)} fill={a.skyDeep}><Mark d="M124 196 L158 96 H180 L146 196 Z" color={a.sky} /><Mark d="M151 98 V194" color={a.cream} thick={4} /><Mark d="M144 144 V156 M158 144 V156" color={a.sun} thick={4} /></Cut>
      <Cut d={block(122, 184, 58, 8, 2)} fill={a.wood} />
    </>
  );
}

export function HouseAndGym({ a }: Draw) {
  return (
    <>
      <At x={10} y={11} s={0.94}><Gym a={a} /></At>
      <At x={-4} y={66} s={0.65}><House a={a} /></At>
    </>
  );
}
