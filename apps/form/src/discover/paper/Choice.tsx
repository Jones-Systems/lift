import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { useCalm, useSkin, Words } from '../theme';
import { glide, Tap } from './motion';
import { p } from './paper.tokens';

/**
 * A few choices side by side. One light travels from the old choice to the new one, which is how this whole design moves.
 * `fill` shares the width, `stack` gives each its own line for large letters; otherwise each choice is as wide as its words, for a row that scrolls or wraps.
 */
export function Choice<Id extends string | number>({ label, options, value, onChange, fill, stack, style }: {
  label: string; options: readonly { id: Id; label: string; /** Read aloud when the short label is not enough. */ say?: string }[]; value: Id; onChange(id: Id): void;
  fill?: boolean; stack?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const skin = useSkin();
  const calm = useCalm();
  // One ink reads on both the light and the ground, so no word is lost while the light passes under it.
  const light = skin.tone === 'deep' ? skin.line : skin.sun;
  const [spots, setSpots] = useState<Partial<Record<string, { x: number; y: number; w: number; h: number }>>>({});
  const spot = spots[String(value)];
  const at = useRef({ x: new Animated.Value(0), y: new Animated.Value(0), w: new Animated.Value(0) }).current;
  const placed = useRef(false);
  useEffect(() => {
    if (!spot) return;
    if (!placed.current || calm) { placed.current = true; at.x.setValue(spot.x); at.y.setValue(spot.y); at.w.setValue(spot.w); return; }
    const go = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: 320, easing: glide, useNativeDriver: false, isInteraction: false });
    const all = Animated.parallel([go(at.x, spot.x), go(at.y, spot.y), go(at.w, spot.w)]);
    all.start();
    return () => all.stop();
  }, [spot?.x, spot?.y, spot?.w, calm, at]);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[p.choice, stack ? p.choiceStack : fill ? p.choiceFill : p.choiceWrap, { backgroundColor: skin.quiet }, style]}>
    {spot && <Animated.View pointerEvents="none" style={[p.choiceLight, { backgroundColor: light, height: spot.h, left: at.x, top: at.y, width: at.w }]} />}
    {options.map(option => {
      const on = option.id === value;
      return <View key={option.id} style={fill && !stack ? p.choiceShare : undefined} onLayout={({ nativeEvent: { layout: l } }) =>
        setSpots(was => ({ ...was, [String(option.id)]: { x: l.x, y: l.y, w: l.width, h: l.height } }))}>
        <Tap label={option.say ?? option.label} role="radio" state={{ checked: on }} lift={0} onPress={() => { if (!on) haptic('selection'); onChange(option.id); }}>
          <View style={[p.choiceItem, fill && p.choiceItemFill, on && !spot && { backgroundColor: light }]}><Words as="label" bold={on} center color={skin.ink}>{option.label}</Words></View>
        </Tap>
      </View>;
    })}
  </View>;
}
