import type { Family } from '../contract';
import type { Mesh } from '../../journeys/athlete/render/mesh';
import { STRIDE } from '../../journeys/athlete/render/mesh';
import { paint } from '../../journeys/athlete/render/tokens';
import type { Skin } from '../theme.tokens';

// The same trainer, dressed and coloured as a small cast of people so the library feels like a class, not one model.
type Person = Partial<Record<keyof typeof paint, number>>;
const people: Person[] = [
  { skin: 0xf0c3a0, knuckle: 0xe3ab86, ear: 0xd99a78, lip: 0xb9615a, hair: 0xe4e2ea, curl: 0xcfccd8, fade: 0xd9d6e0, brow: 0xa9a4b4 },
  { skin: 0x7d4a30, knuckle: 0x6a3d27, ear: 0x633522, lip: 0x7c3435, hair: 0x231a26, curl: 0x3a2a3c, fade: 0x40281f, brow: 0x1d1218 },
  { skin: 0xd68a60, knuckle: 0xc67854, ear: 0xb35b40, lip: 0x9b483a, hair: 0x4a2a20, curl: 0x6a3a26, fade: 0x7a4632, brow: 0x462d27 },
  { skin: 0x9c603d, knuckle: 0x874f31, ear: 0x7d452b, lip: 0x8a3b39, hair: 0xb9b3c0, curl: 0x9a93a4, fade: 0x8d8494, brow: 0x5c5160 },
  { skin: 0xe8ae84, knuckle: 0xd8996f, ear: 0xc98560, lip: 0xb0524a, hair: 0xb5522a, curl: 0xd06b38, fade: 0xc98560, brow: 0x86401f },
];
const shorts = { legs: 0x2b5164, hips: 0x1d4a44, chest: 0x2b5164, back: 0x2b5164, arms: 0x1d4a44, middle: 0x2b5164 } as const;

export function personFor(id: string) {
  let n = 0;
  for (const letter of id) n = (n * 31 + letter.charCodeAt(0)) % 9973;
  return n % people.length;
}

/** Repaint a mesh. Vertices store colour times a small shading value, so match on the colour's proportions. */
export function dress(mesh: Mesh, id: string, family: Family, skin: Skin): Float32Array {
  const data = new Float32Array(mesh.data);
  const paper = skin.papers[family];
  const swap: Person = {
    ...people[personFor(id)], harbor: paper.shirt, harborTrim: paper.trim, jerseyBinding: paper.trim,
    shorts: shorts[family], satin: 0x47788c, sole: 0xffffff, upper: 0xf4f3ea, suede: 0xcfdcd3, rubber: 0x56706a,
    iron: 0x2f4f4a, bevel: 0x55736d, cap: 0x203f3b, steel: 0xc3d2cc, pad: 0x6f9c8f, wall: 0xe3ebe4, shade: 0x193d38,
  };
  const channels = (rgb: number) => [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255] as const;
  const from = (Object.keys(paint) as (keyof typeof paint)[]).map(key => ({ was: channels(paint[key]), now: channels(swap[key] ?? paint[key]) }));
  let last = [-1, -1, -1, 0, 0, 0];
  for (let k = 0; k < data.length; k += STRIDE) {
    const r = data[k + 6], g = data[k + 7], b = data[k + 8];
    if (r !== last[0] || g !== last[1] || b !== last[2]) {
      let best = 1e9, out = [r, g, b];
      for (const { was, now } of from) {
        const value = (r + g + b) / (was[0] + was[1] + was[2]);
        const miss = Math.abs(r - was[0] * value) + Math.abs(g - was[1] * value) + Math.abs(b - was[2] * value) + (value > 1.45 || value < 0.55 ? 1 : 0);
        if (miss < best) { best = miss; out = [now[0] * value, now[1] * value, now[2] * value]; }
      }
      last = [r, g, b, ...out];
    }
    data[k + 6] = last[3]; data[k + 7] = last[4]; data[k + 8] = last[5];
  }
  return data;
}
