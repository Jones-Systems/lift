// Progress: one number, how it compares, and the chart it comes from. Weight and time are the same screen, one tap apart.
import React, { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Icon } from '../../../shared/Icon';
import { commas, DAY, monthDay, monthShort, MOVES, TODAY, WORKOUTS, type Session } from '../../data';
import { Arrive, Num, useSeen } from '../../motion';
import { useForm } from '../../store';
import { useLight } from '../../theme';
import { fade, round, size, space, type } from '../../tokens';
import { Plate, Press, Round, Screen, T, useSay } from '../../ui';
import { Chip, ChipRow, Segments, Share, useKept, useWide } from './bits';
import { Bars, Rise, type Mark } from './Chart';
import { ALL, areaOf, AREAS, buckets, isSnack, lbIn, partLb, partsOf, plural, setsIn, span, type Bucket, type Slice } from './parts';
import { chart, count } from './tokens';

type Metric = 'lb' | 'time'; type Period = 'week' | 'month' | 'life';
const PAGE = 12, KINDS: { by: Slice['by']; name: string }[] = [{ by: 'all', name: 'All' }, { by: 'workout', name: 'Workout' }, { by: 'area', name: 'Body area' }, { by: 'move', name: 'Exercise' }];
/** Workouts first, then exercise snacks. Weight is kept as one amount. */
const amount = (list: Session[], metric: Metric, f: Slice): [number, number] => metric === 'lb' ? [list.reduce((n, x) => n + lbIn(x, f), 0), 0]
  : list.reduce<[number, number]>(([a, b], x) => f.by === 'workout' && x.workout !== f.is ? [a, b] : isSnack(x) ? [a, b + x.minutes] : [a + x.minutes, b], [0, 0]);
const total = (list: Session[], metric: Metric, f: Slice) => { const [a, b] = amount(list, metric, f); return a + b; };
/** Minutes belong to a whole workout, so they are never split by exercise. */
const allowed = (metric: Metric, f: Slice) => metric === 'time' && (f.by === 'area' || f.by === 'move') ? ALL : f;

export function Progress() {
  const { sessions, act, advanced, s } = useForm(), l = useLight(), say = useSay(), wide = useWide(), tall = useWindowDimensions().height;
  const [metric, setMetric] = useKept<Metric>('metric', () => 'lb'), [period, setPeriod] = useKept<Period>('period', () => 'month'), [slice, setSlice] = useKept<Slice>('slice', () => ALL), [picked, setPicked] = useKept<number | null>(`picked after ${s.done.length}`, () => null);
  const list = useMemo(() => buckets(sessions, period === 'month' ? 'month' : 'week'), [sessions, period]), end = list.length - 1, at = Math.min(picked ?? end, end), life = period === 'life', f = allowed(metric, slice), unit = metric === 'lb' ? 'lb' : 'min';
  const from = period === 'week' ? Math.max(0, end + 1 - (Math.floor((end - at) / PAGE) + 1) * PAGE) : 0, weeks = period === 'week' ? Math.min(PAGE, list.length) : list.length, here = list[at];
  const parts = useMemo(() => list.map(b => amount(b.sessions, metric, f)), [list, metric, f]), scope = useMemo(() => life ? list.slice(0, at + 1).flatMap(b => b.sessions) : list[at].sessions, [list, at, life]);
  const sum = (n: number) => parts[n][0] + parts[n][1], value = total(scope, metric, f), other: Metric = metric === 'lb' ? 'time' : 'lb', otherValue = total(scope, other, allowed(other, slice));
  const marks = useMemo(() => { let a = 0, b = 0; return parts.map(([main, extra], n): Mark => {
    a += main; b += extra; const [m, e] = life ? [a, b] : [main, extra], k = list[n];
    return { key: String(k.from), main: m, extra: e, tick: life ? monthShort(k.from) : k.tick, said: `${life ? `By ${monthDay(Math.min(k.to - DAY, TODAY))}` : k.name}: ${commas(m + e)} ${metric === 'lb' ? 'pounds' : `minutes${e ? `, ${commas(e)} of them exercise snacks` : ''}`}` };
  }); }, [parts, list, life, metric]);
  const what = f.by === 'move' ? MOVES[f.is].name : f.by === 'workout' ? WORKOUTS[f.is].name : f.is, when = life ? at === end ? `Since ${monthDay(sessions[0].at)}` : `By ${monthDay(here.to - DAY)}` : here.now ? `${here.name} so far` : here.name === 'Last week' ? `Last week, ${here.dates}` : here.name;
  const plot = Math.min(chart.high, Math.max(chart.low, tall - (s.large ? chart.restLarge : chart.rest))) - (period === 'week' ? size.touch - size.icon : 0), inside = wide - space.large * 2, slim = wide < 330;
  const choose = (n: number) => setPicked(Math.min(end, Math.max(0, n)));
  return <Screen title="Progress">
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.cosy }}>
      <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
        <T kind="label" soft numberOfLines={2}>{what ? `${what} · ${when}` : when}</T>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.snug, minHeight: type.big.lineHeight }}><Num text={commas(value)} kind={!life || !slim ? 'big' : s.large ? 'number' : 'clock'} style={life !== slim ? count : undefined} /><T kind="head" soft>{unit}</T></View>
      </View>
      <Press testID="metric" onPress={() => { setMetric(other); setSlice(allowed(other, slice)); }} label={`Show ${other === 'lb' ? 'weight lifted' : 'time worked out'}, ${commas(otherValue)} ${other === 'lb' ? 'pounds' : 'minutes'}`} style={{ paddingHorizontal: slim ? space.cosy : space.large, paddingVertical: space.cosy, borderRadius: l.round.inner, backgroundColor: l.actionSoft }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}><Icon name={other === 'lb' ? 'weight' : 'clock'} color={l.onActionSoft} size={size.icon} /><T kind="note" color={l.onActionSoft}>{other === 'lb' ? 'Weight' : 'Time'}</T></View>
        <T kind="label" color={l.onActionSoft}>{commas(otherValue)} {other === 'lb' ? 'lb' : 'min'}</T></Press>
    </View>
    <View style={{ gap: space.hair, minHeight: s.large ? size.thumb : undefined }}>{say(<T kind="label">{warmWords(sessions, list, at, sum, life, f, period)}</T>, null)}<Compare list={list} at={at} value={value} metric={metric} f={f} scope={life ? scope : null} unit={unit} />
      {say(null, <T soft>{factWords(scope, metric, f)}</T>)}</View>
    <Segments label="Period" value={period} onChange={p => { setPeriod(p); setPicked(null); }} options={[{ id: 'week', name: 'Week' }, { id: 'month', name: 'Month' }, { id: 'life', name: 'Lifetime' }]} />
    <Plate pad={space.large} style={{ gap: space.tight }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small, minHeight: period === 'week' ? size.touch : undefined }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.large }}>{metric === 'lb' || f.by === 'workout' ? <T kind="note" soft>{metric === 'lb' ? 'Weight lifted' : 'Minutes worked out'}{life ? ', added up' : `, each ${period}`}</T>
          : <><Legend color={l.mark} name="Workouts" value={marks[at].main} /><Legend color={l.second} name="Snacks" value={marks[at].extra} /></>}</View>
        {period === 'week' && <><Pager icon="back" label="Earlier weeks" on={from > 0} onPress={() => setPicked(from - 1)} /><Pager icon="next" label="Later weeks" on={from + PAGE <= end} onPress={() => setPicked(Math.min(end, from + PAGE * 2 - 1))} /></>}
      </View>
      {life ? <Rise key={`${metric}-${f.by}-${f.is}`} label={metric === 'lb' ? 'Weight lifted so far, in pounds' : 'Minutes worked out so far'} marks={marks} chosen={at} onChoose={choose} width={inside} height={plot} fine={advanced} />
        : <Bars key={period} label={`${metric === 'lb' ? 'Weight lifted, in pounds' : 'Minutes worked out'}, by ${period}`} marks={marks.slice(from, from + weeks)} chosen={at - from} onChoose={n => choose(from + n)} width={inside} height={plot} fine={advanced} />}
    </Plate>
    <Filters metric={metric} slice={f} onChange={setSlice} sessions={sessions} />
    <Makeup scope={scope} metric={metric} when={life ? '' : here.name === 'This week' || here.name === 'Last week' ? here.name.toLowerCase() : here.name} pick={setSlice} f={f} />
    {advanced && <Closer sessions={sessions} metric={metric} f={f} unit={unit} />}
    <Arrive><Press testID="open-history" label="See every workout in History" onPress={() => act({ do: 'go', screen: 'history' })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.medium, padding: space.roomy, borderRadius: l.round.plate, backgroundColor: l.actionSoft }}>
      <View style={{ flex: 1 }}><T kind="head" color={l.onActionSoft}>History</T><T color={l.onActionSoft}>{say(`All ${sessions.length} of your workouts and snacks, set by set`, `${sessions.length} sessions, set by set`)}</T></View><Icon name="next" color={l.onActionSoft} size={size.mark} /></Press></Arrive>
    {metric === 'lb' && <T kind="note" soft>Bodyweight sets, like push-ups, are not counted in weight.</T>}
  </Screen>;
}

function Pager({ on, ...rest }: { on: boolean; icon: 'back' | 'next'; label: string; onPress: () => void }) {
  return <View style={{ opacity: on ? 1 : fade.off }} pointerEvents={on ? 'auto' : 'none'} aria-hidden={!on}><Round {...rest} /></View>;
}
function Legend({ color, name, value }: { color: string; name: string; value: number }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}><View style={{ width: size.dot, height: size.dot, borderRadius: round.bar, backgroundColor: color }} /><T kind="note" soft>{name}</T><T kind="label">{commas(value)}</T></View>;
}
/** Against the period before, over the same number of days when this one is not over yet. Lifetime says how fast it is rising. */
function Compare({ list, at, value, metric, f, scope, unit }: { list: Bucket[]; at: number; value: number; metric: Metric; f: Slice; scope: Session[] | null; unit: string }) {
  const l = useLight(), say = useSay(), b = list[at], before = list[at - 1], row = (icon: 'up' | 'down' | null, text: string) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.snug }}>{icon && <Icon name={icon} color={l.action} size={size.icon} />}<T kind={say('body', 'label')} soft={say(true, false)} style={{ flex: 1 }}>{text}</T></View>;
  if (scope) { const last = b.now ? TODAY : b.to - DAY, lately = total(scope.filter(x => x.at > last - 28 * DAY), metric, f); return row(lately ? 'up' : null, `${commas(lately)} ${unit} of it in ${b.now ? 'the last' : 'those last'} 4 weeks`); }
  if (!before) return row(null, say('Where it all started', 'First one on record'));
  const until = b.now ? before.from + (TODAY - b.from) : before.to - DAY, then = total(before.sessions.filter(x => x.at <= until), metric, f), d = value - then, name = !b.now && before.name.indexOf(' ') < 0 ? before.name : span(before.from, until);
  return row(d > 0 ? 'up' : d < 0 ? 'down' : null, d ? `${commas(Math.abs(d))} ${unit} ${d > 0 ? 'more' : 'less'} than ${name}` : `The same as ${name}`);
}
/** One kind sentence, and only one that is true of these numbers. */
function warmWords(sessions: Session[], list: Bucket[], at: number, sum: (n: number) => number, life: boolean, f: Slice, period: Period): string {
  const days = new Set((life ? list.slice(0, at + 1).flatMap(b => b.sessions) : list[at].sessions).filter(x => setsIn(x, f) > 0).map(x => x.at)).size;
  if (life) return at === list.length - 1 ? `${f.by === 'all' ? 'You have moved' : 'You did this'} on ${plural(days, 'day')} in all.` : `${f.by === 'all' ? 'You had moved' : 'You had done this'} on ${plural(days, 'day')} by then.`;
  if (list[at].now && f.by === 'all' && sessions[sessions.length - 1].id.startsWith('live-')) return 'Today’s workout is already in here.';
  if (at > 0 && list.every((_, n) => n === at || sum(n) < sum(at))) return `Your best ${period}${f.by === 'all' ? '' : ' for this'} so far.`;
  return !days ? f.by === 'all' ? 'A quiet one. Rest counts too.' : 'None of this one here.' : f.by === 'all' ? `You moved on ${plural(days, 'day')}.` : `You did this on ${plural(days, 'day')}.`;
}
function factWords(scope: Session[], metric: Metric, f: Slice): string {
  const mine = scope.filter(x => setsIn(x, f) > 0), snacks = mine.filter(isSnack).length, sets = mine.reduce((n, x) => n + setsIn(x, f), 0);
  return [mine.length > snacks ? plural(mine.length - snacks, 'workout') : '', snacks ? plural(snacks, 'snack') : '', sets ? plural(sets, 'set') : ''].filter(Boolean).join(' · ') || 'Nothing recorded';
}

function Filters({ metric, slice, onChange, sessions }: { metric: Metric; slice: Slice; onChange: (f: Slice) => void; sessions: Session[] }) {
  const options = useMemo(() => {
    const moves = new Map<string, number>();
    for (const x of sessions) for (const p of partsOf(x)) if (partLb(p)) moves.set(p.move, (moves.get(p.move) ?? 0) + partLb(p));
    return { all: [], workout: [...new Set(sessions.map(x => x.workout))].map(is => ({ is, name: WORKOUTS[is].name })), area: AREAS.map(is => ({ is, name: is })), move: [...moves].sort((a, b) => b[1] - a[1]).map(([is]) => ({ is, name: MOVES[is].name })) } as Record<Slice['by'], { is: string; name: string }[]>;
  }, [sessions]);
  return <View style={{ gap: space.small }}>
    <ChipRow label="Show" at={KINDS.findIndex(k => k.by === slice.by)}>{(metric === 'lb' ? KINDS : KINDS.slice(0, 2)).map(k => <Chip key={k.by} name={k.name} on={slice.by === k.by} testID={`by-${k.by}`} onPress={() => onChange(k.by === 'all' ? ALL : { by: k.by, is: options[k.by][0].is })} />)}</ChipRow>
    {slice.by !== 'all' && <Arrive key={slice.by}><ChipRow label={KINDS.find(k => k.by === slice.by)!.name} at={options[slice.by].findIndex(o => o.is === slice.is)}>{options[slice.by].map(o => <Chip key={o.is} name={o.name} on={slice.is === o.is} testID={`only-${o.is}`} onPress={() => onChange({ by: slice.by, is: o.is })} />)}</ChipRow></Arrive>}
  </View>;
}

/** What the number is made of. Each line is a way in: touching it narrows the chart to that part. */
function Makeup({ scope, metric, when, pick, f }: { scope: Session[]; metric: Metric; when: string; pick: (f: Slice) => void; f: Slice }) {
  const l = useLight(), [ref, seen] = useSeen(), { advanced } = useForm(), moves = metric === 'lb' && (advanced || f.by !== 'all');
  const rows = useMemo(() => {
    const out = new Map<string, number>(), add = (k: string, n: number) => { if (n) out.set(k, (out.get(k) ?? 0) + n); };
    for (const x of scope) { if (metric === 'time') add(x.workout, x.minutes); else if (f.by !== 'workout' || x.workout === f.is) for (const p of partsOf(x)) if (f.by !== 'area' || areaOf(p.move) === f.is) add(moves ? p.move : areaOf(p.move), partLb(p)); }
    return [...out].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [scope, metric, f, moves]), most = rows[0]?.[1] ?? 1, by: Slice['by'] = metric === 'time' ? 'workout' : moves ? 'move' : 'area', name = (k: string) => by === 'workout' ? WORKOUTS[k].name : by === 'move' ? MOVES[k].name : k;
  if (f.by === 'move' || metric === 'time' && f.by === 'workout' || rows.length < 2) return null;
  return <Arrive><Plate style={{ gap: space.tight }}><View ref={ref} style={{ paddingBottom: space.small }}><T kind="head">What made {when ? `up ${when}` : 'it all up'}</T></View>
    {rows.map(([k, n], i) => <Press key={k} testID={`part-${k}`} label={`${name(k)}, ${commas(n)} ${metric === 'lb' ? 'pounds' : 'minutes'}. Show only this`} onPress={() => pick({ by, is: k })} style={{ justifyContent: 'center', gap: space.snug, paddingVertical: space.snug }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.small }}><T kind={i ? 'body' : 'button'} style={{ flex: 1 }}>{name(k)}</T><T kind="label">{commas(n)}</T><T kind="note" soft>{metric === 'lb' ? 'lb' : 'min'}</T></View>
      <Share part={n / most} seen={seen} order={i} color={metric === 'time' && k === 'snack' ? l.second : l.mark} height={i ? size.bar : chart.strip} /></Press>)}
    {metric === 'lb' && !moves && <T kind="note" soft style={{ paddingTop: space.snug }}>Each exercise counts once, under the area it works most.</T>}
  </Plate></Arrive>;
}

/** The finer reading: the best week, and how a usual one looks. */
function Closer({ sessions, metric, f, unit }: { sessions: Session[]; metric: Metric; f: Slice; unit: string }) {
  const weeks = useMemo(() => buckets(sessions, 'week').filter(b => !b.now), [sessions]), last = weeks.slice(-PAGE), of = (b: Bucket) => total(b.sessions, metric, f), best = weeks.reduce((a, b) => of(b) > of(a) ? b : a), all = last.flatMap(b => b.sessions), each = (n: number) => (n / last.length).toFixed(1);
  const small = (n: string, name: string) => <View style={{ flexGrow: 1, flexBasis: size.thumb }}><Num text={n} kind="number" /><T kind="note" soft>{name}</T></View>;
  return <Arrive><Plate tone="tint" style={{ gap: space.large }}><View><T kind="note" soft>Best week, {span(best.from, best.to - DAY)}</T><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.snug }}><Num text={commas(of(best))} kind="clock" /><T soft>{unit}</T></View></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.medium }}>{small(commas(last.reduce((n, b) => n + of(b), 0) / last.length), `${unit} a week`)}{small(each(all.reduce((n, x) => n + setsIn(x, f), 0)), 'sets a week')}{small(each(all.filter(x => !isSnack(x) && setsIn(x, f) > 0).length), 'workouts a week')}</View>
    <T kind="note" soft>Averages of the last {last.length} full weeks.</T></Plate></Arrive>;
}
