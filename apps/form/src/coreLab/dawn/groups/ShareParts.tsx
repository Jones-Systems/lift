// Small parts of the sharing pages: what they'll see, a few words, recent workouts, and the groups behind the card.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Session, Theme } from '../../contract';
import { Print } from '../../groups/art';
import { choiceProps } from '../../groups/choices';
import { Type } from '../../kit';
import { crew } from './crew.tokens';
import type { Landscape, Room } from './model';
import { lift } from './motion';
import { shareArt as art } from './workout.tokens';

export function ShareToggle({ theme, label, spoken, on, change, small = false }: {
  theme: Theme; label: string; spoken: string; on: boolean; change(on: boolean): void;
  /** Sits at the end of a heading instead of sharing a row. */
  small?: boolean;
}) {
  const reduced = useReduceMotion();
  const slide = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    slide.value = reduced ? Number(on) : withSpring(on ? 1 : 0, lift);
    return () => cancelAnimation(slide);
  }, [on, reduced, slide]);
  const { track, trackHeight, knob, off } = art.toggle;
  const edge = (trackHeight - knob) / 2;
  const green = theme.action;
  const rail = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(Math.max(0, Math.min(1, slide.value)), [0, 1], [off, green]) }));
  const ball = useAnimatedStyle(() => ({ transform: [{ translateX: edge + slide.value * (track - knob - edge * 2) }] }));
  return (
    <PressFeedback accessibilityRole="switch" accessibilityLabel={spoken} accessibilityState={{ checked: on }} onPress={() => change(!on)}
      style={[styles.toggle, small ? styles.small : styles.wide, { backgroundColor: on ? theme.soft : crew.color.sand }]}>
      <Type theme={theme} role="strong" style={styles.label}>{label}</Type>
      <Animated.View style={[{ width: track, height: trackHeight, borderRadius: trackHeight / 2 }, styles.track, rail]}>
        <Animated.View style={[{ width: knob, height: knob, borderRadius: knob / 2, backgroundColor: theme.onAction }, ball]} />
      </Animated.View>
    </PressFeedback>
  );
}

export function ShareWords({ theme, value, change }: { theme: Theme; value: string; change(text: string): void }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput value={value} onChangeText={change} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} multiline maxLength={240}
      accessibilityLabel="Add a few words, if you like" placeholder="Add a few words, if you like" placeholderTextColor={theme.muted} testID="share-words"
      style={[styles.field, { color: theme.ink, fontFamily: theme.body, backgroundColor: theme.card, borderColor: focused ? crew.color.own : crew.color.sandDeep },
        focused && styles.focus]} />
  );
}

function dayOf(at: number) {
  const start = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((start(Date.now()) - start(at)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-US', days < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' });
}

export function ShareRecent({ theme, sessions, selected, choose, inset }: {
  theme: Theme; sessions: readonly Session[]; selected: string; choose(id: string): void; inset: number;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Which workout?"
      style={{ marginHorizontal: -inset }} contentContainerStyle={[styles.recent, { paddingHorizontal: inset }]}>
      {sessions.map(session => {
        const day = dayOf(session.savedAt ?? session.startedAt);
        const on = session.id === selected;
        return (
          <PressFeedback key={session.id} accessibilityLabel={`${day}. ${session.plan.name}`} {...choiceProps('radio', on, () => choose(session.id))}
            style={[styles.chip, { backgroundColor: on ? theme.soft : crew.color.sand, borderColor: on ? theme.action : crew.color.sand }]}>
            <Type theme={theme} role="strong" style={styles.day}>{day}</Type>
            <Type theme={theme} role="caption" color={theme.muted}>{session.plan.name}</Type>
          </PressFeedback>
        );
      })}
    </ScrollView>
  );
}

function Peek({ theme, landscape, up: shown, right, tilt }: { theme: Theme; landscape: Landscape; up: boolean; right: number; tilt: number }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? Number(shown) : withSpring(shown ? 1 : 0, lift);
    return () => cancelAnimation(up);
  }, [reduced, shown, up]);
  const { size, out } = art.peek;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: size - out * up.value }, { rotate: `${tilt * up.value}deg` }] }));
  return (
    <Animated.View style={[styles.peek, { right, width: size, height: size }, rise]}>
      <Print theme={theme} art={landscape} size={size} />
    </Animated.View>
  );
}

/** The chosen groups come up behind the card, so it is plain where it is going. */
export function ShareStage({ theme, rooms, chosen, children }: { theme: Theme; rooms: readonly Room[]; chosen: readonly string[]; children: ReactNode }) {
  const step = Math.min(art.peek.size * 0.8, 132 / Math.max(1, rooms.length));
  return (
    <View>
      <View style={styles.behind}>
        <View style={styles.only}>
          <Icon name="eye" size={18} color={theme.muted} />
          <Type theme={theme} role="caption" color={theme.muted} style={styles.shrink}>Only you can see this preview</Type>
        </View>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {rooms.map(({ group }, i) => (
            <Peek key={group.id} theme={theme} landscape={group.art} up={chosen.includes(group.id)} right={art.block + i * step}
              tilt={i % 2 ? -art.peek.tilt : art.peek.tilt} />
          ))}
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1, minWidth: 0 },
  wide: { flexGrow: 1, flexBasis: '40%' },
  small: { minHeight: art.toggle.small },
  label: { flexShrink: 1, fontSize: art.toggle.label, lineHeight: art.toggle.labelLead },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: art.close * 1.5,
    minHeight: art.toggle.height, borderRadius: art.toggle.radius, paddingLeft: art.toggle.pad, paddingRight: art.close * 2 },
  track: { justifyContent: 'center' },
  field: { minHeight: art.field.height, borderRadius: art.field.radius, borderWidth: art.field.line, paddingHorizontal: art.field.pad,
    paddingVertical: art.field.top, fontSize: art.field.size, lineHeight: art.field.lead },
  focus: { outlineWidth: 0, borderWidth: art.line },
  recent: { gap: art.gap },
  chip: { minHeight: art.chip.height, borderRadius: art.chip.radius, borderWidth: art.line, paddingHorizontal: art.chip.pad, justifyContent: 'center' },
  day: { fontSize: art.field.size, lineHeight: art.field.lead },
  behind: { minHeight: art.peek.caption, justifyContent: 'flex-end', paddingBottom: art.close * 2, paddingRight: art.peek.size },
  only: { flexDirection: 'row', alignItems: 'center', gap: art.close * 2 },
  peek: { position: 'absolute', bottom: 0 },
});
