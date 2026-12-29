// Pieces with the workout's own words: the list, the pause, the closing summary. Versions choose which to use and where.
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useFlow } from './flow';
import { Ground, Main, Rise, Soft, T } from './kit';
import { clock, did, load, minutes, moveOf, setsOf, totalSets, type State } from './model';
import type { Tone } from './tokens';

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const planLine = (s: State) => `${minutes(s)} minutes, ${plural(totalSets(s), 'set')}`;
export const goal = (s: State, m = s.m) => { const move = moveOf(s, m); return `${move.reps}${move.side ? ' each side' : ''}, ${load(move.kg).toLowerCase()}`; };
export const lastTime = (s: State) => { const move = moveOf(s); return `Last time ${did(move.last)}`; };

/** What today holds, in words. Sizes step down so the first line leads and nothing looks like a table. */
export function PlanList({ tone, style, tight }: { tone?: Tone; style?: StyleProp<ViewStyle>; tight?: boolean }) {
  const { s, tone: own } = useFlow(), t = tone ?? own;
  return <View style={[p.list, tight && p.listTight, style]}>{s.plan.map((id, m) => <Rise key={id} id={`${id}${s.short}`} wait={m * 60}><T role="lead" color={t.fg}>{moveOf(s, m).name}</T><T role="small" color={t.soft}>{`${plural(setsOf(s, m), 'set')} of ${goal(s, m)}`}</T></Rise>)}</View>;
}
export const ShortSwitch = ({ tone, style, plain }: { tone?: Tone; style?: StyleProp<ViewStyle>; plain?: boolean }) => { const { s, act } = useFlow(); return <Soft plain={plain} tone={tone} label={s.short ? 'Do the full 18 minutes' : 'Only have 10 minutes?'} onPress={() => act({ type: 'short' })} testID="lg3-short" style={style} />; };

/** What you did, one line for each movement. */
export function DoneList({ tone, style }: { tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const { s, tone: own } = useFlow(), t = tone ?? own;
  return <View style={[p.list, style]}>{s.plan.map((id, m) => { const mine = s.log.filter((e) => e.move === id); return <Rise key={id} wait={120 + m * 90}><T role="lead" color={t.fg}>{moveOf(s, m).name}</T><T role="small" color={t.soft}>{mine.length ? mine.map(did).join(', then ') : 'Left for another day'}</T></Rise>; })}</View>;
}
export const doneLine = (s: State) => `${plural(s.log.length, 'set')} in ${plural(Math.max(1, Math.round(s.seconds / 60)), 'minute')}`;

/** The body and its muscle map are other people's work, under licenses that ask for their names. */
export const Credit = ({ tone, far }: { tone?: Tone; /** On a small phone, below the first screen rather than cut by its edge. */ far?: boolean }) => { const { tone: own, room } = useFlow(); return <T role="small" size={13} color={(tone ?? own).soft} style={far && room.short && { marginTop: 60 }}>3D body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle map: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, adapted.</T>; };

/** A pause covers everything in the getting-ready color, so it cannot be mistaken for a rest that is running out. */
export function Paused() {
  const { s, act, toneFor, room } = useFlow(), t = toneFor('ready'); if (!s.paused) return null;
  return (
    <Ground color={t.bg} style={[StyleSheet.absoluteFill, p.pause, { paddingTop: room.top + 24, paddingBottom: room.bottom + 16 }]}>
      <ScrollView contentContainerStyle={p.pauseIn} showsVerticalScrollIndicator={false}>
        <Rise><T role="title" color={t.fg} accessibilityRole="header">Paused</T><T color={t.soft}>{`${clock(s.seconds)} so far. ${s.log.length} of ${totalSets(s)} sets saved. The clock is waiting for you.`}</T></Rise>
        {s.log.length ? <DoneList tone={t} /> : <T color={t.soft}>{`You were about to do ${moveOf(s).name.toLowerCase()}, set ${s.set + 1}.`}</T>}
        <Credit tone={t} />
      </ScrollView>
      <Soft tone={t} label="Finish here and keep what I did" onPress={() => act({ type: 'finish' })} testID="lg3-finish" />
      <Main tone={t} label="Go on" onPress={() => act({ type: 'pause', on: false })} testID="lg3-resume" />
    </Ground>
  );
}
const p = StyleSheet.create({ list: { gap: 14 }, listTight: { gap: 8 }, pause: { paddingHorizontal: 24, gap: 12 }, pauseIn: { flexGrow: 1, gap: 28 } });
