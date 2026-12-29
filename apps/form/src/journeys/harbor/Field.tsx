import React, { useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Journey } from '../model';
import { progressOf, toneOf } from './tone';
import { field, s, tones, type ToneName } from './tone.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

function Wash({ colors, settle, fade }: { colors: readonly [string, string]; settle: number; fade?: boolean }) {
  const id = 'wash' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return <Svg width="100%" height="100%" style={s.layer}>
    <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <Stop offset={0} stopColor={colors[0]} />
      <Stop offset={settle} stopColor={colors[1]} stopOpacity={fade ? 0 : 1} />
    </LinearGradient></Defs>
    <Rect width="100%" height="100%" fill={`url(#${id})`} />
  </Svg>;
}

/** Eases to a new strength. Under reduced motion it changes at once. */
function Strength({ value, ms, children }: { value: number; ms: number; children: React.ReactNode }) {
  const opacity = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    const change = Animated.timing(opacity, { toValue: value, duration: ms, easing: ms > field.change ? Easing.linear : Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    change.start();
    return () => change.stop();
  }, [opacity, value, ms]);
  return <Animated.View style={[s.layer, { opacity }]}>{children}</Animated.View>;
}

function Arrive({ ms, children }: { ms: number; children: React.ReactNode }) {
  const [value, set] = useState(ms ? 0 : 1);
  useEffect(() => set(1), []);
  return <Strength value={value} ms={ms}>{children}</Strength>;
}

/** The page itself: one color from edge to edge that changes with the workout. Every Harbor screen stands on it. */
export function Field({ j }: { j: Journey }) {
  const tone = toneOf(j);
  const [layers, stack] = useState<{ id: number; tone: ToneName }[]>([{ id: 0, tone }]);
  const top = layers[layers.length - 1];
  useEffect(() => {
    if (top.tone === tone) return;
    stack(current => [...current.slice(-1), { id: current[current.length - 1].id + 1, tone }]);
  }, [tone, top.tone]);
  const ms = j.quiet ? field.calm : field.change;
  const rest = j.run?.rest;
  // A rest starts dark and brightens until it is the color of the next set, so the page itself shows the time.
  const passed = rest ? 1 - rest.seconds / Math.max(1, rest.total) : 0;
  return <View testID={'field-' + tone} style={s.field} {...hidden}>
    {layers.map((layer, i) => <Arrive key={layer.id} ms={i ? ms : 0}>
      <Wash colors={tones[layer.tone].field} settle={field.settle} />
      {layer.tone === 'rest' && <Strength value={passed * field.dawn} ms={j.quiet || !rest || rest.paused ? 0 : 1000}>
        <Wash colors={tones.work.field} settle={field.settle} />
      </Strength>}
      {layer.tone === 'work' && <Strength value={progressOf(j) * field.warmth} ms={ms}>
        <Wash colors={[field.warm, field.warm]} settle={field.warmReach} fade />
      </Strength>}
    </Arrive>)}
  </View>;
}
