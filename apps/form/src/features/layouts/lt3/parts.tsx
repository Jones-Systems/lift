// Larger shared pieces: a full screen, a movement in one line, the finish, and the other tabs of the app in short form.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import figure from '../../../../assets/figure/figure.json';
import { Icon, type IconName } from '../../shared/icons';
import { Body3D } from './Body3D';
import { clockTime, dayName, fullName, SNACK, TODAY, WEEK, weight, type Length, type PlanMove } from './data';
import { Ask, Btn, Chip, dayLabel, Enter, Fill, IconBtn, k, Mark, Note, Row, T, useEnv, WeekRow, type TProps } from './kit';
import { c, gutter, r } from './look';
import { nextWorkout, useToday, wordOf } from './state';

export function Screen({ children, bg = c.paper, flush, style }: { children: ReactNode; bg?: string; /** Runs under the top of the phone; the arrangement leaves its own room. */ flush?: boolean; style?: StyleProp<ViewStyle> }) {
  const { top, bottom } = useEnv(), { s } = useToday(), tabs = s.view === 'today' || s.view === 'preview';
  return <View style={[k.fill, { backgroundColor: bg, paddingTop: flush ? 0 : top, paddingBottom: tabs ? 0 : bottom }, style]}>{children}</View>;
}
export const Scroll = ({ children, style, inside }: { children: ReactNode; style?: StyleProp<ViewStyle>; inside?: StyleProp<ViewStyle> }) => <ScrollView style={[k.fill, style]} contentContainerStyle={[{ paddingBottom: 12, flexGrow: 1 }, inside]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
export const setsLine = (m: PlanMove, length: Length) => `${m.sets[length]} × ${m.reps}, ${weight(m.kg)}`;
export function MoveLine({ m, length, v = 'body' }: { m: PlanMove; length: Length; v?: TProps['v'] }) {
  const { big } = useEnv();
  return <Row gap={10} wrap={big} style={{ justifyContent: 'space-between', minHeight: 34 }}><T v={v} strong style={k.shrink}>{m.name}</T><T soft v="small">{setsLine(m, length)}</T></Row>;
}
/** The figure in calm clothes with nothing round it. Leaves its room empty on a phone that cannot draw it. */
export function Figure({ move, ground = c.paper, to, above, mat, zoom, style }: { move: PlanMove['id']; ground?: string; to?: string; above?: number; mat?: string; zoom?: number; style?: StyleProp<ViewStyle> }) { const { calm } = useEnv(); return <Body3D move={move} ground={ground} to={to} above={above} mat={mat} calm={calm} zoom={zoom} style={style} />; }

const FELT = [['Easy', 'Next time adds one rep to each set'], ['About right', 'Next time stays as it is'], ['Hard', 'Next time is a little lighter']] as const;
/** One question after a workout. The answer changes the next one, and says so where it was asked. */
export function Felt({ style, panel }: { style?: StyleProp<ViewStyle>; panel?: boolean }) {
  const [felt, setFelt] = useState<number | null>(null);
  return <View style={[{ gap: 8 }, style]}><T strong>How was it?</T><Row gap={8} wrap>{FELT.map(([name], i) => <Chip key={name} testID={`lt3-felt-${i}`} on={felt === i} onPress={() => setFelt(felt === i ? null : i)} style={panel && felt !== i && { backgroundColor: c.paper }}>{name}</Chip>)}</Row><T soft v="small" live style={{ minHeight: 21 }}>{felt === null ? '' : FELT[felt][1]}</T></View>;
}
export function useFinish() { const { s, act } = useToday(), next = nextWorkout(s, TODAY + 1); return { ...(s.finished ?? { title: 'Saved', line: '', sets: 0 }), next: next ? `Next: ${next.date === TODAY + 1 ? 'tomorrow' : fullName(next.date)}, ${next.length} minutes` : '', close: () => act({ type: 'close-finish' }) }; }

/* ---- the rest of the app, short but working ---- */
const TABS: readonly { id: 'today' | 'plan' | 'workout' | 'coach' | 'progress'; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
export function Tabs({ bg = c.paper }: { bg?: string }) {
  const { s, act, day } = useToday(), { bottom, scale } = useEnv(), current = s.view === 'preview' && s.tab === 'today' ? 'workout' : s.tab;
  const go = (id: (typeof TABS)[number]['id']) => { if (id !== 'workout') { act({ type: 'back' }); act({ type: 'tab', tab: id }); } else if (s.session) act({ type: 'resume' }); else { if (day.kind !== 'workout' || day.done) { const n = nextWorkout(s); if (n) act({ type: 'select', date: n.date }); } act({ type: 'open' }); } };
  return <View style={{ flexDirection: 'row', backgroundColor: bg, paddingBottom: Math.max(4, bottom - 8), paddingTop: 4, paddingHorizontal: 6 }} accessibilityRole="tablist">{TABS.map((t) => { const on = t.id === current; return (
    <Pressable key={t.id} testID={`lt3-tab-${t.id}`} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => go(t.id)} style={{ flex: 1, alignItems: 'center', minHeight: 54, justifyContent: 'center', gap: 2 }}>
      <View style={{ paddingHorizontal: 14, paddingVertical: 3, borderRadius: r.full, backgroundColor: on ? c.quiet : 'transparent' }}><Icon name={t.icon} size={22} color={on ? c.green : c.soft} /></View>{scale > 1.3 ? null : <T v="small" strong={on} soft={!on} lines={1} style={{ fontSize: 13, lineHeight: 17 }}>{t.label}</T>}
    </Pressable>); })}</View>;
}
export function Elsewhere() {
  const { s, act } = useToday(), next = nextWorkout(s), [said, setSaid] = useState<{ who: 'you' | 'coach'; text: string }[]>([{ who: 'coach', text: next ? `${next.date === TODAY ? 'Today is' : `${dayName(next.date)} is`} ${next.length} minutes of strength. What would help?` : 'What would help?' }]);
  const say = (you: string, coach: string) => setSaid((v) => [...v, { who: 'you', text: you }, { who: 'coach', text: coach }]);
  if (s.tab === 'plan') return <Screen><Scroll inside={{ paddingHorizontal: gutter, gap: 4 }}><T v="title" display header>This week</T>{WEEK.map((date) => { const d = s.days[date]; return <Pressable key={date} testID={`lt3-plan-${date}`} accessibilityRole="button" accessibilityLabel={dayLabel(d)} onPress={() => { act({ type: 'select', date }); act({ type: 'tab', tab: 'today' }); }} style={{ minHeight: 60, justifyContent: 'center' }}><Row><Mark d={d} /><Fill><T strong>{dayName(date)}</T></Fill><T soft>{d.kind === 'workout' && !d.done && !d.missed ? `${d.length} min, ${clockTime(d.time)}` : wordOf(d)}</T></Row></Pressable>; })}</Scroll></Screen>;
  if (s.tab === 'progress') { const done = Object.values(s.days).filter((d) => d.done); return <Screen><Scroll inside={{ paddingHorizontal: gutter, gap: 12 }}><T v="title" display header>{done.length ? `${done.length} ${done.length === 1 ? 'workout' : 'workouts'} this month` : 'Nothing recorded yet'}</T>{done.length ? done.map((d) => <Row key={d.date}><Mark d={d} /><T strong>{`${fullName(d.date)} ${d.date} October`}</T></Row>) : <T soft>Your workouts will be listed here after the first one.</T>}<WeekRow onPick={(date) => { act({ type: 'select', date }); act({ type: 'tab', tab: 'today' }); }} /><Fill /><T soft v="small">{`3D body: ${figure.body}. Muscle map: ${figure.attribution}, adapted.`}</T></Scroll></Screen>; }
  const free = next && !s.session;
  return <Screen><View style={{ paddingHorizontal: gutter, flex: 1, gap: 12, paddingBottom: 10 }}><T v="title" display header>Coach</T><Scroll inside={{ gap: 14 }}>{said.map((m, i) => <Bubble key={i} who={m.who}>{m.text}</Bubble>)}<Note at={['length', 'day']} /></Scroll>
    <Ask onSend={(t) => say(t, 'This preview can shorten your workout or suggest a snack. Tap one below.')} answers={[...(free ? [{ label: 'Make it 20 minutes', run: () => { act({ type: 'select', date: next.date }); act({ type: 'length', length: 20 }); say('Make it 20 minutes', 'Done. Squat, press and row stay, with fewer sets.'); } }] : []), { label: 'A short snack', run: () => act({ type: 'snack' }) }]} /></View></Screen>;
}
export function Bubble({ who, children }: { who: 'you' | 'coach'; children: ReactNode }) { return <Enter y={8} style={[{ maxWidth: '88%' }, who === 'you' ? { alignSelf: 'flex-end', backgroundColor: c.quiet, borderRadius: r.mid, paddingHorizontal: 16, paddingVertical: 10 } : { alignSelf: 'flex-start' }]}><T>{children}</T></Enter>; }
export { Btn, IconBtn, SNACK };
