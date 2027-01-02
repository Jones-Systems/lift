// Home. Today, said through what it is for: one soft sheet for each reason, with the movements that serve it today lying on it.
// Under them the people training with you, five minutes for one reason, and the week by body part.
import { useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { friendsOf, myGroups, peopleStart, type Friend } from '../../whole/areas/people/groups';
import { shows } from '../../whole/areas/account/Settings';
import { BodyPair } from '../../whole/areas/snacks/Figure';
import { partName, quickFor, roomFor, sayCount, weekParts } from '../../whole/areas/snacks/week';
import { helpFor, whyNot } from '../../whole/core/care';
import { dateNumber, longDay, monthName, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, sayMove, swapMove, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, PlannedMove } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { Muscle } from '../../movements/contract';
import { Wordmark } from '../shared/Logo';
import { BandHead } from './Band';
import { Line, MenuButton, MoveLine, Part, Pill, Pills, useTone } from './parts';
import { at, gutter } from './tokens';
import { andList, around, aroundToday, standIn, chaptersOf, checkFor, mainFor, nextFor, reasonsOf, sayLine, shortFor, type Reason } from './why';

export function Home() {
  const { s, go, change } = useForm(), styles = useStyles(), spot = useSpot(), { narrow, roomy, short } = useLook(), w = todays(s), done = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, reasons = reasonsOf(s), moves: readonly (PlannedMove | DoneMove)[] = done?.moves ?? w?.moves ?? [];
  const chapters = chaptersOf<PlannedMove | DoneMove>(s, moves), rest = chapters.find((c) => !c.reason), today = chapters.flatMap((c) => (c.reason ? [c.reason] : [])), next = nextWorkout(s), root = useRef<View>(null);
  // The sheet nearest the middle of the screen has the person who moves.
  const [seen, setSeen] = useState(0), tops = useRef<Record<string, number>>({}), [scrolled, setScrolled] = useState(false);
  const moved = (y: number, h: number) => { const mid = y + h * 0.45, list = reasons.map((r) => tops.current[r.id] ?? 0); let now = 0; list.forEach((top, i) => { if (top < mid) now = i; }); if (now !== seen) setSeen(now); if (y > space.s8 !== scrolled) setScrolled(y > space.s8); };
  const grow = (r: Reason, view: View | null) => { const base = root.current; if (!view || !base) { go('reason', { id: r.id }); return; } base.measureInWindow((_x, by) => view.measureInWindow((_vx, y, _w, h) => go('reason', { id: r.id, y: `${Math.round(y - by) || 1}`, h: `${Math.round(h - at.over)}` }))); };
  // What no longer suits someone is said at the top, with the swap beside it. What is already worked around is said there too.
  const wrong = w && !done && !s.live && !s.profile.onHold ? w.moves.find((m) => whyNot(s, m.id)) : undefined, instead = wrong && w ? standIn(s, wrong.id, w.moves.map((x) => x.id)) : null, eased = wrong || done || s.profile.onHold ? undefined : today.map((r) => aroundToday(s, r)).find(Boolean);
  const about = andList(today.map((r) => (r.kind === 'floor' && around(s, r) ? 'getting up easily' : r.about))), what = about.length <= 48 ? about : today.length === 1 ? 'one of your reasons' : today.length === reasons.length ? `${today.length === 2 ? 'both' : 'all three'} of your reasons` : 'two of your reasons';
  const title = s.profile.onHold ? 'Your plan is waiting for you' : done ? `Done. That was for ${what}` : !w ? 'Nothing to do today' : today.length ? `Today is for ${what}` : w.name;
  const facts = done ? [done.name, `${done.minutes} min`, plural(countSets(done.moves), 'set')] : w ? [w.name, `${w.minutes} min`, plural(countSets(w.moves), 'set'), w.time] : [next ? `Next is ${next.name} on ${longDay(next.date)}` : 'No workout is planned'];
  return <View ref={root} collapsable={false} testID="today" style={styles.page}>
    <ScrollView testID="today-scroll" scrollEventThrottle={32} onScroll={(e) => moved(e.nativeEvent.contentOffset.y, e.nativeEvent.layoutMeasurement.height)}>
      <View style={[styles.top, { paddingTop: spot.top }]}>
        <View style={styles.bar}><View style={styles.brand}><Wordmark /><Txt role="meta" tone="soft">{`${shortDay(TODAY)}, ${monthName(TODAY)} ${dateNumber(TODAY)}`}</Txt></View><MenuButton /></View>
        <Txt role={roomy && (short || narrow) ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header" testID="today-title">{title}</Txt>
        <Txt tone="soft" digits>{s.profile.onHold ? 'You told us about something a doctor should look at first. Nothing starts until you say it is fine.' : `${facts.filter(Boolean).join(', ')}.`}</Txt>
        {wrong && w ? <><Txt role="bodyStrong" tone="care" testID="today-wrong">{`${nameOf(wrong.id)} doesn’t suit you now. ${whyNot(s, wrong.id)}.`}</Txt>{instead ? <Pills><Pill testID="today-swap" icon="repeat" label={`Do ${nameOf(instead).toLowerCase()}`} spoken={`Do ${nameOf(instead)} instead of ${nameOf(wrong.id)}`} onPress={() => change(`${nameOf(instead)} instead of ${nameOf(wrong.id)}.`, (f) => swapMove(f, w.id, wrong.key, instead))} /></Pills> : null}</> : eased ? <Txt role="bodyStrong" testID="today-eased">{eased}</Txt> : null}
        {s.profile.onHold ? <Pills><Pill testID="hold-open" label="Body and health" onPress={() => go('body')} /></Pills> : done ? <Pills><Pill testID="today-log" label="See every set" onPress={() => go('session', { id: done.id })} /><Pill testID="today-share" icon="share" label="Share" onPress={() => go('share', { id: done.id })} /></Pills>
          : w && !s.live ? <Pills><Pill testID="today-change" label="Change" onPress={() => go('day', { id: w.id })} /><Pill testID="today-move" label={narrow ? 'Another day' : 'Move to another day'} spoken="Move to another day" onPress={() => go('move-day', { id: w.id })} /></Pills> : !w ? <Pills><Pill testID="today-make" icon="plus" label="Make one" onPress={() => go('add-workout', { date: TODAY })} /><Pill testID="today-plan" label="See your plan" onPress={() => go('plan')} /></Pills> : null}
      </View>
      {reasons.length ? reasons.map((r, i) => <Sheet key={r.id} r={r} first={!i} live={spot.showing && seen === i} moves={chapters.find((c) => c.reason?.id === r.id)?.moves ?? []} workout={done ? null : w?.id ?? null} onTop={(y) => { tops.current[r.id] = y; }} onOpen={(view) => grow(r, view)} />) : <NoneYet />}
      {rest ? <Ground><Part title={reasons.length ? 'For all the rest of you' : 'Today'}><View>{rest.moves.map((m, i) => <Planned key={`${m.id}-${i}`} m={m} workout={done ? null : w?.id ?? null} last={i === rest.moves.length - 1} />)}</View></Part></Ground> : null}
      <Ground last={spot.bottom}>
        {reasons.length ? <View style={styles.start}><Pill testID="change-reasons" icon="pencil" label={reasons.length > 1 ? 'Change these reasons' : 'Add or change a reason'} onPress={() => go('reasons')} /></View> : null}
        {shows(s.prefs, 'group') ? <CrewToday /> : null}
        {shows(s.prefs, 'short-session') ? <Short reasons={reasons} /> : null}
        {shows(s.prefs, 'body-week') ? <BodyNow /> : null}
      </Ground>
    </ScrollView>
    {scrolled ? <View pointerEvents="none" style={[styles.clock, { height: spot.top - space.s8 }]} /> : null}
  </View>;
}
/** White, lying over the sheet before it. */
function Ground({ children, last }: { children: React.ReactNode; /** Room for the dock under the last one. */ last?: number }) { return <View style={[useStyles().ground, last ? { paddingBottom: last + space.s32 } : null]}>{children}</View>; }

/** One reason as it stands today. Its top opens it; each movement opens that movement. */
function Sheet({ r, first, live, moves, workout, onTop, onOpen }: { r: Reason; first: boolean; live: boolean; moves: readonly (PlannedMove | DoneMove)[]; workout: string | null; onTop: (y: number) => void; onOpen: (view: View | null) => void }) {
  const { s, go } = useForm(), styles = useStyles(), tone = useTone(r), view = useRef<View>(null), next = moves.length ? null : nextFor(s, r), easy = around(s, r), said = sayLine(s, r);
  return <View ref={view} collapsable={false} testID={`band-${r.id}`} onLayout={(e) => onTop(e.nativeEvent.layout.y)} style={[styles.sheet, first && styles.sheetFirst, { backgroundColor: tone }]}>
    <Tap testID={`reason-${r.id}`} label={`${r.title}. ${moves.length ? plural(moves.length, 'movement') : 'Nothing'} today`} hint="Opens it" onPress={() => onOpen(view.current)}><BandHead reason={r} live={live}>{said ? <Txt role="meta" digits style={styles.fact}>{`${checkFor(s, r).name}: ${said}`}</Txt> : null}<View style={styles.more}><Txt role="bodyStrong" tone="action">Open</Txt><Icon name="maximize-2" tone="action" box={size.iconSmall} /></View></BandHead></Tap>
    <View style={styles.moves}>
      {easy ? <Txt role="meta" style={styles.easy}>{easy}</Txt> : null}
      {moves.map((m, i) => <Planned key={`${m.id}-${i}`} m={m} workout={workout} last={i === moves.length - 1} />)}
      {moves.length ? null : next ? <Line title={`Next on ${longDay(next.workout.date)}`} sub={next.moves.map((m) => nameOf(m.id)).join(', ')} testID={`next-${r.id}`} onPress={() => go('day', { id: next.workout.id })} last /> : <Line title="Nothing planned for this yet" sub="Choose a movement for it" testID={`next-${r.id}`} onPress={() => go('add-move', { reason: r.id })} last />}
    </View>
  </View>;
}
/** A movement today: what, how much, and a swap in one tap when it no longer suits. */
function Planned({ m, workout, last }: { m: PlannedMove | DoneMove; workout: string | null; last: boolean }) {
  const { s, go, change } = useForm(), planned = 'key' in m ? m : null, not = planned && workout ? whyNot(s, m.id) : null, help = workout ? helpFor(s, m.id) : null, other = not && planned ? standIn(s, m.id, s.workouts.find((w) => w.id === workout)?.moves.map((x) => x.id)) : null;
  if (not && planned && workout && !s.profile.onHold) return <Line testID={`today-${m.id}`} title={nameOf(m.id)} sub={`${not}.${other ? ` ${nameOf(other)} instead?` : ''}`} last={last} right={other ? <Pill ground label="Swap" testID={`fix-${m.id}`} spoken={`Do ${nameOf(other)} instead of ${nameOf(m.id)}`} onPress={() => change(`${nameOf(other)} instead of ${nameOf(m.id)}.`, (f) => swapMove(f, workout, planned.key, other))} /> : undefined} />;
  return <Line big testID={`today-${m.id}`} title={nameOf(m.id)} sub={[sayMove(m, s.profile.units), help].filter(Boolean).join('. ')} last={last} onPress={() => (planned && workout ? go('planned', { id: workout, key: planned.key }) : go('trend', { id: m.id }))} />;
}
/** Before anyone has chosen. One question, and today stays usable without an answer. */
function NoneYet() {
  const { go } = useForm(), styles = useStyles(), tone = useTone({ tone: 'aqua', deep: 'aqua' } as Reason);
  return <View style={[styles.sheet, styles.sheetFirst, styles.none, { backgroundColor: tone }]}><Txt role="exerciseTitle" accessibilityRole="header">What would you like to be able to do?</Txt><Txt>Pick one, two or three things. Each movement in your plan then shows which one it is for.</Txt><Button testID="choose-reasons" label="Choose" onPress={() => go('reasons')} style={styles.start} /></View>;
}

/* ---------------- people, a short one, the body ---------------- */

const say = (f: Friend) => (f.today === 'doing' ? 'Training now' : f.today === 'done' ? 'Done for today' : f.today === 'resting' ? 'Resting today' : f.week ? `${f.week.done} of ${f.week.of} this week` : null);
/** Who is moving today, in words. One tap cheers them. */
function CrewToday() {
  const { go, mine } = useForm(), [kept, keep] = mine('people', peopleStart), group = myGroups(kept)[0]; if (!group) return null;
  const order = (f: Friend) => ['doing', 'done', 'resting'].indexOf(f.today ?? '') + 1 || 9, list = friendsOf(kept, group).filter((f) => say(f)).sort((a, b) => order(a) - order(b)).slice(0, 3);
  return <Part testID="crew" title={group.name} side={<Pill label="Open" testID="crew-open" spoken={`Open ${group.name}`} onPress={() => go('group', { id: group.id })} />}>
    <View>{list.map((f, i) => { const sent = kept.cheers.includes(f.id); return <Line key={f.id} title={f.name} sub={say(f)} last={i === list.length - 1} right={<Pill testID={`cheer-${f.id}`} icon={sent ? 'check' : 'heart'} label={sent ? 'Cheered' : 'Cheer'} spoken={sent ? `Cheer sent to ${f.name}` : `Cheer ${f.name} on`} onPress={() => { if (!sent) keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`); }} />} />; })}</View>
  </Part>;
}
function Short({ reasons }: { reasons: Reason[] }) {
  const { s, go } = useForm(), list = useMemo(() => (s.profile.onHold ? [] : reasons.flatMap((r) => { const x = shortFor(s, r); return x ? [{ r, x }] : []; })), [reasons, s]); if (!list.length || s.live) return null;
  // The one today leaves out comes first.
  const has = new Set((todays(s)?.moves ?? []).map((m) => mainFor(s, m.id)?.id)), sorted = [...list].sort((a, b) => Number(has.has(a.r.id)) - Number(has.has(b.r.id)));
  return <Part testID="short" title="Got five minutes?"><View>{sorted.map(({ r, x }, i) => <MoveLine key={r.id} id={x.moves[0].id} title={`For ${r.about}`} sub={x.moves.map((m) => `${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`).join('. ')} testID={`short-${r.id}`} last={i === sorted.length - 1} onPress={() => go('ready', { reason: r.id, title: 'Five minutes' })} />)}</View></Part>;
}
function BodyNow() {
  const { s, go } = useForm(), styles = useStyles(), parts = useMemo(() => weekParts(s), [s]), [on, setOn] = useState<Muscle | null>(null), { roomy } = useLook(), room = roomFor(s, parts).slice(0, 2), part = parts.find((p) => p.id === on), shown = part ? [part] : room;
  return <Part testID="body-week" title="Your body this week" side={<Pill label="Open" testID="body-open" spoken="Open your body this week" onPress={() => go('week-body', on ? { part: on } : {})} />}>
    <View style={styles.bodies}><BodyPair parts={parts} chosen={on} onPick={(m) => setOn(m === on ? null : m)} /></View>
    <Txt tone="soft" style={roomy ? undefined : styles.middle}>{part ? `${partName(part.id)}: ${sayCount(part)} this week` : room.length && !s.live ? 'Stronger color means more sets done. These have room:' : 'Stronger color means more sets done. Tap a part to see it.'}</Txt>
    {s.live ? null : <View>{shown.map((p, i) => { const m = quickFor(s, p.id)[0]; return m ? <MoveLine key={p.id} id={m.id} testID={`quick-${m.id}`} sub={part ? movementById[m.id].everyday : `${partName(p.id)}, ${sayCount(p)}`} last={i === shown.length - 1} onPress={() => go('ready', { part: p.id, move: m.id, title: 'Two sets' })} /> : null; })}</View>}
  </Part>;
}

const useStyles = makeStyles(({ c, short, narrow }) => ({
  page: { flex: 1, backgroundColor: c.page }, top: { paddingHorizontal: gutter, gap: space.s8, paddingBottom: (short ? at.overShort : at.over) + space.s20 }, bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -space.s12 }, brand: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12 },
  sheet: { borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over, paddingBottom: at.over + space.s8 }, sheetFirst: {}, moves: { paddingHorizontal: gutter }, easy: { paddingBottom: space.s8 }, more: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.buttonSmall },
  none: { paddingHorizontal: gutter, paddingTop: space.s32, gap: space.s16, paddingBottom: at.over + space.s32 }, start: { alignItems: 'flex-start', alignSelf: 'flex-start' },
  ground: { borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over, paddingBottom: at.over + space.s8, backgroundColor: c.panel, paddingHorizontal: gutter, paddingTop: space.s32, gap: space.s40 },
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.page }, fact: { paddingTop: space.s8, paddingRight: short || narrow ? 0 : space.s20 }, bodies: { marginHorizontal: -gutter + space.s8 }, middle: { textAlign: 'center' as const },
}));
