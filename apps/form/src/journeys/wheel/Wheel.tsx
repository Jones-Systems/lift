import React, { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { displayNumber, indexAt, nearestRow, type WheelProps } from './model';
import { s, wheel } from './tokens';

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

export function Wheel({ ref, rows, initial, label, suffix, rowHeight, flank, ink, reduceMotion }: WheelProps) {
  const start = rows.indexOf(initial);
  const list = useRef<Animated.FlatList<number | null>>(null);
  const [position] = useState(() => new Animated.Value(start * rowHeight));
  const [settled, setSettled] = useState(start);
  const observed = useRef(start);
  const dragging = useRef(false);
  const ticked = useRef(false);
  const previousHeight = useRef(rowHeight);


  const stops = useMemo(() => {
    const padding = Array<null>(flank).fill(null);
    return [...padding, ...rows, ...padding];
  }, [flank, rows]);

  const observe = useCallback((event: ScrollEvent) => {
    if (!dragging.current) return;
    const y = event.nativeEvent.contentOffset.y;
    if (!Number.isFinite(y)) return;
    const next = indexAt(y, rowHeight, rows.length);
    if (next !== observed.current && !ticked.current) {
      ticked.current = true;
      haptic('selection');
    }
    observed.current = next;
  }, [rowHeight, rows.length]);
  const onScroll = useMemo(() => Animated.event<NativeScrollEvent>(
    [{ nativeEvent: { contentOffset: { y: position } } }], { useNativeDriver: true, listener: observe },
  ), [observe, position]);
  const finish = (event: ScrollEvent) => {
    if (!dragging.current) return;
    observe(event);
    setSettled(observed.current);
  };

  const spin = useCallback((index: number, animated: boolean) => {
    if (index < 0 || index >= rows.length) return;
    // A tap or accessibility adjustment interrupts an earlier fling. Ignore its
    // trailing events until the next actual drag starts.
    dragging.current = false;
    if (observed.current !== index) haptic('selection');
    observed.current = index;
    setSettled(index);
    // An animated spin drives the depth effect from its own scroll events.
    if (!animated) position.setValue(index * rowHeight);
    list.current?.scrollToOffset({ offset: index * rowHeight, animated });
  }, [position, rowHeight, rows.length]);
  const select = useCallback((index: number) => spin(index, false), [spin]);

  // Done can arrive after a scroll sample but before drag or momentum ends.
  // Never commit a projected destination or wait for a React render to catch up.
  useImperativeHandle(ref, () => ({
    read: () => rows[observed.current],
    nudge: (delta: number) => spin(nearestRow(rows, rows[observed.current] + delta), !reduceMotion),
  }), [rows, spin, reduceMotion]);

  useLayoutEffect(() => {
    if (previousHeight.current === rowHeight) return;
    previousHeight.current = rowHeight;
    select(observed.current);
  }, [rowHeight, select]);

  useLayoutEffect(() => () => { dragging.current = false; }, []);

  return (
    <View style={s.fill} accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: rows[0], max: rows[rows.length - 1], now: rows[settled], text: `${rows[settled]} ${suffix}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName === 'increment') select(observed.current + 1);
        if (actionName === 'decrement') select(observed.current - 1);
      }}>
      <Animated.FlatList<number | null>
        ref={list} testID="quantity-scroll" accessible={false} importantForAccessibility="no-hide-descendants"
        data={stops} keyExtractor={(_, i) => String(i)}
        initialScrollIndex={start} initialNumToRender={18}
        getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
        snapToInterval={rowHeight} decelerationRate="normal" bounces={false} showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never" scrollsToTop={false} scrollEventThrottle={16}
        onScrollBeginDrag={() => { dragging.current = true; ticked.current = false; }}
        onScroll={onScroll}
        onScrollEndDrag={finish}
        onMomentumScrollEnd={(event) => { finish(event); dragging.current = false; }}
        renderItem={({ item, index }) => {
          if (item === null) return <View style={{ height: rowHeight }} />;
          const stop = index - flank;
          const inputRange = [-2, -1, 0, 1, 2].map(delta => (stop + delta) * rowHeight);
          const opacity = position.interpolate({ inputRange, outputRange: wheel.opacity, extrapolate: 'clamp' });
          const scale = position.interpolate({ inputRange, outputRange: wheel.scale, extrapolate: 'clamp' });
          return (
            <Pressable testID={`quantity-row-${item}`} accessible={false} onPress={() => spin(stop, !reduceMotion)}
              style={[s.row, { height: rowHeight }]}>
              <Animated.Text accessible={false} adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={wheel.maxScale}
                style={[s.digit, { color: ink, opacity }, !reduceMotion && { transform: [{ scale }] }]}>
                {displayNumber(item)}
              </Animated.Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
