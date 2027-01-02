// Where the pictures stand: one whole in the middle, the others waiting at the sides. Swipe, or tap one, to change.
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { out } from './outside.tokens';
import { looks, type Look, type Place, type Shape, type Shown } from './OutsideModel';
import { Picture, ratioOf } from './OutsidePicture';

const { page } = out;
// The browser's own snapping. Phones snap with snapToInterval.
const snapping = Platform.OS === 'web' ? { row: { scrollSnapType: 'x mandatory' } as unknown as ViewStyle, item: { scrollSnapAlign: 'center' } as unknown as ViewStyle } : undefined;

/** The room a picture has, and the largest whole picture that fits there. */
export function useStageSize(shape: Shape, peek = page.peek) {
  const { width, height } = useWindowDimensions();
  const [area, setArea] = useState<{ width: number; height: number; known?: boolean }>({ width, height: height < 640 ? page.guessShort : page.guess });
  const fits = Math.min((area.height - page.top - page.bottom) / ratioOf(shape), area.width - peek * 2);
  return {
    area, picture: Math.max(60, Math.floor(fits)),
    measure: (next: { width: number; height: number }) => {
      if (next.width && next.height) setArea(old => old.known && old.width === next.width && old.height === next.height ? old : { width: next.width, height: next.height, known: true });
    },
  };
}

export function Framed({ width, shape, children }: { width: number; shape: Shape; children: React.ReactNode }) {
  return <View style={[styles.framed, { width, height: width * ratioOf(shape) }]}>{children}</View>;
}

export function Stage({ theme, look, choose, shape, place, shown, photo }: {
  theme: Theme; look: Look; choose(look: Look): void; shape: Shape; place: Place; shown(look: Look): Shown; photo?: string;
}) {
  const reduced = useReduceMotion();
  const { area, picture, measure } = useStageSize(shape);
  const row = useRef<ScrollView>(null);
  const step = picture + page.gap;
  const index = looks.indexOf(look);
  // Where the row is on its way to, so the pictures it passes are never chosen.
  const heading = useRef<number | undefined>(undefined);
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const placed = useRef({ step, index });
  const [arriving] = useState(look === 'sunrise');
  useEffect(() => {
    const moved = placed.current.index !== index;
    const resized = placed.current.step !== step;
    placed.current = { step, index };
    if (moved || resized) heading.current = index;
    row.current?.scrollTo({ x: index * step, animated: moved && !resized && !reduced });
  }, [index, reduced, step]);
  useEffect(() => () => clearTimeout(resting.current), []);
  const rest = (x: number) => {
    clearTimeout(resting.current);
    resting.current = setTimeout(() => {
      const at = Math.max(0, Math.min(looks.length - 1, Math.round(x / step)));
      const to = heading.current;
      heading.current = undefined;
      if (to === undefined && at !== index) choose(looks[at]);
    }, 90);
  };
  const zoom = useSharedValue(1);
  const last = useRef<number | undefined>(undefined);
  useEffect(() => {
    // The first real measure is where it starts, not a change.
    const from = (last.current ?? picture) / picture;
    last.current = area.known ? picture : undefined;
    if (reduced || from === 1) { zoom.value = 1; return; }
    zoom.value = from;
    zoom.value = withSpring(1, page.settle);
    return () => cancelAnimation(zoom);
  }, [area.known, picture, reduced, zoom]);
  const zooming = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  return (
    <View style={styles.stage} onLayout={event => measure(event.nativeEvent.layout)} testID="outside-stage">
      <Animated.View style={[StyleSheet.absoluteFill, zooming]}>
        <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16} snapToInterval={step} decelerationRate="fast"
          contentOffset={{ x: index * step, y: 0 }} style={snapping?.row} onScroll={event => rest(event.nativeEvent.contentOffset.x)}
          contentContainerStyle={[styles.row, { paddingHorizontal: (area.width - picture) / 2 }]}>
          {looks.map(item => {
            const here = item === look;
            return (
              <View key={item} style={snapping?.item}>
                <Pressable disabled={here} focusable={false} tabIndex={-1} accessible={false} onPress={() => choose(item)} style={styles.still}>
                  <Framed width={picture} shape={shape}>
                    <Picture theme={theme} look={item} shape={shape} place={place} shown={shown(item)} photo={photo} width={picture} arriving={arriving && item === 'sunrise'} hidden={!here} />
                  </Framed>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, flexBasis: 0, overflow: 'hidden' },
  row: { alignItems: 'center', gap: page.gap, minWidth: page.full, paddingTop: page.top, paddingBottom: page.bottom },
  still: { cursor: 'auto' },
  framed: {
    borderRadius: page.radius, shadowColor: out.color.shadow, shadowOpacity: page.shadow.opacity, shadowRadius: page.shadow.radius,
    shadowOffset: { width: 0, height: page.shadow.y }, elevation: page.shadow.lift, backgroundColor: out.color.paper,
  },
});
