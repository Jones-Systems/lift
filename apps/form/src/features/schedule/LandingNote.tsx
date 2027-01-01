// The quiet "moving here" line: shown on the day a one-off move in flight lands on ("Moving Upper here…") and on the
// day it leaves ("Moving to Fri, Dec 11…"), until the server answers. A slow breathing dot says it is in progress;
// under Reduce Motion the dot stays still. Spoken once, politely, when it appears.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { SC } from './copy';
import { formatDay, type CivilDate } from './dates';
import { useScheduleLanding, type ScheduleLanding } from './landing';
import { Entrance } from '../shared/motionPrimitives';
import { motionDuration, timingConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { Txt } from '../shared/ui';

/** What the in-flight move means for `date`: it lands here, it leaves from here, or nothing. */
export function landingText(landing: ScheduleLanding | null, date: CivilDate | null): string | null {
  if (!landing || !date || landing.fromDate === landing.toDate) return null;
  if (landing.toDate === date) return SC.movingHere(landing.planName);
  if (landing.fromDate === date) return SC.movingTo(formatDay(landing.toDate, 'short'));
  return null;
}

function Breath({ color }: { color?: string }) {
  const reduce = useReduceMotion();
  const level = useSharedValue<number>(t.opacity.visible);
  useEffect(() => {
    if (reduce) { cancelAnimation(level); level.value = t.opacity.visible; return; }
    level.value = withRepeat(withSequence(
      withTiming(t.opacity.chromeTrack, timingConfig(motionDuration.highlightFade / 2, reduce)),
      withTiming(t.opacity.visible, timingConfig(motionDuration.highlightFade / 2, reduce))), -1);
    return () => cancelAnimation(level);
  }, [reduce]);
  const style = useAnimatedStyle(() => ({ opacity: level.value }));
  return <Reanimated.View style={[s.dot, color ? { backgroundColor: color } : null, style]} />;
}

export function LandingNote({ date, testID = 'a-landing-note', color }: { date: CivilDate | null; testID?: string; color?: string }) {
  const text = landingText(useScheduleLanding(), date);
  if (!text) return null;
  return (
    <Entrance from="fade">
      <View testID={testID} style={s.row} accessible accessibilityRole="text" accessibilityLiveRegion="polite" accessibilityLabel={text}>
        <Breath color={color} />
        <Txt role="meta" tone="action" style={color ? { color } : undefined}>{text}</Txt>
      </View>
    </Entrance>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  dot: { width: L.dayPicker.statusSize / 2, height: L.dayPicker.statusSize / 2, borderRadius: t.radius.capsule, backgroundColor: t.color.action },
});
