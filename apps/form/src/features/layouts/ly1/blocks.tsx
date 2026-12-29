// Small working pieces that mean the same in every version: how much, swap, stop when it hurts, where it goes, and a page to
// show someone. Each version decides where they sit.
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Btn, k_, Pick, Press, Rise, Sheet, sideColor, Stepper, T, Undo, unitOf, useFlow, useLook } from './kit';
import { COUNT_IDS, COUNTS, DAYS, doseOf, doseWords, findingOf, gapOf, LAST, lineOf, lower, LOOKS, MOVES, noticed, PLACE_IDS, PLACES, placeWords, SEE, SIDES, sideWord, spares, TODAY, minutesOf, WEEKS, AGAIN, type MoveId, type State } from './model';

/** What changed since the check before, in numbers. It never calls a change good or bad. */
export function compare(s: State) {
  const id = findingOf({ ...s, counts: s.before }).count, was = gapOf(s.before[id]), now = gapOf(s.counts[id]), side = lower(s.before[id]) ?? 'R', u = id === 'stand' ? 'seconds' : 'reps';
  return { id, side, was, now, from: s.before[id][side] ?? 0, to: s.counts[id][side] ?? 0, title: now === was ? `The gap is still ${now} ${u}` : `The gap is ${now} ${u}. It was ${was}`, line: now < was ? 'Both sides count, and the shorter one moved most.' : 'Weeks differ. Keep going, or change an exercise.' };
}
export function Dose({ id, style }: { id: MoveId; style?: StyleProp<ViewStyle> }) {
  const { s, act, big } = useFlow(), d = doseOf(s, id), m = MOVES[id];
  return (
    <View style={[big ? k_.gap8 : k_.between, style]}>
      <Stepper value={`${d.sets}`} unit={d.sets === 1 ? 'set' : 'sets'} name="Sets" onStep={(by) => act({ type: 'dose', id, by, what: 'sets' })} testID={`ly1-sets-${id}`} />
      <Stepper value={`${d.n}`} unit={m.unit} name={m.unit === 's' ? 'Seconds' : 'Reps'} onStep={(by) => act({ type: 'dose', id, by })} testID={`ly1-n-${id}`} />
    </View>
  );
}
export function SwapRow({ id, onSwap, style }: { id: MoveId; onSwap?: (to: MoveId) => void; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useFlow(), to = spares(s)[0];
  if (!to) return null;
  return <Btn small kind="quiet" icon="repeat" label={`Swap for ${MOVES[to].name.toLowerCase()}`} onPress={() => { act({ type: 'swap', from: id, to }); onSwap?.(to); }} testID={`ly1-swap-${id}`} style={style} />;
}
/** Stops the exercise first, then says what to do next. */
export function HurtLink({ id, style, color }: { id: MoveId; style?: StyleProp<ViewStyle>; color?: string }) {
  const { act, see } = useFlow(), c = useLook();
  return <Press onPress={() => { act({ type: 'hurt', id }); see(); }} label={`${MOVES[id].name} hurts. Stop it and see what to do`} testID={`ly1-hurt-${id}`} style={[k_.link, style]}><T size={16} w={1} color={color ?? c.soft} most={1.6}>This one hurts</T></Press>;
}
/** Shown while an exercise is stopped. */
export function Hurt() {
  const { s, see } = useFlow(), c = useLook();
  if (!s.hurt) return null;
  return <Rise style={[b.hurt, { backgroundColor: c.accentSoft }]}><T w={1}>{MOVES[s.hurt].name} is out. If it still hurts tomorrow, ask someone.</T><View style={k_.wrap}><Btn small kind="quiet" label="Who to ask" onPress={see} />{s.undo?.at === 'hurt' ? <Undo at="hurt" style={k_.fill} /> : null}</View></Rise>;
}
/** The noticed things that aren't numbers, in one line. */
export function Flags({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s } = useFlow(), c = useLook(), list = noticed(s);
  return list.length ? <T size={16} color={c.soft} style={[b.flags, style as object]}>{`You also noticed: ${list.map((l) => `${l.name.toLowerCase()}, ${lineOf(s, l.id)!.toLowerCase()}`).join('; ')}.`}</T> : null;
}
export function PlaceRow({ weeks = true }: { weeks?: boolean }) {
  const { s, act } = useFlow(), c = useLook(), min = minutesOf(s);
  return (
    <View style={k_.gap16}>
      <View style={k_.gap8}>
        {PLACE_IDS.map((id) => {
          const on = s.place === id, pl = PLACES[id];
          return (
            <Press key={id} onPress={() => act({ type: 'place', id })} testID={`ly1-place-${id}`} label={`${pl.name}. ${pl.line}`} accessibilityState={{ selected: on }} style={[b.place, { backgroundColor: on ? c.main : c.tint }]}>
              <View style={k_.fill}><T w={1} color={on ? c.onMain : c.ink}>{pl.name}</T><T size={16} color={on ? c.onMain : c.soft}>{pl.line}</T></View>
              <T size={20} num color={on ? c.onMain : c.ink}>{id === 'rests' ? '+0 min' : id === 'warmup' ? `+${min} min` : `${min} min`}</T>
            </Press>
          );
        })}
      </View>
      {weeks ? <Weeks /> : null}
    </View>
  );
}
export function Weeks() {
  const { s, act } = useFlow(), c = useLook();
  return <View style={k_.gap8}><T size={16} color={c.soft}>{`Check again on ${AGAIN[s.weeks]}`}</T><View style={k_.row8}>{WEEKS.map((w) => <Pick key={w} label={`${w} weeks`} on={s.weeks === w} onPress={() => act({ type: 'weeks', weeks: w })} testID={`ly1-weeks-${w}`} style={b.third} />)}</View></View>;
}
export function DayRow({ onColor }: { onColor?: string }) {
  const { s, act } = useFlow(), c = useLook();
  return (
    <View style={b.days}>{DAYS.map((d, i) => { const on = s.days.includes(i); return <Press key={d} onPress={() => act({ type: 'day', day: i })} label={`${d}, ${on ? 'on' : 'off'}`} accessibilityState={{ selected: on }} testID={`ly1-day-${i}`} style={[b.day, { backgroundColor: on ? onColor ?? c.main : c.tint }]}><T size={16} w={1} most={1.15} color={on ? c.onMain : c.soft}>{d.slice(0, 2)}</T></Press>; })}</View>
  );
}
/** One page with the numbers and nothing else, for a trainer, doctor or physical therapist. Nothing leaves the phone by itself. */
export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { s } = useFlow(), c = useLook(), [sent, setSent] = useState(false);
  return (
    <Sheet title="Page for a professional" onClose={onClose} testID="ly1-share-sheet">
      <T color={c.soft}>What you noticed and counted yourself, for a trainer, doctor or physical therapist. You choose who sees it.</T>
      {COUNT_IDS.map((id) => (
        <View key={id} style={k_.gap8}><T w={1}>{COUNTS[id].name}</T>{SIDES.map((x) => <View key={x} style={k_.between}><T color={sideColor(c, x)} w={1}>{sideWord(x)}</T><T num>{`${LAST}: ${s.before[id][x]}`}</T><T num>{`${s.round === 2 ? 'Jan 26' : TODAY}: ${s.counts[id][x] ?? '–'} ${unitOf(id, 2)}`}</T></View>)}</View>
      ))}
      <T>{LOOKS.map((l) => `${l.name}: ${(lineOf(s, l.id) ?? 'not checked').toLowerCase()}`).join('. ')}.</T>
      <T>{`Exercises: ${s.moves.map((m) => `${MOVES[m].name.toLowerCase()} ${doseWords(s, m)}`).join('; ')}. ${placeWords(s)}.`}</T>
      <T size={16} color={c.soft}>{SEE.lead}</T>
      <Btn label={sent ? 'Copied' : 'Copy this page'} icon={sent ? 'check' : undefined} onPress={() => setSent(true)} testID="ly1-copy" />
    </Sheet>
  );
}
const b = StyleSheet.create({
  hurt: { borderRadius: 22, padding: 16, gap: 10 }, flags: { marginTop: 10 }, place: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 12, minHeight: 64 }, third: { flex: 1, paddingHorizontal: 6 },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 }, day: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
});
