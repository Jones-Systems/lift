// What opens over or after Today in every layout: the question before a workout, changing the day, the calendar, the coach,
// a short snack and the end of a workout.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { easeOut, typeStyles } from '../../../variants/a/theme';
import { dayName, liftOf, MONTH, planFor, RECORDS, setsIn, SNACKS, TODAY, WEEKDAY, weekdayOf } from './data';
import { Arrive, Bar, Btn, Chip, Credit, dayColor, Fig, H, k, KIND, lastText, Link, Notice, Num, Page, Round, T, Thumb, useApp, work } from './kit';
import { useLook } from './look';
import { elapsedOf, mmss, offers, volumeOf } from './model';

/** Rises from the bottom, over the screen it changes. Close, the space above it and Escape all leave it. */
export function SheetFrame({ title, children, foot, high }: { title: string; children: ReactNode; foot?: ReactNode; high?: boolean }) {
  const look = useLook(), { act, calm, size, bottom } = useApp(), v = useSharedValue(0), close = () => act({ type: 'sheet', sheet: null });
  useEffect(() => { v.value = withTiming(1, { duration: calm ? 120 : 260, easing: easeOut }); }, [v, calm]);
  useEffect(() => { if (typeof document === 'undefined') return undefined; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') act({ type: 'sheet', sheet: null }); }; document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f); }, [act]);
  const scrim = useAnimatedStyle(() => ({ opacity: v.value })), body = useAnimatedStyle(() => ({ opacity: calm ? v.value : 1, transform: calm ? [] : [{ translateY: (1 - v.value) * 420 }] }));
  return (
    <View style={[StyleSheet.absoluteFill, p.end]} testID="sheet" accessibilityViewIsModal>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: look.scrim }, scrim]}><Pressable accessibilityLabel="Close" onPress={close} style={k.fill} /></Reanimated.View>
      <Reanimated.View style={[p.sheet, { backgroundColor: look.sheet, maxHeight: size.height * 0.9, paddingBottom: Math.max(16, bottom) }, high && { height: size.height * 0.82 }, body]}>
        <View style={p.sheetHead}><H style={k.grow}>{title}</H><Round icon="x" label="Close" size={44} onPress={close} testID="close-sheet" /></View>
        <ScrollView style={high ? k.grow : p.shrink} contentContainerStyle={p.sheetIn} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        {foot ? <View style={p.foot}>{foot}</View> : null}
      </Reanimated.View>
    </View>
  );
}

/** The movements of today with their numbers. With `edit`, each can be swapped or left out. */
export function PlanList({ edit, size = 52 }: { edit?: boolean; size?: number }) {
  const { s, act, big } = useApp();
  return (
    <View>
      {s.plan.map((e, i) => (
        <Arrive id={e.id} key={i} from="right"><View style={[p.line, big && p.lineBig]} testID={`plan-${i}`}>
          <Thumb id={e.id} size={size} />
          <View style={k.grow}><T role="bodyStrong">{liftOf(e.id).name}</T><T role="meta" c="soft">{work(e)}</T></View>
          {edit ? <View style={k.row}><Link label="Swap" onPress={() => act({ type: 'swap', index: i })} testID={`swap-${i}`} /><Round icon="x" size={44} label={`Leave out ${liftOf(e.id).name}`} onPress={() => act({ type: 'drop', index: i })} testID={`drop-${i}`} disabled={s.plan.length < 2} /></View> : null}
        </View></Arrive>
      ))}
    </View>
  );
}
export const LENGTHS = [10, 20, 35, 50] as const;
export function Lengths({ style }: { style?: object }) {
  const { s, act } = useApp();
  return <View style={[p.lengths, style]} accessibilityRole="radiogroup" accessibilityLabel="Minutes">{LENGTHS.map((m) => <Chip key={m} role="radio" label={`${m} min`} on={s.minutes === m} onPress={() => act({ type: 'minutes', minutes: m })} testID={`len-${m}`} style={p.length} />)}</View>;
}

/** Names the workout, lists it and asks. Nothing starts before the answer. */
function Review() {
  const { s, act } = useApp(), start = () => act({ type: 'start', now: Date.now() });
  return (
    <SheetFrame title="Start full-body strength?" foot={<><Btn label="Start workout" onPress={start} testID="begin" /><Link label="Change it" c="ink" onPress={() => act({ type: 'sheet', sheet: 'change' })} testID="review-change" /></>}>
      <View style={p.facts}><Num size={34} unit="min">{s.minutes}</Num><Num size={34} unit="sets">{setsIn(s.plan)}</Num><Num size={34} unit="movements">{s.plan.length}</Num></View>
      <PlanList /><Credit style={p.credit} />
    </SheetFrame>
  );
}
function Change() {
  const { s, act } = useApp(), rest = s.days[TODAY] === 'rest', free = [8, 9, 10, 11].filter((d) => s.days[d] !== 'planned');
  return (
    <SheetFrame title="Change today" foot={<Btn label="Done" onPress={() => act({ type: 'sheet', sheet: null })} testID="change-done" />}>
      {rest ? <Btn label="Train today" kind="soft" onPress={() => act({ type: 'train-today' })} testID="train-today" /> : (
        <>
          <T role="bodyStrong" c="soft">Time</T><Lengths style={k.gap8} />
          <Notice place="plan" style={k.gap12} />
          <T role="bodyStrong" c="soft" style={k.gap16}>{`Movements, ${setsIn(s.plan)} sets`}</T><PlanList edit size={44} />
          <T role="bodyStrong" c="soft" style={k.gap16}>Another day</T>
          <View style={[k.wrap, k.gap8]}>{free.map((d) => <Chip key={d} label={dayName(d)} onPress={() => act({ type: 'move-to', date: d })} testID={`to-${d}`} />)}<Chip label="Rest today" onPress={() => act({ type: 'make-rest' })} testID="make-rest" /></View>
        </>
      )}
    </SheetFrame>
  );
}
/** October. The line under a date says what it is. */
export function Month({ cell = 48, picked, onPick }: { cell?: number; picked: number; onPick: (d: number) => void }) {
  const look = useLook(), { s } = useApp(), cells = [...Array.from({ length: MONTH.lead }, () => 0), ...Array.from({ length: MONTH.days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={MONTH.name}>
      <View style={p.monthRow}>{WEEKDAY.map((d) => <T key={d} role="caption" cap={1.15} c="soft" center style={p.cell}>{d}</T>)}</View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={p.monthRow}>{cells.slice(r * 7, r * 7 + 7).map((d, i) => (d ? (
          <Pressable key={i} testID={`month-${d}`} accessibilityRole="radio" accessibilityState={{ checked: d === picked }} accessibilityLabel={`${dayName(d)}, ${KIND[s.days[d]]}`} onPress={() => onPick(d)} style={({ pressed }) => [p.cell, p.date, { minHeight: cell }, d === picked && { backgroundColor: look.tileOn }, pressed && k.pressed]}>
            <T role="bodyStrong" cap={1.2} c={s.days[d] === 'rest' || s.days[d] === 'open' ? 'soft' : 'ink'} style={look.number}>{String(d)}</T><View style={[p.dateMark, { backgroundColor: dayColor(look, s.days[d], d) }, s.days[d] === 'missed' && { borderWidth: 1.5, borderColor: look.soft }]} />
          </Pressable>
        ) : <View key={i} style={p.cell} />))}</View>
      ))}
    </View>
  );
}
export function MonthKey() {
  const look = useLook();
  return <View style={[k.wrap, p.key]}>{([['Done', look.strong], ['Today', look.accent], ['Planned', look.mid]] as const).map(([w, c]) => <View key={w} style={k.row}><View style={[p.dateMark, { backgroundColor: c, marginTop: 0 }]} /><T role="meta" c="soft">{w}</T></View>)}</View>;
}
function CalendarSheet() {
  const { s, act } = useApp(), d = s.picked, can = d > TODAY && s.days[d] !== 'planned' && s.days[TODAY] === 'planned' && s.startedAt === null;
  return (
    <SheetFrame title={MONTH.name} foot={can ? <Btn label={`Move today to ${dayName(d)}`} onPress={() => act({ type: 'move-to', date: d })} testID="cal-move" /> : null}>
      <Month picked={d} onPick={(date) => act({ type: 'pick', date })} cell={46} /><View style={k.gap8}><MonthKey /></View>
      <Notice place="week" style={k.gap12} /><T role="bodyStrong" style={k.gap12}>{`${dayName(d)}: ${KIND[s.days[d]]}`}</T>
    </SheetFrame>
  );
}
function RecordSheet() {
  const { s } = useApp();
  return (
    <SheetFrame title="Recorded">
      {s.first ? <T>Your first workout will show here, set by set.</T> : RECORDS.map((r, n) => (
        <View key={r.date} style={p.record}><View style={k.between}><T role="bodyStrong">{dayName(r.date)}</T><T role="meta" c="soft">{`${r.minutes} min · ${r.sets} sets · ${r.kg.toLocaleString('en-US')} kg`}</T></View>
          {n ? null : planFor(35).map((e) => <View key={e.id} style={p.recLine}><T role="meta" style={k.grow}>{liftOf(e.id).name}</T><T role="meta" c="soft">{lastText(e.id).replace('Last ', '')}</T></View>)}
        </View>
      ))}
    </SheetFrame>
  );
}
export function SnackRow({ style }: { style?: object }) {
  const { act, s } = useApp(), look = useLook();
  return (
    <View style={[p.snacks, style]}>
      {SNACKS.map((x) => (
        <Pressable key={x.id} testID={`snack-${x.id}`} accessibilityRole="button" accessibilityLabel={`${x.name}, ${x.seconds / 60} minutes. Starts now`} onPress={() => act({ type: 'snack', id: x.id, now: Date.now() })} style={({ pressed }) => [p.snack, { backgroundColor: look.tile }, pressed && k.pressed]}>
          <T role="bodyStrong" cap={1.4} style={look.number}>{s.snacksDone.includes(x.id) ? 'Done' : `${x.seconds / 60} min`}</T><T role="meta" cap={1.4} c="soft" center>{x.name}</T>
        </Pressable>
      ))}
    </View>
  );
}
const SnackSheet = () => <SheetFrame title="Something short"><T role="meta" c="soft">Bodyweight. A tap starts the clock.</T><SnackRow style={k.gap12} /></SheetFrame>;

/** The conversation itself, wherever a layout puts it. */
export function Thread() {
  const { s } = useApp(), look = useLook();
  return <>{s.chat.map((c, i) => <Arrive id={i} key={i}><View style={[p.say, c.who === 'me' ? { alignSelf: 'flex-end', backgroundColor: look.tileOn } : { alignSelf: 'flex-start', backgroundColor: look.tile }]}><T>{c.text}</T></View></Arrive>)}</>;
}
export function AskBar({ chips = true }: { chips?: boolean }) {
  const { s, act } = useApp(), look = useLook(), [text, setText] = useState(''), send = () => { if (text.trim()) { act({ type: 'ask', text: text.trim() }); setText(''); } };
  return (
    <View style={p.ask}>
      {chips ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={p.offers} style={p.noGrow}>{offers(s).map((o) => <Chip key={o} label={o} onPress={() => act(o === 'Something short' ? { type: 'sheet', sheet: 'snacks' } : { type: 'ask', text: o })} testID={`offer-${o.replace(/\W+/g, '-').toLowerCase()}`} />)}</ScrollView> : null}
      <View style={p.askRow}><TextInput testID="ask" accessibilityLabel="Message the coach" placeholder="Say what you need" placeholderTextColor={look.soft} value={text} onChangeText={setText} onSubmitEditing={send} style={[typeStyles.body, p.input, { backgroundColor: look.tile, color: look.ink }]} /><Round icon="send" label="Send" onPress={send} testID="send" /></View>
    </View>
  );
}
function CoachSheet() {
  return <SheetFrame title="Coach" high foot={<AskBar />}><T>What should change?</T><View style={p.thread}><Thread /></View><Notice place={['plan', 'week', 'chat']} style={k.gap12} /></SheetFrame>;
}
export function Sheets() {
  const { s } = useApp();
  switch (s.sheet) { case 'review': return <Review />; case 'change': return <Change />; case 'calendar': return <CalendarSheet />; case 'coach': return <CoachSheet />; case 'record': return <RecordSheet />; case 'snacks': return <SnackSheet />; default: return null; }
}

/* ---------------- a snack ---------------- */

export function SnackView() {
  const look = useLook(), { s, act, now, size, bottom, top } = useApp(), x = SNACKS.find((n) => n.id === s.snack?.id) ?? SNACKS[0], left = s.snack ? Math.max(0, Math.ceil((s.snack.left ?? s.snack.ends - now) / 1000)) : 0, l = liftOf(x.move), over = !!s.snack && left <= 0;
  useEffect(() => { if (over) act({ type: 'snack-end', done: true }); }, [over, act]);
  return (
    <View style={[k.fill, { backgroundColor: look.page }]} testID="snack-screen">
      <View style={{ height: Math.round(size.height * 0.46) }}><Fig move={x.move} under={top} bare play={s.snack?.left === null} testID="figure" /><View style={[p.snackTop, { top }]}><Round icon="x" label="Stop without recording" size={48} tone={look.panel} onPress={() => act({ type: 'snack-end', done: false })} testID="snack-stop" /></View></View>
      <View style={[k.grow, k.gutter, p.snackBody]}>
        <View><T role="bodyStrong" c="soft">{`${x.name} · Bodyweight`}</T><Num size={76} label={`${left} seconds left`}>{mmss(left)}</Num><Bar share={left / x.seconds} /></View>
        <View style={p.cues}>{l.cues.map((c) => <T key={c}>{c}</T>)}</View>
      </View>
      <View style={[p.snackFoot, { paddingBottom: Math.max(16, bottom) }]}><Btn kind="soft" label={s.snack?.left === null ? 'Pause' : 'Continue'} onPress={() => act({ type: 'snack-pause', now: Date.now() })} style={k.grow} testID="snack-pause" /><Btn label="Done" icon="check" onPress={() => act({ type: 'snack-end', done: true })} style={k.grow} testID="snack-done" /></View>
    </View>
  );
}

/* ---------------- the end ---------------- */

export function DoneView() {
  const look = useLook(), { s, act, now } = useApp(), all = setsIn(s.plan), min = Math.max(1, Math.round(elapsedOf(s, now) / 60)), v = volumeOf(s);
  return (
    <Page testID="done-screen" tabs={false} foot={<View style={p.doneFoot}><Btn label="Save workout" onPress={() => act({ type: 'close' })} testID="save" />{s.log.length < all || s.back ? <Link label={s.log.length < all ? 'Go back to it' : 'Undo last set'} c="ink" onPress={() => act(s.log.length < all ? { type: 'resume', now: Date.now() } : { type: 'undo' })} testID="keep-going" /> : null}</View>}>
      <View style={[k.gutter, k.gap16]}>
        <H>Full-body strength, finished</H>
        <View style={[p.doneTop, k.gap16]}><Num size={72} unit={`of ${all} sets`}>{s.log.length}</Num><View style={p.facts}><Num size={34} unit="min">{min}</Num>{v ? <Num size={34} unit="kg lifted">{v.toLocaleString('en-US')}</Num> : null}</View></View>
        <Bar share={s.log.length / all} height={8} style={k.gap12} />
        <View style={k.gap16}>{s.plan.map((e, i) => { const got = s.log.filter((x) => x.move === e.id), last = liftOf(e.id).last.slice(0, got.length).reduce((a, b) => a + b, 0), reps = got.reduce((a, x) => a + x.reps, 0); return (
          <View key={i} style={p.line}><Thumb id={e.id} size={44} /><View style={k.grow}><T role="bodyStrong">{liftOf(e.id).name}</T><T role="meta" c="soft">{got.length ? `${got.map((x) => x.reps).join(', ')}${got[0].kg ? ` at ${got[0].kg} kg` : ''}` : 'Left out'}</T></View>{got.length && !s.first && reps > last ? <T role="bodyStrong" c="accent" style={look.number}>{`+${reps - last}`}</T> : null}</View>
        ); })}</View>
        {s.first ? null : <T role="meta" c="soft" style={k.gap8}>Green shows reps above last time.</T>}
      </View><Credit />
    </Page>
  );
}

const p = StyleSheet.create({
  end: { justifyContent: 'flex-end' }, sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' }, shrink: { flexGrow: 0, flexShrink: 1 }, sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 24, paddingRight: 14, paddingTop: 16, paddingBottom: 6, gap: 8 }, sheetIn: { paddingHorizontal: 24, paddingBottom: 16 }, foot: { paddingHorizontal: 20, paddingTop: 8, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 4 }, lineBig: { flexWrap: 'wrap' }, facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 4, paddingVertical: 8 },
  lengths: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, length: { flexGrow: 1, paddingHorizontal: 10 }, monthRow: { flexDirection: 'row' }, cell: { flex: 1 }, date: { alignItems: 'center', justifyContent: 'center', borderRadius: 14 }, dateMark: { width: 16, height: 4, borderRadius: 2, marginTop: 2 }, key: { columnGap: 18 },
  credit: { paddingHorizontal: 0 }, record: { paddingBottom: 20 }, recLine: { flexDirection: 'row', gap: 12, paddingVertical: 4 }, snacks: { flexDirection: 'row', gap: 8 }, snack: { flex: 1, minHeight: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 1 },
  thread: { gap: 10, marginTop: 12 }, say: { maxWidth: '88%', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11 }, ask: { gap: 10 }, askRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 }, offers: { gap: 8, paddingHorizontal: 4 }, noGrow: { flexGrow: 0 }, input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 24, paddingHorizontal: 18 },
  snackTop: { position: 'absolute', left: 16 }, snackBody: { justifyContent: 'space-evenly' }, cues: { gap: 6 }, snackFoot: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12 }, doneTop: { gap: 0 }, doneFoot: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 30, gap: 2 },
});
