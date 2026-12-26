// The drawing of the five people, as SVG fragments in person units (240 x 320). Every fragment is one layer of the
// rig in cast.tsx, or part of a portrait. Original vector work.
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { mouth, palettes, type Palette } from './cast.tokens';

export type PersonId = 'coral' | 'sky' | 'fern' | 'marigold' | 'plum';
/** An easy smile, a laugh, or a soft closed smile for a moment that needs care. */
export type Mood = 'smile' | 'joy' | 'kind';
type Part = { id: PersonId; uid: string };

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A brush mark: from a to b through a bend, pointed at both ends and `w` wide in the middle. */
function mark(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): string {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / len) * w;
  const ny = ((x1 - x0) / len) * w;
  return `M${x0} ${y0}Q${r1(cx + nx)} ${r1(cy + ny)} ${x1} ${y1}Q${r1(cx - nx)} ${r1(cy - ny)} ${x0} ${y0}Z`;
}
const marks = (all: readonly (readonly [number, number, number, number, number, number, number])[]) => all.map((m) => mark(...m)).join('');

/** Rows of small knit stitches, one path. */
function stitches(x0: number, x1: number, y0: number, y1: number, dx: number, dy: number, s: number): string {
  const parts: string[] = [];
  for (let row = 0, y = y0; y <= y1; row += 1, y += dy) {
    for (let x = x0 + (row % 2 ? dx / 2 : 0); x <= x1; x += dx) parts.push(`M${r1(x - s)} ${r1(y - s)}L${x} ${y}L${r1(x + s)} ${r1(y - s)}`);
  }
  return parts.join('');
}
/** Short ribs between two curves, each given as quadratic control points. */
function ribs(a: readonly number[], b: readonly number[], count: number): string {
  const at = (q: readonly number[], t: number, k: 0 | 1) => (1 - t) ** 2 * q[k] + 2 * t * (1 - t) * q[2 + k] + t * t * q[4 + k];
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.7) / (count + 0.4);
    return `M${r1(at(a, t, 0))} ${r1(at(a, t, 1))}L${r1(at(b, t, 0))} ${r1(at(b, t, 1))}`;
  }).join('');
}
/** Tight curls round an arc: small bumps from one angle to another. */
function curls(cx: number, cy: number, rx: number, ry: number, from: number, to: number, count: number): string {
  const at = (i: number) => {
    const a = ((from + ((to - from) * i) / count) * Math.PI) / 180;
    return `${r1(cx + rx * Math.cos(a))} ${r1(cy - ry * Math.sin(a))}`;
  };
  const size = r1((Math.abs(to - from) * Math.PI * (rx + ry)) / 360 / count / 1.7);
  return `M${at(0)}${Array.from({ length: count }, (_, i) => `A${size} ${size} 0 0 1 ${at(i + 1)}`).join('')}`;
}

const outline: Record<PersonId, string> = {
  coral: 'M120 164C104 165 95 170 82 177C64 184 48 194 43 214C38 244 41 290 38 420L202 420C199 290 202 244 197 214C192 194 176 184 158 177C145 170 136 165 120 164Z',
  sky: 'M120 162C102 163 94 168 78 175C56 182 36 190 30 212C26 244 34 290 32 420L208 420C206 290 214 244 210 212C204 190 184 182 162 175C146 168 138 163 120 162Z',
  fern: 'M120 166C106 167 98 172 86 179C68 187 56 196 50 216C46 246 50 290 47 420L193 420C190 290 194 246 190 216C184 196 172 187 154 179C142 172 134 167 120 166Z',
  marigold: 'M120 164C102 165 94 170 80 178C60 186 42 196 37 216C30 246 26 292 24 420L216 420C214 292 210 246 203 216C198 196 180 186 160 178C146 170 138 165 120 164Z',
  plum: 'M120 164C104 165 94 170 80 178C58 186 40 196 36 216C30 246 32 292 28 420L212 420C208 292 210 246 204 216C200 196 182 186 160 178C146 170 136 165 120 164Z',
};

/** Hair that hangs behind the neck. Only the bob needs it. */
export function HairBack({ id }: Part) {
  const p: Palette = palettes[id];
  if (id !== 'coral') return null;
  return (
    <G>
      <Path d="M118 26C84 24 60 48 58 86C57 110 52 128 55 146C57 160 72 168 90 163L148 163C166 168 184 160 185 146C187 128 182 110 181 86C178 48 152 26 118 26Z" fill={p.hairShade} />
      <Path d="M96 126L144 126L150 166L90 166Z" fill={p.topDeep} opacity={0.28} />
    </G>
  );
}

function Cloth({ uid, p, y0, y1 }: { uid: string; p: Palette; y0: number; y1: number }) {
  return (
    <LinearGradient id={`${uid}b`} x1="0" y1={y0} x2="0" y2={y1} gradientUnits="userSpaceOnUse">
      <Stop offset="0" stopColor={p.topLight} />
      <Stop offset="0.45" stopColor={p.top} />
      <Stop offset="1" stopColor={p.topShade} />
    </LinearGradient>
  );
}

export function Body({ id, uid }: Part) {
  const p: Palette = palettes[id];
  const shape = outline[id];
  return (
    <G>
      <Defs>
        <Cloth uid={uid} p={p} y0={164} y1={360} />
        <ClipPath id={`${uid}c`}><Path d={shape} /></ClipPath>
      </Defs>
      {id === 'fern' && (
        <>
          <Path d="M76 188C64 160 82 140 120 140C158 140 176 160 164 188C150 200 90 200 76 188Z" fill={p.topShade} />
          <Path d="M88 184C80 162 96 149 120 149C144 149 160 162 152 184Z" fill={p.topDeep} />
          <Path d={marks([[74, 180, 66, 158, 86, 148, 3], [166, 180, 174, 158, 154, 148, 3]])} fill={p.topLight} opacity={0.6} />
        </>
      )}
      {id !== 'plum' && (
        <>
          <Path d="M99 130C100 150 98 162 88 172C96 192 144 192 152 172C142 162 140 150 141 130Z" fill={p.skin} />
          <Path d="M99 132C99 146 99 152 97 158C112 168 130 166 142 154C140 148 141 140 141 132Z" fill={p.skinShade} opacity={0.75} />
        </>
      )}
      <Path d={shape} fill={`url(#${uid}b)`} />
      <G clipPath={`url(#${uid}c)`}>
        {id === 'coral' && <Path d={stitches(32, 210, 200, 412, 13, 11, 3.4)} {...line} stroke={p.topShade} strokeWidth={1.9} opacity={0.62} />}
        {id === 'fern' && (
          <>
            <Path d="M80 420C82 320 90 290 98 276L142 276C150 290 158 320 160 420Z" fill={p.topShade} opacity={0.55} />
            <Path d="M98 276C90 290 84 312 82 340M142 276C150 290 156 312 158 340" {...line} stroke={p.topLight} strokeWidth={2} strokeDasharray="4 4" opacity={0.7} />
          </>
        )}
        <Path d={marks([[70, 244, 78, 280, 72, 330, 5], [172, 244, 164, 280, 170, 330, 5]])} fill={p.topShade} opacity={0.6} />
      </G>
      <Neckline id={id} p={p} />
    </G>
  );
}

function Neckline({ id, p }: { id: PersonId; p: Palette }) {
  if (id === 'coral') {
    return (
      <G>
        <Path d="M82 172C84 160 92 154 98 157C108 170 132 170 142 157C148 154 156 160 158 172C154 198 86 198 82 172Z" fill={p.topLight} />
        <Path d="M98 157C108 170 132 170 142 157C146 156 148 157 150 159C142 180 98 180 90 159C92 157 95 156 98 157Z" fill={p.topShade} />
        <Path d={ribs([93, 166, 120, 188, 147, 166], [86, 178, 120, 204, 154, 178], 12)} {...line} stroke={p.topShade} strokeWidth={2.2} opacity={0.85} />
        <Path d="M83 180C92 200 148 200 157 180C156 206 84 206 83 180Z" fill={p.topShade} opacity={0.45} />
      </G>
    );
  }
  if (id === 'sky') {
    return (
      <G>
        <Path d="M94 162C102 176 138 176 146 162L150 196L144 420L98 420L90 196Z" fill={p.under} />
        <Path d="M96 166C106 181 134 181 144 166L145 171C134 187 106 187 95 171Z" fill={p.underShade} />
        <Path d="M112 200C104 240 102 300 98 420L84 420C88 300 90 250 98 206Z" fill={p.topShade} />
        <Path d="M128 200C137 240 139 300 143 420L157 420C153 300 151 250 142 206Z" fill={p.topShade} />
        <Path d="M96 160C84 163 75 172 73 182C78 197 87 208 95 217C101 206 107 199 115 192C105 183 98 173 96 160Z" fill={p.topLight} />
        <Path d="M144 160C156 163 165 172 167 182C162 197 153 208 145 217C139 206 133 199 125 192C135 183 142 173 144 160Z" fill={p.topLight} />
        <Path d="M78 184C82 194 88 202 94 209M162 184C158 194 152 202 146 209" {...line} stroke={p.top} strokeWidth={1.8} strokeDasharray="4 3.5" />
        <Path d="M95 217C101 206 107 199 115 192L118 198C110 205 104 212 99 222ZM145 217C139 206 133 199 125 192L122 198C130 205 136 212 141 222Z" fill={p.topDeep} opacity={0.5} />
        <Path d="M158 238L186 236C187 250 186 262 183 266C176 272 167 272 161 268C158 260 158 248 158 238Z" fill={p.topShade} opacity={0.6} />
        <Path d="M157 238L187 235.5L187 243L157 245Z" fill={p.topLight} opacity={0.6} />
        <Circle cx={92} cy={236} r={2.6} fill={p.under} /><Circle cx={90} cy={268} r={2.6} fill={p.under} />
      </G>
    );
  }
  if (id === 'fern') {
    return (
      <G>
        <Path d="M82 174C76 184 80 196 92 202C106 207 115 210 121 220C126 210 136 207 149 202C161 195 164 184 158 174C148 190 132 199 120 200C108 199 92 190 82 174Z" fill={p.topLight} />
        <Path d="M121 220C126 210 136 207 149 202L148 206C138 211 130 214 121 228C113 214 104 211 93 206L92 202C106 207 115 210 121 220Z" fill={p.topDeep} opacity={0.5} />
        <Path d="M106 208C103 224 107 240 103 256M135 208C138 222 134 236 138 246" {...line} stroke={p.under} strokeWidth={4} />
        <Path d="M103 256L102 266M138 246L139 256" {...line} stroke={p.underShade} strokeWidth={5.6} />
      </G>
    );
  }
  if (id === 'marigold') {
    return (
      <G>
        <Path d="M94 160C104 164 136 164 146 160L162 180C156 222 138 264 121 296C104 262 86 220 78 180Z" fill={p.under} />
        <Path d="M121 200C122 226 120 256 121 288" {...line} stroke={p.underShade} strokeWidth={2.2} />
        <Path d="M95 160C86 164 82 172 82 181C89 192 97 200 105 205C109 196 114 190 120 184C108 180 99 172 95 160Z" fill="#FFFFFF" />
        <Path d="M145 160C154 164 158 172 158 181C151 192 143 200 135 205C131 196 126 190 120 184C132 180 141 172 145 160Z" fill="#FFFFFF" />
        <Path d="M82 181C89 192 97 200 105 205C109 196 114 190 120 184C126 190 131 196 135 205C143 200 151 192 158 181" {...line} stroke={p.underShade} strokeWidth={2} />
        <Path d="M120 194C112 184 102 183 97 187C95 195 96 204 99 210C106 210 114 205 120 199C126 205 134 210 141 210C144 204 145 195 143 187C138 183 128 184 120 194Z" fill="#467C9B" />
        <Path d="M114 191C116 188 124 188 126 191C128 195 128 199 126 202C123 204 117 204 114 202C112 199 112 195 114 191Z" fill="#6B9DB8" />
        <Path d={marks([[112, 198, 106, 197, 101, 193, 1.6], [112, 200, 107, 203, 103, 206, 1.4], [128, 198, 134, 197, 139, 193, 1.6], [128, 200, 133, 203, 137, 206, 1.4]])} fill="#294F67" />
        <Path d="M78 178C84 224 102 264 114 298C116 330 115 370 115 420L100 420C100 340 74 244 66 186Z" fill={p.topLight} />
        <Path d="M162 178C156 224 138 264 126 298C124 330 125 370 125 420L140 420C140 340 166 244 174 186Z" fill={p.topLight} />
        <Path d={ribs([72, 200, 90, 250, 104, 330], [82, 200, 100, 250, 115, 330], 15)} {...line} stroke={p.topShade} strokeWidth={1.9} opacity={0.7} />
        <Path d={ribs([168, 200, 150, 250, 136, 330], [158, 200, 140, 250, 125, 330], 15)} {...line} stroke={p.topShade} strokeWidth={1.9} opacity={0.7} />
        <Circle cx={132} cy={300} r={5} fill={p.topDeep} /><Circle cx={131} cy={299} r={1.4} fill={p.topLight} />
      </G>
    );
  }
  return (
    <G>
      <Path d="M80 166C68 174 56 186 60 202C80 226 118 242 154 243C176 240 190 224 184 205C178 188 168 176 160 166C142 184 98 184 80 166Z" fill={p.hair} />
      <Path d="M60 202C80 226 118 242 154 243C176 240 190 224 184 205C176 219 160 225 144 224C114 222 82 214 60 202Z" fill={p.hairShade} />
      <Path d={marks([[72, 182, 104, 214, 158, 214, 3], [84, 178, 112, 200, 166, 192, 2.6], [70, 202, 100, 224, 146, 230, 2.2]])} fill={p.hairLight} opacity={0.85} />
      <Path d="M70 212L74 217M82 219L87 224M95 225L100 230M109 230L114 235M124 234L129 238.5M139 236L144 240M154 236L158 240M168 231L171 236M178 222L182 226" {...line} stroke="#F6B638" strokeWidth={2.6} />
    </G>
  );
}

const skull: Record<PersonId, string> = {
  coral: 'M77 90C77 60 96 44 120 44C144 44 163 60 163 90C163 100 166 110 162 121C156 139 139 151 120 151C101 151 84 139 78 121C74 110 77 100 77 90Z',
  sky: 'M78 84C78 56 95 42 120 42C145 42 162 56 162 84C162 100 163 112 159 124C154 143 138 156 120 156C102 156 86 143 81 124C77 112 78 100 78 84Z',
  fern: 'M78 90C78 60 96 46 120 46C144 46 162 60 162 90C162 104 162 113 155 124C147 141 134 151 120 151C106 151 93 141 85 124C78 113 78 104 78 90Z',
  marigold: 'M74 86C74 52 93 33 120 33C147 33 166 52 166 86C166 100 168 110 164 121C158 140 140 153 120 153C100 153 82 140 76 121C72 110 74 100 74 86Z',
  plum: 'M81 95C81 66 97 52 120 52C143 52 159 66 159 95C159 104 162 112 158 122C152 140 136 150 120 150C104 150 88 140 82 122C78 112 81 104 81 95Z',
};

function Ears({ p, x, y, size = 1 }: { p: Palette; x: number; y: number; size?: number }) {
  return (
    <G>
      {[1, -1].map((side) => (
        <G key={side} transform={`translate(${side > 0 ? x : 240 - x} ${y}) scale(${side * size} ${size})`}>
          <Path d="M8 -13C-2 -18 -11 -11 -9 0C-8 9 -1 15 8 11Z" fill={p.skin} />
          <Path d={mark(4, -8, -8, -7, 1, 7, 2.2)} fill={p.skinShade} />
        </G>
      ))}
    </G>
  );
}

function Skull({ id, uid, p }: Part & { p: Palette }) {
  return (
    <>
      <Defs>
        <LinearGradient id={`${uid}s`} x1="0" y1="0" x2="0.2" y2="1.5">
          <Stop offset="0" stopColor={p.skinLight} />
          <Stop offset="0.42" stopColor={p.skin} />
          <Stop offset="1" stopColor={p.skinShade} />
        </LinearGradient>
      </Defs>
      <Path d={skull[id]} fill={`url(#${uid}s)`} />
    </>
  );
}

/** Skull, ears and hair. */
export function Head({ id, uid }: Part) {
  const p: Palette = palettes[id];
  const skin = <Skull id={id} uid={uid} p={p} />;
  if (id === 'coral') {
    return (
      <G>
        {skin}
        <Path d="M99 40C92 58 82 76 79 98C82 84 96 74 104 62C118 76 146 80 158 100C156 74 146 48 120 44C112 42 104 40 99 40Z" fill={p.skinShade} opacity={0.5} />
        <Path d="M104 28C80 26 62 44 58 74C55 98 58 112 53 134C49 150 58 164 78 163C88 161 91 154 86 147C76 132 75 110 82 92C88 76 100 60 104 28Z" fill={p.hair} />
        <Path d="M96 32C116 12 160 20 177 54C189 80 182 106 188 132C192 150 180 166 160 163C152 160 151 154 157 147C166 130 167 108 158 92C146 76 112 70 96 32Z" fill={p.hair} />
        <Path d="M99 31C120 20 152 28 167 56C177 80 174 104 181 128C170 112 170 92 160 76C146 60 112 58 99 31Z" fill={p.hairLight} />
        <Path d="M92 36C76 44 67 58 65 78C63 92 65 102 62 116C69 104 70 92 74 80C78 64 88 54 92 36Z" fill={p.hairLight} opacity={0.9} />
        <Path d={marks([
          [98, 34, 128, 62, 156, 78, 2.4], [150, 58, 174, 92, 170, 140, 2.6], [164, 70, 184, 104, 178, 150, 2], [86, 62, 66, 98, 70, 142, 2.6],
          [76, 60, 58, 100, 61, 146, 1.8], [72, 132, 68, 150, 78, 158, 2], [170, 132, 174, 150, 164, 158, 2],
        ])} fill={p.hairShade} />
      </G>
    );
  }
  if (id === 'sky') {
    return (
      <G>
        <Ears p={p} x={77} y={101} />
        {skin}
        <Path d="M78 88C78 104 78 116 82 128C88 148 102 161 120 161C138 161 152 148 158 128C162 116 162 104 162 88C160 104 157 116 149 121C144 123 140 118 132 117C127 116 123 118 120 120C117 118 113 116 108 117C100 118 96 123 91 121C83 116 80 104 78 88Z" fill={p.hair} />
        <Path d={`${curls(120, 78, 47, 46, 196, -16, 15)}C163 88 161 80 157 72C148 62 134 59 120 60C106 59 92 62 83 72C79 80 77 88 75 92Z`} fill={p.hair} />
        <Path d={curls(120, 78, 36, 35, 150, 30, 9)} {...line} stroke={p.hairLight} strokeWidth={2.4} opacity={0.9} />
        <Path d={curls(120, 73, 22, 17, 140, 40, 5)} {...line} stroke={p.hairLight} strokeWidth={2.2} opacity={0.6} />
        <Path d="M96 146C102 153 111 156 119 156M141 146C137 151 132 154 127 155" {...line} stroke={p.hairLight} strokeWidth={2.4} strokeDasharray="0.1 6" />
      </G>
    );
  }
  if (id === 'fern') {
    return (
      <G>
        <Path d="M124 46C102 46 92 30 100 16C108 3 130 0 144 8C160 17 160 36 148 44C142 48 134 47 124 46Z" fill={p.hair} />
        <Path d="M101 24C108 8 132 2 148 14C140 8 124 8 114 16C108 20 104 28 104 34C101 32 100 28 101 24Z" fill={p.hairLight} />
        <Path d={marks([[104, 30, 124, 10, 152, 22, 2.6], [112, 38, 130, 20, 154, 32, 2.4], [122, 44, 136, 32, 152, 38, 2]])} fill={p.hairShade} />
        <Path d={marks([[104, 14, 94, 8, 88, 10, 2], [146, 10, 156, 2, 163, 5, 2], [150, 40, 162, 44, 168, 40, 2]])} fill={p.hair} />
        <Ears p={p} x={77} y={103} size={0.92} />
        {skin}
        <Path d="M84 88C92 86 110 78 117 62C128 78 148 82 157 90C156 84 150 78 144 74C132 66 116 60 104 66C94 72 86 80 84 88Z" fill={p.skinShade} opacity={0.6} />
        <Path d="M76 98C68 62 88 37 120 36C152 37 172 62 164 98C162 91 160 86 156 82C142 80 126 70 118 54C110 70 96 80 84 84C80 88 78 92 76 98Z" fill={p.hair} />
        <Path d="M118 54C108 48 92 50 82 66C88 50 102 41 118 40C136 40 152 50 158 68C148 52 130 46 118 54Z" fill={p.hairLight} />
        <Path d={marks([[117, 56, 102, 70, 84, 76, 2.4], [119, 56, 136, 72, 157, 76, 2.4], [112, 48, 92, 54, 80, 72, 1.8], [126, 48, 148, 54, 160, 72, 1.8]])} fill={p.hairShade} />
        <Path d={marks([[77, 92, 66, 112, 71, 134, 3.4], [163, 92, 174, 110, 168, 132, 3.4], [80, 96, 74, 108, 78, 120, 2]])} fill={p.hair} />
      </G>
    );
  }
  if (id === 'marigold') {
    return (
      <G>
        <Path d="M82 70C66 66 54 84 57 104C53 116 62 132 80 130ZM158 70C174 66 186 84 183 104C187 116 178 132 160 130Z" fill={p.hair} />
        <Path d={marks([[66, 82, 56, 98, 63, 116, 2.4], [72, 118, 66, 124, 74, 128, 2], [174, 82, 184, 98, 177, 116, 2.4], [168, 118, 174, 124, 166, 128, 2]])} fill={p.hairShade} />
        <Ears p={p} x={74} y={104} size={1.12} />
        {skin}
        <Path d="M76 70C70 80 71 92 77 102C84 94 86 82 83 70ZM164 70C170 80 169 92 163 102C156 94 154 82 157 70Z" fill={p.hair} />
        <Path d="M92 54C98 44 108 39 118 39C108 44 101 51 98 60C94 62 90 60 92 54Z" fill="#FFFFFF" opacity={0.42} />
        <Path d={marks([[102, 65, 120, 60, 138, 65, 1.2], [98, 73, 120, 67, 142, 73, 1.3]])} fill={p.skinShade} />
      </G>
    );
  }
  return (
    <G>
      <Path d="M120 24C82 24 62 50 62 90C62 114 70 130 80 144C83 152 82 162 79 170C92 188 148 188 161 170C158 162 157 152 160 144C170 130 178 114 178 90C178 50 158 24 120 24Z" fill={p.hair} />
      <Path d="M80 144C92 160 108 166 124 165C142 164 154 154 160 144C157 152 158 162 161 170C148 188 92 188 79 170C82 162 83 152 80 144Z" fill={p.hairShade} />
      <Path d="M120 24C94 24 76 38 68 60C88 44 112 42 130 46C150 52 164 66 172 88C174 96 173 104 171 112C180 96 180 72 170 52C160 32 142 24 120 24Z" fill={p.hairLight} />
      {skin}
      <Path d="M80 100C78 62 97 48 120 48C143 48 162 62 160 100C157 78 145 63 120 63C95 63 83 78 80 100Z" fill={p.hairShade} />
      <Path d={marks([[74, 74, 92, 50, 130, 48, 2.2], [68, 92, 72, 72, 88, 58, 1.8], [172, 110, 172, 128, 158, 146, 2.4], [67, 106, 72, 128, 84, 144, 2.4]])} fill={p.hairShade} opacity={0.75} />
      <Path d={marks([[80, 156, 108, 178, 160, 154, 3], [81, 168, 112, 186, 159, 166, 3]])} fill={p.hairLight} opacity={0.8} />
    </G>
  );
}

const features: Record<PersonId, { eye: number; dx: number; brow: number; mouthY: number; browW: number }> = {
  coral: { eye: 101, dx: 18.5, brow: 86, mouthY: 129, browW: 2.4 },
  sky: { eye: 96, dx: 19.5, brow: 80, mouthY: 130, browW: 3.4 },
  fern: { eye: 102, dx: 18.5, brow: 88, mouthY: 128, browW: 2 },
  marigold: { eye: 100, dx: 20, brow: 80, mouthY: 135, browW: 4 },
  plum: { eye: 103, dx: 18.5, brow: 88, mouthY: 130, browW: 2.6 },
};

/** Noses are small soft shapes, a tone warmer than the face: middle, size, and the curve underneath. */
const noses: Record<PersonId, { y: number; w: number; h: number; base: string }> = {
  coral: { y: 112, w: 7.5, h: 6.5, base: 'M113.5 115.5C116 119.5 124 119.5 126.5 115.5' },
  sky: { y: 107.5, w: 10.5, h: 7, base: 'M109.5 110.5C111.5 115.5 117 113.5 120 115C123 113.5 128.5 115.5 130.5 110.5' },
  fern: { y: 113, w: 5.6, h: 5, base: 'M115.5 115.5C117.5 118.5 122.5 118.5 124.5 115.5' },
  marigold: { y: 114, w: 11, h: 9, base: 'M109.5 118C112 124 128 124 130.5 118' },
  plum: { y: 113, w: 8.6, h: 6.4, base: 'M112 115.5C114 119.5 118 118 120 119C122 118 126 119.5 128 115.5' },
};

/** Brows, nose, cheeks and mouth: this layer travels a little to show where someone looks. */
export function Face({ id, uid, mood }: Part & { mood: Mood }) {
  const p: Palette = palettes[id];
  const f = features[id];
  const y = f.mouthY;
  const lift = mood === 'joy' ? -3 : 0;
  const dark = id === 'sky';
  const nose = noses[id];
  const laugh = `M102 ${y - 5}Q120 ${y + 2} 138 ${y - 5}Q137 ${y + 15} 120 ${y + 15}Q103 ${y + 15} 102 ${y - 5}Z`;
  const brow = (side: 1 | -1) => {
    const x = 120 + side * f.dx;
    // Inner ends lift for a kind, listening look.
    if (mood === 'kind') return mark(x - side * 9.5, f.brow - 2.5, x + side * 1, f.brow - 4, x + side * 10.5, f.brow + 3.5, f.browW);
    return mark(x - side * 9.5, f.brow + 1.5 + lift, x, f.brow - 6 + lift, x + side * 10.5, f.brow + 2.5 + lift, f.browW);
  };
  return (
    <G>
      <Defs>
        <RadialGradient id={`${uid}k`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={p.blush} stopOpacity={dark ? 0.5 : 0.55} />
          <Stop offset="0.6" stopColor={p.blush} stopOpacity={dark ? 0.28 : 0.32} />
          <Stop offset="1" stopColor={p.blush} stopOpacity={0} />
        </RadialGradient>
        <ClipPath id={`${uid}m`}><Path d={laugh} /></ClipPath>
      </Defs>
      {[-1, 1].map((side) => (
        <Ellipse key={side} cx={120 + side * (f.dx + 9)} cy={f.eye + (dark ? 13 : 15)} rx={dark ? 12 : 14} ry={dark ? 9 : 11.5} fill={`url(#${uid}k)`} />
      ))}
      {id === 'fern' && (
        <Path d="M92 111h.1M99 115h.1M95 120h.1M103 109h.1M148 111h.1M141 115h.1M145 120h.1M137 109h.1M112 107h.1M128 107h.1M107 117h.1M133 117h.1M88 116h.1M152 116h.1" {...line} stroke="#D38A58" strokeWidth={2.7} opacity={0.75} />
      )}
      <Path d={`${brow(-1)}${brow(1)}`} fill={id === 'plum' ? '#4A2A1C' : id === 'coral' ? '#A39C8C' : id === 'fern' ? p.hairShade : p.hair} />
      <Ellipse cx={120} cy={nose.y} rx={nose.w} ry={nose.h} fill={p.blush} opacity={dark ? 0.26 : 0.3} />
      <Path d={nose.base} {...line} stroke={dark ? '#4A2A1C' : p.skinShade} strokeWidth={2.4} />
      <Ellipse cx={120.5} cy={nose.y - nose.h * 0.35} rx={nose.w * 0.36} ry={nose.h * 0.26} fill={p.skinLight} opacity={0.85} />
      {(id === 'coral' || id === 'marigold') && (
        <Path
          d={marks([
            [120 - f.dx - 14, f.eye - 1, 120 - f.dx - 18, f.eye - 2, 120 - f.dx - 21, f.eye - 5, 0.9], [120 - f.dx - 14, f.eye + 3, 120 - f.dx - 18, f.eye + 4, 120 - f.dx - 21, f.eye + 4, 0.9],
            [120 + f.dx + 14, f.eye - 1, 120 + f.dx + 18, f.eye - 2, 120 + f.dx + 21, f.eye - 5, 0.9], [120 + f.dx + 14, f.eye + 3, 120 + f.dx + 18, f.eye + 4, 120 + f.dx + 21, f.eye + 4, 0.9],
          ])}
          fill={p.skinShade}
        />
      )}
      {mood === 'joy' ? (
        <G>
          <Path d={laugh} fill={mouth.dark} />
          <G clipPath={`url(#${uid}m)`}>
            <Path d={`M100 ${y - 9}H140V${y + 1}Q120 ${y + 7} 100 ${y + 1}Z`} fill={mouth.teeth} />
            <Ellipse cx={120} cy={y + 16} rx={11} ry={6.5} fill={mouth.tongue} />
          </G>
        </G>
      ) : mood === 'kind' && id !== 'marigold' ? (
        <Path d={`M109 ${y - 1}Q120 ${y + 6} 131 ${y - 1}`} {...line} stroke={dark ? p.blush : p.lip} strokeWidth={3} />
      ) : id === 'marigold' ? (
        <Path d={`M108 ${y}Q120 ${y + 9} 132 ${y}Q120 ${y + 5} 108 ${y}Z`} {...line} fill={p.lip} stroke={p.lip} strokeWidth={2.4} />
      ) : id === 'fern' ? (
        <Path d={`M106 ${y - 3}Q119 ${y + 9} 135 ${y - 5}`} {...line} stroke={p.lip} strokeWidth={3} />
      ) : (
        <G>
          <Path d={`M104 ${y - 4}Q120 ${y + 2} 136 ${y - 4}Q133 ${y + 9} 120 ${y + 9}Q107 ${y + 9} 104 ${y - 4}Z`} fill={mouth.teeth} />
          <Path d={`M103 ${y - 5}Q120 ${y + 2} 137 ${y - 5}M104 ${y - 4}Q107 ${y + 9} 120 ${y + 9}Q133 ${y + 9} 136 ${y - 4}`} {...line} stroke={p.lip} strokeWidth={2.5} />
        </G>
      )}
      {(id === 'coral' || id === 'plum' || id === 'fern') && (
        <Path d={marks([[101, y - 9, 96, y - 4, 99, y + 2, 1], [139, y - 9, 144, y - 4, 141, y + 2, 1]])} fill={p.skinShade} />
      )}
      {id === 'marigold' && (
        <G>
          <Path d="M120 124C111 115 95 118 83 134C86 134 89 133 91 132C91 134 90 136 89 137C101 140 113 138 120 130C127 138 139 140 151 137C150 136 149 134 149 132C151 133 154 134 157 134C145 118 129 115 120 124Z" fill={p.hair} />
          <Path d={marks([[115, 126, 103, 124, 94, 131, 1.6], [115, 130, 106, 131, 100, 135, 1.3], [125, 126, 137, 124, 146, 131, 1.6], [125, 130, 134, 131, 140, 135, 1.3]])} fill={p.hairShade} />
          <Circle cx={100} cy={101} r={15} fill="#FFFFFF" opacity={0.26} /><Circle cx={140} cy={101} r={15} fill="#FFFFFF" opacity={0.26} />
          <Path d="M85 101a15 15 0 1 0 30 0a15 15 0 1 0 -30 0M125 101a15 15 0 1 0 30 0a15 15 0 1 0 -30 0M115 98Q120 94.5 125 98M85.5 98L76 95M154.5 98L164 95" {...line} stroke="#7F3D24" strokeWidth={3} />
        </G>
      )}
    </G>
  );
}

export function Eyes({ id, mood }: { id: PersonId; mood: Mood }) {
  const p: Palette = palettes[id];
  const f = features[id];
  const lashes = id === 'plum' || id === 'fern';
  return (
    <G>
      {[-1, 1].map((side) => {
        const x = 120 + side * f.dx;
        if (mood === 'joy') return <Path key={side} d={`M${x - 7.5} ${f.eye + 3}Q${x} ${f.eye - 8} ${x + 7.5} ${f.eye + 3}`} {...line} stroke={p.ink} strokeWidth={3.4} />;
        return (
          <G key={side}>
            <Ellipse cx={x} cy={f.eye} rx={4.9} ry={6.2} fill={p.ink} />
            {lashes && <Path d={`M${x + side * 3.6} ${f.eye - 3.6}Q${x + side * 5.4} ${f.eye - 3.8} ${x + side * 7.2} ${f.eye - 5.6}`} {...line} stroke={p.ink} strokeWidth={1.9} />}
            <Circle cx={x + 1.6} cy={f.eye - 2.3} r={1.7} fill="#FFFFFF" />
          </G>
        );
      })}
    </G>
  );
}
export const eyeLine = (id: PersonId) => features[id].eye;

/** Upper sleeve, hanging from a shoulder at 0,0. */
export function UpperArm({ id, uid }: Part) {
  const p: Palette = palettes[id];
  return (
    <G>
      <Defs><Cloth uid={uid} p={p} y0={-46} y1={150} /></Defs>
      <Path d="M-20 0C-20 -14 -11 -21 0 -21C12 -21 20 -13 20 0C20 24 18 48 18 72C18 84 10 90 0 90C-11 90 -18 84 -18 72C-19 48 -20 24 -20 0Z" fill={`url(#${uid}b)`} />
      {id === 'coral' && <Path d={stitches(-13, 16, 2, 80, 13, 11, 3.2)} {...line} stroke={p.topShade} strokeWidth={1.8} opacity={0.6} />}
      <Path d={marks([[17, -4, 12, 34, 16, 78, 3.4]])} fill={p.topShade} opacity={0.75} />
      <Path d={marks([[-15, 62, -4, 68, 6, 64, 1.8], [-16, 72, -6, 76, 2, 74, 1.6]])} fill={p.topShade} opacity={0.7} />
    </G>
  );
}

/** Forearm and open hand, hanging from an elbow at 0,0. The band sits at the wrist. */
export function ForeArm({ id, uid, band, clasp }: Part & { band: boolean; clasp?: PersonId }) {
  const p: Palette = palettes[id];
  return (
    <G>
      <Defs><Cloth uid={uid} p={p} y0={-118} y1={78} /></Defs>
      <Path d="M-9 56C-9 68 -10 76 -10 84L10 84C10 76 9 68 9 56Z" fill={p.skinShade} />
      {clasp ? <Clasp p={p} other={palettes[clasp]} /> : <Hand p={p} />}
      <Path d="M-18 0C-18 -12 -10 -18 0 -18C10 -18 18 -12 18 0C18 20 16 42 14 58C6 62 -6 62 -14 58C-16 42 -18 20 -18 0Z" fill={`url(#${uid}b)`} />
      <Cuff id={id} p={p} />
      {band && <Band p={p} />}
    </G>
  );
}

function Cuff({ id, p }: { id: PersonId; p: Palette }) {
  if (id === 'coral') {
    return (
      <G>
        <Path d={stitches(-8, 12, 6, 46, 13, 11, 3)} {...line} stroke={p.topShade} strokeWidth={1.7} opacity={0.6} />
        <Path d="M-15 51C-6 55 6 55 15 51L13 64C5 68 -5 68 -13 64Z" fill={p.topLight} />
        <Path d="M-9 55L-8 64M-3 57L-3 66M3 57L3 66M9 55L8 64" {...line} stroke={p.topShade} strokeWidth={1.9} />
      </G>
    );
  }
  if (id === 'sky') return <Path d="M-17 46C-6 51 6 51 17 46L15 62C5 67 -5 67 -15 62Z" fill={p.topLight} />;
  if (id === 'plum') return <Path d="M-17 50C-6 56 6 56 17 50L19 62C8 69 -8 69 -19 62Z" fill={p.topLight} />;
  return (
    <G>
      <Path d="M-15 51C-6 55 6 55 15 51L12 64C5 68 -5 68 -12 64Z" fill={p.topLight} />
      <Path d="M-8 56L-7 64M0 57L0 66M8 56L7 64" {...line} stroke={p.topShade} strokeWidth={1.8} opacity={0.8} />
    </G>
  );
}

function Hand({ p }: { p: Palette }) {
  return (
    <G>
      <Path d="M-5 100C-10 96 -15 93 -19 86" {...line} stroke={p.skin} strokeWidth={9} />
      <Path d="M-10 82C-15 90 -14 104 -11 109C-4 113 6 113 12 108C15 101 13 90 10 82C5 79 -5 79 -10 82Z" fill={p.skin} />
      <Path d="M-8 104L-11.5 121M-2.2 106L-3.2 127M4 106L5.5 126M9.5 103L13.5 118" {...line} stroke={p.skin} strokeWidth={7.4} />
      <Path d={marks([[-5, 107, -6.4, 112, -6.8, 118, 0.9], [0.8, 108, 1, 114, 1, 120, 0.9], [7, 107, 8.4, 112, 9, 117, 0.9], [-7, 95, 0, 100, 8, 94, 1], [-9, 98, -8, 90, -3, 86, 1]])} fill={p.skinShade} />
    </G>
  );
}

/** Two hands held: this person's hand with the other's fingers folded over it. */
function Clasp({ p, other }: { p: Palette; other: Palette }) {
  return (
    <G>
      <Path d="M-10 80C-16 90 -16 106 -9 114C-1 121 11 120 16 112C19 102 16 90 10 80C5 77 -5 77 -10 80Z" fill={p.skin} />
      <Path d="M-9 110C-4 118 6 119 13 113" {...line} stroke={p.skin} strokeWidth={9} />
      <Path d="M21 91L1 88M22 99L-1 97M21 107L0 106M18 114L3 114" {...line} stroke={other.skin} strokeWidth={8} />
      <Path d={marks([[19, 95, 10, 93, 1, 92.5, 0.9], [19, 103, 10, 102, 1, 101.5, 0.9], [18, 111, 10, 110, 2, 110, 0.9]])} fill={other.skinShade} />
      <Path d="M-11 92C-13 100 -11 106 -6 110" {...line} stroke={p.skinShade} strokeWidth={1.8} />
    </G>
  );
}

/** The woven friendship band. */
function Band({ p }: { p: Palette }) {
  return (
    <G>
      <Path d="M-11 69C-4 72 4 72 11 69L11 79C4 82 -4 82 -11 79Z" fill={p.band[0]} />
      <Path d="M-8.5 71L-5 79.5M-1.5 72L2 80.5M5.5 71L9 79" {...line} stroke={p.band[1]} strokeWidth={2.8} />
      <Path d="M-5 72L-1.5 80M2 72L5.5 79.5" {...line} stroke={p.band[2]} strokeWidth={2} />
    </G>
  );
}

/** Both forearms folded along the page's edge, one hand resting on the other sleeve. */
export function FoldedArms({ id, uid }: Part) {
  const p: Palette = palettes[id];
  const knit = id === 'coral';
  return (
    <G>
      <Defs><Cloth uid={uid} p={p} y0={214} y1={318} /></Defs>
      <Path d="M62 222C42 226 22 250 16 280C13 297 24 307 42 307L178 307C190 300 188 278 176 272L104 268C90 266 84 258 86 246C86 230 76 220 62 222Z" fill={`url(#${uid}b)`} />
      {knit && <Path d={stitches(47, 82, 242, 262, 13, 11, 3.2)} {...line} stroke={p.topShade} strokeWidth={1.8} opacity={0.6} />}
      <Path d="M42 307L178 307C190 300 188 278 176 272L104 268C96 267 90 264 87 258C84 276 70 292 46 296C34 298 24 296 18 292C22 302 31 307 42 307Z" fill={p.topShade} opacity={0.75} />
      <Path d="M178 222C198 226 218 250 224 280C227 297 216 307 198 307L122 305C110 303 108 270 118 265L142 262C154 258 156 252 154 244C154 230 164 220 178 222Z" fill={`url(#${uid}b)`} />
      <Path d="M224 280C227 297 216 307 198 307L122 305C117 304 114 299 113 293C142 298 176 300 198 295C212 292 220 288 224 280Z" fill={p.topShade} opacity={0.65} />
      {knit && <Path d={stitches(130, 214, 262, 296, 13, 11, 3.2)} {...line} stroke={p.topShade} strokeWidth={1.8} opacity={0.6} />}
      <Path d={marks([[152, 266, 168, 268, 184, 252, 3], [166, 276, 186, 274, 198, 258, 2.4], [90, 246, 88, 262, 74, 276, 2.8], [154, 240, 152, 254, 144, 261, 2]])} fill={p.topShade} />
      <Path d={marks([[176, 226, 202, 236, 215, 264, 2.6], [64, 226, 38, 236, 25, 264, 2.6]])} fill={p.topLight} opacity={0.8} />
      <Path d="M112 270C104 269 98 269 92 271L92 298C100 300 106 300 114 301Z" fill={p.skinShade} />
      <Path d="M102 268C88 263 76 266 71 274C68 284 71 295 80 299C88 302 96 300 104 299Z" fill={p.skin} />
      <Path d="M80 273L57 274.5M76 281.5L50 283M77 290L53 292.5M82 296.5L62 300.5" {...line} stroke={p.skin} strokeWidth={8.4} />
      <Path d={marks([[79, 277.5, 68, 277, 58, 278.8, 0.9], [76, 286, 65, 286.5, 55, 288, 0.9], [79, 294, 70, 294.5, 62, 296.6, 0.9], [92, 268, 84, 272, 80, 279, 1.2]])} fill={p.skinShade} />
      <Path d="M124 262C113 262 109 267 108 271C106 281 107 295 110 304C115 307 122 307 127 306C120 291 119 277 124 262Z" fill={p.topLight} />
      {(knit || id === 'marigold' || id === 'fern') && <Path d="M111 272L120 270M109.5 280L119 279M109.5 288L119.5 288M111 297L121 297" {...line} stroke={p.topShade} strokeWidth={1.9} opacity={0.8} />}
      <Path d="M95 266.5C93 276 94 289 96 300L106 300.5C104 289 103 276 105 267Z" fill={p.band[0]} />
      <Path d="M95 271L104 276.5M94.8 281L104.5 287M96 291L105.5 296.5" {...line} stroke={p.band[1]} strokeWidth={2.8} />
      <Path d="M94.8 276L104 281.5M95.5 286L105 291.5" {...line} stroke={p.band[2]} strokeWidth={2} />
    </G>
  );
}

/** A friend's hand coming over a shoulder at 0,0 (viewer's left), fingers together. */
export function RestingHand({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  return (
    <G transform="rotate(-24)">
      <Path d="M-15 -14C-13 -25 -2 -30 9 -28C18 -26 22 -18 20 -10L12 -4L-10 -4Z" fill={p.skin} />
      <Path d="M-10.5 -12L-13 3M-3 -14L-4.5 8.5M4.8 -14L4.5 9M12.2 -14L13 4" {...line} stroke={p.skin} strokeWidth={8.2} />
      <Path d={marks([[-6.5, -8, -7.6, 0, -8.6, 8, 0.8], [1, -9, 0.6, 1, 0.2, 11, 0.8], [8.6, -9, 9, 0, 9, 9, 0.8]])} fill={p.skinShade} />
      <Path d={marks([[-11, -18, 0, -24, 14, -18, 1]])} fill={p.skinLight} opacity={0.7} />
    </G>
  );
}
