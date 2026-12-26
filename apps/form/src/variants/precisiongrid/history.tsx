// History: each entry is a dot as big as the time it took, with its score beside its name. Older months fold away into one
// line of dots. An entry opens to every set, where a bigger dot is a heavier weight.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { countSets, exercise, grouped, kgText, movesWeight, plural, type Entry } from '../session/catalog';
import { historyGroups, type HistoryFilter } from '../session/progress';
import { RevealScroll, useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Swell } from './motion';
import { PROGRESS as P } from './progress.tokens';
import { C, G, M, SIZE } from './tokens';
import { Choice, RoundButton, Tap, Txt } from './ui';

const FILTERS: readonly { id: HistoryFilter; label: string }[] = [{ id: 'all', label: 'Everything' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Snacks' }];
const isOpenAtFirst = (title: string) => title === 'This week' || title === 'Last week';

export function HistoryScreen({ state, act }: ScreenProps) {
  const [open, setOpen] = useState<readonly string[]>([]);
  const entry = state.entries.find((item) => item.id === state.history.entry);
  if (entry) return <EntryPage entry={entry} act={act} />;
  return (
    <RevealScroll contentContainerStyle={{ paddingBottom: P.tabRoom }}>
      <View style={s.head}>
        <RoundButton icon="arrow-left" label="Back to progress" onPress={() => act({ type: 'history', change: { open: false, entry: null } })} />
        <Txt as="title" accessibilityRole="header">History</Txt>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Show" style={s.filters}>
        {FILTERS.map((item) => <Choice key={item.id} label={item.label} selected={state.history.filter === item.id} onPress={() => act({ type: 'history', change: { filter: item.id } })} />)}
      </View>
      {historyGroups(state.entries, state.history.filter).map((group) => {
        const first = isOpenAtFirst(group.title);
        const shown = first || open.includes(group.title);
        return (
          <View key={group.title} style={first ? s.recent : null}>
            {first ? <Txt as="heading" accessibilityRole="header" style={s.groupTitle}>{group.title}</Txt> : (
              <Month title={group.title} entries={group.entries} open={shown}
                onPress={() => setOpen((now) => (now.includes(group.title) ? now.filter((title) => title !== group.title) : [...now, group.title]))} />
            )}
            {shown ? group.entries.map((item, row) => <Row key={item.id} entry={item} index={row} onPress={() => act({ type: 'history', change: { entry: item.id } })} />) : null}
          </View>
        );
      })}
    </RevealScroll>
  );
}

const summary = (entry: Entry) => [entry.day, `${entry.minutes} min`, movesWeight(entry.moves) ? `${grouped(movesWeight(entry.moves))} kg` : null].filter(Boolean).join(', ');
const dayScale = (entry: Entry) => Math.max(P.entryDotSmall / P.entryDot, Math.min(1, Math.sqrt(entry.minutes / P.entryMinutes)));

function Row({ entry, index, onPress }: { entry: Entry; index: number; onPress: () => void }) {
  const [ref, seen] = useSeen();
  const snack = entry.kind === 'snack';
  return (
    <View ref={ref}>
      <Tap onPress={onPress} accessibilityLabel={`${entry.title}, ${summary(entry)}`} accessibilityHint="Opens every set" style={s.row}>
        <Swell when={seen} delay={index * M.waveStep * 2}><Dot size={P.entryDot} scale={dayScale(entry)} color={snack ? C.white : C.ink} ring={snack ? C.ink : undefined} /></Swell>
        <View style={s.fill}>
          <Txt as={snack ? 'strong' : 'lead'}>{entry.title}{entry.partial ? ' (part)' : ''}</Txt>
          <Txt as="small" color={C.quiet}>{summary(entry)}</Txt>
          {snack ? null : <MiniScore entry={entry} />}
        </View>
      </Tap>
    </View>
  );
}

/** The workout's score at reading size: dots for sets, a wider gap between exercises. */
function MiniScore({ entry }: { entry: Entry }) {
  return (
    <View style={s.mini} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {entry.moves.map((move, index) => (
        <View key={index} style={s.miniMove}>{move.sets.map((_, set) => <View key={set} style={s.miniDot} />)}</View>
      ))}
    </View>
  );
}

function Month({ title, entries, open, onPress }: { title: string; entries: Entry[]; open: boolean; onPress: () => void }) {
  const [ref, seen] = useSeen();
  const workouts = entries.filter((entry) => entry.kind === 'workout').length;
  const snacks = entries.length - workouts;
  const kg = entries.reduce((sum, entry) => sum + movesWeight(entry.moves), 0);
  const line = [workouts ? plural(workouts, 'workout') : null, snacks ? plural(snacks, 'snack') : null, kg ? `${grouped(kg)} kg` : null].filter(Boolean).join(', ');
  return (
    <View ref={ref}>
      <Tap onPress={onPress} accessibilityLabel={`${title}, ${line}`} accessibilityState={{ expanded: open }} accessibilityHint={open ? 'Folds the month away' : 'Shows the month'} style={s.month}>
        <Txt as="heading" accessibilityRole="header">{title.split(' ')[0]}</Txt>
        <View style={s.monthDots}>
          {[...entries].reverse().map((entry, index) => (
            <Swell key={entry.id} when={seen} delay={index * M.waveStep}><Dot size={SIZE.dot} scale={dayScale(entry)} color={entry.kind === 'snack' ? C.white : open ? C.red : C.ink} ring={entry.kind === 'snack' ? C.ink : undefined} /></Swell>
          ))}
        </View>
        <Txt as="small" color={C.quiet}>{line}</Txt>
      </Tap>
    </View>
  );
}

function EntryPage({ entry, act }: { entry: Entry; act: ScreenProps['act'] }) {
  const { compact, width, large } = useStage();
  const kg = movesWeight(entry.moves);
  const heaviest = Math.max(1, ...entry.moves.flatMap((move) => move.sets.map((set) => set.kg)));
  const figure = compact ? P.figureCompact : P.figure;
  return (
    <RevealScroll contentContainerStyle={{ paddingBottom: P.tabRoom }}>
      <View style={s.head}><RoundButton icon="arrow-left" label="Back to history" onPress={() => act({ type: 'history', change: { entry: null } })} /><Txt as="strong" color={C.quiet}>{entry.day}</Txt></View>
      <Txt as="title" accessibilityRole="header" style={s.entryTitle}>{entry.title}</Txt>
      <View style={[s.hero, large && s.heroLarge]}>
        <View style={s.fill}>
          <Txt as="numeral">{entry.minutes}</Txt>
          <Txt as="lead">{entry.minutes === 1 ? 'minute' : 'minutes'}</Txt>
          <Txt color={C.quiet} style={s.heroLine}>{kg ? `${grouped(kg)} kg in ` : ''}{plural(countSets(entry.moves), 'set')}</Txt>
        </View>
        <Mover exerciseId={entry.moves[0]?.exercise ?? 'goblet-squat'} width={Math.min(width * 0.5, figure * 1.1)} height={figure} mode="hold" />
      </View>
      {entry.moves.map((move, index) => <MoveSets key={`${move.exercise}-${index}`} move={move} index={index} heaviest={heaviest} />)}
    </RevealScroll>
  );
}

function MoveSets({ move, index, heaviest }: { move: Entry['moves'][number]; index: number; heaviest: number }) {
  const [ref, seen] = useSeen();
  const { fontScale } = useStage();
  const item = exercise(move.exercise);
  return (
    <View ref={ref} style={s.move}>
      <Txt as="lead" accessibilityRole="header" style={s.moveName}>{item.name}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
        {move.sets.map((set, at) => (
          <View key={at} accessible accessibilityLabel={`Set ${at + 1}, ${set.reps} reps, ${kgText(set.kg, item.each)}`} style={[s.set, { minWidth: P.setWidth * Math.min(fontScale, 1.6) }]}>
            <View style={s.setDot}><Swell when={seen} delay={(index + at) * M.waveStep * 2}><Dot size={P.setDot} scale={set.kg ? Math.max(P.setDotSmall / P.setDot, Math.sqrt(set.kg / heaviest)) : P.setDotSmall / P.setDot} color={set.kg ? C.ink : C.white} ring={set.kg ? undefined : C.ink} /></Swell></View>
            <Txt as="strong">{set.reps} reps</Txt><Txt as="small" color={C.quiet}>{kgText(set.kg, item.each)}</Txt>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: G.m4, paddingHorizontal: G.m5 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: G.m3, paddingHorizontal: G.m5, paddingTop: G.m2 },
  recent: { paddingBottom: G.m4 },
  groupTitle: { paddingHorizontal: G.gutter, paddingTop: G.m4, paddingBottom: G.m1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: G.m5, paddingHorizontal: G.gutter, paddingVertical: G.m2 },
  mini: { flexDirection: 'row', flexWrap: 'wrap', gap: P.miniStem, paddingTop: G.m2 },
  miniMove: { flexDirection: 'row', gap: P.miniGap }, miniDot: { width: P.miniDot, height: P.miniDot, borderRadius: P.miniDot, backgroundColor: C.planned },
  month: { paddingLeft: G.m16, paddingRight: G.gutter, paddingVertical: G.m4, gap: G.m2 },
  monthDots: { flexDirection: 'row', flexWrap: 'wrap', gap: P.miniGap },
  entryTitle: { paddingHorizontal: G.gutter, paddingTop: G.m3 },
  hero: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: G.gutter, paddingBottom: G.m4 }, heroLarge: { flexDirection: 'column', alignItems: 'flex-start' }, heroLine: { paddingTop: G.m1 },
  move: { paddingTop: G.m6 }, moveName: { paddingHorizontal: G.gutter },
  sets: { paddingHorizontal: G.gutter, paddingTop: G.m2, gap: G.m4 },
  set: { alignItems: 'flex-start' }, setDot: { height: P.setDot + G.m2, justifyContent: 'center' },
});
