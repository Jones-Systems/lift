// History: the last two weeks open, older months folded away as one big block each. An entry opens to every set.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { countSets, exercise, grouped, kgText, movesWeight, plural, type Entry } from '../session/catalog';
import { historyGroups, type HistoryFilter } from '../session/progress';
import { RevealScroll, useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import { paintOn } from './figure.tokens';
import type { ScreenProps } from './index';
import { Drop, Shove } from './motion';
import { entryBlock, PROGRESS as P } from './progress.tokens';
import { Shape } from './shapes';
import { C, M, R, S } from './tokens';
import { Chip, RoundButton, Squash, Txt } from './ui';

const FILTERS: readonly { id: HistoryFilter; label: string }[] = [{ id: 'all', label: 'Everything' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Snacks' }];
const isOpenAtFirst = (title: string) => title === 'This week' || title === 'Last week';

export function HistoryScreen({ state, act }: ScreenProps) {
  const [open, setOpen] = useState<readonly string[]>([]);
  const entry = state.entries.find((item) => item.id === state.history.entry);
  if (entry) return <EntryPage entry={entry} act={act} />;
  const groups = historyGroups(state.entries, state.history.filter);
  return (
    <RevealScroll contentContainerStyle={{ paddingBottom: P.tabRoom }}>
      <View style={s.head}>
        <RoundButton icon="arrow-left" label="Back to progress" onPress={() => act({ type: 'history', change: { open: false, entry: null } })} />
        <Txt as="title" accessibilityRole="header">History</Txt>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Show" contentContainerStyle={s.filters}>
        {FILTERS.map((item) => <Chip key={item.id} role="radio" label={item.label} selected={state.history.filter === item.id} fill={C.clear} onPress={() => act({ type: 'history', change: { filter: item.id } })} />)}
      </ScrollView>
      {groups.map((group, index) => {
        const first = isOpenAtFirst(group.title);
        const shown = first || open.includes(group.title);
        return (
          <View key={group.title}>
            {first ? <Txt as="heading" accessibilityRole="header" style={s.groupTitle}>{group.title}</Txt> : (
              <Month title={group.title} entries={group.entries} index={index} open={shown}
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

function Row({ entry, index, onPress }: { entry: Entry; index: number; onPress: () => void }) {
  const [ref, seen] = useSeen();
  const block = entryBlock(entry.title, entry.kind);
  const size = entry.kind === 'snack' ? P.snackShape : P.entryShape;
  return (
    <View ref={ref}>
      <Squash onPress={onPress} accessibilityLabel={`${entry.title}, ${summary(entry)}`} accessibilityHint="Opens every set" style={s.row}>
        <View style={s.rowShape}>
          <Drop when={seen} delay={index * M.dropStep} from={70} tilt={index % 2 ? 14 : -14}><Shape name={block.shape} size={size} fill={block.fill} /></Drop>
        </View>
        <View style={s.fill}>
          <Txt as={entry.kind === 'snack' ? 'strong' : 'lead'}>{entry.title}{entry.partial ? ' (part)' : ''}</Txt>
          <Txt as="small" color={C.quiet}>{summary(entry)}</Txt>
        </View>
      </Squash>
    </View>
  );
}

const MONTH_FILLS = [C.sun, C.pink, C.leaf, C.tomato] as const;
function Month({ title, entries, index, open, onPress }: { title: string; entries: Entry[]; index: number; open: boolean; onPress: () => void }) {
  const [ref, seen] = useSeen();
  const workouts = entries.filter((entry) => entry.kind === 'workout').length;
  const snacks = entries.length - workouts;
  const kg = entries.reduce((sum, entry) => sum + movesWeight(entry.moves), 0);
  const line = [workouts ? plural(workouts, 'workout') : null, snacks ? plural(snacks, 'snack') : null, kg ? `${grouped(kg)} kg` : null].filter(Boolean).join(', ');
  const [name] = title.split(' ');
  return (
    <View ref={ref} style={index % 2 ? s.monthLeft : s.monthRight}>
      <Shove when={seen} from={index % 2 ? -90 : 90}>
        <Squash onPress={onPress} accessibilityLabel={`${title}, ${line}`} accessibilityState={{ expanded: open }} accessibilityHint={open ? 'Folds the month away' : 'Shows the month'}
          style={[s.month, index % 2 ? s.roundRight : s.roundLeft, { backgroundColor: MONTH_FILLS[index % MONTH_FILLS.length] }]}>
          <Txt as="title" accessibilityRole="header">{name}</Txt>
          <Txt as="strong">{line}</Txt>
        </Squash>
      </Shove>
    </View>
  );
}

function EntryPage({ entry, act }: { entry: Entry; act: ScreenProps['act'] }) {
  const { compact, width } = useStage();
  const block = entryBlock(entry.title, entry.kind);
  const kg = movesWeight(entry.moves);
  const figure = compact ? width * 0.36 : width * 0.44;
  return (
    <RevealScroll contentContainerStyle={{ paddingBottom: P.tabRoom }}>
      <View style={[s.hero, { backgroundColor: block.fill }]}>
        <Shape name={block.shape} size={P.heroShape} fill={block.deep} style={s.heroShape} />
        <RoundButton icon="arrow-left" label="Back to history" fill={block.on} color={block.fill} onPress={() => act({ type: 'history', change: { entry: null } })} />
        <Txt as="strong" color={block.quiet} style={s.heroDay}>{entry.day}</Txt>
        <Txt as="title" color={block.on} accessibilityRole="header" style={s.heroTitle}>{entry.title}</Txt>
        <View style={s.heroRow}>
          <View style={s.fill}>
            <Txt as="giant" color={block.on}>{entry.minutes}</Txt>
            <Txt as="strong" color={block.on}>{entry.minutes === 1 ? 'minute' : 'minutes'}</Txt>
            <Txt as="lead" color={block.on} style={s.heroTotals}>{kg ? `${grouped(kg)} kg in ` : ''}{plural(countSets(entry.moves), 'set')}</Txt>
          </View>
          <Mover exerciseId={entry.moves[0]?.exercise ?? 'goblet-squat'} width={figure} height={figure} mode="hold" paint={paintOn(block.fill)} floor={false} />
        </View>
      </View>
      {entry.moves.map((move, index) => <MoveSets key={`${move.exercise}-${index}`} move={move} index={index} />)}
    </RevealScroll>
  );
}

function MoveSets({ move, index }: { move: Entry['moves'][number]; index: number }) {
  const [ref, seen] = useSeen();
  const item = exercise(move.exercise);
  return (
    <View ref={ref} style={s.move}>
      <Txt as="lead" accessibilityRole="header" style={s.moveName}>{item.name}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
        {move.sets.map((set, at) => (
          <Drop key={at} when={seen} delay={(index + at) * M.dropStep} from={60} tilt={at % 2 ? 8 : -8}>
            <View accessible accessibilityLabel={`Set ${at + 1}, ${set.reps} reps, ${kgText(set.kg, item.each)}`} style={[s.set, at % 2 ? s.setAlt : null]}>
              <Txt as="heading">{set.reps}</Txt><Txt as="small">{kgText(set.kg, item.each)}</Txt>
            </View>
          </Drop>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.x16, paddingHorizontal: S.gutter, paddingTop: S.x8 },
  filters: { paddingHorizontal: S.x12, paddingVertical: S.x8 },
  groupTitle: { paddingHorizontal: S.gutter, paddingTop: S.x12, paddingBottom: S.x4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.x16, paddingHorizontal: S.gutter, paddingVertical: S.x6, minHeight: P.entryShape + S.x12 },
  rowShape: { width: P.entryShape, alignItems: 'center' },
  monthLeft: { paddingRight: S.x40, paddingTop: S.x12 }, monthRight: { paddingLeft: S.x40, paddingTop: S.x12 },
  month: { paddingVertical: S.x16, paddingHorizontal: S.gutter, gap: S.x4 },
  roundRight: { borderTopRightRadius: S.x56, borderBottomRightRadius: S.x56 },
  roundLeft: { borderTopLeftRadius: S.x56, borderBottomLeftRadius: S.x56, paddingLeft: S.x40 },
  hero: { overflow: 'hidden', paddingHorizontal: S.gutter, paddingTop: S.x8, borderBottomRightRadius: S.x56 + S.x24 },
  heroShape: { position: 'absolute', top: P.heroTop, right: P.heroRight },
  heroDay: { paddingTop: S.x16 }, heroTitle: { maxWidth: P.heroShape }, heroRow: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: S.x8, paddingBottom: S.x20 }, heroTotals: { paddingTop: S.x4 },
  move: { paddingTop: S.x20 }, moveName: { paddingHorizontal: S.gutter },
  sets: { paddingHorizontal: S.gutter, paddingTop: S.x8, gap: S.x8 },
  set: { minWidth: P.setWidth, borderRadius: R.tile, paddingHorizontal: S.x16, paddingVertical: S.x10, backgroundColor: C.dune, alignItems: 'center' },
  setAlt: { borderRadius: R.full, backgroundColor: C.duneDeep },
});
