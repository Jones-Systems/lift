// 10. Clinical: a range that narrows. With no history Form doesn't guess a weight; it shows how wide its guess is. Each set
// and one answer close the range. Time away opens it again. All of it is worked out on the phone, so signal never matters.
import { useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { type Feel, LIFTS, type LiftId, narrow, nextTry, plural, type Range, wide, widen } from './model';
import { Btn, Chips, Ico, Later, Page, Rise, Step, T, Tap, Undo, useAfter, useGlide, useSet, useStart, type VersionProps } from './ui';

type Try = { weight: number; feel: Feel; from?: 'tablet' };
type Lift10 = { base: Range; tries: readonly Try[]; weeks: number };
type S = { at: LiftId; lifts: Record<LiftId, Lift10>; tablet: 'none' | 'ask' | 'used' | 'left'; opening: boolean; scene: 'range' | 'ready' | 'later'; here: number };
const wideOpen: Record<LiftId, Lift10> = { 'back-squat': { base: { low: 45, high: 115 }, tries: [], weeks: 0 }, 'bent-over-row': { base: { low: 35, high: 95 }, tries: [], weeks: 0 }, 'overhead-press': { base: { low: 25, high: 75 }, tries: [], weeks: 0 } };
const known: Record<LiftId, Lift10> = { 'back-squat': { base: { low: 90, high: 100 }, tries: [], weeks: 7 }, 'bent-over-row': { base: { low: 60, high: 70 }, tries: [], weeks: 7 }, 'overhead-press': { base: { low: 40, high: 50 }, tries: [], weeks: 7 } };
const base: S = { at: 'back-squat', lifts: wideOpen, tablet: 'none', opening: false, scene: 'range', here: 0 };
const some: Record<LiftId, Lift10> = { ...wideOpen, 'back-squat': { ...wideOpen['back-squat'], tries: [{ weight: 75, feel: 'easy' }, { weight: 95, feel: 'right' }] }, 'bent-over-row': { ...wideOpen['bent-over-row'], tries: [{ weight: 60, feel: 'easy' }] } };
const STATES: Record<string, S> = {
  'day-one': base,
  narrowing: { ...base, lifts: some, at: 'bent-over-row', here: 3 },
  settled: { ...base, lifts: some, here: 2 },
  tablet: { ...base, lifts: some, at: 'bent-over-row', tablet: 'ask', here: 3 },
  ready: { ...base, scene: 'ready', lifts: { ...some, 'bent-over-row': { ...some['bent-over-row'], tries: [{ weight: 60, feel: 'easy' }, { weight: 75, feel: 'right' }] }, 'overhead-press': { ...some['overhead-press'], tries: [{ weight: 45, feel: 'right' }] } }, here: 5 },
  back: { ...base, lifts: known, opening: true },
};
const rangeOf = (l: Lift10): Range => l.tries.reduce((r, x) => narrow(r, x.weight, x.feel), l.weeks ? widen(l.base, l.weeks) : l.base);
function afterBreak(lifts: S['lifts']): S['lifts'] {
  const next = { ...lifts };
  for (const { id } of LIFTS) {
    next[id] = { base: rangeOf(lifts[id]), weeks: 7, tries: [] };
  }
  return next;
}
const FEEL: Record<Feel, string> = { easy: 'Easy', right: 'About right', hard: 'Too hard' };
const closed = (r: Range) => wide(r) <= 10;

export function V10({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next }));
  if (now.scene === 'later') return <Later when="Seven weeks later" time="6:15" line="You last trained on 9 November." onOpen={() => put({ ...base, lifts: afterBreak(now.lifts), opening: true })} />;
  if (now.scene === 'ready') return <Ready now={now} put={put} />;
  return <One key={now.at} now={now} put={put} />;
}
type Part = { now: S; put: (next: Partial<S>) => void };

/** The guess, drawn to scale: how wide it is matters more than where its middle is. */
function Scale({ range, tries, full }: { range: Range; tries: readonly Try[]; full: Range }) {
  const { k, text } = useSet(), window = useWindowDimensions(), w = Math.min(window.width, 440) - 48, min = full.low - 15, span = full.high + 15 - min, x = (v: number) => ((v - min) / span) * w, left = useGlide(x(range.low)), size = useGlide(Math.max(26, x(range.high) - x(range.low)));
  return (
    <View style={st.scale} accessible accessibilityLabel={`Between ${range.low} and ${range.high} pounds`}>
      <View style={[st.track, { backgroundColor: k.quiet }]} />
      <Animated.View style={[st.range, { backgroundColor: k.main, transform: [{ translateX: left }], width: size }]} />
      {tries.map((t, i) => <View key={i} style={[st.tick, { left: x(t.weight) - 9, backgroundColor: k.raised, borderColor: k.ink }]} />)}
      <Animated.View style={[st.end, { transform: [{ translateX: left }] }]}><T v="smallStrong" most={1.5} style={[st.endRight, { width: 60 * Math.min(text, 1.5), marginLeft: 9 - 60 * Math.min(text, 1.5) }]}>{range.low}</T></Animated.View>
      <Animated.View style={[st.end, { transform: [{ translateX: Animated.add(left, size) }] }]}><T v="smallStrong" most={1.5} style={{ width: 60 * Math.min(text, 1.5), marginLeft: -9 }}>{range.high}</T></Animated.View>
    </View>
  );
}

function One({ now, put }: Part) {
  const { k, low } = useSet(), lift = LIFTS.find((l) => l.id === now.at)!, mine = now.lifts[now.at], range = rangeOf(mine), shut = closed(range), [edit, setEdit] = useState<number | null>(null), [own, setOwn] = useState<number | null>(null), [was, setWas] = useState<{ lift: Lift10; here: number } | null>(null);
  // Coming back: the old narrow range is shown first, then it opens while the person looks.
  const opened = !now.opening;
  useAfter(now.opening, 900, () => put({ opening: false }));
  const shown = opened ? range : mine.base, tryAt = nextTry(shown), last = mine.tries[mine.tries.length - 1], away = mine.weeks > 0;
  const keep = (next: Lift10, count = 0) => { setWas({ lift: mine, here: now.here }); put({ lifts: { ...now.lifts, [now.at]: next }, here: Math.max(0, now.here + count) }); };
  const others = LIFTS.filter((l) => !closed(rangeOf(now.lifts[l.id]))), next = others.find((l) => l.id !== now.at);
  const why = !opened ? 'Your range on 9 November.' : away && !mine.tries.length ? 'Seven weeks away opens the low end. One set closes it again.' : !mine.tries.length ? 'Form hasn’t seen you lift, so its guess is wide. Two or three sets close it.' : last.feel === 'hard' ? 'The range moved down. Nothing to push through.' : shut ? `From ${plural(mine.tries.length, 'set')}. Close enough to train with.` : 'Closer. One more should do it.';
  return (
    <Page name={`range-${now.at}-${mine.tries.length}`} foot={
      !opened ? null : own !== null ? <View style={st.gap}><Step label="Your weight" unit="lb for 8 reps" value={own} by={5} least={5} onChange={setOwn} /><View style={st.two}><Btn label="Start from this" style={st.grow} onPress={() => { keep({ base: { low: Math.max(0, own - 10), high: own + 10 }, tries: [], weeks: 0 }); setOwn(null); }} /><Btn kind="plain" label="Back" style={st.grow} onPress={() => setOwn(null)} /></View></View>
        : shut ? <View style={st.gap}><Btn label={next ? `Next: ${next.name.toLowerCase()}` : 'See today’s weights'} onPress={() => put(next ? { at: next.id, opening: false } : { scene: 'ready' })} />{next ? <Btn kind="link" label="Use these for today" onPress={() => put({ scene: 'ready' })} /> : null}</View>
          : <View style={st.gap}><T v="strong" center>{`After 8 reps at ${tryAt} lb, how was it?`}</T><View style={st.feels}>{(['easy', 'right', 'hard'] as const).map((f) => <Tap key={f} label={FEEL[f]} onPress={() => keep({ ...mine, tries: [...mine.tries, { weight: tryAt, feel: f }] }, 1)} style={[st.feel, { backgroundColor: f === 'right' ? k.main : k.quiet }]} down={{ backgroundColor: f === 'right' ? k.mainDown : k.quietDown }}><T v="strong" center tone={f === 'right' ? 'onMain' : 'ink'}>{FEEL[f]}</T></Tap>)}</View></View>}>
      <View style={st.tabs} accessibilityRole="tablist">
        {LIFTS.map((l) => { const r = opened ? rangeOf(now.lifts[l.id]) : now.lifts[l.id].base, on = l.id === now.at; return <Tap key={l.id} role="tab" selected={on} label={`${l.name}, ${r.low} to ${r.high} pounds`} onPress={() => put({ at: l.id, opening: false })} style={[st.tab, on && { backgroundColor: k.raised }]}><T v={on ? 'strong' : 'body'} tone={on ? 'ink' : 'soft'}>{l.short}</T><T v="small" tone="soft">{r.low}–{r.high}</T></Tap>; })}
      </View>
      <View style={[st.main, low && st.mainLow]}>
        <T v="small" tone="soft">{shut && opened ? `${lift.name}, today` : !opened ? lift.name : `${lift.name}, try this next`}</T>
        <View style={st.numberRow}><T v="number" style={st.numeral}>{tryAt}</T><T v="lead" tone="soft">lb for 8 reps</T></View>
      </View>
      <Scale range={shown} tries={mine.tries} full={{ low: Math.min(wideOpen[now.at].base.low, range.low), high: Math.max(wideOpen[now.at].base.high, range.high) }} />
      <T style={st.why} accessibilityLiveRegion="polite">{why}</T>
      {now.tablet === 'ask' && now.at === 'bent-over-row' ? (
        <Rise style={[st.panel, { backgroundColor: k.tint }]}><T v="strong">Your tablet has one more row</T><T tone="soft">75 lb yesterday, marked “About right”. Use it here?</T><View style={st.two}><Btn label="Use it" style={st.grow} onPress={() => { keep({ ...mine, tries: [...mine.tries, { weight: 75, feel: 'right', from: 'tablet' }] }); put({ tablet: 'used' }); }} /><Btn kind="raised" label="Leave it out" style={st.grow} onPress={() => put({ tablet: 'left' })} /></View></Rise>) : null}
      {was && edit === null ? <Undo key={mine.tries.length} text={mine.tries.length > was.lift.tries.length ? `${last.weight} lb, ${FEEL[last.feel].toLowerCase()}.` : 'Changed.'} onUndo={() => { put({ lifts: { ...now.lifts, [now.at]: was.lift }, here: was.here, ...(last?.from ? { tablet: 'ask' as const } : null) }); setWas(null); }} /> : null}
      {mine.tries.length ? (
        <View style={st.based}><T v="small" tone="soft">Based on. Tap one to change it.</T>
          <View style={st.tries}>{mine.tries.map((t, i) => <Tap key={i} label={`${t.weight} pounds, ${FEEL[t.feel]}${t.from ? ', from your tablet' : ''}. Change`} selected={edit === i} onPress={() => setEdit(edit === i ? null : i)} style={[st.try, { backgroundColor: edit === i ? k.quietDown : k.quiet }]}><T v="smallStrong">{t.weight} lb</T><T v="small" tone="soft">{FEEL[t.feel].toLowerCase()}</T></Tap>)}</View>
          {edit !== null && mine.tries[edit] ? <Rise style={st.gap}><Chips label="How it felt" options={[...Object.values(FEEL), 'Remove it']} value={FEEL[mine.tries[edit].feel]} fill={k.raised} onPick={(x) => { const f = (Object.keys(FEEL) as Feel[]).find((key) => FEEL[key] === x); keep({ ...mine, tries: f ? mine.tries.map((t, i) => (i === edit ? { ...t, feel: f } : t)) : mine.tries.filter((_, i) => i !== edit) }, f ? 0 : -1); setEdit(null); }} /></Rise> : null}</View>
      ) : own === null && opened ? <Btn kind="link" label={away ? 'I know what I lift now' : 'I already know my weight'} onPress={() => setOwn(tryAt)} style={st.start} /> : null}
      {now.here ? <View style={st.here}><Ico name="lock" size={16} tone="soft" /><T v="small" tone="soft" style={st.grow}>Worked out on this phone. {plural(now.here, 'set')} not in your account yet.</T></View> : null}
    </Page>
  );
}

function Ready({ now, put }: Part) {
  const { k, big } = useSet(), [open, setOpen] = useState(false);
  return (
    <Page name="ready" foot={<View style={st.gap}><Btn label="Start with these" onPress={() => put({ scene: 'later' })} /><Btn kind="link" label="Change a weight" onPress={() => put({ scene: 'range' })} /></View>}>
      <T v="title">Today’s weights</T><T tone="soft" style={st.sub}>{now.here ? `From ${plural(now.here, 'set')} on this phone. ${now.here === 1 ? 'It goes' : 'They go'} to your account when there is signal.` : 'Worked out on this phone.'}</T>
      <View style={st.readyList}>
        {LIFTS.map((l) => { const r = rangeOf(now.lifts[l.id]), sure = closed(r); return (
          <Tap key={l.id} label={`${l.name}, ${nextTry(r)} pounds. Change`} onPress={() => put({ scene: 'range', at: l.id })} style={[st.ready, big && st.readyLarge, { backgroundColor: k.raised }]}>
            <View style={!big && st.grow}><T v="head">{l.name}</T><T v="small" tone="soft">{sure ? `Between ${r.low} and ${r.high}` : `Still wide: ${r.low} to ${r.high}`}</T></View>
            <T v="value">{nextTry(r)}<T tone="soft"> lb</T></T>
          </Tap>); })}
      </View>
      <Tap label="What happens when you don’t train for a while" open={open} onPress={() => setOpen(!open)} style={st.more}><T v="strong" tone="main" style={st.shrink}>If you’re away for a while</T><Ico name={open ? 'chevron-up' : 'chevron-down'} tone="main" size={20} /></Tap>
      {open ? <Rise><T tone="soft">The low end opens by a little each week, so your first day back can start light. The high end never goes up by itself.</T></Rise> : null}
    </Page>
  );
}

const st = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, gap: { gap: 12 }, two: { flexDirection: 'row', gap: 10 }, start: { alignSelf: 'flex-start', marginLeft: -10 }, sub: { marginTop: 4 },
  tabs: { flexDirection: 'row', gap: 4, marginHorizontal: -8 }, tab: { flex: 1, borderRadius: 20, minHeight: 60, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  main: { marginTop: 26, marginBottom: 10 }, mainLow: { marginTop: 12, marginBottom: 2 }, numberRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }, numeral: { fontSize: 76, lineHeight: 82 },
  scale: { height: 74, marginTop: 6 }, track: { position: 'absolute', left: 0, right: 0, top: 10, height: 26, borderRadius: 13 }, range: { position: 'absolute', left: 0, top: 10, height: 26, borderRadius: 13 }, tick: { position: 'absolute', top: 14, width: 18, height: 18, borderRadius: 9, borderWidth: 2 }, end: { position: 'absolute', left: 0, top: 42 }, endRight: { textAlign: 'right' },
  why: { minHeight: 46 }, panel: { borderRadius: 24, padding: 18, gap: 8, marginTop: 8 }, feels: { flexDirection: 'row', gap: 8 }, feel: { flex: 1, minHeight: 64, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  based: { gap: 8, marginTop: 6 }, tries: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, try: { minHeight: 48, borderRadius: 24, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }, here: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  readyLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  readyList: { marginTop: 18, gap: 8 }, ready: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 24, paddingHorizontal: 20, minHeight: 80, paddingVertical: 12 }, more: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
});
