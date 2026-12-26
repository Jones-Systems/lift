import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { displayLoad, formatNumber, kgFromDisplay, loadStep } from '../../features/training/model';
import type { Profile } from '../contract';
import { Button, laneFor, p, Round, Txt, useLarge, useTextScale } from './kit';
import { moveWords, plural, setWords, weightWord, type PaceMove, type Target } from './model';
import { Counter, Hop, run, settle, Tap, useStill } from './motion';
import { e } from './edit.tokens';
import { g } from './plan.tokens';
import { MoveFacts, Pose } from './planMove';
import { Unroll } from './planUnroll';

type Unit = Profile['unit'];
type Tone = ReturnType<typeof laneFor>;

/** A row that has just changed places glides over from where it was. */
export function Mover({ beat, by, children }: { beat: number; by: number; children: ReactNode }) {
  const still = useStill();
  const off = useSharedValue(0);
  const seen = useRef(beat);
  useEffect(() => {
    if (seen.current === beat) return;
    seen.current = beat;
    if (still || !by) return;
    off.value = by;
    off.value = withSpring(0, settle);
  }, [beat, by, off, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: off.value }] }));
  return <Animated.View style={motion}>{children}</Animated.View>;
}

/** Round minus and plus with the number turning over between them. */
function Dial({ label, value, unit, tone, down, up, atLeast, atMost, testID }: {
  label: string; value: string; unit: string; tone: Tone; down(): void; up(): void; atLeast: boolean; atMost: boolean; testID: string;
}) {
  const large = useLarge();
  return (
    <View style={[s.dial, large && s.alone]}>
      <Txt role="small" color={tone.deep} center>{label}</Txt>
      <View style={s.dialRow}>
        <Round icon="minus" label={`Less, ${label.toLowerCase()}`} fill={p.theme.card} onPress={down} disabled={atLeast} testID={`${testID}-less`} />
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${unit}`} style={s.value}>
          <Counter value={value} size={e.dial.number} align="center" />
          <Txt role="small" center>{unit}</Txt>
        </View>
        <Round icon="plus" label={`More, ${label.toLowerCase()}`} fill={p.theme.card} onPress={up} disabled={atMost} testID={`${testID}-more`} />
      </View>
    </View>
  );
}

/** One set in the row of steps. The chosen one takes the exercise's full colour. */
function SetChoice({ set, index, least, tone, unit, chosen, choose }: {
  set: Target; index: number; least: number; tone: Tone; unit: Unit; chosen: boolean; choose(): void;
}) {
  const scale = Math.max(1, useTextScale());
  return (
    <Tap role="radio" label={`Set ${index + 1}. ${setWords(set, unit)}`} state={{ checked: chosen }} feel="selection" onPress={choose} testID={`edit-set-${index + 1}`}
      style={[s.step, { backgroundColor: chosen ? tone.fill : p.theme.paper, minWidth: e.step.wide * scale,
        minHeight: (e.step.tall + Math.min(e.step.most, set.reps - least) * e.step.grow) * scale }]}>
      <Txt role="small" color={chosen ? p.theme.ink : tone.deep}>{`Set ${index + 1}`}</Txt>
      <Hop beat={`${set.reps}/${set.kg}`} height={6} style={s.middle}>
        <Txt role="strong">{plural(set.reps, 'rep')}</Txt>
        <Txt role="small">{weightWord(set.kg, unit)}</Txt>
      </Hop>
    </Tap>
  );
}

/** The row's own colour, which only the open exercise shows. It reaches the edge of the page, like a lane. */
function Bed({ open, tone }: { open: boolean; tone: Tone }) {
  const still = useStill();
  const shown = useSharedValue(open ? 1 : 0);
  useEffect(() => { shown.value = still ? Number(open) : withTiming(Number(open), run(open ? 160 : 260)); }, [open, shown, still]);
  const motion = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Animated.View pointerEvents="none" style={[s.bed, { backgroundColor: tone.bed }, motion]} />;
}

export function EditLane({ move, index, last, only, unit, open, toggle, chosen, choose, change, everySet, addSet, dropSet, shift, swap, remove }: {
  move: PaceMove; index: number; last: boolean; only: boolean; unit: Unit; open: boolean; toggle(): void;
  chosen: number; choose(index: number): void; change(change: Partial<Target>): void; everySet(): void;
  addSet(): void; dropSet(): void; shift(by: -1 | 1): void; swap(): void; remove(): void;
}) {
  const tone = laneFor(move);
  const large = useLarge();
  const strip = useRef<ScrollView>(null);
  const count = move.targets.length;
  const at = Math.min(chosen, count - 1);
  const set = move.targets[at];
  const least = Math.min(...move.targets.map(target => target.reps));
  const shown = displayLoad(set.kg, unit);
  const step = loadStep(unit);
  const alike = move.targets.every(target => target.reps === set.reps && target.kg === set.kg);
  const seen = useRef(count);
  useEffect(() => {
    // A new set lands at the end of the row, which may be past the edge.
    if (count > seen.current) strip.current?.scrollToEnd({ animated: true });
    seen.current = count;
  }, [count]);
  return (
    <View style={s.lane}>
      <Bed open={open} tone={tone} />
      <Tap testID={`edit-move-${move.id}`} label={`${move.name}. ${moveWords(move, unit)}`} hint={open ? 'Closes it' : 'Opens it to change'}
        state={{ expanded: open }} feel="selection" give={0.985} onPress={toggle} style={s.row}>
        <View style={s.figure} pointerEvents="none"><Pose move={move} size={e.row.figure} /></View>
        <View style={s.words}>
          <Txt role="lead">{move.name}</Txt>
          <MoveFacts move={move} unit={unit} color={open ? tone.deep : p.theme.muted} />
        </View>
        <Icon name={open ? 'chevron-up' : 'pencil'} size={open ? p.size.icon : p.size.iconS} color={open ? tone.deep : p.theme.muted} />
      </Tap>
      <Unroll open={open} roll={tone.bed}>
        <View style={s.panel}>
          <View style={s.sets}>
            <Txt role="strong" live style={s.count}>{plural(count, 'set')}</Txt>
            <Round icon="minus" label="Remove the last set" fill={p.theme.card} onPress={dropSet} disabled={count <= 1} testID="edit-set-less" />
            <Round icon="plus" label="Add a set" fill={p.theme.card} onPress={addSet} disabled={count >= 6} testID="edit-set-more" />
          </View>
          <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.stripRow}
            accessibilityRole="radiogroup" accessibilityLabel="Which set to change">
            {move.targets.map((target, i) => (
              <SetChoice key={i} set={target} index={i} least={least} tone={tone} unit={unit} chosen={i === at} choose={() => choose(i)} />
            ))}
          </ScrollView>
          <View style={s.dials}>
            <Dial label={`Reps in set ${at + 1}`} value={String(set.reps)} unit={set.reps === 1 ? 'rep' : 'reps'} tone={tone} testID="edit-reps"
              down={() => change({ reps: set.reps - 1 })} up={() => change({ reps: set.reps + 1 })} atLeast={set.reps <= 1} atMost={set.reps >= 50} />
            {move.weighted ? (
              <Dial label={`Weight in set ${at + 1}`} value={formatNumber(shown)} unit={unit} tone={tone} testID="edit-weight"
                down={() => change({ kg: kgFromDisplay(Math.max(0, shown - step), unit) })} up={() => change({ kg: kgFromDisplay(shown + step, unit) })}
                atLeast={shown <= 0} atMost={set.kg >= 500} />
            ) : (
              <View style={[s.dial, large && s.alone]}>
                <Txt role="small" color={tone.deep} center>Weight</Txt>
                <View style={s.free}><Txt role="strong" center>bodyweight</Txt></View>
              </View>
            )}
          </View>
          {!alike && <Button kind="plain" compact label={`Make every set like set\u00a0${at + 1}`} onPress={everySet} testID="edit-same" />}
          <View style={s.tools}>
            <Round icon="chevron-up" label={`Move ${move.name} earlier`} fill={p.theme.card} onPress={() => shift(-1)} disabled={index === 0} testID="edit-up" />
            <Round icon="chevron-down" label={`Move ${move.name} later`} fill={p.theme.card} onPress={() => shift(1)} disabled={last} testID="edit-down" />
            <Button kind="soft" compact label={`Swap ${move.name}`} text="Swap" icon="repeat" onPress={swap} testID="edit-swap" style={s.white} />
            <Button kind="soft" compact label={`Remove ${move.name}`} text="Remove" onPress={remove} disabled={only} testID="edit-remove" style={s.white} />
          </View>
        </View>
      </Unroll>
    </View>
  );
}

const s = StyleSheet.create({
  lane: { marginRight: -p.space.l, paddingRight: g.lane.tail },
  bed: { position: 'absolute', top: 0, bottom: 0, left: -p.space.s, right: 0, borderTopLeftRadius: g.lane.corner, borderBottomLeftRadius: g.lane.corner },
  row: { minHeight: g.lane.high, flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingVertical: p.space.s, paddingRight: p.space.s },
  figure: { width: e.row.slot, alignItems: 'center', marginVertical: -e.row.pop },
  words: { flex: 1 },
  panel: { paddingBottom: p.space.ml, gap: p.space.m },
  sets: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingLeft: p.space.ml, paddingRight: p.space.s },
  count: { flexGrow: 1 },
  strip: { flexGrow: 0, marginRight: -g.lane.tail },
  stripRow: { gap: p.space.s, paddingLeft: p.space.ml, paddingRight: p.space.xl, alignItems: 'flex-end' },
  step: { borderRadius: p.radius.m, paddingHorizontal: p.space.sm, paddingVertical: p.space.s, alignItems: 'center', justifyContent: 'center' },
  middle: { alignItems: 'center' },
  dials: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s, paddingHorizontal: p.space.s },
  dial: { flexGrow: 1, flexShrink: 1, flexBasis: e.dial.least, gap: p.space.xs },
  alone: { flexBasis: '100%' },
  dialRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.xs },
  value: { flexGrow: 1, alignItems: 'center' },
  free: { minHeight: p.size.touch, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s, paddingLeft: p.space.ml },
  white: { backgroundColor: p.theme.card, paddingHorizontal: p.space.sm },
});
