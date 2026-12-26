import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { light } from '../ui';

const skies = [
  { sun: light.glow, low: light.sun, ground: light.leaf },
  { sun: light.peach, low: light.blush, ground: light.water },
  { sun: light.butter, low: light.gold, ground: light.blush },
] as const;
const wide = ['M0 87Q26 83 52 87T100 89V100H0Z', 'M0 89Q34 84 62 88T100 87V100H0Z'];
const mound = ['M1 95Q4 86 34 87T82 86Q99 88 99 94Q88 100 46 99T1 95Z', 'M2 93Q8 87 40 86T90 88Q100 91 97 96Q74 100 40 99T2 93Z'];

/** A sun half way up, for a figure to stand in front of: on its own mound, or on ground that fills a card. Decorative. */
export function HalfSun({ index = 0, height, ground = 'mound' }: { index?: number; height: number; ground?: 'mound' | 'wide' | 'none' }) {
  const sky = skies[index % skies.length];
  const foot = ground === 'mound' ? 92 : 100;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.art, { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet">
        <Path d={`M7 88A43 43 0 0 1 93 88V${foot}H7Z`} fill={sky.sun} />
        <Path d={`M7.4 82Q42 66 89.9 72A43 43 0 0 1 93 88V${foot}H7V88Z`} fill={sky.low} opacity={0.55} />
      </Svg>
      {ground !== 'none' && (
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Path d={ground === 'wide' ? wide[index % 2] : mound[index % 2]} fill={sky.ground} />
        </Svg>
      )}
    </View>
  );
}

/** A rolling hillside as wide as its box, one rise for each stretch. */
export function Hill({ stretches }: { stretches: number }) {
  const spots = Array.from({ length: stretches }, (_, i) => i * 100);
  const crest = spots.map((x, i) => i % 2 ? `Q${x + 24} 12 ${x + 50} 5T${x + 100} 9` : `Q${x + 28} 1 ${x + 55} 5T${x + 100} 7`).join('');
  const foot = spots.map(x => stretches * 100 - x).map((x, i) => `Q${x - 30} ${i % 2 ? 90 : 101} ${x - 58} 96T${x - 100} ${i % 2 ? 97 : 95}`).join('');
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${stretches * 100} 100`} preserveAspectRatio="none">
        <Path d={`M0 9${crest}V95${foot}Z`} fill={light.leaf} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({ art: { position: 'absolute', left: 0, right: 0, top: 0 } });
