// Plan: one week from edge to edge, each workout as tall as it is long. The picked day's workout unfolds right under it.
// Changing the week is a panel, and the calendar moves while it is open.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View, type ScrollView } from 'react-native';
import { addWeeks, capital, dayIs, dayWord, lastPlanned, loggedOn, onDay, openDay, todayStart } from '../../whole/areas/today/changes';
import { addDays, dateNumber, longDay, monday, shortDate, shortDay, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, plural, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart, wash } from '../shared/tokens';
import { Band, Rise, Scroll, useBand } from './alive';
import { Month } from './Month';
import { comma, forWhat, weightOf } from './say';
import { big, gutter, k, SAFE, sizes } from './tokens';
import { Top } from './Top';
import { weekOfPlan } from './weekRules';
import { Act, Choose, Count, Pad, Title, Word } from './words';
import { Work } from './Work';

const minutesOn = (f: Parameters<typeof dayIs>[0], d: string) => loggedOn(f, d)?.minutes ?? workoutOn(f, d)?.minutes ?? 0;
export function Plan(_: { p: Params }) {
  const { s, set, go, change, mine } = useForm(), styles = useStyles(), { short, roomy } = useLook(), { height: tall } = useWindowDimensions(), scroller = useRef<ScrollView>(null), [kept] = mine('today', todayStart), day = kept.day || TODAY, editing = s.nav.sheet?.name === 'week', [open, setOpen] = useState<string | null>(null), x = workoutOn(s, day), is = dayIs(s, day), log = loggedOn(s, day), pick = (d: string) => { setOpen(null); set((f) => openDay(f, d)); };
  useEffect(() => { if (editing) { setOpen(null); scroller.current?.scrollTo({ y: 0, animated: false }); } }, [editing]);
  // One week. Another one, or the whole month, comes only when asked for.
  const first = monday(TODAY), next = addDays(first, 7), here = monday(day), days = weekOf(here), call = (m: string) => (m === first ? 'This week' : m === next ? 'Next week' : `Week of ${shortDate(m)}`), weeks = here === first || here === next ? [first, next] : [first, here].sort(), none = !s.workouts.length, end = monday(lastPlanned(s) || TODAY), list = days.filter((d) => dayIs(s, d) !== 'free'), done = list.filter((d) => dayIs(s, d) === 'done').length, minutes = days.reduce((n, d) => n + minutesOn(s, d), 0), [month, setMonth] = useState(false), life = x ? forWhat(s, x, true) : '';
  if (editing) return <Scroll testID="plan"><Band id="week" tone="sun" first style={{ paddingTop: SAFE.top, minHeight: tall * sizes.half.opacity }}><Shape from={next} label="Your week" /><View style={styles.letters}>{weekOf(next).map((d) => <Txt key={d} role="caption" tone="soft" maxFontSizeMultiplier={1.2} style={styles.letter}>{shortDay(d)}</Txt>)}</View></Band></Scroll>;
  const title = x?.name ?? log?.name, lbs = x ? weightOf((log ?? x).moves, s.profile.units) : 0, facts = log || x ? [`${(log ?? x)!.minutes} minutes`, plural(countSets((log ?? x)!.moves), 'set'), ...(lbs ? [`${comma(lbs)} ${s.profile.units}`] : [])] : [];
  return <Scroll testID="plan" scroller={scroller}>
    <Band id="week" tone="sun" first><Top name="Plan" />
      {month ? <Month day={day} onPick={(d) => { setMonth(false); pick(d); }} /> : <>
        {none ? null : !list.length ? <View style={styles.total}><Title>Nothing planned yet</Title></View> : <View style={styles.total}><Count to={minutes} as={short ? big.work : big.large} cap={1} testID="week-minutes" /><View style={styles.grow}><Txt role="sectionTitle">minutes</Txt><Txt tone="soft">{`${plural(list.length, 'workout')}${done ? `, ${done} done` : ''}`}</Txt></View></View>}
        <Calendar key={here} from={here} picked={day} onPick={pick} high={!list.length ? k.weekEmpty : short ? k.weekShort : k.week} /></>}
      <View style={styles.weeks}>{none || month ? <View style={styles.grow} /> : <Choose testID="weeks" label="Which week" options={weeks.map((m) => ({ id: m, label: call(m) }))} value={here} onChange={(m) => pick(m === first ? TODAY : weekOf(m).find((d) => dayIs(s, d) !== 'free') ?? m)} style={roomy ? null : styles.grow} />}<Word testID="month-open" icon="calendar-days" label={month ? 'One week' : 'Month'} spoken={month ? 'Back to one week' : 'See the whole month'} onPress={() => setMonth(!month)} /></View>
    </Band>
    <Band id="day" first person={!!open} testID="plan-day"><Rise again={day} from={0} side={28}><View style={styles.head}><Txt role="bodyStrong" tone="action">{[is === 'done' ? `Done ${onDay(day)}` : is === 'missed' ? `${longDay(day)}, still here` : capital(dayWord(day)), is === 'done' ? '' : x?.time].filter(Boolean).join(', ')}</Txt><Title>{title ?? (none ? 'Pick your first workout' : 'Rest day')}</Title>{life ? <Txt role="bodyStrong" tone="action">{life}</Txt> : null}{facts.length ? <Txt role="bodyStrong" tone="soft" digits>{facts.join(', ')}</Txt> : null}{s.profile.onHold && x ? <Txt tone="soft">Your plan waits until you’ve checked with a doctor.</Txt> : null}</View></Rise>
      {x ? <Work key={day} w={x} open={open} onOpen={setOpen} /> : log ? <View style={styles.acts}><Act kind="quiet" testID="open-log" label="See what you did" onPress={() => go('session', { id: log.id })} /></View> : day >= TODAY && !s.profile.onHold ? <View style={styles.acts}><Act kind={none ? 'main' : 'quiet'} testID="plan-one" icon="plus" label={none ? 'Choose a workout' : 'Add a workout'} onPress={() => go('add-workout', { date: day })} /></View> : <View style={styles.acts} />}</Band>
    {none ? null : <Band id="edit" tone="fresh"><Pad tight><View style={styles.change}><View style={styles.grow}><Txt role="sectionTitle">Change your week</Txt><Txt>Days, length, how hard</Txt></View><Act small testID="change-week" label="Change" spoken="Change your week" onPress={() => go('week')} /></View>{end < addDays(first, 14) && !month ? <Word testID="more-weeks" icon="plus" label="Plan two more weeks" onPress={() => change('Two more weeks are planned.', addWeeks)} /> : null}</Pad></Band>}
  </Scroll>;
}

/* ---------------- the calendar ---------------- */

/** One week from edge to edge. Each workout is as tall as it is long, and they rise one after another. */
function Calendar({ from, picked, onPick, high, after = 0 }: { from: string; picked: string; onPick: (d: string) => void; high: number; after?: number }) {
  const { s } = useForm(), styles = useStyles(), days = weekOf(from), most = Math.max(40, ...days.map((d) => minutesOn(s, d)));
  return <View style={styles.week}>{days.map((d, n) => { const on = d === picked, v = minutesOn(s, d), is = dayIs(s, d); return <Tap key={d} role="tab" chosen={on} testID={`day-${d}`} label={sayOf(s, d)} onPress={() => onPick(d)} style={styles.slot}><View style={[styles.columns, { height: high }]}><View style={styles.slot}><Column to={v ? Math.max(34, (v / most) * high) : 6} n={n + after} tone={colorOf(s, d, on)} say={v} light={on || is === 'done'} done={is === 'done'} /></View></View>
    <View style={styles.name}><Txt role="caption" tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.1} numberOfLines={1}>{d === TODAY ? 'Today' : shortDay(d)}</Txt><Txt role="bodyStrong" digits tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.2}>{dateNumber(d)}</Txt><View style={[styles.under, on && styles.underOn]} /></View></Tap>; })}</View>;
}
type F = Parameters<typeof dayIs>[0];
const colorOf = (f: F, d: string, on: boolean) => { const is = dayIs(f, d); return is === 'free' ? (on ? chart.now : wash.glow) : on ? chart.now : is === 'done' ? chart.bar : wash.leafDeep; };
const sayOf = (f: F, d: string) => { const is = dayIs(f, d), x = workoutOn(f, d); return `${d === TODAY ? 'Today' : longDay(d)}, ${shortDate(d)}. ${is === 'free' ? 'Rest day' : `${x?.name ?? loggedOn(f, d)?.name}, ${minutesOn(f, d)} minutes${is === 'done' ? ', done' : is === 'missed' ? ', not done' : ''}`}`; };
function Column({ to, n, tone, say, light, done, hard }: { to: number; n: number; tone: string; say: number; hard?: 'light' | 'heavy'; light?: boolean; done?: boolean }) {
  const styles = useStyles(), { woken } = useBand(), { calm } = useLook(), still = calm || woken === 'unknown', [at] = useState(() => new Animated.Value(still ? to : 0));
  useEffect(() => { if (still) { at.setValue(to); return undefined; } if (woken === 'waiting') return undefined; const run = Animated.timing(at, { toValue: to, delay: n * 30, duration: k.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, n, still, to, woken]);
  return <Animated.View style={[styles.column, { height: at, backgroundColor: tone }]}>{say ? <Txt role="bodyStrong" digits tone={light ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.minutes}>{say}</Txt> : null}{done ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}{hard ? <Icon name={hard === 'heavy' ? 'arrow-up' : 'arrow-down'} tone={light ? 'onAction' : 'ink'} box={size.iconSmall} /> : null}</Animated.View>;
}
/** A whole week small, for seeing a change happen. */
function Shape({ from, label }: { from: string; label: string }) {
  const { s } = useForm(), styles = useStyles(), { short } = useLook(), days = weekOf(from), shape = weekOfPlan(s), high = short ? k.editWeekShort : k.editWeek, most = Math.max(40, ...days.map((d) => minutesOn(s, d)));
  return <View><Txt role="bodyStrong" maxFontSizeMultiplier={1.3} style={styles.label}>{label}</Txt><View style={[styles.columns, { height: high }]}>{days.map((d, n) => { const v = minutesOn(s, d), is = dayIs(s, d), how = is === 'planned' ? shape.hard[n] : undefined; return <View key={d} style={styles.slot}><Column hard={how === 'plan' ? undefined : how} to={v ? Math.max(28, (v / most) * high) : 5} n={n} tone={is === 'done' ? chart.bar : v ? chart.now : wash.glow} say={v} light /></View>; })}</View></View>;
}

/** One workout on its own page, reached from Today, Coach and links. */
export function DayPage({ p }: { p: Params }) {
  const { s, home } = useForm(), { short } = useLook(), x = s.workouts.find((y) => y.id === p.id), [open, setOpen] = useState<string | null>(p.open ?? null), styles = useStyles();
  if (!x) return <Scroll testID="day"><Band id="none" first tone="sun"><Top /><Pad><Title>This workout isn’t in your plan any more</Title><Act label="Open your plan" onPress={() => home('plan')} /></Pad></Band></Scroll>;
  const log = x.done ? loggedOn(s, x.date) : undefined, moves = (log ?? x).moves, lbs = weightOf(moves, s.profile.units);
  return <Scroll testID="day"><Band id="top" tone="sun" first><Top /><View style={styles.dayHead}><Txt role="bodyStrong" tone="action">{[log ? `Done ${onDay(x.date)}` : capital(dayWord(x.date)), log ? '' : x.time].filter(Boolean).join(', ')}</Txt><Title>{x.name}</Title><Txt role="bodyStrong" tone="action">{forWhat(s, x, true)}</Txt></View>
      <View style={styles.total}><Count to={log?.minutes ?? x.minutes} as={short ? big.work : big.large} cap={1} /><View style={styles.grow}><Txt role="sectionTitle">minutes</Txt><Txt tone="soft" digits>{[plural(countSets(moves), 'set'), ...(lbs ? [`${comma(lbs)} ${s.profile.units}`] : [])].join(', ')}</Txt></View></View>
      <Load moves={moves} /></Band>
    <Band id="work" first person={!!open}><View style={styles.day}><Work w={x} open={open} onOpen={setOpen} /></View></Band></Scroll>;
}
/** The whole workout as one band from edge to edge: each movement as wide as its sets. */
function Load({ moves }: { moves: readonly { id: string; sets: readonly unknown[] }[] }) {
  const styles = useStyles(), { height } = sizes.load;
  return <View aria-hidden style={[styles.load, { height }]}>{moves.map((m, i) => <View key={i} style={[styles.loadPart, { flexGrow: m.sets.length }]}><Column to={height} n={i} tone={i % 2 ? chart.bar : chart.now} say={m.sets.length} light /></View>)}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, /* With large words, the month has a line of its own. */ weeks: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: roomy ? 0 : space.s12, paddingHorizontal: gutter, paddingVertical: space.s4 }, total: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter }, columns: { flexDirection: 'row', gap: space.s2, alignItems: 'stretch' }, slot: { flex: 1, minWidth: 0, justifyContent: 'flex-end' }, column: { ...sizes.column, alignItems: 'center', justifyContent: 'flex-start', overflow: 'hidden' }, minutes: { paddingVertical: space.s4 }, week: { flexDirection: 'row', gap: space.s2, paddingTop: space.s8 }, load: { flexDirection: 'row', gap: space.s2, marginTop: space.s8 }, loadPart: { flexBasis: 0, justifyContent: 'flex-end' }, dayHead: { paddingHorizontal: gutter, paddingTop: space.s8 },
  name: { alignItems: 'center', paddingTop: space.s4 }, under: { ...sizes.dayBar, ...sizes.clear, alignSelf: 'stretch', marginHorizontal: gutter / 4 }, underOn: { backgroundColor: c.ink }, head: { paddingHorizontal: gutter, paddingTop: space.s20, paddingBottom: space.s12 }, acts: { paddingHorizontal: gutter, paddingTop: space.s4, paddingBottom: space.s20, gap: space.s12, alignItems: 'stretch' }, change: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s12 },
  label: { paddingHorizontal: space.s12, paddingBottom: space.s4, paddingTop: space.s8 }, letters: { flexDirection: 'row', gap: space.s2, paddingVertical: space.s4 }, letter: { flex: 1, textAlign: 'center' }, day: { paddingTop: space.s16 },
}));
