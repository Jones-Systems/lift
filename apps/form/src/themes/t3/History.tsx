// History: a gallery by month. Workouts are small pictures, exercise snacks a cutting in a glass, and any of them opens in place.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo } from '../t3t4-core/app';
import { grouped, historyMonths, plural } from '../t3t4-core/model';
import { HistoryItem } from './HistoryItem';
import { Button, Choice, Lay, RoundButton, Txt } from './kit';
import { Page } from './stage';
import { c, sp } from './tokens';

const KINDS = [{ id: 'all', label: 'All' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Exercise snacks' }] as const;
export function History() {
  const { state, go } = useDemo();
  const [kind, setKind] = useState<(typeof KINDS)[number]['id']>('all');
  const [open, setOpen] = useState<string | null>(state.historyFocus);
  const months = useMemo(() => historyMonths(state.history, kind), [state.history, kind]);
  const [shown, setShown] = useState(() => Math.max(2, historyMonths(state.history).findIndex((month) => month.entries.some((entry) => entry.id === state.historyFocus)) + 1));
  const rest = months.length - shown;
  return (
    <Page id="history">
      <View style={s.head}>
        <RoundButton icon="arrow-left" label="Back to Progress" onPress={() => go('progress')} testID="t3-history-back" />
        <Txt role="title" accessibilityRole="header">Your history</Txt>
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="What to show" style={s.kinds}>{KINDS.map((one, i) => <Choice key={one.id} label={one.label} seed={i + 4} selected={kind === one.id} onPress={() => setKind(one.id)} />)}</View>
      {months.slice(0, shown).map((month) => (
        <View key={`${kind}-${month.key}`} style={s.month}>
          <View style={s.name}>
            <Txt role="hero" accessibilityRole="header">{month.title}</Txt>
            <Txt role="aside" color={c.soft}>{plural(month.minutes, 'minute')}{month.kg ? `, ${grouped(month.kg)} kg` : ''}</Txt>
          </View>
          {month.entries.map((entry, i) => <Lay key={entry.id} order={Math.min(i, 5)} from={sp[16]} turn={1}><HistoryItem entry={entry} index={i} open={open === entry.id} onToggle={() => setOpen(open === entry.id ? null : entry.id)} /></Lay>)}
        </View>
      ))}
      {rest > 0 ? <Button label="Show earlier months" tone="quiet" icon="chevron-down" onPress={() => setShown(shown + 2)} style={s.more} hint={`${plural(rest, 'month')} more`} /> : <Txt role="aside" center color={c.soft} style={s.more}>This is where you began.</Txt>}
    </Page>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingTop: sp[4] },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[10] },
  month: { marginTop: sp[24], gap: sp[6] },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[12], marginBottom: sp[4] },
  more: { marginTop: sp[24] },
});
