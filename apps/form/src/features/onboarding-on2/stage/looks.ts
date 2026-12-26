// Colours of the stage: the light in the room, and what the host wears. Text colours live in ../tokens.ts.

/** Skin, hair and clothes. */
export type Outfit = { id: OutfitId; name: string; skin: string; hair: string; shirt: string; shorts: string; /** Hair tied up in a knot. */ bun?: boolean; swatch: readonly [string, string] };
export type OutfitId = 'sun' | 'sea' | 'berry' | 'leaf';
export const OUTFITS: Readonly<Record<OutfitId, Outfit>> = {
  sun: { id: 'sun', name: 'Sun', skin: '#c98a62', hair: '#3a2320', shirt: '#f6c25c', shorts: '#1c5f55', swatch: ['#f6c25c', '#1c5f55'] },
  sea: { id: 'sea', name: 'Sea', skin: '#8a5638', hair: '#1f1514', shirt: '#9ed3d4', shorts: '#27506a', swatch: ['#9ed3d4', '#27506a'] },
  berry: { id: 'berry', name: 'Berry', skin: '#eab998', hair: '#9a5a34', shirt: '#c4583f', shorts: '#23483f', bun: true, swatch: ['#c4583f', '#23483f'] },
  leaf: { id: 'leaf', name: 'Leaf', skin: '#dba883', hair: '#b9b1a8', shirt: '#5a9b83', shorts: '#e9dcc0', swatch: ['#5a9b83', '#e9dcc0'] },
};

/** The room is one warm, seamless wall and floor. Only the hour of light in it changes from chapter to chapter. */
export type Light = {
  wall: readonly [string, string]; floor: readonly [string, string]; sun: string;
  /** Strength of the window light that falls across the wall, 0 to 1. */ window: number;
  shade: string; dim: number; trail: string; work: string; care: string;
};
export type LightId = 'dawn' | 'morning' | 'noon' | 'gold' | 'rose' | 'plain';
export const LIGHTS: Readonly<Record<LightId, Light>> = {
  dawn: { wall: ['#fff3dc', '#ffe2b4'], floor: ['#f8cd91', '#fdebcb'], sun: '#ffd98a', window: 0.8, shade: '#7a5227', dim: 0.4, trail: '#e5753c', work: '#e0562d', care: '#c23a3f' },
  morning: { wall: ['#e4f3f1', '#fdf0d2'], floor: ['#f2d6a0', '#fbf0d6'], sun: '#ffe7ad', window: 0.8, shade: '#5f5a34', dim: 0.38, trail: '#e5753c', work: '#e0562d', care: '#c23a3f' },
  noon: { wall: ['#dcf1f2', '#edf5e8'], floor: ['#c9e2d2', '#eff5e8'], sun: '#fff3cd', window: 0.75, shade: '#2c5f56', dim: 0.34, trail: '#e07a3a', work: '#e0562d', care: '#c23a3f' },
  gold: { wall: ['#fff0cb', '#ffdb95'], floor: ['#f6c577', '#fee8bd'], sun: '#ffcf6e', window: 0.9, shade: '#75511c', dim: 0.4, trail: '#d9642e', work: '#d94f26', care: '#c23a3f' },
  rose: { wall: ['#fff0e2', '#ffdcc2'], floor: ['#f3c3a0', '#fdeadb'], sun: '#ffd9a0', window: 0.8, shade: '#74452f', dim: 0.38, trail: '#2f8c78', work: '#d94f26', care: '#b8323a' },
  /** Easier to see: a plain pale wall, no patterns of light, and a firm shadow. */
  plain: { wall: ['#ffffff', '#fbfaf3'], floor: ['#e6efe6', '#ffffff'], sun: '#fff0c4', window: 0, shade: '#12302b', dim: 0.5, trail: '#a34221', work: '#c23f1c', care: '#a3202c' },
};
