// The way into the first workout: the first movement, how to do it, and its sets. Nothing is timed until the person begins.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { css, useReading, Words } from './look';
import { firstWorkout, type Answers } from './model';
import { Forward, IconTap, Quiet } from './parts';
import { rememberTap, Sentence } from './Sentence';
import { size, sp, time } from './tokens';

export function FirstWorkout({ a, onLeave }: { a: Answers; onLeave: () => void }) {
  const { c } = useReading(), insets = useSafeAreaInsets(), rows = firstWorkout(a).filter((r) => !r.held);
  const [at, setAt] = useState(0), [done, setDone] = useState<Readonly<Record<string, number>>>({});
  const row = rows[at], count = row ? done[row.slot] ?? 0 : 0, all = row ? count >= row.sets.length : true, finished = rows.every((r) => (done[r.slot] ?? 0) >= r.sets.length), total = rows.reduce((n, r) => n + r.sets.length, 0), logged = rows.reduce((n, r) => n + (done[r.slot] ?? 0), 0);
  if (!row) return <View style={s.empty}><Words as="display" color={c.deepInk}>Every movement is on hold until you’ve been checked.</Words><Forward label="Back to the plan" icon={null} onPress={onLeave} /></View>;
  return (
    <View style={[s.root, { paddingTop: insets.top + sp.s4 }]}>
      <View style={s.top}><IconTap icon="arrow-left" label="Back to the plan" color={c.deepInk} onPress={onLeave} testID="written-back" /><Words as="label" color={c.deepSoft}>{`Movement ${at + 1} of ${rows.length}`}</Words><View style={s.space} /></View>
      <ScrollView style={s.root} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Sentence id="first" as="title" color={c.deepInk} answerColor={c.blank} header segs={finished ? [{ t: 'That is your first workout,' }, { t: `${logged} sets.`, kind: 'answer' }] : [{ t: row.move.name }]} />
        {finished ? <Words as="body" color={c.deepSoft}>You may be sore for a day or two. If something feels wrong and not just tired, tell us before the next one. Then rest: the next workout is on your plan.</Words> : (
          <>
            <View style={s.cues}>{row.move.cues.map((x) => <Words key={x} as="body" color={c.deepInk}>{x}</Words>)}</View>
            <View style={s.sets}>
              {row.sets.map((x, i) => {
                const on = i < count;
                return (
                  <Pressable key={i} testID={`written-set-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Set ${i + 1}, ${x.reps} reps, ${x.load}`} onPress={(e) => { rememberTap(e); setDone({ ...done, [row.slot]: on ? i : i + 1 }); }}
                    style={[s.set, css({ transitionProperty: 'background-color', transitionDuration: `${time.quick}ms` }), { backgroundColor: on ? c.choiceOn : c.choice, borderColor: on ? c.choiceOn : c.deepHair }]}>
                    <Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{on ? 'Done' : `Set ${i + 1}`}</Words><Words as="figure" color={on ? c.choiceOnInk : c.deepInk}>{x.reps}</Words><Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{x.load}</Words>
                  </Pressable>
                );
              })}
            </View>
            <Words as="note" color={c.deepSoft}>Stop when you could still do one or two more. Rest a minute or two between sets.</Words>
          </>
        )}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s16 }]}>
        <Words as="label" color={c.deepSoft} accessibilityLiveRegion="polite">{`${logged} of ${total} sets logged`}</Words>
        {finished ? <Forward label="Back to your plan" icon={null} onPress={onLeave} testID="written-finish" />
          : all ? <Forward label={at + 1 < rows.length ? `Next: ${rows[at + 1].move.name}` : 'See what is left'} onPress={() => setAt(at + 1 < rows.length ? at + 1 : rows.findIndex((r) => (done[r.slot] ?? 0) < r.sets.length))} testID="written-next" />
            : <Forward label={`Log set ${count + 1}`} icon="check" onPress={() => setDone({ ...done, [row.slot]: count + 1 })} testID="written-log" />}
        <View style={s.steps}>
          <Quiet label="Previous" color={at ? c.deepInk : c.deepSoft} onPress={() => setAt(Math.max(0, at - 1))} testID="written-previous" /><Quiet label="Next movement" color={at + 1 < rows.length ? c.deepInk : c.deepSoft} onPress={() => setAt(Math.min(rows.length - 1, at + 1))} testID="written-skip-move" />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 }, empty: { flex: 1, padding: size.margin, justifyContent: 'center', gap: sp.s24 }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.s12 }, space: { width: size.target },
  body: { paddingHorizontal: size.margin, paddingTop: sp.s24, paddingBottom: sp.s24, gap: sp.s24 }, cues: { gap: sp.s8 }, sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10 }, set: { minWidth: sp.s96, borderRadius: size.sheet, borderWidth: size.hair, paddingHorizontal: sp.s16, paddingVertical: sp.s12 },
  foot: { paddingHorizontal: size.trayMargin, gap: sp.s8 }, steps: { flexDirection: 'row', justifyContent: 'space-between' },
});
