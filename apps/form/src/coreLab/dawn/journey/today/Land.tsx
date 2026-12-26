import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { light } from '../ui';

const views = [
  { patch: light.sky, wash: light.foam, far: light.mist, near: light.leaf },
  { patch: light.dusk, wash: light.cream, far: light.dusk, near: light.water },
  { patch: light.butter, wash: light.sky, far: light.water, near: light.leaf },
] as const;
const patches = [
  'M8 58C2 32 24 10 54 11C84 11 99 32 94 60C90 84 70 95 46 93C24 93 12 81 8 58Z',
  'M11 38C22 14 50 5 74 17C96 28 98 58 86 76C72 96 36 96 18 81C4 69 3 55 11 38Z',
  'M6 49C8 24 34 8 62 13C88 19 100 43 92 67C84 90 56 98 32 90C12 84 4 69 6 49Z',
];

/** Plain land for a figure to stand on: a cut patch of light, or low hills that fill a card. Decorative, and never a second sun. */
export function Land({ index = 0, height, fill }: { index?: number; height: number; fill?: boolean }) {
  const view = views[index % views.length];
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.art, { height }, fill && { backgroundColor: view.wash }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio={fill ? 'none' : 'xMidYMax meet'}>
        {fill ? (
          <>
            <Path d={index % 2 ? 'M0 62Q22 40 50 52T100 44V100H0Z' : 'M0 48Q28 38 54 54T100 58V100H0Z'} fill={view.far} />
            <Path d={index % 2 ? 'M0 89Q34 84 62 88T100 87V100H0Z' : 'M0 87Q26 83 52 87T100 89V100H0Z'} fill={view.near} />
          </>
        ) : <Path d={patches[index % patches.length]} fill={view.patch} />}
      </Svg>
    </View>
  );
}

/** A rolling hillside as wide as its box, one rise for each stretch. `far` is the paler one behind, which rolls to its own beat. */
export function Hill({ stretches, far }: { stretches: number; far?: boolean }) {
  const spots = Array.from({ length: stretches }, (_, i) => i * 100);
  const crest = spots.map((x, i) => i % 2 ? `Q${x + 24} 12 ${x + 50} 5T${x + 100} 9` : `Q${x + 28} 1 ${x + 55} 5T${x + 100} 7`).join('');
  const foot = spots.map(x => stretches * 100 - x).map((x, i) => `Q${x - 30} ${i % 2 ? 90 : 101} ${x - 58} 96T${x - 100} ${i % 2 ? 97 : 95}`).join('');
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${stretches * 100} 100`} preserveAspectRatio="none">
        <Path d={far ? `M-20 24Q12 4 44 22${spots.map(x => `T${x + 108} 22T${x + 172} 22`).join('')}V100H-20Z` : `M0 9${crest}V95${foot}Z`} fill={far ? light.sky : light.leaf} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({ art: { position: 'absolute', left: 0, right: 0, top: 0 } });
