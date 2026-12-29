// How the three adults are dressed, and the quiet light they stand in. Colours only read the pose, so nothing here can
// change a movement.
import { cloth } from '../tokens';

/** Everyday clothes and natural colouring for one adult. */
export type Look = {
  skin: string; /** Where blood is near the surface: lips, ears, fingertips. */ warm: string; hair: string; brow: string; iris: string;
  top: string; trousers: string; shoe: string; sole: string; /** How deep the first lines of age are. */ age: number;
};
/** How a body differs from the sculpted one. */
export type Build = {
  /** Metres the shoulders are narrower on each side. */ narrow: number;
  /** Metres of softness round the waist. */ waist: number;
  /** Metres the sleeve ends past the elbow; below 0 it ends above it. */ sleeve: number;
  /** Metres the hair stands off the scalp, and how much lower it starts at the temples and neck. */ hair: number; low: number;
  /** Width of the jaw and of the nose, 1 as sculpted. */ jaw: number; nose: number;
};
export type Adult = { look: Look; build: Build };

export const ADULTS = {
  one: {
    look: { skin: '#c08b68', warm: '#a85c48', hair: '#a7a39b', brow: '#574c44', iris: '#4a3a2c', top: cloth.linen, trousers: '#3e5a5a', shoe: '#8f8371', sole: '#ded6c6', age: 1 },
    build: { narrow: 0.02, waist: 0.012, sleeve: 0.07, hair: 0.014, low: 0, jaw: 0.96, nose: 0.88 },
  },
  two: {
    look: { skin: '#7a4e36', warm: '#6e3530', hair: '#7e7a75', brow: '#2f2622', iris: '#2b1c14', top: cloth.sage, trousers: '#4c4a45', shoe: '#c9bda6', sole: '#e6dfd0', age: 1 },
    build: { narrow: 0.014, waist: 0.02, sleeve: 0.05, hair: 0.009, low: -0.006, jaw: 1.03, nose: 1.02 },
  },
  three: {
    look: { skin: '#cf9d7b', warm: '#b0634f', hair: '#4a382d', brow: '#33261f', iris: '#4c3b2a', top: cloth.slate, trousers: '#c2b498', shoe: '#5b5348', sole: '#d8d0c0', age: 0.3 },
    build: { narrow: 0.026, waist: 0.006, sleeve: 0.09, hair: 0.018, low: 0.004, jaw: 0.9, nose: 0.78 },
  },
} as const satisfies Record<string, Adult>;
export type AdultId = keyof typeof ADULTS;

/** The room the person stands in. The canvas is see-through; this is what the room does to light and shade, and the furniture that suits it. */
export type Room = { /** Light from above and from the floor, on top of the lamp. */ sky: string; ground: string; /** The edge light that lifts a body off a dark room. */ rim: number; shadow: string; shade: number; key: number; linen: string; stone: string; /** The front of the counter: quiet, so the person comes first. */ front: string; wall: string; cushion: string; /** The cover on a bed. */ cover: string };
export const ROOMS = {
  deep: { sky: '#cfdedb', ground: '#a08f78', rim: 0.6, shadow: '#04130f', shade: 0.5, key: 1, linen: '#cdc2ad', stone: '#a8a496', front: '#9a8a73', wall: '#476a62', cushion: '#7f9c92', cover: '#c9bea9' },
  paper: { sky: '#e9eeec', ground: '#d9c8ae', rim: 0.08, shadow: '#4a4433', shade: 0.26, key: 1, linen: '#d9cfbc', stone: '#e6e0d5', front: '#d3c6b0', wall: '#ebe5d8', cushion: '#93aea4', cover: '#ddd3c1' },
} as const satisfies Record<string, Room>;
export type RoomId = keyof typeof ROOMS;

/** Wooden frames, the dumbbells and the top of the padded box. */
export const WOOD = '#b98f66', IRON = '#3d4f4e', GRIP = '#a9aca6', PAD = '#66756f';
