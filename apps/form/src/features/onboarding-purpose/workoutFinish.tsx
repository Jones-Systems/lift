// The end of the first workout. Light rises through one line for every set that was done, and the workout is handed back to
// the moment it was for. A workout that ended because something hurt has its own quiet page, and nothing to try.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { Button, s, Tap, Thread, Txt, useSkin } from './kit';
import { momentOf, type Answers, type Planned } from './model';
import { R, role, S } from './tokens';
import { movesDone, plural, setsDone, setSpoken, setWords, type Progress, type SetLog } from './workoutModel';
import { BEAT, W } from './workout.tokens';

type Done = { a: Answers; name: string; plan: readonly Planned[]; p: Progress; minutes: number };
type Group = { x: Planned; logs: SetLog[]; /** How many lines stand before this movement. */ before: number };

function Back({ label, title, onPress, testID }: { label: string; title: string; onPress: () => void; testID: string }) {
  const { g } = useSkin();
  return <View style={f.head}><Tap onPress={onPress} accessibilityLabel={label} testID={testID} style={s.round}><Icon name="arrow-left" size="notice" color={g.ink} /></Tap><Txt as="smallStrong" style={s.shrink}>{title}</Txt></View>;
}
const Foot = ({ onHistory, onDone }: { onHistory: () => void; onDone: () => void }) => (
  <View style={f.foot}><Button quiet label="See it in your history" onPress={onHistory} testID="workout-history-open" /><Button label="Done" onPress={onDone} testID="workout-done" /></View>
);

/** One line, always at its full height. The light comes up through it when its turn comes: close together at first, then slower. */
function Line({ n, of, t, thin }: { n: number; of: number; t: Animated.Value; thin: boolean }) {
  const { g, easy } = useSkin(), from = (1 - BEAT.line) * (of > 1 ? n / (of - 1) : 0) ** BEAT.gather;
  const up = t.interpolate({ inputRange: [from, Math.min(1, from + BEAT.line)], outputRange: ['0%', '100%'], extrapolate: 'clamp', easing: Easing.out(Easing.quad) });
  return (
    <View style={[f.line, thin && f.lineThin]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: g.accent, opacity: BEAT.unlit }]} />
      <Animated.View style={[f.light, { height: up }]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" style={StyleSheet.absoluteFill}><Defs><LinearGradient id="workout-shaft" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={g.accent} stopOpacity="1" /><Stop offset="1" stopColor={g.accent} stopOpacity={easy ? 1 : BEAT.foot} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#workout-shaft)" /></Svg>
      </Animated.View>
    </View>
  );
}

export function Finish({ a, name, plan, p, minutes, onBack, onHistory, onDone, seen }: Done & { onBack: () => void; onHistory: () => void; onDone: () => void; /** Coming back from the history: everything is already in place. */ seen: boolean }) {
  const { calm, low, large, scale } = useSkin(), lead = a.moments[0] ? momentOf(a.moments[0]) : null, sets = setsDone(p), moves = movesDone(p), all = p.logs.every((x) => x.every(Boolean));
  const still = calm || seen, t = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { if (still) t.setValue(1); else Animated.timing(t, { toValue: 1, duration: BEAT.finish, easing: Easing.linear, useNativeDriver: false }).start(); }, [still, t]);
  let before = 0; const few = sets <= W.few, groups: Group[] = [];
  plan.forEach((x, i) => { const logs = p.logs[i].filter((l): l is SetLog => l !== null); if (logs.length) { groups.push({ x, logs, before }); before += logs.length; } });
  const widest = Math.max(...groups.map((q) => q.logs.length)), bars = widest * W.barFew + (widest - 1) * S.x6;
  /** Every line has the same height, so every row is as tall as the one with the most to say. */
  const tall = low ? role.strong.line + role.small.line : role.heading.line + widest * role.body.line;
  const lines = (q: Group): ReactNode => q.logs.map((_, j) => <Line key={j} n={q.before + j} of={sets} t={t} thin={few} />);
  const count = (n: number, one: string, many = `${one}s`) => <View style={f.count}><Txt as="display" style={low ? { fontSize: W.countLow, lineHeight: W.countLowLine } : { fontSize: W.count, lineHeight: W.countLine }}>{n}</Txt><Txt>{n === 1 ? one : many}</Txt></View>;
  return (
    <View style={s.grow} testID="workout-finish">
      <Back label="Back to the workout" title={name} onPress={onBack} testID="workout-finish-back" />
      <ScrollView style={s.grow} contentContainerStyle={[f.body, low && f.bodyLow]}>
        <Txt as={low ? 'title' : 'display'} header testID="workout-finish-title">{all ? 'Your first workout\nis done.' : 'That was a real start.'}</Txt>
        <View style={f.done}>
          <Txt as="small" tone="soft">{sets === 1 ? 'The line is the set you did.' : 'Each line is a set you did.'}</Txt>
          {few ? (
            <View style={[f.rows, { minHeight: low ? W.barsLow : W.barsFew }]}>
              
              {groups.map((q) => (
                <View key={q.x.pattern.id} style={[f.row, large ? null : { flexBasis: 0, minHeight: tall * scale }]}>
                  <View style={[f.group, { width: bars }]}>{lines(q)}</View>
                  <View style={f.said}><Txt as={low ? 'strong' : 'heading'}>{q.x.version.name}</Txt>{low ? <Txt tone="soft" as="small">{q.logs.length > 2 ? plural(q.logs.length, 'set') : q.logs.map((l) => setWords(l, q.x, a.unit)).join(', then ')}</Txt> : q.logs.map((l, j) => <Txt key={j} tone="soft">{setWords(l, q.x, a.unit)}</Txt>)}</View>
                </View>
              ))}
            </View>
          ) : (
            <View style={[f.lines, { minHeight: low ? W.barsLow : W.bars }]} accessible accessibilityRole="image" accessibilityLabel={groups.map((q) => `${q.x.version.name}, ${plural(q.logs.length, 'set')}`).join('. ')}>
              
              {groups.map((q) => <View key={q.x.pattern.id} style={[f.group, { flexGrow: q.logs.length }]}>{lines(q)}</View>)}
            </View>
          )}
        </View>
        <View style={[f.counts, large && s.wrap]} accessible accessibilityLabel={`${plural(sets, 'set')}, ${plural(moves, 'movement')}, ${plural(minutes, 'minute')}`}>{count(sets, 'set')}{count(moves, 'movement')}{count(minutes, 'minute')}</View>
        {lead ? <Thread id="for"><Txt as="strong">This was for {lead.short}.</Txt><Txt>{p.hurt ? 'Give yourself a day or two. If the pain is new, severe or getting worse, see a clinician before you train again.' : `When you have rested for a day or two, try this. ${lead.check}`}</Txt></Thread>
          : <Txt>Give yourself a day or two before the next one.</Txt>}
      </ScrollView>
      <Foot onHistory={onHistory} onDone={onDone} />
    </View>
  );
}

/** The workout was ended because something hurt. Nothing moves here and nothing is counted. */
export function Stopped({ name, onBack, onHistory, onDone }: { name: string; onBack: () => void; onHistory: () => void; onDone: () => void }) {
  return (
    <View style={s.grow} testID="workout-stopped">
      <Back label="Back to the workout" title={name} onPress={onBack} testID="workout-finish-back" />
      <ScrollView style={s.grow} contentContainerStyle={[f.body, f.quiet]}>
        <Txt as="display" header testID="workout-stopped-title">You stopped, and that was the right call.</Txt>
        <Txt>What you did is kept. If the pain is new, severe or getting worse, see a clinician before you train again.</Txt>
      </ScrollView>
      <Foot onHistory={onHistory} onDone={onDone} />
    </View>
  );
}

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
export function HistoryEntry({ a, name, plan, p, minutes, onBack, onDone }: Done & { onBack: () => void; onDone: () => void }) {
  const { g } = useSkin(), lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  return (
    <View style={s.grow} testID="workout-history">
      <Back label="Back" title="Your history" onPress={onBack} testID="workout-history-back" />
      <ScrollView style={s.grow} contentContainerStyle={f.body}>
        <View style={f.gap4}>
          <Txt as="title" header testID="workout-history-title">{DAY.format(new Date())}</Txt>
          <Txt tone="soft">{name}. {plural(minutes, 'minute')}, {plural(setsDone(p), 'set')}{lead ? `, for ${lead.short}` : ''}.</Txt>
        </View>
        {plan.map((x, i) => { const logs = p.logs[i].filter((l): l is SetLog => l !== null); return (
          <View key={x.pattern.id} style={f.entry}>
            <Txt as="strong">{x.version.name}</Txt>
            {logs.length ? <View style={s.wrapRow}>{logs.map((l, j) => <View key={j} accessible accessibilityLabel={`Set ${j + 1}, ${setSpoken(l, x, a.unit)}`} style={[f.chip, { backgroundColor: g.rest }]}><Txt as="smallStrong">{setWords(l, x, a.unit)}</Txt></View>)}</View>
              : <Txt as="small" tone="soft">{p.skipped.includes(i) ? 'Left out this time' : 'Not done this time'}</Txt>}
          </View>); })}
        <Txt as="small" tone="soft">This is the first entry. Next time, these numbers tell you where to begin.</Txt>
      </ScrollView>
      <View style={f.foot}><Button label="Done" onPress={onDone} testID="workout-done" /></View>
    </View>
  );
}

const f = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: S.x4, paddingHorizontal: S.x8, paddingTop: S.x4 }, body: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x8, paddingBottom: S.x20, gap: S.x24 },
  bodyLow: { gap: S.x12, paddingTop: 0, paddingBottom: S.x8 }, quiet: { justifyContent: 'center' }, done: { flexGrow: 1, gap: S.x12 },
  lines: { flexGrow: 1, flexBasis: 0, maxHeight: W.barsMax, flexDirection: 'row', alignItems: 'stretch', justifyContent: 'space-between', gap: S.x16 }, group: { flexShrink: 1, flexDirection: 'row', alignItems: 'stretch', gap: S.x6 },
  line: { flexGrow: 1, flexShrink: 1, flexBasis: 0, maxWidth: W.bar, borderRadius: R.pill, overflow: 'hidden' }, lineThin: { maxWidth: W.barFew }, light: { position: 'absolute', left: 0, right: 0, bottom: 0, borderRadius: R.pill, overflow: 'hidden' },
  rows: { flexGrow: 1, maxHeight: W.barsMax, gap: S.x12 }, row: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'stretch', gap: S.x16 }, said: { flex: 1, justifyContent: 'center' },
  counts: { flexDirection: 'row', gap: S.x24, justifyContent: 'space-between' }, count: { minWidth: S.x64 },
  foot: { paddingHorizontal: S.gutter, paddingTop: S.x8, paddingBottom: S.x16, gap: S.x8 }, gap4: { gap: S.x4 }, entry: { gap: S.x8 },
  chip: { borderRadius: R.pill, paddingHorizontal: S.x16, paddingVertical: S.x8 },
});
