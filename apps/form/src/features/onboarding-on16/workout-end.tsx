// The end of a workout: every set drawn as a line, the totals, one sentence about why it was worth doing, and the entry
// that stays in the history.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFlow } from './flow';
import { dateText, DAYS, loadText, nextDays } from './model';
import { workoutName } from './plan';
import { gap, size } from './settings';
import { Button, Help, IconButton, Txt, useEnv } from './ui';
import { aimLine, amountText, doneIn, setsDone, setsPlanned, totalsOf, type Part, type Session, type Totals } from './workout-model';
import { Arrive, RAIL_Y, useCount } from './workout-parts';

export function Finished({ session, seconds, onBack, onDone }: { session: Session; seconds: number; onBack: () => void; onDone: () => void }) {
  const { answers } = useFlow(), { openSheet, big, scale } = useEnv(), { height } = useWindowDimensions(), insets = useSafeAreaInsets(), totals = totalsOf(session, seconds, answers), n = setsDone(session), all = n >= setsPlanned(session), today = new Date(), small = height < 640, tight = small || session.parts.filter((p) => doneIn(p) > 0).length > 5, k = Math.min(scale, 1.35) * (small ? 0.84 : 1);
  const next = nextDays(answers.days, new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1), 1)[0], title = all ? 'Your first workout is done' : n ? 'Done for today' : 'Another day, then';
  const history = () => openSheet({ title: 'History', testID: 'history-sheet', body: <History session={session} totals={totals} today={today} /> });
  const actions = small && !big && n ? <View style={s.pair}><Button kind="soft" label="Done" onPress={onDone} testID="on16-workout-done" /><Button fill label="See history" a11y="Open it in your history" onPress={history} testID="on16-open-history" /></View> : (
    <View style={s.actions}>
      {n ? <Button label="Open it in your history" onPress={history} testID="on16-open-history" /> : null}
      <Button kind={n ? 'plain' : 'main'} label="Done" onPress={onDone} testID="on16-workout-done" />
    </View>
  );
  const inline = big;
  return (
    <View style={[s.fill, { paddingTop: insets.top }]}>
      <View style={s.top}><IconButton icon="arrow-left" label={all ? 'Back to the last set' : 'Back to the workout'} onPress={onBack} testID="on16-reopen" /><Txt role="smallStrong" soft align="center" style={s.fill}>{big ? dateText(today) : `${DAYS[(today.getDay() + 6) % 7].name}, ${dateText(today)}`}</Txt><View style={s.helpRoom}><Help title="The days after" testID="on16-help-after">{['Some soreness over the next days is common. Lighter work is fine meanwhile.', 'A missed week is fine too. You pick up near where you were.', 'If something hurts in a way you don’t expect, or it gets worse, stop and contact a clinician. Form can’t assess symptoms.']}</Help></View></View>
      <ScrollView style={s.fill} contentContainerStyle={[s.column, !inline && s.spread, { paddingBottom: inline ? insets.bottom + gap.s16 : gap.s8 }]} showsVerticalScrollIndicator={false} testID="on16-finished">
        {n ? <Lines parts={session.parts} tight={tight} top={52} /> : null}
        <Arrive y={14} delay={500} faint style={s.head}><Txt role="title" accessibilityRole="header" style={{ fontSize: 28 * k, lineHeight: 34 * k }}>{title}</Txt><Txt>{aimLine(session, answers)}</Txt></Arrive>
        {n ? <Numbers totals={totals} unit={answers.unit} delay={700 + session.parts.length * 90} /> : null}
        <Txt role="small" soft>{`${n ? 'Some soreness over the next days is common, and a missed week is fine.' : 'A missed week is fine.'}${next ? ` Your next day is ${DAYS.find((d) => d.id === next.day)!.name}, ${dateText(next.date)}.` : ''}`}</Txt>
        {inline ? actions : null}
      </ScrollView>
      {inline ? null : <View style={[s.column, { paddingBottom: insets.bottom + gap.s12, paddingTop: small ? gap.s4 : gap.s8 }]}>{actions}</View>}
    </View>
  );
}

type Origin = Readonly<{ /** Where this line stood while you worked, seen from where it ends up. */ x: number; y: number; width: number }>;
/** One movement as one line, as long as its plan. The line that ran along the top while you worked opens into these. */
function SetLine({ part, order, tight, origin, onPlace }: { part: Part; order: number; tight: boolean; origin: Origin | null; onPlace: (y: number, width: number) => void }) {
  const { tone, calm, big } = useEnv(), n = part.sets.length, done = doneIn(part), k = useSharedValue(calm ? 1 : 0), rows = part.sets.filter((x) => x.done), detail = rows.length ? `${rows.map((x) => x.amount).join(' + ')} ${part.sets[0].plan.unit === 'sec' ? 'sec' : 'reps'}` : '', ready = !!origin, [full, setFull] = useState(0);
  useEffect(() => { if (!ready) return; k.value = calm ? 1 : withDelay(240 + order * 120, withSpring(1, { damping: 14, stiffness: 58, mass: 1 })); }, [calm, ready, order, k]);
  const x = origin?.x ?? 0, y = origin?.y ?? 0, w = origin?.width ?? full, to = tone.mark;
  const place = useAnimatedStyle(() => ({ opacity: ready || calm ? 1 : 0, width: full ? w + (full - w) * k.value : '100%', transform: [{ translateX: x * (1 - k.value) }, { translateY: y * (1 - k.value) }] }));
  const color = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(Math.min(1, k.value * 1.6), [0, 1], ['#ffe3a0', to]) })), words = useAnimatedStyle(() => ({ opacity: calm ? 1 : interpolate(k.value, [0.45, 0.95], [0, 1], 'clamp') }));
  return (
    <View accessible accessibilityLabel={`${part.move.name}, ${done} of ${n} sets. ${detail}`} style={{ gap: tight ? 0 : 2 }} onLayout={(e) => { setFull(e.nativeEvent.layout.width - 6); onPlace(e.nativeEvent.layout.y + e.nativeEvent.layout.height - 8, e.nativeEvent.layout.width - 6); }}>
      <Reanimated.View style={[s.lineHead, big && s.lineHeadBig, words]}><Txt role="smallStrong" soft={!done} numberOfLines={big ? undefined : 1} style={big ? null : s.fill}>{part.move.name}</Txt><Txt role="small" soft>{detail}</Txt></Reanimated.View>
      <Reanimated.View style={[s.line, place]}>
        <View style={[s.lineBase, { backgroundColor: tone.line }]} /><Reanimated.View style={[s.lineRun, { width: `${(done / n) * 100}%` }, color]} />
        {part.sets.map((r, i) => <View key={i} pointerEvents="none" style={[s.markRoom, { left: `${((i + 1) / n) * 100}%` }]}>{r.done ? <Reanimated.View style={[s.mark, color]} /> : <View style={[s.markBase, { backgroundColor: tone.line }]} />}</View>)}
      </Reanimated.View>
    </View>
  );
}
/** The lowest line leaves first, so none of them crosses a name that can already be read. */
function Lines({ parts, tight, top }: { parts: readonly Part[]; tight: boolean; top: number }) {
  const { width: screen } = useWindowDimensions(), [own, setOwn] = useState<number | null>(null), [rows, setRows] = useState<Record<number, { y: number; width: number }>>({}), room = Math.min(screen, size.maxWidth), each = Math.max(size.target, (room - gap.s16 * 2) / parts.length), shown = parts.map((part, i) => ({ part, i })).filter((x) => doneIn(x.part) > 0), all = own !== null && shown.every((x) => rows[x.i]), later = parts.length - shown.length;
  return (
    <View style={{ gap: tight ? gap.s4 : gap.s12 }} testID="on16-lines" onLayout={(e) => { const { y } = e.nativeEvent.layout; setOwn((old) => old ?? y); }}>
      {shown.map(({ part: p, i }, n) => <SetLine key={p.key} part={p} order={shown.length - 1 - n} tight={tight} origin={all ? { x: gap.s16 + i * each - size.gutter + 22, y: RAIL_Y - top - (own ?? 0) - rows[i].y, width: each - 30 } : null} onPlace={(y, width) => setRows((old) => (old[i] ? old : { ...old, [i]: { y, width } }))} />)}
      {later ? <Txt role="small" soft>{later === 1 ? 'One movement is there for next time.' : `${later} movements are there for next time.`}</Txt> : null}
    </View>
  );
}

function Numbers({ totals, unit, delay }: { totals: Totals; unit: string; delay: number }) {
  return (
    <View style={s.numbers}>
      <Figure to={totals.sets} words={totals.sets === 1 ? 'set' : 'sets'} delay={delay} /><Figure to={totals.minutes} words={totals.minutes === 1 ? 'minute' : 'minutes'} delay={delay + 120} /><Figure to={totals.reps} words={totals.reps === 1 ? 'rep' : 'reps'} delay={delay + 240} />
      {totals.lifted ? <Figure to={totals.lifted} words={`${unit} lifted`} delay={delay + 360} wide /> : null}
    </View>
  );
}
function Figure({ to, words, delay, wide }: { to: number; words: string; delay: number; wide?: boolean }) {
  const n = useCount(to, delay), { scale } = useEnv(), { height } = useWindowDimensions(), k = Math.min(scale, 1.35) * (height < 640 ? 0.8 : 1);
  return <View accessible accessibilityLabel={`${to} ${words}`} style={[s.figure, wide && s.figureWide]}><Txt role="reading" numberOfLines={1} style={{ fontSize: 40 * k, lineHeight: 46 * k }}>{n.toLocaleString('en-US')}</Txt><Txt role="small" soft>{words}</Txt></View>;
}

/* ---------------- history ---------------- */

/** One entry, made for reading at a glance: names at the left, numbers in one column at the right. */
function History({ session, totals, today }: { session: Session; totals: Totals; today: Date }) {
  const { answers } = useFlow(), { tone } = useEnv(), parts = session.parts.filter((p) => doneIn(p) > 0), left = session.parts.filter((p) => doneIn(p) === 0);
  const sum = [`${totals.minutes} min`, `${totals.sets} ${totals.sets === 1 ? 'set' : 'sets'}`, totals.reps ? `${totals.reps} reps` : null, totals.lifted ? `${totals.lifted.toLocaleString('en-US')} ${answers.unit}` : null].filter(Boolean).join(' · ');
  return (
    <View style={{ gap: gap.s20 }}>
      <View style={{ gap: 2 }}><Txt role="small" soft>{`${DAYS[(today.getDay() + 6) % 7].name}, ${dateText(today)}`}</Txt><Txt role="heading">{workoutName}</Txt><Txt role="small">{sum}</Txt></View>
      <View style={{ gap: gap.s16 }}>
        {parts.map((p) => (
          <View key={p.key} style={{ gap: 2 }}>
            <Txt role="smallStrong">{p.move.name}</Txt>
            {p.sets.map((x, i) => (x.done ? <View key={i} style={[s.entry, { borderBottomColor: tone.faint }]}><Txt role="small" soft style={s.entryName}>{`Set ${i + 1}`}</Txt><Txt role="small" style={s.fill}>{amountText(x, p.move)}</Txt><Txt role="small" align="right">{loadText(x.load, answers.unit)}</Txt></View> : null))}
          </View>
        ))}
        {left.length ? <Txt role="small" soft>{`For next time: ${left.map((p) => p.move.name.toLowerCase()).join(', ')}.`}</Txt> : null}
      </View>
      <Txt role="small" soft>This is the only entry so far. Later ones go above it. Nothing is saved in this preview.</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, column: { paddingHorizontal: size.gutter, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center', gap: gap.s20, paddingTop: gap.s4 }, spread: { flexGrow: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gap.s12, minHeight: 52, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, helpRoom: { width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, head: { gap: gap.s8 }, actions: { gap: gap.s4 }, pair: { flexDirection: 'row', gap: gap.s12 }, lineHeadBig: { flexDirection: 'column', gap: 0 },
  lineHead: { flexDirection: 'row', alignItems: 'baseline', gap: gap.s12 }, line: { height: 16, justifyContent: 'center', marginRight: 6 }, lineBase: { height: 2, borderRadius: 1 }, lineRun: { position: 'absolute', left: 0, height: 4, borderRadius: 2 },
  markRoom: { position: 'absolute', width: 12, height: 12, marginLeft: -6, alignItems: 'center', justifyContent: 'center' }, markBase: { width: 6, height: 6, borderRadius: 3 }, mark: { position: 'absolute', width: 12, height: 12, borderRadius: 6 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: gap.s8, columnGap: gap.s12 }, figure: { minWidth: 58 }, figureWide: { minWidth: 84 },
  entry: { flexDirection: 'row', gap: gap.s12, paddingVertical: 6, borderBottomWidth: 1 }, entryName: { minWidth: 48 },
});
