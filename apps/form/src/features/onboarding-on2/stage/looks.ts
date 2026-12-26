// Colours of the stage: the light in the room, and what the host wears. Text colours live in ../tokens.ts.

/** Skin, hair and clothes. */
export type Outfit = { id: OutfitId; name: string; skin: string; hair: string; shirt: string; shorts: string; /** Hair tied up in a knot. */ bun?: boolean };
export type OutfitId = 'pine' | 'slate' | 'clay' | 'ochre';
export const OUTFITS: Readonly<Record<OutfitId, Outfit>> = {
  pine: { id: 'pine', name: 'Pine', skin: '#c08a66', hair: '#59504a', shirt: '#3d7568', shorts: '#2e3a3b' },
  slate: { id: 'slate', name: 'Slate', skin: '#835338', hair: '#2e2624', shirt: '#6f8f9b', shorts: '#2b3742' },
  clay: { id: 'clay', name: 'Clay', skin: '#e2b596', hair: '#a38b78', shirt: '#a9604a', shorts: '#33403d', bun: true },
  ochre: { id: 'ochre', name: 'Ochre', skin: '#d3a383', hair: '#cbc5bd', shirt: '#c39a55', shorts: '#3b4a45' },
};

/** The room is one warm, seamless wall and floor. Only the hour of light in it changes from chapter to chapter. */
export type Light = {
  wall: readonly [string, string]; floor: readonly [string, string]; sun: string;
  /** Strength of the window light that falls across the wall, 0 to 1. */ window: number;
  /** Where the sun stands behind the host: aside (share of the width), up (metres), and how large. */ sunAt: readonly [number, number, number];
  shade: string; dim: number; trail: string; work: string; care: string;
};
export type LightId = 'dawn' | 'morning' | 'noon' | 'late' | 'gold' | 'rose' | 'dusk' | 'plain';
export const LIGHTS: Readonly<Record<LightId, Light>> = {
  dawn: { wall: ['#f5efe3', '#eedfc8'], floor: ['#dcc6a6', '#f2e8d8'], sun: '#f7e3bb', window: 0.7, sunAt: [-0.2, 1.34, 0.95], shade: '#6a5236', dim: 0.38, trail: '#a9604a', work: '#b9502f', care: '#b03a3e' },
  morning: { wall: ['#e4ece8', '#f2ecde'], floor: ['#d8cbb0', '#f0eadd'], sun: '#f8ecd0', window: 0.7, sunAt: [0.25, 1.5, 0.62], shade: '#57543a', dim: 0.36, trail: '#a9604a', work: '#b9502f', care: '#b03a3e' },
  noon: { wall: ['#d8e5e3', '#e8eee5'], floor: ['#bccdc3', '#e7eee6'], sun: '#f7efd6', window: 0.75, sunAt: [0, 1.86, 0.5], shade: '#2f5a52', dim: 0.34, trail: '#a9604a', work: '#b9502f', care: '#b03a3e' },
  gold: { wall: ['#f4ebd8', '#ecd9b8'], floor: ['#d9bd93', '#f2e5cd'], sun: '#f6dcab', window: 0.75, sunAt: [0, 1.12, 1], shade: '#6a4f2a', dim: 0.38, trail: '#a3553a', work: '#b34a2a', care: '#b03a3e' },
  /** Low afternoon sun from one side. */
  late: { wall: ['#e6eadf', '#f0dfca'], floor: ['#d4b697', '#f1e5d5'], sun: '#f3d6ae', window: 0.75, sunAt: [0.24, 0.62, 1.05], shade: '#604632', dim: 0.38, trail: '#2f6b5e', work: '#b34a2a', care: '#b03a3e' },
  rose: { wall: ['#f3ebe3', '#ecdccd'], floor: ['#d6b9a3', '#f2e7dc'], sun: '#f5e0c8', window: 0.65, sunAt: [0.12, 1.2, 1.1], shade: '#644636', dim: 0.36, trail: '#2f6b5e', work: '#b34a2a', care: '#a8353b' },
  /** The day is done: the sun sits on the horizon under a sea-green sky. */
  dusk: { wall: ['#b9cfce', '#ecd6b9'], floor: ['#d0a884', '#f0e1cc'], sun: '#f0c08c', window: 0, sunAt: [0, 0.3, 1.5], shade: '#53402f', dim: 0.4, trail: '#a3553a', work: '#b34a2a', care: '#b03a3e' },
  /** Easier to see: a plain pale wall, no patterns of light, and a firm shadow. */
  plain: { wall: ['#ffffff', '#fbfaf3'], floor: ['#e6efe6', '#ffffff'], sun: '#fff0c4', window: 0, sunAt: [0, 1.12, 1], shade: '#12302b', dim: 0.5, trail: '#a34221', work: '#c23f1c', care: '#a3202c' },
};
