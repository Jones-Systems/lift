// Everyday things: the small company around the questions.
import type { ArtPalette } from '../tokens';
import { Trainer } from './goals';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

export function Cushion({ a }: Draw) {
  const edge = 'M22 46 Q20 32 36 34 Q100 46 164 33 Q181 30 180 46 Q168 104 181 158 Q183 174 166 172 Q100 160 36 173 Q19 176 21 160 Q34 102 22 46 Z';
  return (
    <Cut d={edge} fill={a.tomato}>
      <Mark d="M52 10 Q58 104 50 196 M84 10 Q87 104 82 196 M116 10 Q113 104 118 196 M148 10 Q142 104 150 196" color={a.cream} thick={7} />
      <Mark d="M42 10 Q49 104 40 196 M62 10 Q67 104 60 196 M75 10 Q79 104 73 196 M93 10 Q95 104 91 196 M107 10 Q105 104 109 196 M125 10 Q121 104 127 196 M138 10 Q133 104 140 196 M158 10 Q151 104 160 196" color={a.cream} thick={2.4} />
      <Mark d="M190 10 V190 H20 Q150 168 164 20 Z" color={a.shade} />
      <Mark d={edge} color={a.tomatoDeep} thick={9} />
    </Cut>
  );
}

export function Bell({ a }: Draw) {
  return (
    <>
      <Cord d="M100 32 C84 28 84 8 100 8 C116 8 116 28 100 32" color={a.sunDeep} thick={10} />
      <Cut d={round(102, 168, 20)} fill={a.tomato} />
      <Cut d="M100 26 C138 26 152 56 154 96 Q156 126 178 142 Q186 160 170 162 H30 Q14 160 22 142 Q44 126 46 96 C48 56 62 26 100 26 Z" fill={a.sun}>
        <Mark d="M116 20 Q144 100 124 170 H200 V20 Z" color={a.sunDeep} />
        <Mark d="M0 138 H200 V170 H0 Z" color={a.plum} /><Mark d="M124 138 H200 V170 H112 Z" color={a.plumDeep} />
        <Mark d="M68 88 Q68 62 82 52" color={a.cream} thick={10} />
      </Cut>
    </>
  );
}

export function Mug({ a }: Draw) {
  return (
    <>
      <Cord d="M136 84 C186 70 194 150 134 146" color={a.leafDeep} thick={20} />
      <Cut d={snip([[24, 58], [146, 58], [140, 184], [36, 184]], 20)} fill={a.leaf}>
        <Mark d="M118 50 H160 V200 H104 Q124 130 118 50 Z" color={a.leafDeep} />
        <Mark d="M10 122 Q90 138 160 118 M10 134 Q90 150 160 130" color={a.cream} thick={5} />
      </Cut>
      <Cut d={round(85, 60, 61, 17)} fill={a.leafDeep}><Mark d={round(85, 66, 50, 13)} color={a.woodDeep} /></Cut>
      <Cord d="M66 62 C54 72 52 84 54 96" color={a.tomato} thick={6} />
      <Cut d={snip([[40, 92], [66, 90], [70, 120], [44, 122]], 4)} fill={a.tomato} />
      <Mark d="M100 40 C88 30 108 22 97 9 M74 38 C65 30 80 25 73 16" color={a.sky} thick={6} />
    </>
  );
}

export function Scales({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[22, 40], [178, 38], [192, 186], [8, 188]], 28)} fill={a.skyDeep} />
      <Cut d={snip([[24, 22], [176, 20], [190, 170], [10, 172]], 28)} fill={a.sky} />
      <Cut d={snip([[52, 34], [148, 33], [152, 74], [48, 75]], 17)} fill={a.cream}><Mark d="M68 32 V45 M96 32 V45 M136 32 V45" color={a.skyDeep} thick={7} /><Mark d="M96 84 L118 48" color={a.tomato} thick={12} /></Cut>
      <Foot a={a} x={66} flip={1} />
      <Foot a={a} x={134} flip={-1} />
    </>
  );
}

/** Where a foot goes: a sole and its toes. */
function Foot({ a, x, flip }: Draw & { x: number; flip: 1 | -1 }) {
  return (
    <Mark d={`M${x + 17 * flip} 116 C${x + 20 * flip} 134 ${x + 8 * flip} 140 ${x + 9 * flip} 152 C${x + 9 * flip} 166 ${x - 14 * flip} 166 ${x - 14 * flip} 152 C${x - 14 * flip} 138 ${x - 24 * flip} 128 ${x - 20 * flip} 116 C${x - 14 * flip} 104 ${x + 14 * flip} 104 ${x + 17 * flip} 116 Z ${round(x + 11 * flip, 97, 8, 9)} ${round(x - 5 * flip, 96, 6)} ${round(x - 18 * flip, 101, 5)}`} color={a.sun} />
  );
}

/** Twelve cut rays, long and short, never quite even. */
const BURST = snip([...Array(24)].map((_, i) => {
  const reach = i % 2 ? 62 : [96, 80, 93, 78, 97, 82, 94, 79, 96, 81, 92, 80][i / 2];
  const turn = ((i * 15 + (i % 3) * 2 + 4) * Math.PI) / 180;
  return [100 + reach * Math.cos(turn), 100 + reach * Math.sin(turn)] as const;
}), 5);
export function Sun({ a }: Draw) {
  return (
    <>
      <Cut d={BURST} fill={a.tomato} />
      <Cut d={round(100, 100, 57)} fill={a.sunDeep}><Mark d="M50 134 C28 92 54 46 98 48 C134 48 150 78 140 108 C130 138 84 156 50 134 Z" color={a.sun} /><Mark d="M66 94 Q69 75 86 68" color={a.cream} thick={10} /></Cut>
    </>
  );
}

export function Moon({ a }: Draw) {
  return (
    <>
      <Cut d={round(100, 100, 90)} fill={a.plum}><Mark d="M150 0 Q190 130 50 200 H200 V0 Z" color={a.plumDeep} /></Cut>
      <Cut d="M116 34 C66 38 36 82 52 124 C68 166 128 176 158 136 C112 142 78 92 116 34 Z" fill={a.sun}><Mark d="M56 100 Q70 160 160 136 L150 180 H40 V100 Z" color={a.sunDeep} /></Cut>
      <Cut d={snip([[140, 50], [146, 66], [162, 72], [146, 78], [140, 94], [134, 78], [118, 72], [134, 66]], 2)} fill={a.cream} />
    </>
  );
}

export function Shoes({ a }: Draw) {
  return (
    <>
      <At x={44} y={40} s={1.46} turn={-6}><Trainer main={a.tomatoDeep} deep={a.tomatoDeep} sole={a.plumDeep} trim={a.creamDeep} /></At>
      <At x={8} y={82} s={1.66}><Trainer main={a.tomato} deep={a.tomatoDeep} sole={a.plum} trim={a.cream} /></At>
    </>
  );
}

export function Lemon({ a }: Draw) {
  return (
    <>
      <Cord d="M120 46 Q124 30 116 16" color={a.woodDeep} thick={10} />
      <Cut d="M122 40 C132 10 164 6 188 20 C182 46 152 58 122 40 Z" fill={a.leaf}><Mark d="M122 40 Q160 30 190 18 L186 60 H120 Z" color={a.leafDeep} /></Cut>
      <Cut d="M28 150 C12 158 6 176 16 184 C28 192 40 182 50 176 C104 194 170 156 172 100 C174 60 142 36 106 42 C56 50 22 102 28 150 Z" fill={a.sunDeep}>
        <Mark d="M34 151 C28 106 62 56 108 48 C138 44 158 66 152 92 C144 134 98 162 44 164 C30 178 22 182 16 176 C12 170 20 160 34 151 Z" color={a.sun} />
        <Mark d="M62 108 Q72 82 96 72" color={a.cream} thick={11} />
      </Cut>
    </>
  );
}

export function Bottle({ a }: Draw) {
  return (
    <>
      <Cut d={block(78, 10, 44, 34, 9)} fill={a.tomato}><Mark d="M106 0 H130 V50 H106 Z" color={a.tomatoDeep} /></Cut>
      <Cut d="M80 38 H120 Q122 58 138 66 Q148 72 148 88 V172 Q146 190 128 190 H72 Q54 190 52 172 V88 Q52 72 62 66 Q78 58 80 38 Z" fill={a.sky}>
        <Mark d="M122 30 H160 V200 H118 Q132 120 122 30 Z" color={a.skyDeep} />
        <Mark d="M70 84 V116" color={a.cream} thick={10} />
        <Mark d="M40 136 Q100 148 160 132 V162 Q100 176 40 164 Z" color={a.sun} />
      </Cut>
    </>
  );
}

export function Towel({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[54, 60], [176, 50], [192, 74], [192, 142], [176, 160], [56, 172]], 18)} fill={a.plum}>
        <Mark d="M96 40 H116 V180 H96 Z M134 40 H154 V180 H134 Z" color={a.sun} />
        <Mark d="M40 144 L200 130 V190 H40 Z" color={a.shade} />
      </Cut>
      <Cut d={round(58, 116, 50, 56)} fill={a.plumDeep} />
      <Mark d="M58 116 Q70 106 70 122 Q62 142 44 130 Q30 108 54 90 Q86 84 88 118 Q86 152 56 154" color={a.sun} thick={9} />
    </>
  );
}

export function Note({ a }: Draw) {
  return (
    <>
      <At x={101} y={104} turn={5}><Cut d={snip([[-84, -86], [84, -88], [86, 86], [-83, 88]], 14)} fill={a.sky}><Mark d="M52 -100 H100 V100 H46 Z" color={a.skyDeep} /></Cut></At>
      <At x={98} y={106} turn={-4}>
        <Cut d={snip([[-68, -70], [68, -71], [69, 40], [37, 73], [-69, 72]], 8)} fill={a.cream}><Mark d="M-44 -22 H44 M-45 6 H42 M-45 34 H8" color={a.plum} thick={12} /></Cut>
        <Cut d={snip([[69, 40], [37, 73], [39, 42]], 4)} fill={a.sun} />
      </At>
      <Cut d={round(96, 32, 19)} fill={a.tomato}><Mark d="M100 10 Q112 36 86 54 H124 V10 Z" color={a.tomatoDeep} /><Mark d="M86 30 Q88 23 94 22" color={a.cream} thick={6} /></Cut>
    </>
  );
}
