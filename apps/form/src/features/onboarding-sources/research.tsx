// The research side between questions. Each page answers one thing a thoughtful person would ask, and each one is
// worked by tapping, so there is always something to do rather than something to sit through.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { motionEasing } from '../shared/motion';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ChartView, Field, RangeBand } from './charts';
import { LIMITS, sourceOf, type SourceId } from './evidence';
import { DAY_NAMES, DAY_SHORT, fullDays, type Day } from './model';
import type { StepProps } from './questions';
import { R, S, SIZE, TIME, TYPE } from './tokens';
import { Icon, Label, Open, PageMark, Settle, SourceLink, Tabs, Txt, UndoLine, useGrow, useLook, useOpenSource } from './ui';

/** The first study, lying on the reviews it was read from: 137 edges of paper, one for each, and the page on top. */
function Stack({ room }: { room: number }) {
  const { palette: c } = useLook(), [w, setW] = useState(0), t = useGrow(`stack${w > 0}`, 1500), small = room < 250;
  const gap = small ? SIZE.stackGapSmall : SIZE.stackGap, laid = Math.round(REVIEWS * t), tall = REVIEWS * gap, leaf = Math.max(0, (room - tall) * PAGE_DEPTH), side = S.s14, k = small ? 0.8 : 1;
  const edges = useMemo(() => {
    const tones = ['', '', ''];
    for (let i = 0; i < REVIEWS && w; i += 1) { const l = side + jitter(i) * 5, r = w - side - jitter(i + 400) * 5, y = room - 2 - i * gap; tones[i === REVIEWS - 1 ? 2 : i % 5 === 3 ? 1 : i % 2 ? 0 : 1] += i < laid ? `M${l.toFixed(1)} ${y.toFixed(2)}H${r.toFixed(1)}` : ''; }
    return tones;
  }, [w, laid, room, gap, side]);
  return (
    <View style={{ height: room }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w ? (
        <Svg width={w} height={room} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="sources-edge" gradientUnits="userSpaceOnUse" x1={0} y1={room - tall} x2={0} y2={room}><Stop offset="0" stopColor={c.ink} stopOpacity={1} /><Stop offset="0.35" stopColor={c.ink} stopOpacity={0.82} /><Stop offset="1" stopColor={c.ink} stopOpacity={0.34} /></LinearGradient>
            <LinearGradient id="sources-between" gradientUnits="userSpaceOnUse" x1={0} y1={room - tall} x2={0} y2={room}><Stop offset="0" stopColor={c.markQuiet} stopOpacity={0.85} /><Stop offset="1" stopColor={c.markQuiet} stopOpacity={0.12} /></LinearGradient>
          </Defs>
          <Rect x={side + 3} y={room - laid * gap} width={Math.max(0, w - side * 2 - 6)} height={laid * gap} fill="url(#sources-between)" />
          {edges.map((d, i) => (d ? <Path key={i} d={d} stroke="url(#sources-edge)" strokeOpacity={i === 0 ? 0.55 : 1} strokeWidth={gap * (i === 0 ? 0.55 : 0.78)} /> : null))}
        </Svg>
      ) : null}
      {w ? (
        <View style={[s.leaf, { left: side, right: side, height: leaf, bottom: 1 + laid * gap, backgroundColor: c.ink, transform: [{ perspective: SIZE.perspective }, { rotateX: `${SIZE.pageTilt}deg` }] }]}>
          <Label role="heading" color={c.page} style={{ fontSize: TYPE.title.size * k, lineHeight: TYPE.title.line * k }}>What strength training changed in healthy adults</Label>
          <View style={[s.leafRule, { backgroundColor: c.page }]} />
          {small ? null : <Label role="tick" color={c.page} style={{ fontSize: TYPE.lead.size, lineHeight: TYPE.lead.line }}>Strength, muscle size, power, balance and walking speed all improved.</Label>}
        </View>
      ) : null}
    </View>
  );
}
const REVIEWS = 137;
/** The page is seen at a slant, so it is drawn longer than the room it takes. */
const PAGE_DEPTH = 1.42;
const jitter = (n: number) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };

export function Welcome({ height, onAccount }: { height: number; onAccount: () => void }) {
  const { palette: c, large, scale } = useLook(), open = useOpenSource(), room = Math.round(Math.min(330, Math.max(150, height * (height < 640 ? 0.29 : scale > 1 ? 0.3 : 0.37))));
  const link = <Pressable testID="sources-welcome-link" accessibilityRole="button" onPress={() => open('currier')} style={s.fieldLink}><PageMark color={c.mark} /><Label role="metaStrong" color={c.mark} style={s.underline}>Open the study of 137 reviews</Label></Pressable>;
  return (
    <View style={s.welcome}>
      <Pressable testID="sources-welcome-field" accessibilityRole="button" accessibilityLabel="The first study, on top of the 137 reviews it covers. Open it" onPress={() => open('currier')} style={({ pressed }) => [s.stackHold, pressed && s.pressed]}>{height && !large ? <Stack room={room} /> : null}</Pressable>
      {large ? null : link}
      <Settle order={1}><Txt role="hero" accessibilityRole="header">Strength training that shows its sources</Txt></Settle>
      <Settle order={2}><Txt role="lead" tone="soft">For adults 35 to 75. A few questions, then a weekly plan you can check against the research.</Txt></Settle>
      {large ? link : null}
      <Pressable testID="sources-have-account" accessibilityRole="button" onPress={onAccount} style={s.fieldLink}><Label role="metaStrong" color={c.ink} style={s.underline}>I already have an account</Label></Pressable>
    </View>
  );
}

type Stage = 'first' | 'months' | 'year';
const STAGES: Record<Stage, { title: string; life: string; honest: string; source: SourceId }> = {
  first: { title: 'You learn the movements, and they should feel light.', life: 'You practice things you already do, such as rising from a chair without using your hands.', honest: 'Expect some soreness for a day or two. Across 378 trials, exercise programs made minor complaints somewhat more common and did not raise the risk of serious harm.', source: 'niemeijer' },
  months: { title: 'It may begin to feel like part of your week.', life: 'Stairs, grocery bags and the walk home are good places to notice a change. We cannot tell you which week.', honest: 'New habits took about two months to settle in studies, and anywhere from 18 to 254 days.', source: 'habit' },
  year: { title: 'Strength can keep building.', life: 'Jobs you used to hand over, such as moving a table or lifting a suitcase, may be worth trying again.', honest: 'In gym records, people built roughly 30 to 50% more strength in their first year. Yours will be your own.', source: 'steele' },
};
export function Ahead() {
  const [stage, setStage] = useState<Stage>('first'), { palette: c } = useLook(), x = STAGES[stage], chart = sourceOf(x.source).chart;
  return (
    <>
      <Txt role="title" accessibilityRole="header">How it tends to go</Txt>
      <Tabs label="When" testID="sources-stage" value={stage} options={[{ id: 'first', title: 'First weeks' }, { id: 'months', title: 'First months' }, { id: 'year', title: 'First year' }]} onChange={setStage} />
      <View key={stage} style={s.stack}>
        <Settle><Txt role="heading">{x.title}</Txt></Settle>
        <Settle order={1}><Txt role="lead" tone="soft">{x.life}</Txt></Settle>
        <View style={s.stageChart}>{chart.type === 'range' ? <><Txt role="figureSmall">{`${chart.from}–${chart.to}${chart.unit}`}</Txt><RangeBand from={chart.from} to={chart.to} max={chart.max} unit={chart.unit} ticks={chart.ticks} about={chart.about} run={stage} height={S.s32} /></> : chart.type === 'field' ? <View><Field count={chart.count} height={SIZE.climb} run={stage} /><Txt role="meta" tone="soft" style={s.fieldNote}>{`${chart.count} trials, one page each`}</Txt></View> : null}</View>
        <Settle order={2} style={[s.honest, { backgroundColor: c.raised }]}><Txt>{x.honest}</Txt><SourceLink id={x.source} /></Settle>
      </View>
      <Txt role="meta" tone="soft">These are findings from studies, not a promise from Form. People differ a lot.</Txt>
    </>
  );
}

type Example = 'days' | 'effort' | 'swap';
export function Method({ a }: StepProps) {
  const [example, setExample] = useState<Example>('days'), [limits, setLimits] = useState(false), { palette: c } = useLook();
  const n = a.days.length, list = fullDays(a.days), named = list.charAt(0).toUpperCase() + list.slice(1);
  const EXAMPLES: Record<Example, { id: SourceId; rule: string; plan: string }> = {
    days: n === 1 ? { id: 'arem', rule: 'A smaller week is worth planning well, so one day gets a full workout.', plan: `${named}, for ${a.minutes} minutes. It is below the guideline, and it still counts.` }
      : { id: 'who', rule: 'Every workout trains legs, hips, chest and back, so every chosen day counts toward this.', plan: `${named}, a full workout each time.${n > 4 ? ' Two would already meet the guideline.' : ''}` },
    effort: { id: 'refalo', rule: 'A set ends with one or two good reps still in you.', plan: 'You stop before the movement turns into a strain.' },
    swap: { id: 'gjestvang', rule: 'If you dislike a movement, you can change it for another that trains the same area.', plan: 'Most movements have an alternative one tap away, and any of them can be left out.' },
  };
  const x = EXAMPLES[example];
  return (
    <>
      <Txt role="title" accessibilityRole="header">How a study becomes part of your plan</Txt>
      <Tabs label="Example" testID="sources-example" value={example} options={[{ id: 'days', title: 'Your days' }, { id: 'effort', title: 'Your effort' }, { id: 'swap', title: 'Your choices' }]} onChange={setExample} />
      <Trace key={example} rows={[{ head: 'What was published', text: sourceOf(x.id).finding, source: x.id }, { head: 'The rule we took from it', text: x.rule }, { head: 'What you will see', text: x.plan }]} />
      <Pressable testID="sources-limits" accessibilityRole="button" aria-expanded={limits} onPress={() => setLimits((v) => !v)} style={[s.limits, { backgroundColor: c.raised }]}>
        <Txt role="strong" style={s.fill}>What Form does not know or do</Txt><Icon name={limits ? 'chevron-up' : 'chevron-down'} size="standard" color={c.ink} />
      </Pressable>
      <Open open={limits}><View style={s.limitList}>{LIMITS.map((line) => <View key={line} style={s.limit}><View style={[s.limitDot, { backgroundColor: c.mark }]} /><Txt style={s.fill}>{line}</Txt></View>)}</View></Open>
    </>
  );
}
function Trace({ rows }: { rows: readonly { head: string; text: string; source?: SourceId }[] }) {
  const { palette: c } = useLook(), t = useGrow('trace', 900);
  return (
    <View style={s.trace}>
      <View style={[s.traceLine, { backgroundColor: c.ghost }]}><View style={{ height: `${t * 100}%`, backgroundColor: c.mark }} /></View>
      {rows.map((row, i) => (
        <Settle key={row.head} order={i * 2} style={s.traceRow}>
          <View style={[s.traceDot, { backgroundColor: c.mark, borderColor: c.page }]} />
          <Label role="metaStrong" color={c.mark}>{row.head}</Label><Txt role={i === 2 ? 'heading' : 'body'}>{row.text}</Txt>{row.source ? <SourceLink id={row.source} /> : null}
        </Settle>
      ))}
    </View>
  );
}

type Missed = 'day' | 'break' | 'others';
const MISSED: Record<Missed, { title: string; text: string; id: SourceId }> = {
  day: { title: 'The plan moves with you', text: 'In studies, missing one day did not set people back. Form keeps no streak, so a missed week resets nothing.', id: 'habit' },
  break: { title: 'You start a little lighter', text: 'After ten weeks off, people regained strength quickly. We bring you back in with easier sets.', id: 'halonen' },
  others: { title: 'You follow your own log', text: 'On one identical program, some people changed very little and others a great deal. So we never compare you with anyone.', id: 'hubal' },
};
export function MissedStep({ a }: StepProps) {
  const [which, setWhich] = useState<Missed>('day'), x = MISSED[which];
  return (
    <>
      <Txt role="title" accessibilityRole="header">When life gets in the way</Txt>
      <Tabs label="What happens" testID="sources-missed" value={which} options={[{ id: 'day', title: 'I miss a day' }, { id: 'break', title: 'I stop a while' }, { id: 'others', title: 'I go slower' }]} onChange={setWhich} />
      <View key={which} style={s.stack}>
        <Settle><Txt role="heading">{x.title}</Txt></Settle>
        <Settle order={1}><Txt role="lead" tone="soft">{x.text}</Txt></Settle>
        <View style={s.missedChart}>{which === 'day' ? <WeekMover days={a.days} /> : <ChartView chart={sourceOf(x.id).chart} run={which} />}</View>
        <SourceLink id={x.id} />
      </View>
    </>
  );
}

/** Their own week. Tap a workout to miss it, and it slides to the next free day. */
function WeekMover({ days }: { days: readonly Day[] }) {
  const { palette: c } = useLook(), first = [...days].sort((x, y) => x - y), [at, setAt] = useState<(Day | null)[]>(first), [last, setLast] = useState<{ text: string; before: (Day | null)[] } | null>(null), [width, setWidth] = useState(0), cell = width / 7;
  const miss = (i: number) => {
    const from = at[i]; if (from === null) return;
    const free = ([0, 1, 2, 3, 4, 5, 6] as Day[]).find((d) => d > from && !at.includes(d)) ?? null;
    setLast({ text: free === null ? `${DAY_NAMES[from]} is let go. Next week carries on as planned.` : `${DAY_NAMES[from]} moved to ${DAY_NAMES[free]}.`, before: at });
    setAt(at.map((d, n) => (n === i ? free : d)));
  };
  return (
    <View style={s.stack}>
      <Txt role="metaStrong">{first.length ? 'Your week. Tap a session to miss it.' : 'Your week'}</Txt>
      <View style={s.mover} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {DAY_SHORT.map((d) => <View key={d} style={s.moverDay}><View style={[s.moverSlot, { backgroundColor: c.raised }]} /><Txt role="small" tone="soft">{d}</Txt></View>)}
        {width ? at.map((d, i) => <Session key={i} day={d} cell={cell} onPress={() => miss(i)} label={d === null ? '' : `${DAY_NAMES[d]} workout. Miss it`} id={i} />) : null}
      </View>
      {last ? <UndoLine text={last.text} onUndo={() => { setAt(last.before); setLast(null); }} testID="sources-mover-undo" /> : null}
    </View>
  );
}
function Session({ day, cell, onPress, label, id }: { day: Day | null; cell: number; onPress: () => void; label: string; id: number }) {
  const { palette: c, calm } = useLook(), x = useSharedValue((day ?? 6) * cell), y = useSharedValue(0), o = useSharedValue(day === null ? 0 : 1);
  useEffect(() => {
    const move = { duration: calm ? 0 : TIME.lift, easing: motionEasing.sheet };
    if (day !== null) { x.value = withTiming(day * cell, move); if (!calm) y.value = withSequence(withTiming(-10, { duration: 160 }), withTiming(0, { duration: TIME.lift - 160, easing: motionEasing.out })); }
    o.value = withTiming(day === null ? 0 : 1, { duration: calm ? 0 : TIME.open });
  }, [day, cell, calm, x, y, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <Reanimated.View style={[s.moverSession, { width: cell }, style]} pointerEvents={day === null ? 'none' : 'auto'}>
      <Pressable testID={`sources-session-${id}`} disabled={day === null} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[s.moverBlock, { backgroundColor: c.mark }]}><Icon name="arrow-right" size="inline" color={c.page} /></Pressable>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pressed: { opacity: SIZE.touched }, stackHold: { flexGrow: 1, justifyContent: 'flex-end' }, fieldNote: { marginTop: S.s6 },
  leaf: { position: 'absolute', transformOrigin: 'bottom', borderTopLeftRadius: S.s6, borderTopRightRadius: S.s6, paddingHorizontal: S.s24, paddingTop: S.s24, gap: S.s14 }, leafRule: { height: SIZE.stroke, width: S.s48 }, stack: { gap: S.s10 }, underline: { textDecorationLine: 'underline', flexShrink: 1 }, welcome: { gap: S.s10, flexGrow: 1 }, fieldLink: { minHeight: SIZE.target, flexDirection: 'row', alignItems: 'center', gap: S.s8 },
  honest: { borderRadius: R.block, paddingHorizontal: S.s20, paddingTop: S.s16, paddingBottom: S.s4, marginTop: S.s6 },
  stageChart: { marginTop: S.s4 }, mover: { flexDirection: 'row' }, moverDay: { flex: 1, alignItems: 'center', gap: S.s6, paddingHorizontal: S.s2 }, moverSlot: { alignSelf: 'stretch', height: SIZE.day, borderRadius: S.s14 },
  moverSession: { position: 'absolute', left: 0, top: 0, paddingHorizontal: S.s2 }, moverBlock: { height: SIZE.day, borderRadius: S.s14, alignItems: 'center', justifyContent: 'center' },
  trace: { gap: S.s16, paddingLeft: S.s28 }, traceLine: { position: 'absolute', left: S.s6, top: S.s10, bottom: S.s24, width: S.s2 }, traceRow: { gap: S.s2 }, traceDot: { position: 'absolute', left: -S.s28, top: S.s4, width: S.s14, height: S.s14, borderRadius: R.full, borderWidth: SIZE.stroke },
  limits: { minHeight: SIZE.day, borderRadius: R.block, paddingHorizontal: S.s20, flexDirection: 'row', alignItems: 'center', gap: S.s12 }, limitList: { gap: S.s12, paddingVertical: S.s8, paddingHorizontal: S.s4 }, limit: { flexDirection: 'row', gap: S.s12 }, limitDot: { width: S.s6, height: S.s6, borderRadius: R.full, marginTop: S.s10 },
  missedChart: { marginVertical: S.s8 },
});
