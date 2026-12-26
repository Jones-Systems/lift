import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { Button, Choice, p, Txt, useLarge } from './kit';
import type { Span } from './model';
import { settle, Stride, Tap, useStill } from './motion';
import type { Exercise } from './progressData';
import { g } from './progress.tokens';

const spans: [Span, string][] = [['week', 'Week'], ['month', 'Month'], ['lifetime', 'Lifetime']];

/** Week, month or lifetime. The marker runs along one lane to the choice. */
export function SpanLane({ span, onChange }: { span: Span; onChange(span: Span): void }) {
  const still = useStill();
  const large = useLarge();
  const [width, setWidth] = useState(0);
  const at = spans.findIndex(([key]) => key === span);
  const place = useSharedValue(at);
  useEffect(() => { place.value = still ? at : withSpring(at, settle); }, [at, place, still]);
  const each = Math.max(0, width - g.span.inset * 2) / spans.length;
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * each }] }));
  // The marker carries its own light copy of the words, so a word changes colour exactly where the marker covers it.
  const inside = useAnimatedStyle(() => ({ transform: [{ translateX: -place.value * each }] }));
  if (large) {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel="Time shown" style={s.wrap}>
        {spans.map(([key, label]) => <Choice key={key} label={label} selected={key === span} onPress={() => onChange(key)} testID={`span-${key}`} />)}
      </View>
    );
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Time shown" style={s.spans} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <Animated.View pointerEvents="none" style={[s.marker, { width: each }, marker]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[s.copy, { width: each * spans.length }, inside]}>
          {spans.map(([key, label]) => <View key={key} style={s.span} aria-hidden><Txt role="strong" color={p.theme.paper}>{label}</Txt></View>)}
        </Animated.View>
      </Animated.View>}
      {spans.map(([key, label]) => (
        <Tap key={key} role="radio" label={label} state={{ checked: key === span }} feel="selection" onPress={() => onChange(key)} style={s.span} testID={`span-${key}`}>
          <Txt role="strong">{label}</Txt>
        </Tap>
      ))}
    </View>
  );
}

/** One calm chip for each exercise. The bead on it is the key to the colours in the bars. */
export function ExerciseChips({ exercises, picked, onPick }: { exercises: readonly Exercise[]; picked?: string; onPick(id?: string): void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips} accessibilityRole="radiogroup" accessibilityLabel="Exercise shown">
      <Tap role="radio" label="All exercises" state={{ checked: !picked }} feel="selection" onPress={() => onPick()} style={[s.chip, !picked && s.chipOn]} testID="filter-all">
        <Txt role="strong" color={picked ? p.theme.ink : p.theme.paper}>All exercises</Txt>
      </Tap>
      {exercises.map(one => {
        const on = one.id === picked;
        return (
          <Tap key={one.id} role="radio" label={one.name} state={{ checked: on }} feel="selection" onPress={() => onPick(on ? undefined : one.id)}
            style={[s.chip, on && s.chipOn]} testID={`filter-${one.id}`}>
            <View style={[s.bead, { backgroundColor: one.fill }, on && s.beadOn]} />
            <Txt role="strong" color={on ? p.theme.paper : p.theme.ink}>{one.name}</Txt>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

const ideas: [string, number][] = [['Stair calf raises', 3], ['Counter push-ups', 4], ['Sit-to-stands', 5], ['Bridges by the sofa', 4]];

/** Adds a snack that has already happened to the minutes above, and takes it back if that was a slip. */
export function AddSnack({ onAdd, onUndo }: { onAdd(name: string, minutes: number): string; onUndo(id: string): void }) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<{ id: string; name: string; minutes: number }>();
  return (
    <View style={s.snacks}>
      {added ? (
        <View style={s.added}>
          <Txt role="detail" style={s.grow} live>Nice, {added.minutes} more minutes from {added.name.toLowerCase()}.</Txt>
          <Button compact kind="plain" label="Undo" onPress={() => { onUndo(added.id); setAdded(undefined); }} testID="snack-undo" />
        </View>
      ) : open ? (
        <Txt role="detail">A snack is a few minutes of movement in your day. Did you do one of these?</Txt>
      ) : null}
      {open && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
          {ideas.map(([name, minutes], i) => (
            <Stride key={name} from="right" index={i} far={24}>
              <Tap label={`Add ${name}, ${minutes} minutes`} onPress={() => { setAdded({ id: onAdd(name, minutes), name, minutes }); setOpen(false); }}
                style={[s.chip, s.onColor]} testID={`snack-${i}`}>
                <Icon name="plus" size={p.size.iconS} color={p.theme.ink} />
                <Txt role="strong">{name}, {minutes} min</Txt>
              </Tap>
            </Stride>
          ))}
        </ScrollView>
      )}
      <Tap label={open ? 'Close the snack ideas' : 'Add a snack'} state={{ expanded: open }} onPress={() => { setOpen(!open); setAdded(undefined); }} style={[s.chip, s.onColor, s.start]} testID="add-snack">
        <Icon name={open ? 'x' : 'plus'} size={p.size.iconS} color={p.theme.ink} />
        <Txt role="strong">{open ? 'Close' : added ? 'Add another snack' : 'Add a snack'}</Txt>
      </Tap>
    </View>
  );
}

const s = StyleSheet.create({
  added: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  grow: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  spans: { flexDirection: 'row', padding: g.span.inset, borderRadius: p.radius.pill, backgroundColor: p.theme.soft },
  span: { flex: 1, minHeight: p.size.touch, alignItems: 'center', justifyContent: 'center' },
  marker: { position: 'absolute', left: g.span.inset, top: g.span.inset, bottom: g.span.inset, borderRadius: p.radius.pill, backgroundColor: p.theme.ink, overflow: 'hidden', zIndex: 1 },
  copy: { flexDirection: 'row' },
  bleed: { marginHorizontal: -p.space.l, flexGrow: 0 },
  chips: { gap: p.space.s, paddingHorizontal: p.space.l },
  chip: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, minHeight: p.size.touch, paddingHorizontal: p.space.ml, borderRadius: p.radius.pill, backgroundColor: p.theme.soft },
  chipOn: { backgroundColor: p.theme.ink },
  bead: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot / 2 },
  beadOn: { borderWidth: p.size.ring, borderColor: p.theme.paper, width: p.size.dot + p.size.ring * 2, height: p.size.dot + p.size.ring * 2, borderRadius: p.size.dot },
  snacks: { gap: p.space.m },
  start: { alignSelf: 'flex-start' },
  onColor: { backgroundColor: p.theme.card },
});
