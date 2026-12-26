// Pictures for where someone moves: at home, at a gym, or both.
import type { ArtPalette } from '../tokens';
import { At, Cord, Cut, Mark } from './pen';
import { block, round, snip } from './shapes';

type Draw = { a: ArtPalette };

export function House({ a }: Draw) {
  return (
    <>
      <Cut d={snip([[136, 20], [162, 18], [162, 90], [136, 90]], 5)} fill={a.plum}><Mark d="M130 14 H170 V32 H130 Z" color={a.plumDeep} /></Cut>
      <Cut d={snip([[32, 88], [168, 86], [164, 190], [36, 190]], 7)} fill={a.sky}><Mark d="M146 80 H180 V200 H140 Z" color={a.skyDeep} /></Cut>
      <Cut d={snip([[98, 10, 14], [194, 94, 12], [182, 108, 8], [18, 110, 8], [6, 96, 12]], 12)} fill={a.tomato}>
        <Mark d="M98 0 L210 100 V120 H150 Q140 60 98 10 Z" color={a.tomatoDeep} />
      </Cut>
      <Cut d={round(98, 70, 15)} fill={a.cream} />
      <Cut d={snip([[50, 124], [80, 123], [80, 154], [50, 155]], 5)} fill={a.cream}><Mark d="M65 118 V160 M44 139 H86" color={a.sun} thick={6} /></Cut>
      <Cut d="M96 191 V144 Q97 122 117 122 Q138 122 138 144 V191 Z" fill={a.sun}><Mark d="M126 116 H142 V196 H126 Z" color={a.sunDeep} /><Mark d={round(107, 160, 5)} color={a.tomatoDeep} /></Cut>
      <Cut d="M146 191 Q136 166 156 162 Q162 146 178 156 Q196 158 192 176 Q196 186 188 191 Z" fill={a.leaf}><Mark d="M172 140 H200 V196 H168 Q184 170 172 140 Z" color={a.leafDeep} /></Cut>
      <Cut d="M8 191 Q4 170 22 168 Q34 162 40 176 Q50 180 46 191 Z" fill={a.leaf} />
    </>
  );
}

/** The sign over a gym door. */
function Sign({ a, x, y, s }: Draw & { x: number; y: number; s: number }) {
  return (
    <At x={x} y={y} s={s}>
      <Cut d={block(-40, -7, 80, 14, 4)} fill={a.sunDeep} />
      <Cut d={block(-58, -20, 16, 40, 7)} fill={a.tomatoDeep} />
      <Cut d={block(42, -20, 16, 40, 7)} fill={a.tomatoDeep} />
      <Cut d={block(-46, -32, 20, 64, 9)} fill={a.tomato} />
      <Cut d={block(26, -32, 20, 64, 9)} fill={a.tomato} />
    </At>
  );
}

export function Gym({ a }: Draw) {
  return (
    <>
      <Cord d="M76 50 V84 M124 50 V84" color={a.plum} thick={10} />
      <Sign a={a} x={100} y={40} s={1.08} />
      <Cut d={snip([[14, 82], [186, 80], [184, 190], [16, 190]], 8)} fill={a.plum}><Mark d="M160 70 H200 V200 H156 Z" color={a.plumDeep} /></Cut>
      <Cut d={block(5, 76, 190, 20, 9)} fill={a.sun}><Mark d="M160 70 H200 V100 H156 Z" color={a.sunDeep} /></Cut>
      <Cut d={snip([[30, 112], [100, 110], [100, 166], [30, 167]], 8)} fill={a.cream}>
        <Mark d={round(48, 154, 13)} color={a.tomato} /><Mark d={round(76, 150, 17)} color={a.sky} /><Mark d={round(60, 134, 9)} color={a.leaf} />
      </Cut>
      <Cut d="M116 191 V136 Q117 114 139 114 Q162 114 162 136 V191 Z" fill={a.sky}><Mark d="M139 110 H170 V196 H139 Z" color={a.skyDeep} /><Mark d="M131 150 V164 M147 150 V164" color={a.cream} thick={6} /></Cut>
    </>
  );
}

export function HouseAndGym({ a }: Draw) {
  return (
    <>
      <Cord d="M126 40 V60 M160 40 V60" color={a.plum} thick={9} />
      <Sign a={a} x={143} y={32} s={0.8} />
      <Cut d={snip([[92, 66], [190, 64], [188, 190], [94, 190]], 8)} fill={a.plum}><Mark d="M172 60 H200 V200 H168 Z" color={a.plumDeep} /></Cut>
      <Cut d={block(84, 58, 112, 19, 8)} fill={a.sun}><Mark d="M174 50 H200 V90 H170 Z" color={a.sunDeep} /></Cut>
      <Cut d="M132 191 V126 Q133 106 151 106 Q170 106 170 126 V191 Z" fill={a.sky}><Mark d="M151 100 H180 V196 H151 Z" color={a.skyDeep} /></Cut>
      <Cut d={snip([[14, 122], [112, 120], [110, 190], [16, 190]], 6)} fill={a.leaf}><Mark d="M96 110 H120 V200 H92 Z" color={a.leafDeep} /></Cut>
      <Cut d={snip([[62, 62, 12], [128, 122, 9], [120, 133, 6], [6, 134, 6], [0, 123, 9]], 8)} fill={a.tomato}><Mark d="M62 50 L140 120 V140 H98 Q92 100 62 60 Z" color={a.tomatoDeep} /></Cut>
      <Cut d="M46 191 V162 Q47 146 62 146 Q78 146 78 162 V191 Z" fill={a.sun}><Mark d="M68 140 H82 V196 H68 Z" color={a.sunDeep} /></Cut>
      <Cut d={round(62, 106, 11)} fill={a.cream} />
    </>
  );
}
