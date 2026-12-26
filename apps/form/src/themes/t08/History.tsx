// Every entry so far, by month, easy to scan.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateOf, entryVolume, FEELING_LABEL } from '../core/history';
import { EXERCISES, numberText, setText } from '../core/library';
import { BrushButton, c, Page, paint, sp, Tap, Txt, type ScreenProps } from './kit';

export default function History({ app }: ScreenProps) {
  const { state, act } = app;
  const [open, setOpen] = useState<string | null>(state.freshEntryId);
  const [shown, setShown] = useState(20);
  const entries = state.history.slice(0, shown);
  return (
    <Page name="history" style={styles.page}>
      <View style={styles.row}><BrushButton variant="icon" icon="back" label="Back to progress" onPress={() => act({ type: 'view', launch: null })} /><Txt role="title" heading>Looking back</Txt></View>
      {entries.map((entry, i) => {
        const date = dateOf(entry.day);
        const before = entries[i - 1] ? dateOf(entries[i - 1].day) : null;
        const kg = entryVolume(entry);
        return (
          <View key={entry.id}>
            {before?.month === date.month && before.year === date.year ? null : <Txt role="hand" heading color={paint.sky.deep}>{date.month} {date.year}</Txt>}
            <Tap accessibilityState={{ expanded: open === entry.id }} onPress={() => setOpen(open === entry.id ? null : entry.id)} style={styles.entry}>
              <Txt role="handSmall" style={styles.date}>{date.weekdayShort} {date.date}</Txt>
              <View style={styles.grow}>
                <Txt role={entry.kind === 'snack' ? 'body' : 'bodyStrong'}>{entry.title}</Txt>
                <Txt role="small" color={c.inkSoft}>{entry.minutes} minutes{kg ? `, ${numberText(kg)} kg` : ''}{entry.feeling ? `. ${FEELING_LABEL[entry.feeling]}` : ''}</Txt>
                {open === entry.id ? entry.items.map((item) => <Txt key={item.exerciseId} role="small">{EXERCISES[item.exerciseId].name}: {item.sets.map((set) => setText(item.exerciseId, set)).join('; ')}</Txt>) : null}
              </View>
            </Tap>
          </View>
        );
      })}
      {shown < state.history.length ? <BrushButton variant="quiet" label="Turn back further" onPress={() => setShown(shown + 20)} /> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[10] },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[6] },
  entry: { flexDirection: 'row', gap: sp[12], paddingVertical: sp[8] },
  date: { minWidth: sp[72] },
  grow: { flex: 1, gap: sp[2] },
});
