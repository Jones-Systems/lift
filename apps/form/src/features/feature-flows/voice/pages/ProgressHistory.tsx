// History, in place of the charts: everything done, week by week, newest first. Workouts are the big cards with
// the move that led them; walks and short exercise snacks sit between them as small pebbles. A card opens to
// show every set, dealt out sideways.
import { useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { haptic } from '../../../shared/motion';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { QuietButton, T, useEffectiveScale, useFlowEnv, useGlyph } from '../../kit';
import { loadWords, MOVES, type AppState } from '../model';
import { Deal, Turn } from '../turn';
import { lettering, progress as p, t } from './progress.tokens';
import { dayWords, entriesOf, grouped, hideHistory, movesSum, NB, WEEKS, weekEntries, weekWords, type Entry, type LoggedMove } from './progressModel';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
/** Weeks shown before "Show earlier". */
const FIRST = 3;

export function ProgressHistory({ app }: { app: AppState }) {
  const entries = entriesOf(app);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(entries[0]?.fresh ? entries[0].id : null);
  const top = useRef<View>(null);
  // Opens at its top. On web the frame's scroller keeps the charts' position otherwise.
  useLayoutEffect(() => {
    let node = top.current as unknown as { parentElement?: unknown; scrollTop?: number } | null;
    while (node) { if (node.scrollTop) node.scrollTop = 0; node = (node.parentElement ?? null) as typeof node; }
  }, []);
  const weeks = Array.from({ length: WEEKS }, (_unused, index) => WEEKS - 1 - index).slice(0, all ? WEEKS : FIRST);
  return (
    <View ref={top} style={s.page} testID="progress-history">
      <View style={s.head}>
        <Pressable testID="progress-history-back" accessibilityRole="button" accessibilityLabel="Back to charts" onPress={() => { haptic('light'); hideHistory(); }}
          style={({ pressed }) => [s.back, pressed && s.backPressed]}>
          <Icon name="arrow-left" color={t.color.ink} />
        </Pressable>
        <T role="sectionTitle" accessibilityRole="header">History</T>
      </View>
      {weeks.map((week, index) => <Week key={week} week={week} entries={weekEntries(entries, week)} open={open} onOpen={setOpen} first={index} />)}
      {all ? null : <QuietButton label="Show earlier weeks" icon="chevron-down" onPress={() => setAll(true)} testID="progress-history-more" />}
    </View>
  );
}

function Week({ week, entries, open, onOpen, first }: { week: number; entries: readonly Entry[]; open: string | null; onOpen: (id: string | null) => void; first: number }) {
  const workouts = entries.filter((entry) => entry.kind === 'strength');
  const small = entries.filter((entry) => entry.kind !== 'strength');
  const sum = movesSum(entries.flatMap((entry) => entry.moves));
  return (
    <View style={s.week}>
      <View style={s.weekHead}>
        <T role="bodyStrong" accessibilityRole="header" style={s.shrink}>{weekWords(week)}</T>
        <T role="meta" tone="secondary">{`${grouped(sum.squat + sum.hinge)} kg`}</T>
      </View>
      {workouts.map((entry, index) => (
        <Deal key={entry.id} index={first * 2 + index}>
          <Workout entry={entry} open={open === entry.id} onPress={() => onOpen(open === entry.id ? null : entry.id)} />
        </Deal>
      ))}
      <View style={s.pebbles}>
        {small.map((entry, index) => (
          <Deal key={entry.id} index={first * 2 + workouts.length + index} style={s.shrink}>
            <View accessible accessibilityLabel={`${dayWords(entry.at)}, ${entry.title}, ${entry.minutes} minutes`} style={[s.pebble, entry.kind === 'walk' && s.pebbleWalk]}>
              <View style={[s.seed, entry.kind === 'walk' && s.seedWalk]} {...hidden} />
              <View style={s.shrink}>
                <T role="meta" style={s.strong}>{entry.title}</T>
                <T role="caption" tone="secondary">{`${dayWords(entry.at)}, ${entry.minutes}${NB}min`}</T>
              </View>
            </View>
          </Deal>
        ))}
      </View>
    </View>
  );
}

function Workout({ entry, open, onPress }: { entry: Entry; open: boolean; onPress: () => void }) {
  const { large, stacked } = useFlowEnv();
  const middle = useSharedValue<number>(p.lift.pose);
  const glyph = useGlyph('notice');
  const check = useGlyph('inline');
  const sum = movesSum(entry.moves);
  const kg = sum.squat + sum.hinge;
  const total = kg > 0 ? `${grouped(kg)} kg` : `${entry.moves.flatMap((item) => item.sets).reduce((reps, set) => reps + set.reps, 0)} reps`;
  // The move that carried clearly the most weight stands for the workout.
  const lead = kg === 0 ? MOVES[entry.moves[0].move].movement : sum.hinge > sum.squat * p.history.leadShare ? 'hinge' : 'squat';
  const when = `${dayWords(entry.at)}, ${entry.minutes}${NB}min`;
  return (
    <View style={[s.card, entry.fresh && s.cardFresh]}>
      <PressFeedback kind="row" testID={`progress-entry-${entry.id}`} haptic="selection" accessibilityLabel={`${entry.title}. ${when}. ${total}.${entry.fresh ? ' Just finished.' : ''}`}
        accessibilityState={{ expanded: open }} accessibilityHint={open ? 'Hides the sets' : 'Shows every set'} onPress={onPress} style={s.row}>
        {large ? null : (
          <View style={s.art} {...hidden}>
            <PaperFigure movement={lead} size={p.history.figure} state={entry.fresh ? 'celebrate' : 'demo'} progress={open || entry.fresh ? undefined : middle} />
            <View style={[s.plate, lead === 'hinge' ? s.plateHinge : lead === 'push' ? s.platePush : s.plateSquat]} />
          </View>
        )}
        <View style={s.words}>
          {entry.fresh ? (
            <View style={s.tag}>
              <Icon name="circle-check" size={check} color={t.color.success} />
              <T role="caption" tone="success">Just finished</T>
            </View>
          ) : null}
          <T role="bodyStrong">{entry.title}</T>
          <T role="meta" tone="secondary">{when}</T>
          {stacked ? <T role="bodyStrong">{total}</T> : null}
        </View>
        {stacked ? null : <T role="bodyStrong">{total}</T>}
        <Turn face={open ? 'open' : 'closed'}><Icon name={open ? 'chevron-up' : 'chevron-down'} size={glyph} color={t.color.secondary} /></Turn>
      </PressFeedback>
      {open ? <View style={s.moves}>{entry.moves.map((item, index) => <Sets key={index} item={item} from={index} />)}</View> : null}
    </View>
  );
}

function Sets({ item, from }: { item: LoggedMove; from: number }) {
  const scale = Math.min(p.history.setScaleMax, useEffectiveScale('body'));
  const size = p.history.set * scale;
  const move = MOVES[item.move];
  const load = item.sets.every((set) => set.kg === item.sets[0].kg) ? loadWords(item.sets[0].kg) : null;
  return (
    <View style={s.move}>
      <T role="meta"><T role="meta" style={s.strong}>{move.name}</T>{load ? `, ${load.toLowerCase()}` : ''}</T>
      <View style={s.sets}>
        {item.sets.map((set, index) => (
          <Deal key={index} index={from + index}>
            <View accessible accessibilityLabel={`Set ${index + 1}, ${set.reps} reps, ${loadWords(set.kg)}`}
              style={[s.set, { minWidth: size, height: size, borderRadius: size / 2 }, move.movement === 'hinge' ? s.setHinge : move.movement === 'push' ? s.setPush : s.setSquat]}>
              <T role="bodyStrong">{set.reps}</T>
              {load ? null : <T role="caption" tone="secondary">{set.kg === null ? 'reps' : `${set.kg} kg`}</T>}
            </View>
          </Deal>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: p.history.group },
  shrink: { flexShrink: 1, minWidth: 0 },
  strong: lettering.strong,
  head: { flexDirection: 'row', alignItems: 'center', gap: p.gap },
  back: { width: p.history.back, height: p.history.back, borderRadius: p.history.back, alignItems: 'center', justifyContent: 'center', backgroundColor: p.color.surface, boxShadow: p.shadow.card },
  backPressed: { backgroundColor: t.color.selection },
  week: { gap: p.history.gap },
  weekHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: p.small },
  card: { borderRadius: p.history.radius, borderCurve: 'continuous', backgroundColor: p.color.surface, boxShadow: p.shadow.card, padding: p.history.padding, gap: p.gap },
  cardFresh: { backgroundColor: p.color.fresh, boxShadow: p.shadow.warm },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.gap },
  art: { alignItems: 'center' },
  plate: { width: p.history.plateW, height: p.history.plateH, borderRadius: p.history.plateH, marginTop: p.lift.figureTop },
  plateSquat: { backgroundColor: p.color.squat },
  plateHinge: { backgroundColor: p.color.hinge },
  platePush: { backgroundColor: p.color.push },
  words: { flex: 1, minWidth: 0, gap: p.hair },
  tag: { flexDirection: 'row', alignItems: 'center', gap: p.tight },
  moves: { gap: p.gap },
  move: { gap: p.small },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: p.small },
  set: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: p.small, borderWidth: p.plate.edge },
  setSquat: { borderColor: p.color.squat },
  setHinge: { borderColor: p.color.hinge },
  setPush: { borderColor: p.color.push },
  pebbles: { flexDirection: 'row', flexWrap: 'wrap', gap: p.small },
  pebble: {
    flexDirection: 'row', alignItems: 'center', gap: p.small, paddingHorizontal: p.history.snackX, paddingVertical: p.history.snackY, borderRadius: p.history.snackRadius,
    borderCurve: 'continuous', backgroundColor: p.color.fresh,
  },
  pebbleWalk: { backgroundColor: p.color.mat },
  seed: { width: p.history.seed, height: p.history.seed, borderRadius: p.history.seed, backgroundColor: p.color.snack },
  seedWalk: { backgroundColor: p.color.minutes },
});
