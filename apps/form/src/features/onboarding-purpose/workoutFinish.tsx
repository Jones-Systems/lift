// The end of the first workout: what was done counts into place, set by set, and is handed back to the moment it was for.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { Button, s, Tap, Thread, Txt, useSkin } from './kit';
import { momentOf, type Answers, type Planned } from './model';
import { R, S } from './tokens';
import { movesDone, plural, setsDone, setSpoken, setWords, type Progress } from './workoutModel';
import { Horizon } from './workoutParts';
import { BEAT, W } from './workout.tokens';

type Done = { a: Answers; name: string; plan: readonly Planned[]; p: Progress; minutes: number };

/** A line of light: bright where it arrives, fading toward the ground. */
function Shaft({ color, plain }: { color: string; plain: boolean }) {
  return <Svg width="100%" height="100%" preserveAspectRatio="none" style={StyleSheet.absoluteFill}><Defs><LinearGradient id="workout-shaft" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity="1" /><Stop offset="1" stopColor={color} stopOpacity={plain ? 1 : 0.16} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#workout-shaft)" /></Svg>;
}

export function Finish({ a, name, plan, p, minutes, onBack, onHistory, onDone, seen }: Done & { onBack: () => void; onHistory: () => void; onDone: () => void; /** Coming back from the history: everything is already in place. */ seen: boolean }) {
  const { g, calm, low, large, easy } = useSkin(), lead = a.moments[0] ? momentOf(a.moments[0]) : null, sets = setsDone(p), moves = movesDone(p), all = moves === plan.length && p.logs.every((x) => x.every(Boolean));
  const still = calm || seen, t = useRef(new Animated.Value(still ? 1 : 0)).current, [part, setPart] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) { t.setValue(1); setPart(1); return undefined; }
    const id = t.addListener(({ value }) => setPart((now) => (value >= 1 || value - now > 0.02 ? value : now)));
    Animated.timing(t, { toValue: 1, duration: BEAT.finish, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start();
    return () => t.removeListener(id);
  }, [still, t]);
  const groups = plan.map((x, i) => ({ x, logs: p.logs[i].filter((l) => l !== null) })).filter((q) => q.logs.length), few = sets <= W.few, planned = plan.reduce((n, x) => n + x.sets, 0);
  // Movements finish counting when their last set has landed, so the numbers and the lines tell the same story.
  const landed = Math.min(sets, Math.floor(part * sets + 0.001)); let left = landed, movesNow = 0; groups.forEach((q) => { left -= q.logs.length; if (left >= 0) movesNow += 1; });
  const count = (n: number, now: number, one: string, many: string) => (
    <View style={f.count}><Txt as="display" style={low ? { fontSize: W.countLow, lineHeight: W.countLowLine } : { fontSize: W.count, lineHeight: W.countLine }}>{now}</Txt><Txt tone="ink">{n === 1 ? one : many}</Txt></View>
  );
  let at = 0;
  return (
    <View style={s.grow} testID="workout-finish">
      <View style={f.head}><Tap onPress={onBack} accessibilityLabel="Back to the workout" testID="workout-finish-back" style={s.round}><Icon name="arrow-left" size="notice" color={g.ink} /></Tap><Txt as="smallStrong">{name}</Txt></View>
      <ScrollView style={s.grow} contentContainerStyle={[f.body, low && f.bodyLow]}>
        <Txt as={low ? 'title' : 'display'} header>{all ? 'Your first workout\nis done.' : 'That was a real start.'}</Txt>
        {large ? <Txt as="small" tone="soft">One line for each set.</Txt> : null}
        <View style={[f.lines, few && f.linesFew, { minHeight: low || few ? W.barsLow : W.bars }, planned > W.many && f.linesClose]} accessible accessibilityRole="image" accessibilityLabel={`One line for each set. ${plural(sets, 'set')} done, each a step higher than the one before.`}>
          <View style={f.ground}><Horizon /></View>
          {large ? null : <Txt as="small" tone="soft" style={f.caption}>One line for each set.</Txt>}
          {plan.map((x, i) => (
            <View key={x.pattern.id} style={[f.group, planned > W.many && f.linesClose]}>
              {p.logs[i].map((l, j) => {
                if (!l) return <View key={j} style={[f.dot, { backgroundColor: g.ink }]} />;
                const from = at / (sets + 1), to = Math.min(1, from + 1.7 / (sets + 1)); at += 1;
                return <Animated.View key={j} style={[f.line, { opacity: t.interpolate({ inputRange: [from, to], outputRange: [0.35, 1], extrapolate: 'clamp' }), height: t.interpolate({ inputRange: [from, to], outputRange: ['5%', `${Math.round((0.12 + 0.88 * (at / planned)) * 100)}%`], extrapolate: 'clamp' }) }]}><Shaft color={g.accent} plain={easy} /></Animated.View>;
              })}
            </View>
          ))}
        </View>
        <View style={[f.counts, large && s.wrap]} accessible accessibilityLabel={`${plural(sets, 'set')}, ${plural(moves, 'movement')}, ${plural(minutes, 'minute')}`}>
          {count(sets, landed, 'set', 'sets')}{count(moves, movesNow, 'movement', 'movements')}{count(minutes, Math.round(part * minutes), 'minute', 'minutes')}
        </View>
        {lead ? <Thread id="for"><Txt as="strong">It was for {lead.short}.</Txt><Txt>When you have rested for a day or two, try this. {lead.check}</Txt></Thread>
          : <Txt>Give yourself a day or two before the next one.</Txt>}
      </ScrollView>
      <View style={f.foot}><Button quiet label="Open it in your history" onPress={onHistory} testID="workout-history-open" /><Button label="Done" onPress={onDone} testID="workout-done" /></View>
    </View>
  );
}

const DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
export function HistoryEntry({ a, name, plan, p, minutes, onBack, onDone }: Done & { onBack: () => void; onDone: () => void }) {
  const { g } = useSkin(), lead = a.moments[0] ? momentOf(a.moments[0]) : null;
  return (
    <View style={s.grow} testID="workout-history">
      <View style={f.head}><Tap onPress={onBack} accessibilityLabel="Back" testID="workout-history-back" style={s.round}><Icon name="arrow-left" size="notice" color={g.ink} /></Tap><Txt as="smallStrong">Your history</Txt></View>
      <ScrollView style={s.grow} contentContainerStyle={f.body}>
        <View style={f.gap4}>
          <Txt as="title" header>{DAY.format(new Date())}</Txt>
          <Txt tone="soft">{name}. {plural(minutes, 'minute')}, {plural(setsDone(p), 'set')}{lead ? `, for ${lead.short}` : ''}.</Txt>
        </View>
        {plan.map((x, i) => { const logs = p.logs[i].filter((l) => l !== null); return (
          <View key={x.pattern.id} style={f.entry}>
            <Txt as="strong">{x.version.name}</Txt>
            {logs.length ? <View style={s.wrapRow}>{logs.map((l, j) => <View key={j} accessible accessibilityLabel={`Set ${j + 1}, ${setSpoken(l, x, a.unit)}`} style={[f.chip, { backgroundColor: g.rest }]}><Txt as="smallStrong">{setWords(l, x, a.unit)}</Txt></View>)}</View>
              : <Txt as="small" tone="soft">Left for another day</Txt>}
          </View>); })}
        <Txt as="small" tone="soft">This is the first entry. Next time, these numbers tell you where to begin.</Txt>
      </ScrollView>
      <View style={f.foot}><Button label="Done" onPress={onDone} testID="workout-done" /></View>
    </View>
  );
}

const f = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: S.x4, paddingHorizontal: S.x8, paddingTop: S.x4 }, body: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x8, paddingBottom: S.x20, gap: S.x24 },
  bodyLow: { gap: S.x16, paddingTop: 0, paddingBottom: S.x8 }, lines: { flexGrow: 1, flexDirection: 'row', alignItems: 'stretch', justifyContent: 'space-between' }, ground: { position: 'absolute', left: 0, bottom: 0 }, caption: { position: 'absolute', left: 0, top: 0 }, linesFew: { flexGrow: 0, height: W.barsLow }, dot: { width: W.bar, height: W.bar, borderRadius: R.pill, opacity: BEAT.waiting }, linesClose: { gap: S.x6 }, group: { flexDirection: 'row', alignItems: 'flex-end', gap: S.x10 }, line: { width: W.bar, borderRadius: R.pill, overflow: 'hidden' },
  counts: { flexDirection: 'row', gap: S.x24, justifyContent: 'space-between' }, count: { minWidth: S.x64 },
  foot: { paddingHorizontal: S.gutter, paddingTop: S.x8, paddingBottom: S.x16, gap: S.x8 }, gap4: { gap: S.x4 }, entry: { gap: S.x8 },
  chip: { borderRadius: R.pill, paddingHorizontal: S.x16, paddingVertical: S.x8 },
});
