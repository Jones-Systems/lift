// 4. Standard: a place on the week. Each day is a lane from morning to evening. You tap or pull where it happened; how wide
// it is says how long. Two things in the same place are probably one, and a workout shows where it could go instead.
// Learned from drawing an event in a calendar.
import { useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { Icon } from '../../shared/icons';
import { accept, addEntry, after, answer, cap, changeBy, countArrival, dayName, editEntry, EFFORTS, EMPTY, entryFrom, keepPlan, KINDS, kindOf, long, notSame, PARTS, partList, planNow, removeEntry, sameThing, sources, START, total, weekdayOf, when, type Arrival, type Entry, type Part, type State } from './core';
import { back, between, Btn, center, cover, Done, drawable, edge, Field, fill, gap, high, IconBtn, Link, Many, pad, Page, Pick, Press, Rise, round, row, SeeSomeone, shrink, T, Tabs, useAnnounce, useColors, useLog, useScale, wrap, type Tone } from './kit';
import { z } from './tokens';

const FROM = 7, TO = 21, HOURS = TO - FROM;
const days = [-1, 0, 1, 2, 3, 4, 5];
/** While one thing is open, only the days it can touch are shown, so what it changes stays in view. */
const NEAR = 2;
type Start = { s: State; focus?: string; week?: number };
const mine = (p: Partial<Entry>): Entry => ({ ...entryFrom({ kind: 'boxes', name: 'Moving boxes', day: -1, minutes: 360, effort: 'hard', at: 9 }, 'e1', 0), ...p });
const walk = () => entryFrom({ kind: 'walk', name: 'Long walk', day: -1, minutes: 90, effort: 'medium', at: 10 }, 'e1', 0);
export const states: Record<string, () => Start> = {
  start: () => ({ s: START }), placed: () => ({ s: addEntry(START, mine({ kind: null, name: '', minutes: 180, effort: null, parts: [], at: 13, src: { minutes: 'you', effort: 'none', parts: 'none' } })), focus: 'e1' }), added: () => ({ s: addEntry(START, mine({})), focus: 'e1' }),
  changed: () => ({ s: after(START, (s) => addEntry(s, mine({})), (s) => accept(s, 'e1', 'later')), focus: 'e1' }), health: () => ({ s: addEntry(START, walk()), focus: 'e1' }), pain: () => ({ s: addEntry(START, mine({ pain: true, painAt: ['back'] })), focus: 'e1' }),
  weekly: () => ({ s: addEntry(START, mine({ kind: 'tennis', name: 'Tennis', did: 'played tennis', day: 0, minutes: 75, at: 9.5, parts: ['legs', 'shoulders', 'arms'], weekly: true })), week: 1 }), empty: () => ({ s: { ...EMPTY } }),
};
/** Workouts sit at the end of the day, wide enough for their name. */
const evening = { position: 'absolute' as const, right: z.s4, top: z.s2, bottom: z.s2, maxWidth: z.s210 };
/** The narrowest a thing gets, however short it was. */
const LEAST = 44;
/** Days still to come are fainter: nothing can have happened there yet. */
const ahead = 0.42;
const overlaps = (e: Entry, x: Arrival) => e.at !== null && e.day === x.day && e.at < x.at + x.minutes / 60 && e.at + (e.minutes ?? 60) / 60 > x.at;
const quarter = (h: number) => Math.round(h * 4) / 4;

export default function V4({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), { big } = useScale();
  const [week, setWeek] = useState(start.week ?? 0), [focus, setFocus] = useState<string | null>(start.focus ?? null), [w, setW] = useState(300), [detail, setDetail] = useState<'effort' | 'parts'>('effort'), [own, setOwn] = useState(false), [ghost, setGhost] = useState<{ day: number; from: number; to: number } | null>(null);
  useAnnounce(focus ? `block-${focus}` : `week-${week}`);
  const wide = useRef(w); wide.current = w; const latest = useRef(s); latest.current = s; const ghostNow = useRef(ghost); ghostNow.current = ghost;
  const hourAt = (x: number) => Math.max(FROM, Math.min(TO, FROM + (x / wide.current) * HOURS));
  const drop = (day: number, from: number, to: number) => {
    const id = `e${latest.current.n + 1}`, minutes = Math.max(30, Math.round((to - from) * 60 / 15) * 15);
    act('Placed', id, (x) => addEntry(x, { ...entryFrom({ kind: null, name: '', day, minutes, at: Math.min(from, TO - minutes / 60) }, id, 0) })); setFocus(id); setDetail('effort'); setOwn(false);
  };
  // One hand on a lane: a tap places an hour, a pull draws the length. The page still scrolls up and down.
  const lanes = useRef(days.map((day) => { let x0 = 0; return PanResponder.create({
    onStartShouldSetPanResponder: () => day <= 0, onMoveShouldSetPanResponder: (_, g) => day <= 0 && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => !ghostNow.current,
    onPanResponderGrant: (ev) => { x0 = ev.nativeEvent.locationX; }, onPanResponderMove: (_, g) => { if (Math.abs(g.dx) > 8) { const a = quarter(hourAt(x0)), b = quarter(hourAt(x0 + g.dx)); setGhost({ day, from: Math.min(a, b), to: Math.max(a, b, Math.min(a, b) + 0.5) }); } },
    onPanResponderRelease: (_, g) => { const at = quarter(hourAt(x0)); const drawn = ghostNow.current; if (drawn) drop(drawn.day, drawn.from, drawn.to); else if (Math.abs(g.dy) < 10) drop(day, Math.max(FROM, at - 0.5), Math.max(FROM, at - 0.5) + 1); setGhost(null); }, onPanResponderTerminate: () => setGhost(null),
  }); })).current;
  const e = s.entries.find((x) => x.id === focus) ?? null, a = e && e.name ? answer(s, e) : null, made = e ? changeBy(s, e.id) : null, plan = week === 0 ? planNow(s) : planNow({ ...s, changes: {} }).map((x) => ({ ...x, done: false })), laneHigh = e ? 52 : 60;
  const near = e && !e.health ? s.arrivals.find((x) => s.health && x.state === 'new' && x.day === e.day && e.at !== null && e.at < x.at + x.minutes / 60 && e.at + (e.minutes ?? 60) / 60 > x.at) : null;
  const edit = (p: Partial<Entry>) => act(null, '', (x) => editEntry(x, e!.id, p));
  const left = (h: number) => ((h - FROM) / HOURS) * w, span = (m: number) => Math.max(LEAST, (m / 60 / HOURS) * w);
  const block = (h: number, m: number) => ({ position: 'absolute' as const, left: Math.min(left(h), w - LEAST), width: Math.min(span(m), w - Math.min(left(h), w - LEAST)), top: z.s2, bottom: z.s2 });
  /** About how much of a lane a planned workout takes at its end. */
  const evenings = 118;
  /** A short thing has its name beside it, when the free space of the lane has room for the whole word. */
  const beside = (key: string, h: number, m: number, names: string[], tone: Tone, taken: boolean, others: number[]) => {
    const from = Math.min(left(h), w - LEAST) + span(m) + 5, room = Math.min(w - (taken ? evenings : 0), ...others.filter((o) => o > h).map(left)) - from, name = names.find((n) => n.length * 8.2 <= room);
    return name ? <View key={key} pointerEvents="none" style={[{ position: 'absolute', left: from, top: 0, bottom: 0, maxWidth: room }, center]}><T as="smallStrong" tone={tone} lines={1}>{name}</T></View> : null;
  };
  const roomy = 74;
  const suggestLater = a?.kind === 'change' && !made && e && !s.kept.includes(e.id) ? a : null;

  const count = (x: Arrival) => { const id = `e${s.n + 1}`, k = KINDS.find((q) => q.health === x.kind)!; act('Placed', id, (z1) => sameThing(addEntry(z1, entryFrom({ kind: k.id, name: k.name, day: x.day, at: x.at }, id, 0)), id, x.id, true)); setFocus(id); };
  /** At large text a lane has no room for words, so the same week is a plain list. */
  const listed = (day0: number) => {
    const day = day0 + week * 7, past = day <= 0 && week === 0, workout = plan.find((x) => x.day === day0), logged = s.entries.filter((x) => x.day === day || (x.weekly && week > 0 && weekdayOf(x.day) === weekdayOf(day))), arrived = week === 0 ? s.arrivals.filter((x) => s.health && x.day === day && x.state === 'new') : [];
    return (
      <View key={day0} style={pad(6, 0)}>
        <View style={[between, wrap, high(44)]}><T as="smallStrong" tone={day === 0 ? 'accent' : 'soft'}>{cap(when(day, 0))}</T>{past ? <Link label="Add" icon="plus" a11y={`${dayName(day)}. Add something you did`} onPress={() => drop(day, 10, 11)} /> : null}</View>
        {logged.map((x) => <Press key={x.id} label={`${x.name || 'New'}, ${long(x.minutes)}. Open`} onPress={() => { setFocus(x.id === focus ? null : x.id); setWeek(0); }}><T as="strong" tone={x.id === focus ? 'accent' : 'ink'}>{x.name || 'New'}, {long(x.minutes)}</T></Press>)}
        {arrived.map((x) => <Link key={x.id} label={`${cap(x.kind)}, ${x.minutes} min, from Apple Health. Count it?`} onPress={() => count(x)} />)}
        {workout ? <T>{workout.name}{workout.done ? ', done' : week === 0 && workout.change?.how === 'lighter' ? `, ${total(workout)} sets` : ''}</T> : !logged.length && !arrived.length ? <T tone="soft">Free</T> : null}
        {suggestLater && suggestLater.laterDay === day ? <Link label={`Move ${suggestLater.workout.name} here`} onPress={() => act('Moved', 'plan', (x) => accept(x, e!.id, 'later'))} /> : null}
      </View>
    );
  };

  const lane = (day0: number, i: number) => {
    const day = day0 + week * 7, past = day <= 0 && week === 0, workout = plan.find((x) => x.day === day0), logged = s.entries.filter((x) => x.day === day || (x.weekly && week > 0 && weekdayOf(x.day) === weekdayOf(day))).sort((x, y) => (y.minutes ?? 60) - (x.minutes ?? 60));
    const arrived = week === 0 ? s.arrivals.filter((x) => s.health && x.day === day && x.state === 'new') : [], now = day === 0, starts = [...logged.map((x) => x.at ?? 12), ...arrived.map((x) => x.at)];
    return (
      <View key={day0} style={[row, gap(8), { height: laneHigh }]}>
        <View style={{ width: z.s44 }}><T as={now ? 'smallStrong' : 'small'} tone={now ? 'accent' : 'ink'}>{dayName(day).slice(0, 3)}</T></View>
        <View {...(week === 0 ? lanes[i].panHandlers : {})} onLayout={(ev: LayoutChangeEvent) => setW(ev.nativeEvent.layout.width)} accessible={past} accessibilityRole={past ? 'button' : undefined} accessibilityLabel={past ? `${dayName(day)}. Add something you did` : undefined} accessibilityActions={past ? [{ name: 'activate' }] : undefined} onAccessibilityAction={() => drop(day, 10, 11)} style={[fill, drawable, { alignSelf: 'stretch', marginVertical: z.s2 }]}>
          <View pointerEvents="none" style={[cover, round(14), back(c.quiet), { opacity: past ? 1 : ahead }]} />
          {suggestLater && suggestLater.laterDay === day ? <Press label={`Move ${suggestLater.workout.name} to ${dayName(day)}`} onPress={() => act('Moved', 'plan', (x) => accept(x, e!.id, 'later'))} style={[evening, { minHeight: 0 }, row, center, gap(6), pad(0, 10), round(11), { borderWidth: z.s1_5, borderStyle: 'dashed', borderColor: c.accent }]}><T as="smallStrong" tone="accent" lines={1}>Move it here?</T></Press> : null}
          {arrived.map((x) => <Press key={x.id} label={`From Apple Health: ${x.name}, ${x.minutes} min`} onPress={() => count(x)} style={[block(x.at, x.minutes), { minHeight: 0 }, center, round(11), { borderWidth: z.s1_5, borderStyle: 'dashed', borderColor: c.edge }]}><Icon name="heart" size={16} color={c.soft} /></Press>)}
          {arrived.filter((x) => !logged.some((y) => overlaps(y, x))).map((x) => beside(`n${x.id}`, x.at, x.minutes, [`${cap(x.kind)}?`], 'soft', !!workout, starts))}
          {logged.filter((x) => x.name && span(x.minutes ?? 60) <= roomy && !logged.some((y) => y !== x && y.at !== null && x.at !== null && y.at < x.at + (x.minutes ?? 60) / 60 && y.at + (y.minutes ?? 60) / 60 > x.at)).map((x) => beside(`n${x.id}`, x.at ?? 12, x.minutes ?? 60, [x.name, cap(kindOf(x.kind)?.health ?? x.name.split(' ')[0])], x.id === focus ? 'accent' : 'ink', !!workout, starts))}
          {logged.map((x) => { const on = x.id === focus, at0 = x.at ?? 12, under = workout ? Math.max(0, Math.min(left(at0), w - LEAST) + span(x.minutes ?? 60) - (w - evenings)) : 0; return <Press key={x.id} label={`${x.name || 'New'}, ${long(x.minutes)}. Open`} onPress={() => { setFocus(on ? null : x.id); setWeek(0); }} style={[block(at0, x.minutes ?? 60), { minHeight: 0 }, center, pad(0, 4), under > 0 && { paddingRight: under }, round(11), back(on ? c.accent : c.quietDown), week > 0 && [back(c.quiet), { opacity: z.s0_8 }]]}><T as="smallStrong" tone={on ? 'onAccent' : 'ink'} lines={1}>{!x.name ? 'New' : span(x.minutes ?? 60) > roomy ? x.name : ''}</T></Press>; })}
          {workout ? <View pointerEvents="none" style={[evening, row, center, gap(5), pad(0, 10), round(11), back(workout.done ? c.quiet : c.tint)]}>{workout.done ? <Icon name="check" size={15} color={c.soft} /> : null}<T as="smallStrong" tone={workout.done ? 'soft' : 'ink'} lines={1}>{workout.name}{week === 0 && workout.change?.how === 'lighter' ? `, ${total(workout)} sets` : ''}</T></View> : null}
          {ghost?.day === day0 && week === 0 ? <View pointerEvents="none" style={[block(ghost.from, (ghost.to - ghost.from) * 60), center, round(11), back(c.accent)]}><T as="smallStrong" tone="onAccent" lines={1}>{long((ghost.to - ghost.from) * 60)}</T></View> : null}
        </View>
      </View>
    );
  };

  return (
    <Page style={gap(12)} foot={<Tabs now="Plan" />}>
      <View style={[between]}><T as="title">{week === 0 ? 'This week' : 'Next week'}</T><View style={row}><IconBtn name="chevron-left" label="This week" tone={week === 0 ? 'soft' : 'ink'} onPress={() => setWeek(0)} /><IconBtn name="chevron-right" label="Next week" tone={week === 1 ? 'soft' : 'ink'} onPress={() => { setWeek(1); setFocus(null); }} /></View></View>
      {!e ? <T tone="soft">{week === 1 ? 'What repeats is already here.' : big ? 'Did something else? Tap Add on the day it happened.' : 'Did something else? Tap the day where it happened, or pull to draw how long.'}</T> : null}
      <View>{big ? null : <View style={[row, { paddingLeft: z.s52, justifyContent: 'space-between' }]}>{['Morning', 'Midday', 'Evening'].map((t) => <T key={t} as="small" tone="soft">{t}</T>)}</View>}{(e ? days.filter((d) => d <= NEAR) : days).map(big ? listed : lane)}{!e && !big && week === 0 && s.health && s.arrivals.some((x) => x.state === 'new') ? <View style={[row, gap(8), { marginLeft: z.s52, marginTop: z.s8 }]}><Icon name="heart" size={16} color={c.soft} /><T as="small" tone="soft" style={shrink}>From Apple Health. Tap one to count it.</T></View> : null}{e ? <Link style={big ? null : { marginLeft: z.s52 }} label="Show the whole week" after="chevron-down" onPress={() => setFocus(null)} /> : null}</View>
      {s.undo?.where === 'gone' && !e ? <Done text={s.undo.label} onUndo={undo} /> : null}
      {e ? (
        <Rise id={e.id} style={gap(12)}>
          <View style={[between, big && wrap, gap(8)]}><View style={shrink}><T as="head">{e.name || 'What was it?'}</T><T as="small" tone="soft">{cap(when(e.day, 0))}, {long(e.minutes)}{e.src.minutes === 'health' ? ' (Apple Health)' : ''}</T></View><View style={row}><IconBtn name="minus" label="Shorter" onPress={() => edit({ minutes: Math.max(15, (e.minutes ?? 60) - 15) })} /><IconBtn name="plus" label="Longer" onPress={() => edit({ minutes: Math.min(600, (e.minutes ?? 60) + 15) })} /><IconBtn name="trash-2" label="Delete" tone="soft" onPress={() => { act(`${e.name || 'Block'} removed`, 'gone', (x) => removeEntry(x, e.id)); setFocus(null); }} /></View></View>
          {!e.name ? own ? <Field autoFocus accessibilityLabel="Name it" placeholder="Name it, then press return" onSubmitEditing={(ev) => ev.nativeEvent.text.trim() && edit({ name: cap(ev.nativeEvent.text.trim()), did: `did “${ev.nativeEvent.text.trim()}”` })} /> : <View style={[wrap, gap(8)]}>{['boxes', 'garden', 'walk', 'tennis', 'yoga', 'physio', 'clean'].map((k) => <Btn key={k} kind="soft" style={high(46)} label={kindOf(k)!.name} onPress={() => edit({ kind: k, name: kindOf(k)!.name, did: kindOf(k)!.did, parts: kindOf(k)!.parts, src: { ...e.src, parts: 'guess' } })} />)}<Btn kind="line" style={high(46)} label="Other" onPress={() => setOwn(true)} /></View> : null}
          {e.name ? detail === 'effort' ? <View style={gap(8)}><T as="smallStrong">How hard did it feel?</T><Pick label="How hard" options={EFFORTS} value={e.effort} onPick={(effort) => edit({ effort })} itemStyle={fill} /></View> : <Many<Part> label="What it worked" options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} value={e.parts} onChange={(parts) => edit({ parts })} /> : null}
          {a?.kind === 'pain' ? <SeeSomeone where={partList(e.painAt)} /> : suggestLater ? <View style={gap(10)}><T>{suggestLater.why}</T><View style={[wrap, gap(8)]}><Btn label={`${suggestLater.to} sets, not ${suggestLater.from}`} onPress={() => act('Lighter', 'plan', (x) => accept(x, e.id, 'lighter'))} />{suggestLater.laterDay !== null ? <Btn kind="soft" label={`Move to ${dayName(suggestLater.laterDay)}`} onPress={() => act('Moved', 'plan', (x) => accept(x, e.id, 'later'))} /> : null}<Btn kind="soft" label="Leave it" onPress={() => act('Left', 'plan', (x) => keepPlan(x, e.id))} /></View></View>
            : made ? <Done text={made.how === 'later' ? `Legs and hips moved to ${dayName(made.day)}` : `Legs and hips is ${made.sets.reduce((x, y) => x + y, 0)} sets now`} onUndo={() => act(null, '', (x) => ({ ...keepPlan(x, e.id), kept: [] }))} /> : a && e.effort ? <T tone="soft">{s.kept.includes(e.id) ? 'The week stays as it was.' : a.why}</T> : null}
          {near && e.name ? <View style={[round(16), back(c.quiet), pad(12, 16)]}><T as="small">{kindOf(e.kind)?.health === near.kind ? `Apple Health has ${near.kind === 'walk' ? 'a walk' : near.name.toLowerCase()} there too, ${near.minutes} min. Is it the same one?` : `Apple Health noted ${near.kind === 'walk' ? 'a walk' : near.name.toLowerCase()} in the same hours, ${near.minutes} min. Was that part of this?`}</T><View style={[wrap, { columnGap: z.s22 }]}><Link label={kindOf(e.kind)?.health === near.kind ? 'Same thing, count once' : 'Part of it, count once'} onPress={() => act(null, '', (x) => sameThing(x, e.id, near.id, false))} /><Link label="Two things" onPress={() => act('Counted as two', 'both', (x) => countArrival(x, near.id, null))} /></View></View> : s.undo?.where === 'both' ? <Done text={s.undo.label} onUndo={undo} /> : e.health ? <Link label="Counted once with Apple Health. Split them" icon="heart" tone="soft" onPress={() => act(null, '', (x) => notSame(x, e.id))} /> : null}
          {e.name ? <View style={[wrap, { columnGap: z.s22 }]}><Link label={detail === 'effort' ? `Worked: ${partList(e.parts) || 'not said'}` : 'Done with parts'} after="chevron-right" onPress={() => setDetail(detail === 'effort' ? 'parts' : 'effort')} /><Link label={e.weekly ? 'Repeats every week: stop' : `Every ${dayName(e.day)}`} icon="repeat" onPress={() => edit({ weekly: !e.weekly })} /></View> : null}
          {e.name ? <T as="small" tone="soft">{sources(e)}</T> : null}
        </Rise>
      ) : null}
    </Page>
  );
}
