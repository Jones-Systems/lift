import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { countOf, type Ahead } from '../model';
import { useDawn } from '../state';
import { Button, d, theme, Txt, useGutter } from '../ui';
import { dayTitle } from './DayCard';
import { MoveList, type Edits } from './edits';
import { Fold, Leaf, PageTurn, useFold } from './paper';

const weekdayOf = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'long' });

/** The chosen coming day, unfolded under its card. Another day turns the page, and the last one stays while it folds away. */
export function DayDetail({ day, edits }: { day?: Ahead; edits: Edits }) {
  const { go } = useDawn();
  const gutter = useGutter();
  const fold = useFold(!!day);
  const last = useRef(day);
  const turned = !!day && fold.laid && last.current?.key !== day.key;
  if (day) last.current = day;
  const shown = last.current;
  return (
    <Fold fold={fold}>{shown && (
      <Leaf at={0} style={[s.sheet, { paddingHorizontal: gutter }]}><PageTurn key={shown.key} on={turned}>
        <Txt role="title" header>{shown.plan.name}</Txt>
        <Txt tone="muted">{`${dayTitle(shown.date)} · ${shown.plan.minutes} min · ${countOf(shown.plan.total, 'set')}`}</Txt>
        <View style={s.list}><MoveList edits={edits} slot={shown.slot} place={shown.key} /></View>
        <Button kind="soft" label={`Edit ${weekdayOf(shown.date)}’s workout`} onPress={() => go.edit(shown.slot)} />
      </PageTurn></Leaf>
    )}</Fold>
  );
}

const s = StyleSheet.create({
  sheet: { paddingVertical: d.gap.sm, backgroundColor: theme.paper },
  list: { paddingTop: d.gap.md },
});
