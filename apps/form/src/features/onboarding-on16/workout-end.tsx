// The end of a workout: what was done, every set drawn as a line, the totals, one sentence about why it was worth doing, and the entry
// that stays in the history.
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFlow } from './flow';
import { dateText, DAYS, nextDays } from './model';
import { workoutName } from './plan';
import { CAP, gap, size } from './settings';
import { Button, Help, IconButton, Txt, useEnv } from './ui';
import { aimLine, amountText, doneIn, heldText, setsDone, setsPlanned, totalsOf, type Part, type Session, type Totals } from './workout-model';
import { Arrive, useCount, useFrame } from './workout-parts';
import { dim } from './tokens';

export function Finished({ session, seconds, onBack, onDone }: { session: Session; seconds: number; onBack: () => void; onDone: () => void }) {
  const { answers } = useFlow(), { openSheet, big, scale } = useEnv(), { height } = useFrame(), insets = useSafeAreaInsets(), totals = totalsOf(session, seconds, answers), n = setsDone(session), all = n >= setsPlanned(session), today = new Date(), small = height < 640, count = session.parts.filter((p) => doneIn(p) > 0).length, tight = small || count > 6, k = Math.min(scale, CAP) * (small ? 0.84 : 1);
  const next = nextDays(answers.days, new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1), 1)[0], title = all ? 'Your first workout is done' : n ? 'Done for today' : 'Another day, then', settled = FIRST + count * EACH;
  const history = () => openSheet({ title: 'History', testID: 'history-sheet', body: <History session={session} totals={totals} today={today} /> });
  const actions = small && !big && n ? <View style={s.pair}><Button kind="soft" label="Done" onPress={onDone} testID="on16-workout-done" /><Button fill label="See history" a11y="Open it in your history" onPress={history} testID="on16-open-history" /></View> : (
    <View style={s.actions}>
      {n ? <Button label="Open it in your history" onPress={history} testID="on16-open-history" /> : null}
      <Button kind={n ? 'plain' : 'main'} label="Done" onPress={onDone} testID="on16-workout-done" />
    </View>
  );
  return (
    <View style={[s.fill, { paddingTop: insets.top }]}>
      <Morning />
      <View style={s.top}><IconButton icon="arrow-left" label={all ? 'Back to the last set' : 'Back to the workout'} onPress={onBack} testID="on16-reopen" /><Txt role="smallStrong" soft align="center" style={s.fill}>{big ? dateText(today) : `${DAYS[(today.getDay() + 6) % 7].name}, ${dateText(today)}`}</Txt><View style={s.helpRoom}><Help title="The days after" testID="on16-help-after">{['Some soreness over the next days is common. Lighter work is fine meanwhile.', 'A missed week is fine too. You pick up near where you were.', 'If something hurts in a way you don’t expect, or it gets worse, stop and contact a clinician. Form can’t assess symptoms.']}</Help></View></View>
      <ScrollView style={s.fill} contentContainerStyle={[s.column, !big && s.spread, !n && s.alone, { paddingBottom: big ? insets.bottom + gap.s16 : gap.s8 }]} showsVerticalScrollIndicator={false} testID="on16-finished">
        <View style={{ gap: tight ? gap.s12 : gap.s20 }}>
          <Txt role="title" accessibilityRole="header" style={{ fontSize: dim.workoutEnd.title.fontSize * k, lineHeight: dim.workoutEnd.title.lineHeight * k }}>{title}</Txt>
          {n ? <Lines parts={session.parts} tight={tight} /> : null}
        </View>
        <View style={s.head}>
          <Txt>{aimLine(session, answers)}</Txt>
          {n ? <Arrive faint delay={settled}><Numbers totals={totals} unit={answers.unit} delay={settled} /></Arrive> : null}
        </View>
        <Txt role="small" soft>{`${n ? 'Some soreness over the next days is common, and a missed week is fine.' : 'A missed week is fine.'}${next ? ` Your next day is ${DAYS.find((d) => d.id === next.day)!.name}, ${dateText(next.date)}.` : ''}`}</Txt>
        {big ? actions : null}
      </ScrollView>
      {big ? null : <View style={[s.column, { paddingBottom: insets.bottom + gap.s12, paddingTop: small ? gap.s4 : gap.s8 }]}>{actions}</View>}
    </View>
  );
}

/** The page begins in a quiet half light. Warmer light comes up from the floor and leaves the room bright. Words stay readable throughout. */
function Morning() {
  const { calm } = useEnv(), k = useSharedValue(0);
  useEffect(() => { if (!calm) k.value = withTiming(1, { duration: LIGHT, easing: Easing.inOut(Easing.sin) }); }, [calm, k]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: `${-100 * k.value}%` }] }));
  if (calm) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.clip]}>
      <Reanimated.View style={[s.light, rise]}>
        <Svg width="100%" height="100%"><Defs><LinearGradient id="on16-morning" x1="0" y1="0" x2="0" y2="1">{DAWN.map(([at, color, seen]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={seen} />)}</LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#on16-morning)" /></Svg>
      </Reanimated.View>
    </View>
  );
}
const LIGHT = 2600, FIRST = 350, EACH = 170;
const DAWN = [[0, '#cbd9d0', 1], [0.5, '#cbd9d0', 1], [0.62, '#e2ddc4', 0.94], [0.74, '#ffe6b3', 0.82], [0.88, '#ffecc6', 0.4], [1, '#fff3d6', 0]] as const;

/** One movement: its name, and under it a line as long as its plan. The line is drawn from left to right, and each logged set leaves its mark. */
function SetLine({ part, order, tight }: { part: Part; order: number; tight: boolean }) {
  const { tone, calm, big } = useEnv(), n = part.sets.length, done = doneIn(part), last = part.sets.reduce((at, x, i) => (x.done ? i + 1 : at), 0) / n, k = useSharedValue(calm ? 1 : 0), rows = part.sets.filter((x) => x.done), detail = `${rows.map((x) => x.amount).join(' + ')} ${part.sets[0].plan.unit === 'sec' ? 'sec' : 'reps'}`;
  useEffect(() => { k.value = calm ? 1 : withDelay(FIRST + order * EACH, withSpring(1, { damping: 15, stiffness: 46, mass: 1 })); }, [calm, order, k]);
  const run = useAnimatedStyle(() => ({ width: `${Math.max(0, k.value) * last * 100}%` }));
  return (
    <View accessible accessibilityLabel={`${part.move.name}, ${done} of ${n} sets. ${detail}`} style={{ gap: tight ? 0 : dim.workoutEnd.inline.gap }}>
      <View style={[s.lineHead, big && s.lineHeadBig]}><Txt role={tight ? 'smallStrong' : 'strong'} numberOfLines={big ? undefined : 1} style={big ? null : s.fill}>{part.move.name}</Txt><Txt role="small" soft>{detail}</Txt></View>
      <View style={s.line}>
        <View style={[s.lineBase, { backgroundColor: tone.line }]} /><Reanimated.View style={[s.lineRun, { backgroundColor: tone.mark }, run]} />
        {part.sets.map((r, i) => <View key={i} pointerEvents="none" style={[s.markRoom, { left: `${((i + 1) / n) * 100}%` }]}>{r.done ? <Mark k={k} at={(i + 1) / n / last} color={tone.mark} /> : <View style={[s.markBase, { backgroundColor: tone.line }]} />}</View>)}
      </View>
    </View>
  );
}
/** Appears as the line reaches it. */
function Mark({ k, at, color }: { k: SharedValue<number>; at: number; color: string }) {
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(k.value, [at - 0.16, at - 0.02], [0, 1], 'clamp') }] }));
  return <Reanimated.View style={[s.mark, { backgroundColor: color }, grow]} />;
}
/** The names stand still from the first moment. Only the lines under them move, from the top one down. */
function Lines({ parts, tight }: { parts: readonly Part[]; tight: boolean }) {
  const shown = parts.filter((p) => doneIn(p) > 0), later = parts.length - shown.length;
  return (
    <View style={{ gap: tight ? gap.s4 : gap.s20 }} testID="on16-lines">
      {shown.map((p, i) => <SetLine key={p.key} part={p} order={i} tight={tight} />)}
      {later ? <Txt role="small" soft>{later === 1 ? 'One movement is there for next time.' : `${later} movements are there for next time.`}</Txt> : null}
    </View>
  );
}

/** The sums, kept small: what was done matters more than what it adds up to. */
function Numbers({ totals, unit, delay }: { totals: Totals; unit: string; delay: number }) {
  return (
    <View style={s.numbers} testID="on16-totals">
      <Figure to={totals.sets} words={totals.sets === 1 ? 'set' : 'sets'} delay={delay} /><Figure to={totals.minutes} words="min" delay={delay + 120} />{totals.reps ? <Figure to={totals.reps} words={totals.reps === 1 ? 'rep' : 'reps'} delay={delay + 240} /> : null}
      {totals.lifted ? <Figure to={totals.lifted} words={`${unit} lifted`} delay={delay + 360} /> : null}
    </View>
  );
}
function Figure({ to, words, delay }: { to: number; words: string; delay: number }) {
  const n = useCount(to, delay);
  return <Txt role="small" soft accessibilityLabel={`${to} ${words}`}><Txt role="smallStrong" style={{ fontVariant: ['tabular-nums'] }}>{n.toLocaleString('en-US')}</Txt>{` ${words}`}</Txt>;
}

/* ---------------- history ---------------- */

/** One entry, made for reading at a glance: names at the left, numbers in one column at the right. */
function History({ session, totals, today }: { session: Session; totals: Totals; today: Date }) {
  const { answers } = useFlow(), { tone } = useEnv(), parts = session.parts.filter((p) => doneIn(p) > 0), left = session.parts.filter((p) => doneIn(p) === 0);
  const sum = [`${totals.minutes} min`, `${totals.sets} ${totals.sets === 1 ? 'set' : 'sets'}`, totals.reps ? `${totals.reps} reps` : null, totals.lifted ? `${totals.lifted.toLocaleString('en-US')} ${answers.unit} lifted` : null].filter(Boolean).join(' · ');
  return (
    <View style={{ gap: gap.s20 }}>
      <View style={{ gap: dim.workoutEnd.inline.gap }}><Txt role="small" soft>{`${DAYS[(today.getDay() + 6) % 7].name}, ${dateText(today)}`}</Txt><Txt role="heading">{workoutName}</Txt><Txt role="small">{sum}</Txt></View>
      <View style={{ gap: gap.s16 }}>
        {parts.map((p) => (
          <View key={p.key} style={{ gap: dim.workoutEnd.inline.gap }}>
            <Txt role="smallStrong">{p.move.name}</Txt>
            {p.sets.map((x, i) => (x.done ? <View key={i} style={[s.entry, { borderBottomColor: tone.faint }]}><Txt role="small" soft style={s.entryName}>{`Set ${i + 1}`}</Txt><Txt role="small" style={s.fill}>{amountText(x, p.move)}</Txt><Txt role="small" align="right">{heldText(x.load, p.move, answers.unit)}</Txt></View> : null))}
          </View>
        ))}
        {left.length ? <Txt role="small" soft>{`For next time: ${left.map((p) => p.move.name.toLowerCase()).join(', ')}.`}</Txt> : null}
      </View>
      <Txt role="small" soft>This is the only entry so far. Later ones go above it. Nothing is saved in this preview.</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, clip: { overflow: 'hidden' }, light: { position: 'absolute', left: 0, right: 0, top: 0, height: dim.workoutEnd.light.height }, column: { paddingHorizontal: size.gutter, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center', gap: gap.s20, paddingTop: gap.s4 }, spread: { flexGrow: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gap.s12, minHeight: dim.workoutEnd.top.minHeight, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, helpRoom: { width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, head: { gap: gap.s12 }, actions: { gap: gap.s4 }, pair: { flexDirection: 'row', gap: gap.s12 }, lineHeadBig: { flexDirection: 'column', gap: 0 },
  lineHead: { flexDirection: 'row', alignItems: 'baseline', gap: gap.s12 }, alone: { flexGrow: 1, justifyContent: 'center' }, line: { height: dim.workoutEnd.line.height, justifyContent: 'center', marginRight: dim.workoutEnd.line.marginRight }, lineBase: { height: dim.workoutEnd.lineBase.height, borderRadius: dim.workoutEnd.lineBase.borderRadius }, lineRun: { position: 'absolute', left: 0, height: dim.workoutEnd.lineRun.height, borderRadius: dim.workoutEnd.lineRun.borderRadius },
  markRoom: { position: 'absolute', width: dim.workoutEnd.markRoom.width, height: dim.workoutEnd.markRoom.height, marginLeft: dim.workoutEnd.markRoom.marginLeft, alignItems: 'center', justifyContent: 'center' }, markBase: { width: dim.workoutEnd.markBase.width, height: dim.workoutEnd.markBase.height, borderRadius: dim.workoutEnd.markBase.borderRadius }, mark: { position: 'absolute', width: dim.workoutEnd.mark.width, height: dim.workoutEnd.mark.height, borderRadius: dim.workoutEnd.mark.borderRadius },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', rowGap: gap.s4, columnGap: gap.s20 },
  entry: { flexDirection: 'row', gap: gap.s12, paddingVertical: dim.workoutEnd.entry.paddingVertical, borderBottomWidth: dim.workoutEnd.entry.borderBottomWidth }, entryName: { minWidth: dim.workoutEnd.entryName.minWidth },
});
