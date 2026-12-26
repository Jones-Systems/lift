// The rep's readings, sideways along the lower edge of the stage. Each one is also a lens: picking it draws just that
// reading on the figure. So a number is never far from the picture that shows what it means, and it is said once.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { review } from './review.tokens';
import { LENSES, repReadout, type Lens, type RepReview } from './reviewModel';

const R = review.lens;
const NBSP = '\u00a0';
/** Each label says which moment its value is from, because the reading on the picture is live and this one is not. */
const LABEL: Record<Lens, string> = { path: 'Bar at furthest', depth: 'Lowest point', pace: 'Down, pause, up', angles: 'Angles now' };
const SPOKEN: Record<Lens, string> = {
  path: 'Bar path. At its furthest from the mid-foot line', depth: 'Depth. Hip crease at the lowest point', pace: 'Pace. Down, pause and up', angles: 'Angles at this moment of the rep',
};

export function lensValue(rep: RepReview, lens: Lens): string {
  const readout = repReadout(rep);
  if (lens === 'path') return `${readout.driftCm.toFixed(1)}${NBSP}cm ${readout.driftSide}`;
  if (lens === 'depth') return readout.depth === 'below' ? 'Below knee' : readout.depth === 'above' ? 'Above knee' : 'Level with knee';
  if (lens === 'pace') return `${readout.tempo}${NBSP}s`.replace(/ · /g, `${NBSP}· `);
  return 'Knee, hip, back';
}

export function LensRow({ rep, lens, onLens }: { rep: RepReview; lens: Lens; onLens: (lens: Lens) => void }) {
  const { gutter, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const scroll = useRef<ScrollView>(null);
  const places = useRef<Partial<Record<Lens, number>>>({});
  const values = useMemo(() => Object.fromEntries(LENSES.map((item) => [item, lensValue(rep, item)])) as Record<Lens, string>, [rep]);
  const opened = useRef(false);
  // Keep the picked reading in view, with a little of the one before it.
  const show = useCallback((x: number, animated: boolean) => scroll.current?.scrollTo({ x: Math.max(0, x - gutter * 2), animated }), [gutter]);
  useEffect(() => {
    const x = places.current[lens];
    if (x !== undefined) show(x, !reduce);
  }, [lens, reduce, show]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={[s.row, { paddingHorizontal: gutter }]}>
      <View testID="review-readouts" accessibilityRole="radiogroup" accessibilityLabel={`Rep ${rep.id} readings. Choose what the picture shows.`} style={s.group}>
        {LENSES.map((item) => {
          const on = item === lens;
          return (
            <Pressable key={item} testID={`review-lens-${item}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
              accessibilityLabel={`${SPOKEN[item]}: ${values[item]}`}
              onLayout={(event) => {
                places.current[item] = event.nativeEvent.layout.x;
                // The one the review opens on is in view from the first frame, whichever it is.
                if (on && !opened.current) { opened.current = true; show(event.nativeEvent.layout.x, false); }
              }}
              onPress={() => { haptic('selection'); onLens(item); }}
              style={({ pressed }) => [s.chip, compact && s.chipCompact, on && s.chipOn, pressed && !on && s.chipPressed]}>
              <T role="caption" style={{ color: on ? review.color.onThread : review.color.quietText }}>{LABEL[item]}</T>
              <T role="meta" style={[s.value, { color: on ? review.color.onThread : review.color.ink }]}>{values[item]}</T>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  // The shadow of a picked reading needs room inside the scroller, on every side.
  scroll: { marginTop: -R.lift - R.shadowRoom, marginBottom: -R.shadowRoom },
  row: { paddingVertical: R.shadowRoom },
  group: { flexDirection: 'row', gap: R.gap },
  chip: {
    minHeight: R.minHeight, justifyContent: 'center', paddingHorizontal: R.padX, paddingVertical: R.padY, borderRadius: R.radius,
    backgroundColor: review.color.paper, boxShadow: review.shadow.chip,
  },
  chipCompact: { minHeight: R.minHeightCompact },
  chipOn: { backgroundColor: review.color.thread, boxShadow: review.shadow.disc },
  chipPressed: { backgroundColor: review.color.leaf },
  value: { fontVariant: ['tabular-nums'], fontFamily: review.font.strong },
});
