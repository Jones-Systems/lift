// The contract between the flow and the picture. The flow turns answers into a GardenState (model.ts); the picture
// only draws it. Every field means one thing in the person's plan, so a later screen can keep growing the same garden.
import type { FlowerKind } from '../tokens';

export type Place = 'home' | 'gym' | 'outdoors';
export type Kit = 'dumbbells' | 'kettlebell' | 'bands' | 'bench' | 'body';

/** Seven planting spots, Monday to Sunday, evenly spaced across the picture. */
export type GardenState = Readonly<{
  /** What the person wants. The first is their main goal; plants take turns through the list. Empty: bare ground. */
  flowers: readonly FlowerKind[];
  /** Experience: 0 not answered, 1 new, 2 some, 3 regular. Drives stem height and how far the roots reach. */
  vigour: 0 | 1 | 2 | 3;
  /** Training days. true grows a flower in that spot; false keeps low clover there. */
  plots: readonly boolean[];
  /** Movements in a session, drawn as leaves on each stem (0 to 7). */
  leaves: number;
  place: Place | null;
  /** Dumbbells: a pair of round stones. Kettlebell: a watering can. Bands: a climbing vine. Bench: a garden bench. Body: feather grass. */
  kit: readonly Kit[];
  /** Areas to go easy on, drawn as canes with soft ties beside the stems (0 to 8). */
  canes: number;
  /** Warm-up: 0 not answered, 1 five minutes, 2 eight minutes. Rain falls when it changes; dew stays. */
  water: 0 | 1 | 2;
  /** Reminder: a robin for mornings, fireflies for evenings. */
  visitor: 'robin' | 'fireflies' | null;
  /** 0 first light, 1 full day. */
  light: number;
  /** How open each spot's flower is: 0 tight bud, about 0.4 during the questions, 1 in full bloom. */
  bloom: readonly number[];
  /** Extra low flowers and side buds, 0 to 1. The look-ahead on the plan screen turns this up week by week. */
  fullness: number;
}>;

export const EMPTY_GARDEN: GardenState = {
  flowers: [], vigour: 0, plots: [false, false, false, false, false, false, false], leaves: 0, place: null, kit: [],
  canes: 0, water: 0, visitor: null, light: 0, bloom: [0, 0, 0, 0, 0, 0, 0], fullness: 0,
};

export type GardenProps = Readonly<{
  width: number;
  height: number;
  /** Distance from the top of the picture to the soil surface. When it changes the whole view glides there. */
  groundY: number;
  /** Free height above the ground for plants. Full-grown flowers never rise past it, so the question stays clear. */
  windowHeight: number;
  state: GardenState;
  /** `welcome` shows the whole place in bloom, as an invitation; `plot` shows the person's own ground. */
  scene: 'welcome' | 'plot';
  /** A new `id` sends one breeze through the garden. `direction` 1 moves left to right, -1 back. */
  breeze: Readonly<{ id: number; direction: 1 | -1 }>;
  /** A new `id` throws one burst of petals and pollen from a spot (0 to 6). */
  burst?: Readonly<{ id: number; plot: number }>;
  /** Rain falls once each time this changes to a new non-zero value. */
  shower?: number;
  clear: boolean;
  reduceMotion: boolean;
}>;

/** Horizontal centre of a planting spot. The flow puts its day buttons at the same x. */
export function plotX(index: number, width: number): number {
  'worklet';
  const inset = Math.max(8, width * 0.025);
  const cell = (width - inset * 2) / 7;
  return inset + cell * (index + 0.5);
}
