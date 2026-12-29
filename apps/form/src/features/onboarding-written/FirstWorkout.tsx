// The way into the first workout. How to do the movement stays at the top, its sets stand beneath it, and nothing is timed
// until a set is logged. Finishing writes one more line into the plan.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MovementPlate } from './figure/MovementPlate';
import { FIGURE_CREDIT, hasFigure } from './figure/movements';
import { css, useReading, Words } from './look';
import { firstWorkout, type Answers } from './model';
import { Forward, IconTap, Quiet } from './parts';
import { rememberTap, Sentence } from './Sentence';
import { size, sp, time } from './tokens';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function FirstWorkout({ a, onLeave, onDone }: { a: Answers; onLeave: () => void; onDone: (sets: number) => void }) {
  const { c, calm, compact } = useReading(), insets = useSafeAreaInsets(), rows = firstWorkout(a).filter((r) => !r.held);
  const [at, setAt] = useState(0), [done, setDone] = useState<Readonly<Record<string, number>>>({}), [rest, setRest] = useState<number | null>(null), [ended, setEnded] = useState(false);
  useEffect(() => { if (rest === null) return undefined; const t = setInterval(() => setRest((x) => (x === null ? null : x + 1)), 1000); return () => clearInterval(t); }, [rest === null]);
  const row = rows[at], total = rows.reduce((n, r) => n + r.sets.length, 0), logged = rows.reduce((n, r) => n + (done[r.slot] ?? 0), 0), finished = total > 0 && logged >= total;
  if (!row) return <View style={s.empty}><Words as="display" color={c.deepInk}>Every movement is on hold until you’ve been checked.</Words><Forward label="Back to the plan" icon={null} onPress={onLeave} /></View>;
  const count = done[row.slot] ?? 0, all = count >= row.sets.length, shown = row.move.figure && hasFigure(row.move.figure), next = row.sets[count];
  const log = (n: number) => { setDone({ ...done, [row.slot]: n }); setRest(n > count ? 0 : null); };
  const move = (i: number) => { setAt(i); setRest(null); };

  if (finished || ended) {
    return (
      <View style={[s.root, { paddingTop: insets.top + sp.s64 }]}>
        <ScrollView style={s.root} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <Sentence id="first-end" as="title" color={c.deepInk} answerColor={c.blank} header segs={[{ t: 'That was your first workout,' }, { t: `${logged} ${logged === 1 ? 'set' : 'sets'}.`, kind: 'answer' }]} testID="written-ended" />
          <View style={s.cues}>{rows.filter((r) => done[r.slot]).map((r) => <Sentence key={r.slot} id={`end-${r.slot}`} as="body" color={c.deepInk} segs={[{ t: `${r.move.name}, ${done[r.slot]} ${done[r.slot] === 1 ? 'set' : 'sets'}` }]} />)}</View>
          <Words as="body" color={c.deepSoft}>You may be sore for a day or two. If something feels wrong, and not just tired, say so before the next one.</Words>
        </ScrollView>
        <View style={[s.foot, { paddingBottom: insets.bottom + sp.s20 }]}><Forward label="Add it to your plan" icon={null} onPress={() => onDone(logged)} testID="written-finish" />{finished ? null : <Quiet label="Go back to the workout" color={c.deepInk} onPress={() => setEnded(false)} />}</View>
      </View>
    );
  }
  return (
    <View style={[s.root, { paddingTop: insets.top + sp.s4 }]}>
      <View style={s.top}>
        <IconTap icon="arrow-left" label="Back to the plan" color={c.deepInk} onPress={onLeave} testID="written-back" />
        <Words as="label" color={c.deepSoft} accessibilityLiveRegion="polite">{`Movement ${at + 1} of ${rows.length}  ·  ${logged} of ${total} sets`}</Words><View style={s.space} />
      </View>
      <ScrollView style={s.root} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Sentence id="first" as="title" color={c.deepInk} header segs={[{ t: row.move.name }]} style={s.name} />
        {shown ? <View style={[s.plate, compact && s.plateCompact]}><MovementPlate move={row.move.figure!} mode={calm ? 'still' : 'play'} reduceMotion={calm} background={c.deep} label={`A person doing a ${row.move.name.toLowerCase()}. Drag to turn.`} /></View> : null}
        <View style={s.cues}>{row.move.cues.map((x) => <Words key={x} as="body" color={c.deepInk}>{x}</Words>)}</View>
        <View style={s.sets}>
          {row.sets.map((x, i) => {
            const on = i < count;
            return (
              <Pressable key={i} testID={`written-set-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Set ${i + 1}, ${x.reps} reps, ${x.load}`} onPress={(e) => { rememberTap(e); log(on ? i : i + 1); }}
                style={[s.set, css({ transitionProperty: 'background-color', transitionDuration: `${time.quick}ms` }), { backgroundColor: on ? c.choiceOn : c.choice, borderColor: on ? c.choiceOn : i === count ? c.deepInk : c.deepHair }]}>
                <Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{on ? `Set ${i + 1} done` : `Set ${i + 1}`}</Words><Words as="ui" strong color={on ? c.choiceOnInk : c.deepInk}>{`${x.reps} reps`}</Words><Words as="small" color={on ? c.choiceOnInk : c.deepSoft}>{x.load}</Words>
              </Pressable>
            );
          })}
        </View>
        {shown ? <Words as="small" color={c.deepSoft}>{`Drag the figure to turn it. Figure: ${FIGURE_CREDIT}`}</Words> : <Words as="small" color={c.deepSoft}>We have no moving figure for this one yet, so the points above are the guide.</Words>}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: insets.bottom + sp.s12 }]}>
        <Sentence id="first-rest" as="note" color={c.deepSoft} answerColor={c.blank} segs={rest === null ? [{ t: 'Stop when you could still do one or two more.' }] : [{ t: 'Resting,' }, { t: `${clock(rest)}.`, kind: 'answer' }, { t: next ? `Begin set ${count + 1} when you feel ready.` : 'Move on when you feel ready.' }]} />
        {all ? <Forward label={at + 1 < rows.length ? `Next: ${rows[at + 1].move.name}` : 'See what is left'} onPress={() => move(at + 1 < rows.length ? at + 1 : rows.findIndex((r) => (done[r.slot] ?? 0) < r.sets.length))} testID="written-next" />
          : <Forward label={`Log set ${count + 1}`} icon="check" onPress={() => log(count + 1)} testID="written-log" />}
        <View style={s.steps}>
          <Quiet label="Previous" color={at ? c.deepInk : c.clear} onPress={() => move(Math.max(0, at - 1))} testID="written-previous" />
          {logged ? <Quiet label="End here" color={c.deepInk} onPress={() => setEnded(true)} testID="written-end" /> : null}
          <Quiet label="Next" color={at + 1 < rows.length ? c.deepInk : c.clear} onPress={() => move(Math.min(rows.length - 1, at + 1))} testID="written-skip-move" />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 }, empty: { flex: 1, padding: size.margin, justifyContent: 'center', gap: sp.s24 }, top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.s12 }, space: { width: size.target },
  body: { paddingHorizontal: size.margin, paddingTop: sp.s8, paddingBottom: sp.s24, gap: sp.s16 }, name: { fontSize: sp.s32, lineHeight: sp.s40 }, cues: { gap: sp.s4 }, plate: { height: size.stage, marginHorizontal: -size.margin, marginTop: -sp.s8 }, plateCompact: { height: size.stageCompact, marginTop: -sp.s14 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10 }, set: { flexGrow: 1, flexBasis: sp.s96, borderRadius: size.pill, borderWidth: size.edge, paddingHorizontal: sp.s16, paddingVertical: sp.s8 },
  foot: { paddingHorizontal: size.trayMargin, gap: sp.s6 }, steps: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});
