// Small parts of the sharing pages: what they'll see, a few words, recent workouts, and what was just taken back.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Session, Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { fromSession, listed } from './model';
import { lift } from './motion';
import { shareArt as art } from './workout.tokens';
import { WorkoutLane } from './WorkoutLane';
import { WorkoutDisc } from './WorkoutMarks';

export function ShareToggle({ theme, label, detail, art: picture, spoken, on, change }: {
  theme: Theme; label: string; spoken: string; on: boolean; change(on: boolean): void;
  /** A line under the label, and a small picture before it, for a choice that stands on its own. */
  detail?: string; art?: ReactNode;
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
    <PressFeedback accessibilityRole="switch" accessibilityLabel={spoken} accessibilityHint={detail} accessibilityState={{ checked: on }} onPress={() => change(!on)}
      style={[styles.toggle, styles.wide, !!detail && styles.tall, { backgroundColor: on ? theme.soft : crew.color.sand }]}>
      {picture}
      <View style={[styles.shrink, !!detail && styles.fill]}>
        <Words theme={theme} role="strong" style={styles.label}>{label}</Words>
        {!!detail && <Words theme={theme} role="note" color={theme.muted}>{detail}</Words>}
      </View>
      <Animated.View style={[{ width: track, height: trackHeight, borderRadius: trackHeight / 2 }, styles.track, rail]}>
        <Animated.View style={[{ width: knob, height: knob, borderRadius: knob / 2, backgroundColor: theme.onAction }, ball]} />
      </Animated.View>
    </PressFeedback>
  );
}

function dayOf(at: number) {
  const start = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((start(Date.now()) - start(at)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-US', days < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' });
}

/** Which finished workout, told apart by its day, its first exercise and what was in it. */
export function ShareRecent({ theme, sessions, selected, choose, inset }: {
  theme: Theme; sessions: readonly Session[]; selected: string; choose(id: string): void; inset: number;
}) {
  const lane = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  // A workout that was only peeking in from the side comes all the way into view.
  useEffect(() => { lane.current?.scrollTo({ x: Math.max(0, (places.current[selected] ?? 0) - inset * 2), animated: true }); }, [inset, selected]);
  return (
    <View style={styles.which}>
      <Words theme={theme} role="strong">Which workout?</Words>
      <WorkoutLane ref={lane} color={theme.paper} accessibilityRole="radiogroup" accessibilityLabel="Which workout?"
        style={{ marginHorizontal: -inset }} contentContainerStyle={[styles.recent, { paddingHorizontal: inset }]}>
        {sessions.map(session => {
          const day = dayOf(session.savedAt ?? session.startedAt);
          const on = session.id === selected;
          const { moves, minutes = 0 } = fromSession(session, 'lb');
          const what = moves.length === 1 ? moves[0].name : `${moves.length} exercises, ${minutes} min`;
          return (
            <View key={session.id} onLayout={event => { places.current[session.id] = event.nativeEvent.layout.x; }}>
              <PressFeedback accessibilityLabel={`${day}. ${session.plan.name}. ${what}`} {...choiceProps('radio', on, () => choose(session.id))}
                style={[styles.chip, { backgroundColor: on ? theme.soft : theme.card, borderColor: on ? theme.action : crew.color.sandDeep }]}>
                {!!moves[0] && <WorkoutDisc theme={theme} movement={moves[0].movement} size={art.chip.disc} selected={on} />}
                <View style={styles.shrink}>
                  <Words theme={theme} role="strong" style={styles.day}>{day}</Words>
                  <Words theme={theme} role="note" color={theme.muted}>{what}</Words>
                </View>
              </PressFeedback>
            </View>
          );
        })}
      </WorkoutLane>
    </View>
  );
}

/** Exactly what the crew is about to see, and what they are not. It changes with the switches above it. */
export function ShareSees({ theme, name, time, weights, hasTime = false, hasWeights, one = false }: {
  theme: Theme;
  /** The name they know the person by. */
  name?: string; time?: boolean; weights: boolean; hasTime?: boolean; hasWeights: boolean;
  /** A single exercise instead of a workout. */
  one?: boolean;
}) {
  const seen = [one ? 'exercise' : 'exercises', 'sets', 'reps', ...(hasTime && time ? ['time'] : []), ...(hasWeights && weights ? ['the weight on each set'] : [])];
  const kept = [...(hasTime && !time ? ['time'] : []), ...(hasWeights && !weights ? ['weights'] : [])];
  return (
    <View accessibilityLiveRegion="polite" aria-live="polite">
      <Words theme={theme}>{`They’ll see ${name ? `${name}’s` : 'your'} ${listed(seen, seen.length)}.${kept.length ? ` They won’t see your ${kept.join(' or ')}.` : ''}`}</Words>
    </View>
  );
}

/** The way out of the crew. It looks like none of the choices above it, because it goes somewhere else. */
export function ShareOutside({ theme, place, none, onPress }: { theme: Theme; place?: string; /** There is no crew to leave out. */ none?: boolean; onPress(): void }) {
  const line = `Makes a picture to post or text.${none ? '' : ` ${place ?? 'Your crew'} won’t get it.`}`;
  return (
    <View style={styles.leave}>
      <View style={styles.or}>
        <View style={styles.rule} /><Words theme={theme} role="note" color={theme.muted}>or somewhere else entirely</Words><View style={styles.rule} />
      </View>
      <PressFeedback kind="row" accessibilityLabel="Share outside Form" accessibilityHint={line}
        onPress={onPress} style={[styles.out, { borderColor: theme.action }]} testID="share-outside-open">
        <Icon name="external-link" size={22} color={theme.action} />
        <View style={styles.fill}>
          <Words theme={theme} role="strong" color={theme.action}>Share outside Form</Words>
          <Words theme={theme} role="note" color={theme.muted}>{line}</Words>
        </View>
        <Icon name="chevron-right" size={21} color={theme.action} />
      </PressFeedback>
    </View>
  );
}

/** One line after taking something back, with the way to undo it. Once someone chooses again it folds away by itself. */
export function ShareTaken({ theme, from, gone, putBack }: { theme: Theme; from: string; gone: boolean; putBack(): void }) {
  const reduced = useReduceMotion();
  const [tall, measure] = useState(0);
  const [spoken, say] = useState('');
  const line = `Taken back from ${from}.`;
  const left = useSharedValue(1);
  // A change inside a region that is already there is what gets read out.
  useEffect(() => {
    const wait = setTimeout(() => say(line), 120);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(line);
    return () => clearTimeout(wait);
  }, [line]);
  useEffect(() => {
    left.value = reduced ? Number(!gone) : withTiming(Number(!gone), { duration: 260, easing: Easing.inOut(Easing.quad) });
    return () => cancelAnimation(left);
  }, [gone, left, reduced]);
  const fold = useAnimatedStyle(() => ({ height: tall * left.value }));
  return (
    <Animated.View style={[styles.fold, tall > 0 && fold]}>
      <View style={tall > 0 && styles.pinned} onLayout={event => measure(event.nativeEvent.layout.height)}>
        <View style={styles.taken} aria-hidden={gone} accessibilityElementsHidden={gone} importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}>
          <Words theme={theme} role="note" style={styles.shrink}>{line}</Words>
          <PressFeedback accessibilityLabel="Put it back" disabled={gone} onPress={putBack} style={styles.putBack}>
            <Words theme={theme} role="noteStrong" color={theme.action}>Put it back</Words>
          </PressFeedback>
        </View>
      </View>
      <View accessibilityLiveRegion="polite" aria-live="polite" style={styles.spoken}><Words theme={theme}>{gone ? '' : spoken}</Words></View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1, minWidth: 0 },
  wide: { flexGrow: 1, maxWidth: '100%' },
  tall: { paddingVertical: art.gap, gap: art.gap },
  label: { flexShrink: 1, fontSize: art.toggle.label, lineHeight: art.toggle.labelLead },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: art.close * 1.5,
    minHeight: art.toggle.height, borderRadius: art.toggle.radius, paddingLeft: art.toggle.pad, paddingRight: art.close * 2 },
  track: { justifyContent: 'center' },
  fill: { flex: 1, minWidth: 0 },
  leave: { gap: art.gap, paddingTop: art.block },
  or: { flexDirection: 'row', alignItems: 'center', gap: art.gap },
  rule: { flex: 1, height: art.hair, backgroundColor: crew.color.sandDeep },
  out: { flexDirection: 'row', alignItems: 'center', gap: art.gap, borderWidth: art.field.line, borderRadius: art.field.radius,
    paddingHorizontal: art.field.pad, paddingVertical: art.gap },
  which: { gap: art.close * 2 },
  recent: { gap: art.gap },
  chip: { flexDirection: 'row', alignItems: 'center', gap: art.close * 2, minHeight: art.chip.height, borderRadius: art.chip.radius, borderWidth: art.line,
    paddingLeft: art.chip.near, paddingRight: art.chip.pad, paddingVertical: art.chip.near },
  day: { fontSize: art.field.size, lineHeight: art.field.lead },
  fold: { overflow: 'hidden' },
  pinned: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  taken: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: art.close, paddingBottom: art.close },
  putBack: { minHeight: art.toggle.small, justifyContent: 'center' },
  spoken: { position: 'absolute', width: art.offscreen, height: art.offscreen, overflow: 'hidden', opacity: 0 },
});
