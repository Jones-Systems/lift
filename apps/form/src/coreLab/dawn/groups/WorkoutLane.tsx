// A row that goes sideways. Whatever does not fit melts away at the edge, so it reads as "more this way" and never as a cut.
import { forwardRef, useId, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { workoutArt as art } from './workout.tokens';

function Edge({ color, right = false, more }: { color: string; right?: boolean; more: SharedValue<number> }) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  // It clears as the row reaches its end, so the last item is never dimmed.
  const show = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, more.value / art.lane.clear)) }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[styles.edge, right ? styles.right : styles.left, show]}>
      <Svg width="100%" height="100%" viewBox="0 0 10 10" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`edge${id}`} x1={right ? '0' : '1'} y1="0" x2={right ? '1' : '0'} y2="0">
            <Stop offset="0" stopColor={color} stopOpacity={0} /><Stop offset="0.7" stopColor={color} /><Stop offset="1" stopColor={color} />
          </LinearGradient>
        </Defs>
        <Rect width={10} height={10} fill={`url(#edge${id})`} />
      </Svg>
    </Animated.View>
  );
}

export const WorkoutLane = forwardRef<ScrollView, Pick<ScrollViewProps, 'accessibilityRole' | 'accessibilityLabel' | 'contentContainerStyle'> & {
  /** What the row lies on. */
  color: string; style?: StyleProp<ViewStyle>; children: ReactNode;
}>(function WorkoutLane({ color, style, children, ...rest }, ref) {
  const at = useSharedValue(0);
  const view = useSharedValue(0);
  const content = useSharedValue(0);
  const before = useSharedValue(0);
  const after = useSharedValue(0);
  const measure = () => {
    before.value = at.value;
    after.value = view.value ? content.value - view.value - at.value : 0;
  };
  return (
    <View style={style}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16} {...rest}
        onLayout={event => { view.value = event.nativeEvent.layout.width; measure(); }}
        onContentSizeChange={width => { content.value = width; measure(); }}
        onScroll={event => { at.value = event.nativeEvent.contentOffset.x; measure(); }}>
        {children}
      </ScrollView>
      <Edge color={color} more={before} />
      <Edge color={color} more={after} right />
    </View>
  );
});

const styles = StyleSheet.create({
  edge: { position: 'absolute', top: 0, bottom: 0, width: art.lane.edge },
  left: { left: 0 },
  right: { right: 0 },
});
