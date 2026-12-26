// The drawing of the five people, as SVG fragments in person units (240 x 320). Every fragment is one layer of the
// rig in cast.tsx, or part of a portrait. Flat planes with soft light from the upper right. Original vector work.
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { mouth, palettes, type Palette } from './cast.tokens';

export type PersonId = 'coral' | 'sky' | 'fern' | 'marigold' | 'plum';
/** At ease, warmer when something is chosen, gentle for a moment that needs care, and a real laugh at the very end. */
export type Mood = 'smile' | 'warm' | 'kind' | 'joy';
type Part = { id: PersonId; uid: string };

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A brush mark: from a to b through a bend, pointed at both ends and `w` wide in the middle. */
function mark(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): string {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / len) * w;
  const ny = ((x1 - x0) / len) * w;
  return `M${r1(x0)} ${r1(y0)}Q${r1(cx + nx)} ${r1(cy + ny)} ${r1(x1)} ${r1(y1)}Q${r1(cx - nx)} ${r1(cy - ny)} ${r1(x0)} ${r1(y0)}Z`;
}
type Stroke = readonly [number, number, number, number, number, number, number];
const marks = (all: readonly Stroke[]) => all.map((m) => mark(...m)).join('');
/** Fine vertical ribs between two heights. */
const ribs = (xs: readonly number[], y0: number, y1: number) => xs.map((x) => `M${x} ${y0}L${x} ${y1}`).join('');

// ---- Faces ----

type Features = {
  outline: string;
  eyeX: number; eyeY: number; eye: number; brow: number; browY: number;
  nose: number; mouthY: number; mouthW: number;
  /** How much the years show, 0 to 1. */
  age: number;
  /** Smiles with the lips a little apart. */
  open?: boolean;
};
const features: Record<PersonId, Features> = {
  coral: {
    outline: 'M87 92C86 68 100 54 120 54C140 54 154 68 153 92C153 105 152 113 149 121C145 133 133 148.5 120 148.5C107 148.5 95 133 91 121C88 113 87 105 87 92Z',
    eyeX: 15.5, eyeY: 101, eye: 3, brow: 2.2, browY: 91, nose: 8, mouthY: 131.5, mouthW: 13.6, age: 0.75,
  },
  sky: {
    outline: 'M84 90C83 66 98 50 120 50C142 50 157 66 156 90C156 106 154 116 151 125C147 138 134 152 120 152C106 152 93 138 89 125C86 116 84 106 84 90Z',
    eyeX: 16, eyeY: 100, eye: 3, brow: 3.2, browY: 90, nose: 10, mouthY: 132, mouthW: 13, age: 0.45, open: true,
  },
  fern: {
    outline: 'M88 92C87 68 100 54 120 54C140 54 153 68 152 92C152 106 150 114 147 122C142 134 131 149 120 149C109 149 98 134 93 122C90 114 88 106 88 92Z',
    eyeX: 15.5, eyeY: 101, eye: 3.15, brow: 2.3, browY: 90.5, nose: 7.4, mouthY: 132, mouthW: 13.4, age: 0.42,
  },
  marigold: {
    outline: 'M85 90C84 64 99 47 120 47C141 47 156 64 155 90C155 106 154 117 151 127C147 140 134 153 120 153C106 153 93 140 89 127C86 117 85 106 85 90Z',
    eyeX: 16, eyeY: 100, eye: 2.8, brow: 3, browY: 88.5, nose: 9.4, mouthY: 135, mouthW: 12.6, age: 1,
  },
  plum: {
    outline: 'M88 92C88 70 101 54 120 54C139 54 152 70 152 92C152 106 151 114 148 121C143 134 132 149 120 149C108 149 97 134 92 121C89 114 88 106 88 92Z',
    eyeX: 15.5, eyeY: 101, eye: 3.2, brow: 2.8, browY: 90.5, nose: 8.2, mouthY: 131.5, mouthW: 13.5, age: 0.15, open: true,
  },
};
/** The height at which eyelids meet. */
export const eyeLine = (id: PersonId) => features[id].eyeY + 1;

/** Skin with its planes: temple and jaw in soft shade, forehead, cheekbone and chin in soft light. */
function Skin({ id, uid }: Part) {
  const p: Palette = palettes[id];
  const f = features[id];
  return (
    <G>
      <Defs>
        <RadialGradient id={`${uid}c`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={p.blush} stopOpacity={0.42} /><Stop offset="1" stopColor={p.blush} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${uid}l`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={p.skinLight} stopOpacity={0.85} /><Stop offset="1" stopColor={p.skinLight} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${uid}s`} x1="0" y1="0.2" x2="1" y2="0">
          <Stop offset="0" stopColor={p.skinShade} stopOpacity={0.55} /><Stop offset="0.42" stopColor={p.skinShade} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={f.outline} fill={p.skin} />
      <Path d={f.outline} fill={`url(#${uid}s)`} />
      <Path d="M89 98C92 106 97 111 102 114C99 122 101 131 107 138C110 142 114 146 118 148C107 147 96 134 91.5 121C89 113 88 106 89 98Z" fill={p.skinShade} opacity={0.42} />
      <Path d="M151.5 104C149 113 146 118 143.5 122C141 132 134 141 125 147.6C135 145 144.5 133 148.6 121C150.6 115 151.5 110 151.5 104Z" fill={p.skinShade} opacity={0.35} />
      <Ellipse cx={120 - f.eyeX} cy={f.eyeY - 2} rx={10.5} ry={7} fill={p.skinShade} opacity={0.3} />
      <Ellipse cx={120 + f.eyeX} cy={f.eyeY - 2} rx={10.5} ry={7} fill={p.skinShade} opacity={0.22} />
      <Ellipse cx={126} cy={76} rx={22} ry={15} fill={`url(#${uid}l)`} />
      <Ellipse cx={138.5} cy={112} rx={12} ry={8.5} fill={`url(#${uid}l)`} /><Ellipse cx={101.5} cy={112} rx={11} ry={8} fill={`url(#${uid}l)`} opacity={0.6} />
      <Ellipse cx={121} cy={f.mouthY + 12.5} rx={9} ry={5} fill={`url(#${uid}l)`} opacity={0.7} />
      <Ellipse cx={100.5} cy={117} rx={12} ry={8.5} fill={`url(#${uid}c)`} />
      <Ellipse cx={139.5} cy={117} rx={12} ry={8.5} fill={`url(#${uid}c)`} />
    </G>
  );
}

function Ears({ p, wide }: { p: Palette; wide: number }) {
  const ear = (s: 1 | -1) => {
    const x = (d: number) => r1(120 + s * (wide + d));
    return (
      <G>
        <Path d={`M${x(-2)} 93C${x(4)} 89 ${x(7)} 95 ${x(5.6)} 103C${x(4.4)} 110 ${x(1.4)} 114 ${x(-3)} 113Z`} fill={s < 0 ? p.skinShade : p.skin} />
        <Path d={mark(x(0.4), 96, x(4.6), 97, x(1.4), 107, 1)} fill={p.skinDeep} opacity={0.45} />
      </G>
    );
  };
  return <G>{ear(-1)}{ear(1)}</G>;
}

/** Hair that hangs behind the neck. */
export const longHair: ReadonlySet<PersonId> = new Set<PersonId>(['coral', 'fern']);
export function HairBack({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  if (id === 'coral') {
    return <Path d="M120 43C95 41 77 58 76 88C75 112 76 132 83 147C92 155 104 154 110 148L132 148C140 155 151 154 157 146C164 131 165 110 164 88C163 58 145 41 120 43Z" fill={p.hairShade} />;
  }
  if (id === 'fern') {
    return <Path d="M120 43C95 42 79 58 78 86C77 112 71 130 73 152C75 168 84 177 94 178C103 177 107 170 109 162L132 162C134 171 140 178 148 177C160 175 167 164 167 149C167 130 163 112 162 86C161 58 145 42 120 43Z" fill={p.hairShade} />;
  }
  return null;
}

function Hair({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  if (id === 'coral') {
    return (
      <G>
        <Path d="M134 47C120 40 100 42 88 55C78 66 75 84 76 104C77 122 78 134 84 147C89 143 92 137 92 129C90 118 87 107 90 95C95 82 116 78 134 56Z" fill={p.hair} />
        <Path d="M133 47C148 41 161 54 164 72C167 92 165 116 162 132C160 141 157 146 153 149C149 142 149 134 150.5 125C153 112 154.5 99 151 87C148 75 141 65 133 56Z" fill={p.hair} />
        <Path d={marks([[131, 50, 104, 54, 87, 88, 4], [127, 56, 101, 68, 84, 106, 3], [141, 50, 156, 62, 158, 92, 3.4], [86, 106, 82, 124, 86, 140, 2.6], [160, 98, 160, 120, 155, 138, 2.6]])} fill={p.hairLight} />
        <Path d={marks([[133, 54, 108, 64, 91, 92, 2.2], [120, 46, 92, 52, 81, 90, 1.8], [137, 56, 150, 72, 154, 96, 2], [90, 100, 87, 118, 90, 134, 1.8], [154, 104, 155, 124, 152, 142, 1.8], [80, 104, 79, 124, 83, 138, 1.6]])} fill={p.hairShade} />
      </G>
    );
  }
  if (id === 'sky') {
    return (
      <G>
        <Path d="M83 94C79 64 94 41 120 40C147 41 161 64 157 94C156 86 154.4 80 151 75C149 67 141 62.5 132 61.5C124 60.5 113 60.5 106 62C97 64 91 68 89 76C86 81 84 87 83 94Z" fill={p.hair} />
        <Path d="M100 50C112 42 134 42 145 53C132 48 114 47 100 50Z" fill={p.hairLight} opacity={0.5} />
        <Path d={marks([[86, 90, 85, 82, 89, 75, 2.4], [154, 90, 155, 82, 151, 75, 2.4]])} fill={p.hairLight} />
        <Path d="M84.5 96C85 112 88 122 92 130C98 143 108 153.5 120 153.5C132 153.5 142 143 148 130C152 122 155 112 155.5 96C153 106 150 113 145 118C139 122 131 121.6 120 121.6C109 121.6 101 122 95 118C90 113 87 106 84.5 96Z" fill={p.hair} />
        <Path d={marks([[104, 142, 108, 149, 116, 151, 2], [136, 142, 132, 149, 124, 151, 2], [94, 124, 97, 132, 102, 138, 1.6], [146, 124, 143, 132, 138, 138, 1.6]])} fill={p.hairLight} opacity={0.8} />
      </G>
    );
  }
  if (id === 'fern') {
    return (
      <G>
        <Path d="M106 49C118 40 140 43 152 56C162 68 163 86 162 104C162 122 169 134 167 150C166 165 158 176 148 177C153 166 150 154 149 143C148 132 151.6 123 151 112C150 97 142 84 128 76C117 70 109 62 106 55Z" fill={p.hair} />
        <Path d="M107 49C93 50 80 64 79 88C78 108 71 126 73 148C74 163 82 175 93 178C90 166 93 155 93 144C93 133 89 123 89.4 110C89.6 96 93 82 100 70C104 63 107 57 107 49Z" fill={p.hair} />
        <Path d={marks([[111, 50, 138, 52, 152, 82, 4], [114, 57, 140, 68, 155, 100, 3], [157, 100, 157, 124, 162, 146, 3], [102, 54, 86, 68, 84, 96, 3], [83, 104, 82, 126, 78, 146, 3]])} fill={p.hairLight} />
        <Path d={marks([[108, 56, 126, 70, 146, 86, 1.8], [153, 88, 158, 108, 155, 130, 2], [155, 132, 161, 150, 154, 170, 2.2], [90, 82, 84, 104, 87, 126, 2], [87, 128, 82, 148, 86, 168, 2.2], [120, 46, 146, 50, 158, 78, 1.6]])} fill={p.hairShade} />
      </G>
    );
  }
  if (id === 'marigold') {
    return (
      <G>
        <Path d="M87 82C84 60 98 41.5 122 41.5C145 42 157 60 153.5 84C152 74 149 66 143 61.5C131 54 111 54 99 61C93 66 89 73 87 82Z" fill={p.hair} />
        <Path d="M87 72C82 80 80 90 82 98L87 101C86.6 92 88 84 91 76Z" fill={p.hair} /><Path d="M153 72C158 80 160 90 158 98L153 101C153.4 92 152 84 149 76Z" fill={p.hair} />
        <Path d={marks([[98, 58, 108, 47, 128, 45, 2.4], [110, 54, 126, 48, 144, 56, 2]])} fill={p.hairLight} />
        <Path d={marks([[92, 70, 102, 55, 122, 50, 1.6], [120, 53, 138, 52, 150, 68, 1.6], [84, 94, 83, 86, 87, 78, 1.4], [156, 94, 157, 86, 153, 78, 1.4]])} fill={p.hairShade} />
      </G>
    );
  }
  return (
    <G>
      <Path
        fillRule="evenodd"
        d="M120 39C93 38 77 57 76 87C75 108 79 128 90 145C98 157 108 162 120 162C132 162 142 157 150 145C161 128 165 108 164 87C163 57 147 38 120 39ZM120 57C105 57 93 69 92 90C91 108 95 124 103 136C109 144 114 148 120 148C126 148 131 144 137 136C145 124 149 108 148 90C147 69 135 57 120 57Z"
        fill={p.hair}
      />
      <Path d="M92 90C93 69 105 57 120 57C135 57 147 69 148 90C146 73 135 62.5 120 62.5C105 62.5 94 73 92 90Z" fill={p.hairShade} />
      <Path d={marks([[96, 50, 82, 66, 81, 92, 4], [81, 100, 84, 126, 97, 146, 3.4], [146, 52, 157, 68, 159, 92, 2.6]])} fill={p.hairShade} opacity={0.8} />
      <Path d={marks([[116, 44, 98, 50, 88, 72, 3.4], [128, 44, 146, 50, 154, 74, 3.4], [152, 104, 150, 130, 134, 152, 3], [88, 108, 92, 134, 110, 153, 2.6]])} fill={p.hairLight} opacity={0.85} />
    </G>
  );
}

/** Head without its features: ears, skin and hair. */
export function Head({ id, uid }: Part) {
  const p: Palette = palettes[id];
  return (
    <G>
      {id !== 'plum' && <Ears p={p} wide={id === 'sky' ? 36 : id === 'marigold' ? 35 : 32.5} />}
      <Skin id={id} uid={uid} />
      {id === 'coral' && <Path d="M89 98C95 84 117 80 134 58C142 66 148 76 151 90C147 78 141 71 134 66C122 80 100 86 89 98Z" fill={p.skinShade} opacity={0.6} />}
      {id === 'fern' && <Path d="M107 56C110 64 118 71 128 77C140 84 148 94 150 106C145 95 137 89 126 83C116 78 109 68 107 56Z" fill={p.skinShade} opacity={0.6} />}
      {id === 'marigold' && <Path d={marks([[105, 74, 120, 71, 136, 74, 1], [108, 80, 120, 77.6, 133, 80, 0.9]])} fill={p.skinDeep} opacity={0.35} />}
      <Hair id={id} />
    </G>
  );
}

function Brow({ x, s, p, f, mood }: { x: number; s: 1 | -1; p: Palette; f: Features; mood: Mood }) {
  const lift = mood === 'kind' ? -1.2 : 0;
  const y = f.browY + (mood === 'joy' ? -1.4 : mood === 'warm' ? -0.8 : 0);
  const a = r1(x - s * 6.6);
  const b = r1(x + s * 9);
  const m = r1(x + s * 1.6);
  return <Path d={`M${a} ${r1(y + 1 + lift + f.brow / 2)}L${r1(a + s * 0.4)} ${r1(y + 1 + lift - f.brow / 2)}Q${m} ${r1(y - 3.6 + lift * 0.4)} ${b} ${r1(y + 1.6 - lift * 0.3)}Q${m} ${r1(y - 3.6 + f.brow * 1.5 + lift * 0.4)} ${a} ${r1(y + 1 + lift + f.brow / 2)}Z`} fill={p.brow} />;
}

function Nose({ p, w }: { p: Palette; w: number }) {
  const l = 120 - w;
  const r = 120 + w;
  return (
    <G>
      <Path d={`M115.6 97C115 105 113 111 ${r1(l + 1)} 115C${r1(l - 0.6)} 118 ${r1(l + 0.6)} 121 ${r1(l + 3.4)} 121C116 121 116.4 114 117 109C117.4 104 117 100 115.6 97Z`} fill={p.skinShade} opacity={0.62} />
      <Path d={`M${r1(l + 1)} 119.4C${r1(l + 4)} 121.6 117 124 120 124C123 124 ${r1(r - 4)} 121.6 ${r1(r - 1)} 119.4C${r1(r - 3.6)} 119.6 123.4 121.6 120 121.6C116.6 121.6 ${r1(l + 3.6)} 119.6 ${r1(l + 1)} 119.4Z`} fill={p.skinDeep} opacity={0.5} />
      <Path d={mark(r - 1.4, 114.5, r + 1, 118, r - 2, 120.6, 1)} fill={p.skinDeep} opacity={0.4} />
      <Path d="M121 100C123 106 123.4 111 123.6 115C122.8 117.4 120.6 117.6 119.6 115.6C120.4 110 120.4 105 121 100Z" fill={p.skinLight} opacity={0.75} />
    </G>
  );
}

function Mouth({ p, f, mood, beard }: { p: Palette; f: Features; mood: Mood; beard: boolean }) {
  const y = f.mouthY;
  const at = (dx: number, dy: number) => `${r1(120 + dx)} ${r1(y + dy)}`;
  if (mood === 'joy') {
    const w = f.mouthW;
    return (
      <G>
        <Path d={`M${at(-w, -2.6)}Q${at(0, 1.4)} ${at(w, -3)}Q${at(w * 0.78, 8.6)} ${at(0, 8.8)}Q${at(-w * 0.78, 8.6)} ${at(-w, -2.6)}Z`} fill={mouth.dark} />
        <Path d={`M${at(-w + 1.6, -1.9)}Q${at(0, 1.6)} ${at(w - 1.6, -2.3)}Q${at(w * 0.6, 3.2)} ${at(0, 3.5)}Q${at(-w * 0.6, 3.2)} ${at(-w + 1.6, -1.9)}Z`} fill={mouth.teeth} />
        <Path d={`M${at(-w, -2.6)}Q${at(-5, -3)} ${at(-2, -2.2)}Q${at(0, -1.6)} ${at(2, -2.2)}Q${at(5, -3)} ${at(w, -3)}Q${at(0, 1.6)} ${at(-w, -2.6)}Z`} fill={p.lip} />
        <Path d={`M${at(-w + 2, 3.4)}Q${at(-6.4, 8.6)} ${at(0, 8.6)}Q${at(6.4, 8.6)} ${at(w - 2, 3.2)}Q${at(6.6, 11.4)} ${at(0, 11.4)}Q${at(-6.6, 11.4)} ${at(-w + 2, 3.4)}Z`} fill={p.lip} opacity={0.9} />
        {!beard && <Path d={marks([[120 - w - 1.6, y - 5, 120 - w - 3, y - 2, 120 - w - 0.6, y + 1.4, 1.2], [120 + w + 1.6, y - 5.4, 120 + w + 3, y - 2.4, 120 + w + 0.6, y + 1, 1.2]])} fill={p.skinDeep} opacity={0.5} />}
      </G>
    );
  }
  // The smile: corners up, the line of the lips running a little past them.
  const kind = mood === 'kind';
  const w = f.mouthW + (mood === 'warm' ? 1 : kind ? -2.4 : 0);
  const up = mood === 'warm' ? -7 : kind ? -3.4 : -6;
  const part = f.open && !kind;
  const deep = part ? 4.8 : mood === 'warm' ? 9.6 : kind ? 5.6 : 8.4;
  const mid = (up + deep) / 2;
  const low = part ? (mood === 'warm' ? 4.6 : 4) : 0;
  return (
    <G>
      {part && <Path d={`M${at(-w + 0.6, up + 0.4)}Q${at(0, deep - 1.4)} ${at(w - 0.6, up + 0.2)}Q${at(0, deep + 2 * low + 1.6)} ${at(-w + 0.6, up + 0.4)}Z`} fill={mouth.dark} />}
      {part && <Path d={`M${at(-w + 2.8, up + 2)}Q${at(0, deep - 1.6)} ${at(w - 2.8, up + 1.8)}Q${at(0, deep + 2 * low)} ${at(-w + 2.8, up + 2)}Z`} fill={mouth.teeth} />}
      <Path d={`M${at(-w + 1, up + 0.6)}C${at(-w * 0.6, mid - 1.8)} ${at(-4.4, mid - 2.9)} ${at(-2, mid - 2.7)}Q${at(0, mid - 2)} ${at(2, mid - 2.7)}C${at(4.4, mid - 2.9)} ${at(w * 0.6, mid - 1.8)} ${at(w - 1, up + 0.4)}Q${at(0, deep)} ${at(-w + 1, up + 0.6)}Z`} fill={p.lip} opacity={0.9} />
      <Path d={`M${at(-w + 2.4, up + 2 + low * 0.4)}Q${at(0, deep + 0.6 + 2 * low)} ${at(w - 2.4, up + 1.8 + low * 0.4)}C${at(w * 0.6, mid + 3 + low)} ${at(4, mid + 4 + low)} ${at(0, mid + 4 + low)}C${at(-4, mid + 4 + low)} ${at(-w * 0.6, mid + 3 + low)} ${at(-w + 2.4, up + 2 + low * 0.4)}Z`} fill={p.lip} opacity={part ? 0.95 : 0.7} />
      {!part && <Path d={mark(120 - w - 0.4, y + up, 120, y + deep + 0.3, 120 + w + 0.4, y + up - 0.3, 1.1)} fill={p.skinDeep} />}
      {!part && <Path d={mark(115.4, y + mid + 2.6, 121, y + mid + 3.4, 126, y + mid + 2.2, 0.8)} fill={p.skinLight} opacity={0.5} />}
      {!beard && <Path d={mark(114, y + mid + 7.4 + low, 120, y + mid + 5.8 + low, 126, y + mid + 7.4 + low, 1.5)} fill={p.skinShade} opacity={0.7} />}
      {!beard && <Path d={marks([[120 - w - 0.6, y + up - 2.6, 120 - w - 2.8, y + up, 120 - w - 0.4, y + up + 2, 1.1], [120 + w + 0.6, y + up - 2.8, 120 + w + 2.8, y + up - 0.3, 120 + w + 0.4, y + up + 1.8, 1.1]])} fill={p.skinDeep} opacity={0.5} />}
    </G>
  );
}

/** Everything that shifts together when someone looks aside, except the eyes. */
export function Face({ id, mood }: { id: PersonId; mood: Mood }) {
  const p: Palette = palettes[id];
  const f = features[id];
  const lx = 120 - f.eyeX;
  const rx = 120 + f.eyeX;
  const y = f.eyeY;
  const lift = mood === 'kind' ? 0 : mood === 'smile' ? 0.75 : 1;
  return (
    <G>
      <Brow x={lx} s={-1} p={p} f={f} mood={mood} />
      <Brow x={rx} s={1} p={p} f={f} mood={mood} />
      <Nose p={p} w={f.nose} />
      {id !== 'sky' && (
        <Path
          d={marks([[109.4, 118.4, 101.6, 119.6, 101, f.mouthY - 1.6, 1.2], [130.6, 118.2, 138.4, 119.4, 139, f.mouthY - 2, 1.2]])}
          fill={p.skinDeep} opacity={0.12 + f.age * 0.16 + lift * 0.14}
        />
      )}
      {f.age > 0.4 && (
        <Path
          d={marks([
            [lx - 8.6, y - 0.6, lx - 11, y - 1.6, lx - 13, y - 3.4, 0.8], [lx - 8.4, y + 1.4, lx - 11, y + 1.8, lx - 13.6, y + 1.4, 0.8],
            [rx + 8.6, y - 0.6, rx + 11, y - 1.6, rx + 13, y - 3.4, 0.8], [rx + 8.4, y + 1.4, rx + 11, y + 1.8, rx + 13.6, y + 1.4, 0.8],
            [lx - 5, y + 6, lx + 0.5, y + 8.6, lx + 5.6, y + 6.6, 0.9], [rx + 5, y + 6, rx - 0.5, y + 8.6, rx - 5.6, y + 6.6, 0.9],
          ])}
          fill={p.skinDeep} opacity={0.14 + f.age * 0.22}
        />
      )}
{lift > 0 && (
        <G opacity={lift}>
          <Path d={`M${lx - 9} ${y + 13}C${lx - 7} ${y + 7.4} ${lx + 3} ${y + 7} ${lx + 6.4} ${y + 12}C${lx + 5} ${y + 16.6} ${lx - 7} ${y + 18} ${lx - 9} ${y + 13}ZM${rx + 9} ${y + 13}C${rx + 7} ${y + 7.4} ${rx - 3} ${y + 7} ${rx - 6.4} ${y + 12}C${rx - 5} ${y + 16.6} ${rx + 7} ${y + 18} ${rx + 9} ${y + 13}Z`} fill={p.skinLight} opacity={0.32} />
          <Path d={marks([[lx - 5.6, y + 5.6, lx + 0.5, y + 8, lx + 6, y + 6, 1], [rx + 5.6, y + 5.6, rx - 0.5, y + 8, rx - 6, y + 6, 1]])} fill={p.skinDeep} opacity={0.32} />
        </G>
      )}
      {id === 'marigold' && <Path d="M120 123.4C113.6 122 106.6 125 103.6 131.6C109 132.4 114.6 131.4 120 130C125.4 131.4 131 132.4 136.4 131.6C133.4 125 126.4 122 120 123.4Z" fill={p.hair} />}
      {id === 'marigold' && <Path d={marks([[118, 125.4, 111, 125.6, 106.6, 130.4, 1], [122, 125.4, 129, 125.6, 133.4, 130.4, 1]])} fill={p.hairShade} />}
      <Mouth p={p} f={f} mood={mood} beard={id === 'sky'} />
      {id === 'marigold' && <Glasses x={f.eyeX} y={y} />}
    </G>
  );
}

function Glasses({ x, y }: { x: number; y: number }) {
  const lens = (cx: number) => `M${r1(cx - 11)} ${y - 5}C${r1(cx - 11)} ${y - 8} ${r1(cx - 7)} ${y - 8.4} ${cx} ${y - 8.4}C${r1(cx + 7)} ${y - 8.4} ${r1(cx + 11)} ${y - 8} ${r1(cx + 11)} ${y - 5}C${r1(cx + 11)} ${y + 4} ${r1(cx + 7)} ${y + 8} ${cx} ${y + 8}C${r1(cx - 7)} ${y + 8} ${r1(cx - 11)} ${y + 4} ${r1(cx - 11)} ${y - 5}Z`;
  return (
    <G>
      <Path d={lens(120 - x) + lens(120 + x)} fill="#FFFFFF" fillOpacity={0.1} stroke="#5A4633" strokeWidth={1.5} />
      <Path d={`M115 ${y - 3}Q120 ${y - 6.6} 125 ${y - 3}M${r1(120 - x - 11)} ${y - 4}L85 ${y - 5}M${r1(120 + x + 11)} ${y - 4}L155 ${y - 5}`} {...line} stroke="#5A4633" strokeWidth={1.4} />
    </G>
  );
}

/** The eyes on their own, so they can blink. */
export function Eyes({ id, uid, mood }: Part & { mood: Mood }) {
  const p: Palette = palettes[id];
  const f = features[id];
  const y = f.eyeY;
  const sides = [[120 - f.eyeX, -1], [120 + f.eyeX, 1]] as const;
  if (mood === 'joy') {
    return <Path d={sides.map(([x, s]) => mark(x - s * 6, y + 2, x + s * 0.4, y - 5, x + s * 6.8, y + 1.4, 2)).join('')} fill={p.ink} />;
  }
  const h = f.eye * (mood === 'warm' ? 0.86 : 1);
  const low = mood === 'kind' ? 3.2 : mood === 'warm' ? 1.8 : 2.3;
  const almond = ([x, s]: (typeof sides)[number]) => `M${r1(x - s * 6.2)} ${r1(y + 1.6)}Q${r1(x - s * 1)} ${r1(y - 2 * h + 0.6)} ${r1(x + s * 6.6)} ${r1(y + 0.4)}Q${r1(x + s * 0.4)} ${r1(y + low + 1.2)} ${r1(x - s * 6.2)} ${r1(y + 1.6)}Z`;
  const shape = sides.map(almond).join('');
  return (
    <G>
      <Defs><ClipPath id={`${uid}l`}><Path d={shape} /></ClipPath></Defs>
      <Path d={shape} fill={mouth.white} />
      <G clipPath={`url(#${uid}l)`}>
        {sides.map(([x]) => (
          <G key={x}>
            <Circle cx={x} cy={y - 0.2} r={3.8} fill={p.iris} /><Circle cx={x} cy={y - 0.2} r={2.1} fill={p.ink} />
            <Circle cx={x + 1.2} cy={y - 1.4} r={0.8} fill="#FFFFFF" opacity={0.8} />
          </G>
        ))}
      </G>
      <Path d={sides.map(([x, s]) => mark(x - s * 6.6, y + 1.9, x - s * 1, y - 2 * h, x + s * 7.8, y - 0.4, 1.6)).join('')} fill={p.ink} />
      <Path d={sides.map(([x, s]) => mark(x - s * 5.4, y - 2.4, x, y - 2 * h - 3.4, x + s * 8, y - 2.6, 0.8)).join('')} fill={p.skinDeep} opacity={0.6} />
      <Path d={sides.map(([x, s]) => mark(x - s * 4.4, y + 2.7, x + s * 1, y + low + 1.7, x + s * 6.2, y + 1.4, 0.7)).join('')} fill={p.skinDeep} opacity={0.45} />
    </G>
  );
}

// ---- Bodies ----

function Neck({ p, wide }: { p: Palette; wide: number }) {
  const l = 120 - wide;
  const r = 120 + wide;
  return (
    <G>
      <Path d={`M${l} 126L${l} 150C${l} 162 ${l - 2} 168 ${l - 12} 174C${l} 222 ${r} 222 ${r + 12} 174C${r + 2} 168 ${r} 162 ${r} 150L${r} 126Z`} fill={p.skin} />
      <Path d={`M${l} 128L${l} 152C${l + 4} 160 116 166 124 164C131 162 ${r - 1} 155 ${r} 146L${r} 128Z`} fill={p.skinShade} />
      <Path d={marks([[l + 3, 164, l + 6, 174, 115, 182, 1.6], [r - 3, 164, r - 7, 174, 125, 182, 1.4]])} fill={p.skinShade} opacity={0.75} />
    </G>
  );
}

/** Soft folds that give a chest its form. */
function Folds({ p }: { p: Palette }) {
  return (
    <G>
      <Path d="M58 206C62 232 64 262 60 300L60 420L42 420L42 330C40 296 34 262 36 226Z" fill={p.topShade} opacity={0.55} />
      <Path d="M182 206C178 232 176 262 180 300L180 420L198 420L198 330C200 296 206 262 204 226Z" fill={p.topShade} opacity={0.4} />
      <Path d={marks([[64, 210, 74, 222, 92, 226, 3], [176, 210, 166, 222, 148, 226, 2.6]])} fill={p.topShade} opacity={0.5} />
      <Path d={marks([[60, 191, 74, 184, 90, 181, 2.6], [150, 180, 170, 183, 184, 191, 3.4]])} fill={p.topLight} opacity={0.8} />
    </G>
  );
}

export function Body({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  if (id === 'coral') {
    return (
      <G>
        <Neck p={p} wide={15.5} />
        <Path d="M91 172C84 179 70 183 60 189C48 196 40 207 38 224C36 250 40 290 44 330L42 420L196 420L196 330C200 290 204 250 202 224C200 207 192 196 180 189C170 183 156 179 149 172C144 188 132 194 120 194C108 194 96 188 91 172Z" fill={p.top} />
        <Folds p={p} />
        <Path d="M91 172C96 188 108 194 120 194C132 194 144 188 149 172L143.5 168C139.6 181 130 186 120 186C110 186 100.4 181 96.5 168Z" fill={p.topLight} />
        <Path d="M96.6 176L93.4 179.4M99 179.4L96 183.4M102.4 182L100 186.6M106.4 184L104.4 189M110.8 185.4L109.4 190.8M115.4 186.2L114.8 192M120 186.6L120 192.4M124.6 186.2L125.2 192M129.2 185.4L130.6 190.8M133.6 184L135.6 189M137.6 182L140 186.6M141 179.4L144 183.4M143.4 176L146.6 179.4" {...line} stroke={p.topShade} strokeWidth={0.8} opacity={0.6} />
        <Path d={mark(92, 176, 120, 214, 148, 176, 1.4)} fill={p.topShade} opacity={0.6} />
      </G>
    );
  }
  if (id === 'sky') {
    return (
      <G>
        <Neck p={p} wide={20} />
        <Path d="M96 172C102 190 138 190 144 172L156 260L84 260Z" fill={p.under} />
        <Path d={mark(97, 175, 120, 196, 143, 175, 1.6)} fill={p.underShade} />
        <Path d="M90 170C82 178 64 181 53 187C40 194 31 205 29 222C27 252 34 292 38 330L38 420L202 420L202 330C206 292 213 252 211 222C209 205 200 194 187 187C176 181 158 178 150 170L122 232L118 232Z" fill={p.top} />
        <Folds p={p} />
        <Path d="M96 164C90 168 86 174 85 181L103 208L119 228C112 208 102 188 96 164Z" fill={p.topLight} /><Path d="M144 164C150 168 154 174 155 181L137 208L121 228C128 208 138 188 144 164Z" fill={p.topLight} />
        <Path d="M85 181L103 208L119 228M155 181L137 208L121 228" {...line} stroke={p.topDeep} strokeWidth={1.2} opacity={0.6} />
        <Path d="M120 230L120 420" {...line} stroke={p.topShade} strokeWidth={1.6} /><Path d="M127 236L127 420" {...line} stroke={p.topLight} strokeWidth={1} opacity={0.7} />
        <Circle cx={123.6} cy={248} r={2} fill={p.under} /><Circle cx={123.6} cy={282} r={2} fill={p.under} />
        <Path d="M66 232L92 232L92 256L79 262L66 256Z" {...line} stroke={p.topShade} strokeWidth={1.4} opacity={0.8} />
      </G>
    );
  }
  if (id === 'fern') {
    return (
      <G>
        <Neck p={p} wide={15} />
        <Path d="M94 174C100 192 140 192 146 174L152 330L88 330Z" fill={p.under} />
        <Path d={mark(95, 178, 120, 200, 145, 178, 1.6)} fill={p.underShade} />
        <Path d="M91 172C84 179 71 183 62 189C50 196 42 207 40 224C38 250 42 290 45 330L44 420L112 420L112 300C108 262 98 214 91 172Z" fill={p.top} />
        <Path d="M149 172C156 179 169 183 178 189C190 196 198 207 200 224C202 250 198 290 195 330L196 420L112 420L112 300C126 262 142 214 149 172Z" fill={p.top} />
        <Folds p={p} />
        <Path d="M91 172C97 212 107 258 113 296L120 296C113 250 102 206 97 169Z" fill={p.topLight} /><Path d="M149 172C143 212 129 258 113 296L120 300C134 262 146 206 143 169Z" fill={p.topLight} />
        <Path d={marks([[90, 176, 98, 236, 112, 296, 1.4], [150, 176, 142, 236, 122, 296, 1.4]])} fill={p.topDeep} opacity={0.7} />
        <Circle cx={117} cy={312} r={2.2} fill={p.under} />
      </G>
    );
  }
  if (id === 'marigold') {
    return (
      <G>
        <Neck p={p} wide={18} />
        <Path d="M92 172C100 180 110 196 120 206C130 196 140 180 148 172L158 330L82 330Z" fill={p.under} />
        <Path d="M89 171C81 178 66 182 55 188C43 195 34 206 32 223C30 252 36 292 40 330L40 420L118 420L118 300C108 262 96 214 89 171Z" fill={p.top} />
        <Path d="M151 171C159 178 174 182 185 188C197 195 206 206 208 223C210 252 204 292 200 330L200 420L118 420L118 300C132 262 144 214 151 171Z" fill={p.top} />
        <Folds p={p} />
        <Path d="M96 163C91 167 89 172 89 178L105 204L119 208C109 194 101 180 96 163Z" fill={p.under} /><Path d="M144 163C149 167 151 172 151 178L135 204L121 208C131 194 139 180 144 163Z" fill={p.under} />
        <Path d="M89 178L105 204L119 208M151 178L135 204L121 208M120 209L120 296" {...line} stroke={p.underShade} strokeWidth={1.5} />
        <Circle cx={123.4} cy={226} r={1.7} fill={p.underShade} /><Circle cx={123.4} cy={252} r={1.7} fill={p.underShade} />
        <Path d="M89 171C94 212 106 260 116 298L124 296C115 262 102 222 90 180Z" fill={p.topLight} /><Path d="M151 171C146 212 132 260 116 298L122 302C136 268 148 222 150 180Z" fill={p.topLight} />
        <Path d={marks([[87, 176, 96, 236, 114, 296, 1.4], [153, 176, 145, 236, 124, 298, 1.4]])} fill={p.topDeep} opacity={0.6} />
      </G>
    );
  }
  return (
    <G>
      <Path d="M94 171C84 179 70 183 60 189C48 196 40 207 38 224C36 250 40 290 44 330L44 420L196 420L196 330C200 290 204 250 202 224C200 207 192 196 180 189C170 183 156 179 146 171Z" fill={p.top} />
      <Folds p={p} />
      <Path d="M92 136C88 154 76 168 72 184C80 202 102 212 124 210C148 208 166 198 170 186C164 168 152 154 148 136Z" fill={p.hair} />
      <Path d="M94 150C104 170 132 172 147 150C153 164 162 176 170 186C160 200 142 208 124 210C108 210 90 206 80 196C92 190 96 170 94 150Z" fill={p.hairShade} opacity={0.5} />
      <Path d={marks([[94, 154, 112, 178, 146, 158, 4], [86, 170, 112, 196, 156, 174, 4], [80, 184, 108, 208, 160, 188, 3]])} fill={p.hairLight} opacity={0.75} />
      <Path d={marks([[90, 162, 112, 188, 150, 166, 2.4], [82, 178, 108, 204, 160, 182, 2.4], [72, 186, 104, 218, 168, 190, 2]])} fill={p.hairShade} />
    </G>
  );
}

// ---- Arms ----

const knitted: ReadonlySet<PersonId> = new Set<PersonId>(['coral', 'marigold', 'fern']);

/** Shoulder at 0,0, hanging down to the elbow. */
export function UpperArm({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  return (
    <G>
      <Path d="M-19 8C-18.6 -5 -11 -15.6 2 -17C13 -16.6 19 -6 19 8C19 32 16 60 13.5 84C12.5 98 -12.5 98 -13.5 84C-15 62 -19 34 -19 8Z" fill={p.top} />
      <Path d="M18.6 14C18.6 36 16 60 13.5 84C12.8 93 2 97 -5 94C5 74 11 46 18.6 14Z" fill={p.topShade} opacity={0.5} />
      <Path d={mark(-15, -4, -14, 24, -10.6, 56, 3)} fill={p.topLight} opacity={0.6} />
      <Path d={marks([[-11, 78, -2, 84, 10, 78, 1.8], [-10, 88, 0, 90, 11, 85, 1.4]])} fill={p.topShade} opacity={0.7} />
    </G>
  );
}

/** Elbow at 0,0, hanging down to the hand. `flat` is a hand laid on the chest, seen from its back. */
export function ForeArm({ id, flat, band }: { id: PersonId; band: boolean; flat?: boolean }) {
  const p: Palette = palettes[id];
  return (
    <G>
      <Path d="M-7 58L-6.4 78L6.4 78L7 58Z" fill={p.skin} /><Path d="M1 58L1 78L6.4 78L7 58Z" fill={p.skinShade} opacity={0.5} />
      {flat ? <FlatHand p={p} /> : <Hand p={p} />}
      <Path d="M-13.5 -2C-14 -14 14 -14 13.5 -2C13 24 11 44 9.4 64L-9.4 64C-11 44 -13 24 -13.5 -2Z" fill={p.top} />
      <Path d="M13.5 -2C13 24 11 44 9.4 64L2 64C5 42 6 20 6 -6C10 -9 13 -7 13.5 -2Z" fill={p.topShade} opacity={0.5} />
      <Path d="M-10 57C-4 59 4 59 10 57L9.2 67C4 69 -4 69 -9.2 67Z" fill={p.topLight} />
      {knitted.has(id) ? <Path d={ribs([-6, -2, 2, 6], 60, 66.4)} {...line} stroke={p.topShade} strokeWidth={1} opacity={0.7} />
        : <Path d="M-9.6 59.6C-4 61.4 4 61.4 9.6 59.6" {...line} stroke={p.topShade} strokeWidth={1} opacity={0.7} />}
      {band && <Path d="M-6.8 70.4C-3 72 3 72 6.8 70.4L6.6 75.4C3 77 -3 77 -6.6 75.4Z" fill={p.band[1]} />}
      {band && <Path d="M-4.4 71.6L-2.4 75.8M0 72L2 76M4.2 71.4L5.8 75.4" {...line} stroke={p.band[0]} strokeWidth={1.5} />}
    </G>
  );
}

/** An open hand, palm towards us, fingers easy and close. */
function Hand({ p }: { p: Palette }) {
  return (
    <G>
      <Path d="M-6 84C-11 88 -15 93 -17.4 99.6" {...line} stroke={p.skin} strokeWidth={5.6} />
      <Path d="M-6.4 74C-8.6 82 -11 88 -10.6 98C-10.4 103 -8 105.4 -4 105.4L7 104.6C10.4 104 11.4 101 11.2 97C11 88 8 82 6.4 74Z" fill={p.skin} />
      <Path d="M-7.6 101L-9.4 119M-2.2 103L-2.6 124.4M3.4 102.6L4.2 122.6M8.6 100L10.8 115" {...line} stroke={p.skin} strokeWidth={5.2} />
      <Path d={marks([[-4.9, 104, -5.8, 111, -6, 118, 0.7], [0.6, 104, 0.8, 112, 0.8, 120, 0.7], [6, 103, 7, 109, 7.4, 115, 0.7], [-7.6, 84, -3, 91, -2.6, 101, 0.9], [-6, 100, 1, 96, 9.6, 98, 0.8]])} fill={p.skinShade} />
    </G>
  );
}

function FlatHand({ p }: { p: Palette }) {
  return (
    <G>
      <Path d="M6 84C10 87 13 92 14 98" {...line} stroke={p.skinShade} strokeWidth={5.4} />
      <Path d="M-6.4 74C-9 82 -10.6 89 -10.4 98L-9 104L9 103L10 96C10.4 88 8 82 6.4 74Z" fill={p.skin} />
      <Path d="M-7.6 100L-6.6 117M-2.4 102L-1 122.4M2.9 101.6L4.6 121M7.4 99L9.2 114" {...line} stroke={p.skin} strokeWidth={5.3} />
      <Path d={marks([[-5, 102, -4.4, 110, -3.6, 118, 0.7], [0.3, 102, 1, 111, 2, 119, 0.7], [5.2, 101, 6.4, 107, 7.2, 114, 0.7], [-8, 99, 0, 97, 8.6, 98, 0.8]])} fill={p.skinShade} />
    </G>
  );
}

/** Both forearms at rest on the page's edge, one hand lying on the other sleeve. */
export function FoldedArms({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  return (
    <G>
      <Path d="M13 291C13 277 23 267 40 268C76 270 112 276 150 281L150 308L34 308C19 308 13 302 13 291Z" fill={p.top} />
      <Path d="M13 291C13 302 19 308 34 308L150 308L150 299C112 300 60 300 36 297C24 295 16 292 14 286Z" fill={p.topShade} opacity={0.6} />
      <Path d={marks([[44, 269, 58, 272, 70, 283, 2.4], [30, 272, 60, 269, 96, 275, 2]])} fill={p.topShade} opacity={0.6} />
      <Path d="M62 282C76 276 98 276 120 280L120 306L74 306C62 302 58 290 62 282Z" fill={p.topDeep} opacity={0.35} />
      <Path d="M227 291C227 276 216 266 199 267C168 269 137 273 109 278.6C105.6 286 105.6 296 109 303.4C140 307 176 308.4 206 308C221 307.6 227 302 227 291Z" fill={p.top} />
      <Path d="M227 291C227 302 221 307.6 206 308C176 308.4 140 307 109 303.4C107.6 300 106.8 297 106.6 294C140 299 180 300 206 297C218 295 224 292 226 286Z" fill={p.topShade} opacity={0.6} />
      <Path d={marks([[198, 268, 184, 272, 172, 284, 2.6], [212, 274, 192, 276, 180, 290, 2]])} fill={p.topShade} opacity={0.75} />
      <Path d={mark(206, 268.6, 164, 270, 124, 277, 2.2)} fill={p.topLight} opacity={0.8} />
      <Path d="M100 280L86 276.6" {...line} stroke={p.skinShade} strokeWidth={5.4} />
      <Path d="M110 281C99 278.6 89 278.8 83 282.6C78.6 288 79 297 83.6 301C91 303.6 101 303 110 302Z" fill={p.skin} />
      <Path d="M86 283.4C76 282.6 69 283.4 63.4 286.6M84 288.8C75 288.6 67 289.6 60.8 292.4M84 294.4C76 294.6 69 295.4 63.6 297.4M86 299.6C80 300.2 75 300.8 70.6 301.8" {...line} stroke={p.skin} strokeWidth={5.4} />
      <Path d={marks([[86, 286.2, 76, 285.4, 65, 289, 0.8], [85, 291.8, 75, 291.4, 63.4, 294.8, 0.8], [87, 297.2, 77, 297.4, 68, 299.6, 0.8], [104, 283, 96, 281.6, 90, 283, 0.8]])} fill={p.skinShade} />
      <Path d="M110 296C101 299 92 299.6 84 298.6L83.6 301C91 303.6 101 303 110 302Z" fill={p.skinShade} opacity={0.6} />
      <Path d="M121 275.6C117 276.4 113 277 109 278C105.4 286 105.4 296 109 304L120 305.2C116.4 296 117 285 121 275.6Z" fill={p.topLight} />
      {knitted.has(id) ? <Path d="M109.4 283L118 281.4M107.6 288.4L116.8 287.4M107.6 294L116.8 293.8M109 299.6L118 300" {...line} stroke={p.topShade} strokeWidth={1} opacity={0.7} />
        : <Path d="M118 277C114.6 285 114.6 296 117.4 304" {...line} stroke={p.topShade} strokeWidth={1.1} opacity={0.7} />}
      <Path d="M104.6 279.8C102.6 286 102.6 296 104.6 302.6L99.6 303C97.8 296 97.8 286 99.6 279.6Z" fill={p.band[1]} />
      <Path d="M98.8 284L103 287M98.4 290L102.8 293M98.8 296L103.2 299" {...line} stroke={p.band[0]} strokeWidth={1.5} />
    </G>
  );
}

/** A friend's fingers round the upper arm at 0,0 (viewer's left). The rest of the hand is behind it. */
export function RestingHand({ id }: { id: PersonId }) {
  const p: Palette = palettes[id];
  return (
    <G>
      <Path d="M-15 -3C-22 -1 -27.4 7 -27 17C-26.6 25 -23 31 -16 31Z" fill={p.topShade} />
      <Path d="M-17 0C-22 3 -24.6 10 -23.6 18C-23 24 -20 28 -15 28L-10 27L-10 1Z" fill={p.skin} />
      <Path d="M-17 3.4C-11 1.4 -3 2.6 3.6 6.8M-19 10.2C-12 8.2 -3 9.6 5.4 14M-18.6 17C-12 15.4 -4 16.8 3.4 20.8M-16 23.6C-11 22.2 -6 23 -1.4 25.8" {...line} stroke={p.skin} strokeWidth={6.2} />
      <Path d={marks([[-19, 6.6, -8, 4.4, 3.4, 10.4, 0.9], [-20, 13.6, -8, 11.6, 3.6, 17.4, 0.9], [-19, 20.2, -8, 18.6, 1, 23.4, 0.9]])} fill={p.skinShade} />
      <Path d="M-17 0C-22 3 -24.6 10 -23.6 18C-23 24 -20 28 -15 28C-18.6 22 -19.6 9 -17 0Z" fill={p.skinShade} opacity={0.6} />
      <Path d={mark(-10, 29.4, -3, 27.8, 5, 23.4, 1.6)} fill={p.skinDeep} opacity={0.25} />
    </G>
  );
}
