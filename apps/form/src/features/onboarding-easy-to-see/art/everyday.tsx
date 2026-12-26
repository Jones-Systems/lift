// Everyday things: the small company around the questions.
import type { ArtPalette } from '../tokens';
import { steel } from './arttokens';
import { Trainer } from './goals';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

export function Cushion({ a }: Draw) {
  const edge = 'M24 48 Q23 37 34 39 Q100 47 166 39 Q177 37 176 48 Q168 104 177 157 Q178 168 167 166 Q100 158 33 166 Q22 168 23 157 Q32 104 24 48 Z';
  return (
    <Cut d={edge} fill={a.creamDeep}>
      <Mark d={[42, 58, 74, 90, 106, 122, 138, 154].map((x) => `M${x} 20 Q${x + (100 - x) * 0.05} 104 ${x} 190`).join(' ')} color={a.tomatoDeep} thick={2.2} />
      <Mark d={[45.5, 61.5, 77.5, 93.5, 109.5, 125.5, 141.5, 157.5].map((x) => `M${x} 20 Q${x + (100 - x) * 0.05} 104 ${x} 190`).join(' ')} color={a.tomatoDeep} thick={0.9} />
      <Mark d="M190 10 V190 H40 Q146 160 160 20 Z" color={a.shade} />
      <Mark d={edge} color={a.wood} thick={4} />
    </Cut>
  );
}

export function Bell({ a }: Draw) {
  return (
    <>
      <Cut d={block(93, 18, 14, 17, 3)} fill={a.sunDeep} />
      <Cut d={round(100, 165, 9)} fill={a.sunDeep} />
      <Cut d="M100 32 C122 32 130 48 132 78 C134 112 141 134 156 150 V157 H44 V150 C59 134 66 112 68 78 C70 48 78 32 100 32 Z" fill={a.sun}>
        <Mark d="M108 26 C122 80 120 120 126 162 H170 V26 Z" color={a.sunDeep} />
        <Mark d="M40 149 H160 M62 122 H140" color={a.woodDeep} thick={1.8} />
      </Cut>
    </>
  );
}

export function Mug({ a }: Draw) {
  return (
    <>
      <Cord d="M140 88 C176 82 178 148 137 150" color={a.plumDeep} thick={9} />
      <Cut d={snip([[36, 66], [144, 66], [140, 188], [40, 188]], 9)} fill={a.plum}>
        <Mark d="M122 60 H150 V196 H116 Q124 130 122 60 Z" color={a.plumDeep} />
        <Mark d="M30 164 H150" color={a.creamDeep} thick={2} />
      </Cut>
      <Cut d={round(90, 67, 54, 11)} fill={a.plumDeep}><Mark d={round(90, 70, 47, 8)} color={a.woodDeep} /></Cut>
      <Mark d="M70 70 C62 78 60 88 61 98" color={a.cream} thick={1.8} />
      <Cut d={snip([[53, 98], [69, 97], [70, 115], [54, 116]], 1)} fill={a.creamDeep} />
      <Mark d="M98 48 C90 40 106 34 98 22 M80 46 C74 40 86 34 80 26" color={steel.deep} thick={2.4} />
    </>
  );
}

/** Twelve fine rays, long and short in turn. */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const turn = (i * Math.PI) / 6, reach = i % 2 ? 76 : 88;
  return `M${100 + 62 * Math.sin(turn)} ${100 - 62 * Math.cos(turn)} L${100 + reach * Math.sin(turn)} ${100 - reach * Math.cos(turn)}`;
}).join(' ');
export function Sun({ a }: Draw) {
  return (
    <>
      <Mark d={RAYS} color={a.sunDeep} thick={4} />
      <Cut d={round(100, 100, 48)} fill={a.sun}><Mark d="M126 50 Q150 116 78 152 H160 V50 Z" color={a.sunDeep} /></Cut>
    </>
  );
}

export function Moon({ a }: Draw) {
  return (
    <>
      <Cut d={round(100, 100, 78)} fill={a.skyDeep} />
      <Cut bare d="M112 48 A54 54 0 1 0 148 126 A44 44 0 0 1 112 48 Z" fill={a.creamDeep} />
      <Mark d="M140 64 V76 M134 70 H146 M150 100 V106 M147 103 H153" color={a.creamDeep} thick={2} />
    </>
  );
}

export function Shoes({ a }: Draw) {
  return (
    <>
      <At x={42} y={52} s={1.44}><Trainer main={a.skyDeep} deep={a.shade} sole={a.creamDeep} trim={a.sky} /></At>
      <At x={8} y={94} s={1.62}><Trainer main={a.plum} deep={a.plumDeep} sole={a.creamDeep} trim={a.creamDeep} /></At>
    </>
  );
}

export function Bottle({ a }: Draw) {
  return (
    <>
      <Cord d="M88 24 C88 8 112 8 112 24" color={steel.deep} thick={4} />
      <Cut d={block(82, 22, 36, 24, 3)} fill={a.skyDeep}><Mark d="M88 20 V50 M94 20 V50 M100 20 V50 M106 20 V50 M112 20 V50" color={a.sky} thick={1.2} /></Cut>
      <Cut d="M86 45 H114 C115 56 133 58 133 76 V180 Q133 190 124 190 H76 Q67 190 67 180 V76 C67 58 85 56 86 45 Z" fill={a.plum}>
        <Mark d="M116 40 H140 V196 H112 Q120 120 116 40 Z" color={a.plumDeep} />
        <Mark d="M60 98 H140 M60 166 H140" color={a.creamDeep} thick={2} />
      </Cut>
    </>
  );
}

/** A hand towel, folded in three. */
export function Towel({ a }: Draw) {
  return (
    <>
      {[142, 103, 64].map((y, i) => (
        <Cut key={y} d={`M${34 + i * 2} ${y} H${170 - i * 3} Q${176 - i * 3} ${y} ${176 - i * 3} ${y + 6} V${y + 34} Q${176 - i * 3} ${y + 38} ${170 - i * 3} ${y + 38} H${34 + i * 2} C${18 + i * 2} ${y + 36} ${18 + i * 2} ${y + 2} ${34 + i * 2} ${y} Z`} fill={i === 1 ? a.cream : a.creamDeep}>
          <Mark d={`M0 ${y + 32} H200 V${y + 42} H0 Z`} color={a.shade} />
          <Mark d={`M138 ${y} V${y + 40} M146 ${y} V${y + 40}`} color={a.plumDeep} thick={2.6} />
        </Cut>
      ))}
    </>
  );
}
