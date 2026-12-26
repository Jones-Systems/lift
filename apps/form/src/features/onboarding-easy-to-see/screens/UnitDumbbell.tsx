// Kilograms or pounds, asked by a dumbbell: tap the end you think in and the label on the grip turns to that unit.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { steel } from '../art/arttokens';
import { Cut, Mark, PenProvider } from '../art/pen';
import { block, snip } from '../art/shapes';
import { Say, useLook } from '../look';
import { loadLabel, type Unit } from '../model';
import { focus, lights, measure as M } from '../tokens';
import { Hub } from './answer';
import { pick as P } from './choicetokens';

const ENDS = [{ unit: 'kg', word: 'Kilograms' }, { unit: 'lb', word: 'Pounds' }] as const;
/** The label is printed: it keeps its own colours in every light. */
const PRINT = lights.sunny.art;

function Head({ unit, word, on, onPress, width, side }: { unit: Unit; word: string; on: boolean; onPress: () => void; width: number; side: -1 | 1 }) {
  const look = useLook();
  const { c } = look;
  const [h, setH] = useState(0);
  const ink = on ? c.onChosen : c.tileInk;
  // The full word stays on one line inside the head, whatever the word size or typeface.
  const small = Math.min(look.px('small'), Math.max(P.nameMin, (width - M.gap) / (word.length * P.wordWide)));
  // Six sides, the outer corners cut a little deeper.
  const [l, r] = side < 0 ? [P.bevel, P.bevel * 0.6] : [P.bevel * 0.6, P.bevel];
  const edge = [[2, l + 2], [l + 2, 2], [width - r - 2, 2], [width - 2, r + 2], [width - 2, h - r - 2], [width - r - 2, h - 2], [l + 2, h - 2], [2, h - l - 2]] as const;
  return (
    <Pressable testID={`ets-unit-${unit}`} accessibilityRole="radio" accessibilityLabel={word} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} onLayout={(e) => setH(e.nativeEvent.layout.height)}
      style={({ pressed }) => [s.head, { width, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      {h ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={width} height={h}><PenProvider unit={1}>
            <Cut d={snip(edge, 4)} fill={on ? c.chosen : look.light === 'evening' ? P.dusk : c.tile}>
              <Mark d={`M0 ${P.bevel} H${width} M0 ${h - P.bevel} H${width}`} color={ink} thick={0.8} />
            </Cut>
          </PenProvider></Svg>
        </View>
      ) : null}
      <Hub on={on} size={P.hub * 0.82} hole="transparent" />
      <Say role="title" color={ink} align="center">{unit}</Say>
      <Say role="small" color={ink} align="center" numberOfLines={1} style={{ fontSize: small, lineHeight: small * 1.3 }}>{word}</Say>
    </Pressable>
  );
}

export function UnitDumbbell({ unit, onPick, width }: { unit: Unit; onPick: (unit: Unit) => void; width: number }) {
  const look = useLook();
  const { c, roomy, still } = look;
  const [number, name] = loadLabel(3, unit).split(' ');
  const size = Math.min(look.px('title') * P.stampSize, P.stampMax);
  // The grip always shows on both sides of the label, so this stays a dumbbell.
  const label = Math.max(P.stampMin, size * 2.1);
  const middle = roomy ? P.handle * 2.4 : label + P.show * 2;
  const head = (width - middle) / 2 - P.cap;
  const turn = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (still) return;
    turn.value = P.stampFrom; turn.value = withSpring(0, focus.spring);
  }, [still, turn, unit]);
  const flip = useAnimatedStyle(() => ({ transform: [{ perspective: P.perspective }, { rotateX: `${turn.value}deg` }] }));
  const from = head + P.cap, to = width - from;
  const knurl = Array.from({ length: Math.floor((to - from) / 7) }, (_, i) => { const x = from + 2 + i * 7; return `M${x} 4 L${x + 7} ${P.handle - 4} M${x + 7} 4 L${x} ${P.handle - 4}`; }).join(' ');
  const stamp = (
    <Reanimated.View style={[s.stamp, roomy && s.stampUnder, { backgroundColor: PRINT.cream, borderColor: c.edgeWidth ? c.edge : PRINT.plumDeep }, flip]}>
      <View style={[s.paper, roomy ? s.paperWide : { width: label - M.gap }]}>
        <Say role="number" color={PRINT.ink} align="center" style={[s.number, { fontSize: size, lineHeight: size * 1.04 }]}>{number}</Say>
        <Say role="strong" color={PRINT.ink} align="center">{name}</Say>
      </View>
    </Reanimated.View>
  );
  return (
    <View>
      <View style={s.bell} accessibilityRole="radiogroup" accessibilityLabel="Weights in">
        <View style={s.bar} pointerEvents="none">
          <Svg width={width} height={P.handle}><PenProvider unit={1}>
            <Cut d={block(2, 2, width - 4, P.handle - 4, 3)} fill={steel.main}><Mark d={`M0 ${P.handle * 0.58} H${width} V${P.handle} H0 Z`} color={steel.deep} /></Cut>
            <Mark d={knurl} color={steel.dark} thick={1} />
          </PenProvider></Svg>
        </View>
        <View style={s.cap} />
        <Head {...ENDS[0]} on={unit === 'kg'} onPress={() => onPick('kg')} width={head} side={-1} />
        <View style={s.middle} />
        <Head {...ENDS[1]} on={unit === 'lb'} onPress={() => onPick('lb')} width={head} side={1} />
        <View style={s.cap} />
        {roomy ? null : <View style={s.over} pointerEvents="none">{stamp}</View>}
      </View>
      {roomy ? <View pointerEvents="none">{stamp}</View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  bell: { flexDirection: 'row', alignItems: 'center' },
  middle: { flex: 1 },
  cap: { width: P.cap },
  bar: { position: 'absolute', left: 0, right: 0 },
  head: { minHeight: P.headTall, alignItems: 'center', justifyContent: 'center', paddingVertical: M.gap },
  over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  stamp: { borderRadius: P.stampRadius, borderWidth: P.stampEdge, alignSelf: 'center' },
  stampUnder: { marginTop: P.stampTuck },
  paper: { paddingHorizontal: P.stampPad, paddingVertical: M.tight },
  /** Room round the point, so 7.5 never reads as 75. */
  number: { letterSpacing: P.numberSpace },
  paperWide: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: M.tight },
});
