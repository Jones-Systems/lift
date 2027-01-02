// Progress: one large number and one chart on full green, then every movement with the best it has reached, and how everyday things
// feel now. Pick a movement and everything here is about that one.
import { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { canTry, dueGoals, nextCheckIn, placeName, places, thingOf, useLearn, type Kept, type Thing } from '../../whole/areas/learn/data';
import { doneMovements, inUnits, look, measures, sayStory, sayTop, storyOf, within, type Span } from '../../whole/areas/learn/numbers';
import { addDays, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, lifted, nameOf, plural, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Bars, Rise, stepsOf } from './charts';
import { Part } from './Leads';
import { Round } from './parts';
import { On, Top } from './Top';
import { sizes } from './tokens';

const spans: readonly { id: Span; label: string }[] = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }, { id: 'all', label: 'All time' }];
const ORDER = ['weight', 'reps', 'minutes', 'sets', 'workouts'], LABEL: Record<string, string> = { weight: 'Weight', reps: 'Reps', minutes: 'Minutes', sets: 'Sets', workouts: 'Sessions' };

export function Progress(_: { p: Params }) { return <Page />; }
export function Trend({ p }: { p: Params }) { return <Page fixed={p.id} />; }
function Page({ fixed }: { /** Opened from a movement: only that one. */ fixed?: string }) {
  const { s, go, set } = useForm(), styles = useStyles(), { roomy, short, narrow } = useLook(), scroller = useRef<ScrollView>(null), [only, setOnly] = useState<string | undefined>(fixed), [what, setWhat] = useState('weight'), [span, setSpan] = useState<Span>('month'), [bar, setBar] = useState<string | null>(null), { units } = s.profile;
  const { stars, rest } = useMemo(() => doneMovements(s), [s]), story = useMemo(() => (only ? storyOf(s, only) : null), [only, s]), list = useMemo(() => [...measures(only, story ? story.kind === 'load' : true)].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)), [only, story]), m = list.find((x) => x.id === what) ?? list[0], mine = useMemo(() => (only ? s.sessions.filter((x) => x.moves.some((y) => y.id === only)) : s.sessions), [only, s.sessions]), view = useMemo(() => look(mine, span, m, units), [m, mine, span, units]);
  const slot = view.slots.find((x) => x.key === bar), inside = slot ? within(mine, slot.from, slot.to) : within(mine, view.slots[0].from, TODAY), total = slot ? slot.value : view.total, star = !!only && s.favorites.includes(only), weights = weightsOf(s), body = keepsWeight(s) ? weights[0] : undefined, pick = (id?: string) => { setOnly(id); setBar(null); };
  if (!s.sessions.length || (fixed && !mine.length)) return <Top testID="progress" tone="sun" title={fixed ? nameOf(fixed) : 'It starts with one workout'}><View style={styles.first}><Txt>Your first one fills this page: what you lifted, how long it took, and how each movement is going.</Txt><Button label="Go to Today" testID="to-today" onPress={() => go('today')} style={styles.start} /></View></Top>;
  const steps = story ? stepsOf(story).steps : [], word = m.id === 'weight' ? `${units} lifted` : m.id === 'minutes' ? 'minutes' : m.id === 'workouts' ? (total === 1 ? 'session' : 'sessions') : m.short, short1 = (n: number) => { const v = m.id === 'weight' ? inUnits(n, units) : n; return v >= 10_000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`; };
  const since = slot ? slot.long : span === 'week' ? 'in the past 7 days' : span === 'month' ? 'in the past 4 weeks' : span === 'year' ? 'in the past year' : view.when.toLowerCase().replace(/^since (\w)/, (x, a: string) => x.replace(a, a.toUpperCase()).replace(/^S/, 's'));
  const best = (id: string) => { const all = storyOf(s, id), now = all.times[all.times.length - 1]; return now ? { top: sayTop(all.kind, Math.max(...all.times.map((t) => t.top)), id, units).replace(' each', ''), up: stepsOf(all).steps.length > 1 } : null; };
  return <Top scroller={scroller} testID={fixed ? 'trend' : 'progress'} tone="deep" title={only ? nameOf(only) : 'Progress'} end={only && !fixed ? <IconButton icon="x" testID="only-none" label="Show everything again" onPress={() => pick()} /> : null}
    head={<><View style={styles.numbers}><Txt digits tone="onAction" numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.big, short || narrow ? sizes.bigShort : sizes.huge]}>{m.figure(total, units)}</Txt><View style={styles.unit}><On role="bodyStrong" maxFontSizeMultiplier={1.5}>{word}</On><On role="meta" quiet maxFontSizeMultiplier={1.5} testID="since">{since}</On></View></View>
      <View accessibilityRole="radiogroup" accessibilityLabel="What to count" style={styles.whats}>{list.map((x) => { const on = x.id === m.id; return <Tap key={x.id} role="radio" testID={`what-${x.id}`} chosen={on} label={LABEL[x.id]} onPress={() => { setWhat(x.id); setBar(null); }} style={styles.what}><On role={on ? 'bodyStrong' : 'body'} quiet={!on} maxFontSizeMultiplier={1.3}>{LABEL[x.id]}</On><View style={[styles.whatLine, on && styles.whatOn]} /></Tap>; })}</View>
      <Bars deep name={`${LABEL[m.id]}, ${span}, ${only ?? 'all'}`} bars={view.slots.map((x) => ({ key: x.key, label: span === 'year' ? x.label[0] : x.label, long: x.long, value: x.value, figure: short1(x.value) }))} at={bar} onPick={setBar} say={(n) => m.say(n, units)} />
      <View accessibilityRole="radiogroup" accessibilityLabel="How far back" style={styles.spans}>{spans.map((x) => { const on = x.id === span; return <Tap key={x.id} role="radio" testID={`span-${x.id}`} chosen={on} label={x.label} onPress={() => { setSpan(x.id); setBar(null); }} style={[styles.span, on && styles.spanOn]}><Txt role="bodyStrong" tone={on ? 'action' : 'onAction'} numberOfLines={1} maxFontSizeMultiplier={1.25}>{x.label}</Txt></Tap>; })}</View></>}>
    <View style={styles.first}>
      {slot ? <View testID="inside" style={styles.inside}>{inside.length ? inside.slice(0, 5).map((x) => <Log key={x.id} x={x} only={only} />) : <Txt tone="soft">{`Nothing ${span === 'week' ? 'that day' : 'then'}.`}</Txt>}</View> : view.against ? <Txt digits>{view.against}</Txt> : null}
      {fixed ? null : <View style={styles.every}><View style={styles.everyHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>Every movement</Txt><Button small kind="plain" label="List" spoken="All your movements in a list" testID="all-moves" onPress={() => go('movements-done')} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripIn} accessibilityRole="radiogroup" accessibilityLabel="Show one movement">
          {[...stars, ...rest].map((id) => { const x = best(id), on = only === id; return <Tap key={id} role="radio" testID={`only-${id}`} chosen={on} label={`${nameOf(id)}${stars.includes(id) ? ', a favorite' : ''}${x ? `. Best, ${x.top}${x.up ? ', going up' : ''}` : ''}`} onPress={() => { pick(on ? undefined : id); scroller.current?.scrollTo({ y: 0, animated: true }); }} style={styles.filter}><View><Round id={id} on={on} />{stars.includes(id) ? <View style={styles.star}><Icon name="star" tone="onAction" box={12} /></View> : null}</View><View style={styles.best}>{x?.up ? <Icon name="trending-up" tone="action" box={size.iconSmall - 2} /> : null}<Txt role="bodyStrong" digits numberOfLines={1} maxFontSizeMultiplier={1.2}>{x?.top ?? ''}</Txt></View><Txt role="caption" tone="soft" numberOfLines={2} maxFontSizeMultiplier={1.2} style={styles.center}>{nameOf(id)}</Txt></Tap>; })}
        </ScrollView></View>}
    </View>
    {only && story ? <Part testID="rise" title={steps.length > 1 ? 'Going up' : 'So far'} end={<Button small kind="plain" icon="star" testID="favorite" label={star ? 'Favorite' : 'Add to favorites'} spoken={star ? 'One of your favorites. Take it out' : 'Add to favorites'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== only) : [only, ...f.favorites] }))} />}>
      <Txt tone="soft" digits>{sayStory(s, only)}</Txt><Rise id={only} story={story} units={units} /><Button small kind="quiet" testID="how" icon="person-standing" label="How to do it" onPress={() => go('movement', { id: only })} style={styles.start} /></Part>
      : <Everyday />}
    {fixed ? null : <><Part title="Body weight"><Tap testID="body-weight" label={body ? `Body weight, ${sayBody(body.lb, units)}` : 'Body weight. Add yours'} onPress={() => go('body-weight')} style={styles.row}><View style={styles.grow}>{body ? <><Txt role="value" digits>{sayBody(body.lb, units)}</Txt><Txt role="meta" tone="soft">{sayDay(body.date)}</Txt></> : <Txt tone="soft">Only if you want to keep it.</Txt>}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap></Part>
      <Part testID="past" title="Past workouts" end={<Button small kind="plain" label={`All ${s.sessions.length}`} testID="all-past" onPress={() => go('history')} />}>{mine.slice(0, 3).map((x) => <Log key={x.id} x={x} only={only} />)}</Part>
      <Part><View style={styles.links}>{([['alignment', 'Alignment', 'camera'], ['week-body', 'By body part', 'person-standing']] as const).map(([to, label, icon]) => <Button key={to} small kind="quiet" icon={icon} testID={`to-${to}`} label={label} onPress={() => go(to)} />)}</View></Part></>}
  </Top>;
}
/** How the everyday things someone picked feel now. Each has three steps, and one tap checks in on all that are due. */
function Everyday() {
  const { s, go } = useForm(), styles = useStyles(), [kept] = useLearn(), list = kept.goals.map((id) => thingOf(kept, id)).filter((x): x is Thing => !!x), due = dueGoals(s), next = nextCheckIn(s);
  return <Part testID="everyday" title="How life feels" end={<Button small kind="plain" label={list.length ? 'All' : 'Pick'} spoken="Your goals" testID="to-goals" onPress={() => go('goals')} />}>
    {list.length ? <><View>{list.slice(0, 3).map((t) => { const at = kept.where[t.id] ?? 'effort', n = places.findIndex((x) => x.id === at); return <Tap key={t.id} testID={`goal-${t.id}`} label={`${t.name}. ${placeName(at)}`} onPress={() => go('goal', { id: t.id })} style={styles.row}><Round id={t.move} small /><View style={styles.grow}><Txt role="bodyStrong">{t.name}</Txt><View style={styles.steps3}>{places.map((x, i) => <View key={x.id} style={[styles.step3, i <= n && styles.step3On]} />)}<Txt role="meta" tone="soft">{placeName(at)}</Txt></View></View></Tap>; })}</View>
      {canCheck(s, kept) ? <Button kind={due.length ? 'main' : 'quiet'} icon="heart" testID="check-in" label={due.length ? 'How does it feel now?' : 'Check in now'} onPress={() => go('check-in')} /> : null}{!due.length && next ? <Txt role="meta" tone="soft">{`We’ll ask again ${shortDate(next)}.`}</Txt> : null}</>
      : <Txt tone="soft">Pick something you want to get easier, like stairs or a heavy bag, and check in on it here.</Txt>}</Part>;
}
const canCheck = (s: Parameters<typeof canTry>[0], kept: Kept) => kept.goals.some((id) => { const t = thingOf(kept, id); return !!t && canTry(s, t); });
/** One past workout in a line, with what was lifted in it. */
export function Log({ x, only }: { x: Session; only?: string }) {
  const { s, go } = useForm(), styles = useStyles(), { units } = s.profile, moves = only ? x.moves.filter((m) => m.id === only) : x.moves, lb = totalLifted(moves), day = x.date > addDays(TODAY, -7) ? sayDay(x.date) : shortDate(x.date), line = [day, plural(countSets(moves), 'set'), only ? '' : `${x.minutes} min`].filter(Boolean).join(' · ');
  return <Tap testID={`log-${x.id}`} label={`${x.name}. ${line}`} onPress={() => go('session', { id: x.id, ...(only ? { open: only } : {}) })} style={styles.row}><View style={styles.grow}><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft" digits>{line}</Txt></View>{lb ? <Txt role="bodyStrong" digits>{`${Math.round(inUnits(lb, units)).toLocaleString('en-US')} ${units}`}</Txt> : null}<Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, center: { textAlign: 'center' as const }, first: { gap: space.s16 }, numbers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: space.s12 }, unit: { paddingBottom: space.s4 }, big: { ...sizes.bigFont },
  whats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, what: { minHeight: size.buttonSmall, justifyContent: 'center', gap: space.s4 }, whatLine: { ...sizes.tabLine }, whatOn: { backgroundColor: c.onAction },
  spans: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: roomy ? 'wrap' : 'nowrap' }, span: { minHeight: size.buttonSmall, ...sizes.glass, width: undefined, paddingHorizontal: narrow ? space.s12 : space.s16, alignItems: 'center', justifyContent: 'center' }, spanOn: { backgroundColor: c.onAction }, inside: { gap: space.s4 },
  strip: { marginHorizontal: -size.gutter }, stripIn: { paddingHorizontal: size.gutter, gap: space.s8 }, filter: { ...sizes.filter, alignItems: 'center', gap: space.s4 }, every: { gap: space.s8 }, everyHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, best: { flexDirection: 'row', alignItems: 'center', gap: space.s2 }, steps3: { flexDirection: 'row', alignItems: 'center', gap: space.s4, flexWrap: 'wrap' }, step3: { ...sizes.track3, backgroundColor: c.quietDown }, step3On: { backgroundColor: c.action }, star: { position: 'absolute', right: 0, top: space.s8, ...sizes.star, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.row }, links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
