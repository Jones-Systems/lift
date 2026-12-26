// Original pictures for Easy to see, drawn in code. One 200 × 200 box each: true proportions in a few flat colours,
// with fine detail inside a strong outline shape, recoloured with the light and boldly outlined in the clear one.
import type { ComponentType } from 'react';
import Svg from 'react-native-svg';
import { useLook } from '../look';
import type { ArtPalette } from '../tokens';
import { Bell, Bottle, Cushion, Moon, Mug, Shoes, Sun, Towel } from './everyday';
import { Armchair, Bag, Compass, Dumbbell, Racket, Stairs } from './goals';
import { Band, Chair, Dumbbells, Kettlebell, Machine } from './kit';
import { PenProvider } from './pen';
import { Gym, House, HouseAndGym } from './places';

export const THINGS = ['stairs', 'bag', 'racket', 'armchair', 'dumbbell', 'compass', 'house', 'gym', 'houseAndGym', 'chair', 'dumbbells', 'band', 'kettlebell', 'machine', 'cushion', 'bell', 'mug', 'sun', 'moon', 'shoes', 'bottle', 'towel'] as const;
export type ThingName = (typeof THINGS)[number];

const PICTURES: Readonly<Record<ThingName, ComponentType<{ a: ArtPalette }>>> = {
  stairs: Stairs, bag: Bag, racket: Racket, armchair: Armchair, dumbbell: Dumbbell, compass: Compass,
  house: House, gym: Gym, houseAndGym: HouseAndGym,
  chair: Chair, dumbbells: Dumbbells, band: Band, kettlebell: Kettlebell, machine: Machine,
  cushion: Cushion, bell: Bell, mug: Mug, sun: Sun, moon: Moon, shoes: Shoes, bottle: Bottle, towel: Towel,
};

export function Thing({ name, size }: { name: ThingName; size: number }) {
  const { c } = useLook();
  const Picture = PICTURES[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" testID={`thing-${name}`}>
      <PenProvider unit={size / 200}><Picture a={c.art} /></PenProvider>
    </Svg>
  );
}
