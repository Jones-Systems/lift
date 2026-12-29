// Who shows the movement, and what they wear. Three adults of different ages in plain, quiet clothes.
import type { MoveId } from './moves';
import type { Build } from './figure';

type Tones = readonly [lit: string, own: string, shade: string];
export type Person = 'a' | 'b' | 'c';
export type Outfit = {
  skin: Tones; top: Tones; trousers: Tones; hair: Tones; trim: Tones; shoe: Tones; sole: string; iris: string;
  /** How much of the hair has turned grey. */ grey: number; /** How far lines have come into the face, from 0 to 1. */ age: number; build: Build; shadow: string; /** Light that wraps round from behind. */ rim: string; wall: Tones; wood: Tones; /** Hair tied low at the back. */ tied?: boolean;
};
const part = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map(i => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;
/** One colour in light and shade. Shade leans to `into`, so nothing turns grey. */
const tones = (own: string, into = '#1d2733', lit = 0.3, dark = 0.58): Tones => [mix(own, '#fff6e8', lit), own, mix(own, into, dark)];

const common = { shoe: tones('#cfcac1', '#3a4046', 0.4, 0.5), sole: '#f3f0ea', shadow: '#101c26', rim: '#2c3032', wall: tones('#dcd9d0', '#6f7a80', 0.35, 0.35), wood: tones('#9a7b5f', '#3b2c26', 0.3, 0.5) };
const people: Record<Person, Outfit> = {
  a: { ...common, skin: tones('#c18a69', '#5a2c22', 0.3, 0.55), top: tones('#d9cfbf', '#5d5a58', 0.45, 0.5), trousers: tones('#5d7080'), hair: tones('#6d655e', '#24201f', 0.2), trim: tones('#b9ad9a'), iris: '#4b3626', grey: 0.75, age: 1, build: { slim: 0, middle: 0.8, hair: 0.011 } },
  b: { ...common, skin: tones('#dcae90', '#7a4032', 0.3, 0.5), top: tones('#6f9390', '#22393f', 0.3, 0.5), trousers: tones('#8b8175', '#33302f'), hair: tones('#4e3a2e', '#1c1412', 0.22), trim: tones('#587b79'), iris: '#3f5560', grey: 0.08, age: 0.35, build: { slim: 1, middle: 0.3, hair: 0.016 }, tied: true },
  c: { ...common, skin: tones('#85573f', '#2f1712', 0.26, 0.55), top: tones('#93a088', '#36423c', 0.32, 0.5), trousers: tones('#4d5660'), hair: tones('#2f2a28', '#100d0d', 0.2), trim: tones('#7b8871'), iris: '#2b1d16', grey: 0.35, age: 0.7, build: { slim: 0.15, middle: 0.5, hair: 0.006 } },
};
const shows: Partial<Record<MoveId, Person>> = { squat: 'a', goblet: 'a', calf: 'a', push: 'a', plank: 'a', wallpush: 'b', bridge: 'b', deadbug: 'b', curl: 'b', split: 'b', press: 'c', row: 'c', hinge: 'c', overhead: 'c' };
/** The same person always shows the same movement. */
export const personFor = (move: MoveId): Person => shows[move] ?? 'a';
export const outfitFor = (person: Person): Outfit => people[person];
