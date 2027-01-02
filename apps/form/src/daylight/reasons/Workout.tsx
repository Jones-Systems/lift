// The workout, in chapters. Each reason has its own tone, and the rest before it says what comes. The name, the numbers and Log stay where they are
// from the first set to the last; the person, the cues and the rest change above them.
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { shortDate } from '../../whole/core/dates';
import { cuesFor, lastTime, nameOf, perSide, plural, resume, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Live, PlannedMove } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { CoachBand, Call, useCoaching, type Coaching } from './Live';
import { Pill, Pills, Sets, Slider, useTone } from './parts';
import { NothingOpen } from './Before';
import { at, gutter } from './tokens';
import { adds, chapterAt, liveChapters, Name, type Chapter } from './why';
import { LoadSlider } from './sliders';

export function Workout() {
  const t = useTraining(), { s, set, go, coach } = useForm(), styles = useStyles(), spot = useSpot(), { live } = t, c = useCoaching(t), { short, roomy } = useLook(), chapters = live ? liveChapters(s, live) : [], now = live ? chapterAt(s, live, Math.min(live.at, live.moves.length - 1)) : undefined, tone = useTone(now?.reason);
  // Back from a pause, the clock goes on by itself.
  useEffect(() => { if (t.paused && !t.held && spot.showing) set((f) => resume(f, Date.now())); }, [t.paused, t.held, spot.showing, set]);
  if (!live || !now) return <NothingOpen testID="workout-none" title={s.profile.onHold ? 'Your workouts are waiting' : 'No workout is open'} words={s.profile.onHold ? 'See someone first, then tell Form what they said. Your plan is kept.' : 'Start one from home. It shows the list before anything begins.'} />;
  const before = t.resting && live.set === 0 && live.at === now.from ? chapters[chapters.indexOf(now as (typeof chapters)[number]) - 1] : undefined;
  return <View testID="workout" style={[styles.page, { backgroundColor: tone, paddingTop: spot.top }]}>
    <View style={styles.bar}>
      <Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { t.pause(); go('pause'); }} style={styles.clock}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.5}>{t.elapsed}</Txt></Tap>
      <View style={styles.barEnd}><Tap testID="change" label="Change this workout" onPress={() => go('change')} style={styles.change}><Txt role="bodyStrong" maxFontSizeMultiplier={1.5}>Change</Txt></Tap>{c.coach.on ? null : <IconButton bare icon="message-circle" label="Coach. Talk or type" testID="coach-button" onPress={() => coach(true)} />}</View>
    </View>
    <Trail live={live} chapters={chapters} now={now} />
    {t.done ? <View style={styles.all}><Txt role="display">That’s every set.</Txt><View style={styles.allDone}>{chapters.map((x) => <View key={x.key} style={styles.wordDone}><Icon name="check" tone="action" /><Txt role="button" style={styles.grow}>{`For ${x.reason ? x.reason.about : 'all the rest of you'}: ${plural(x.moves.reduce((n, m) => n + (live.done[m.key]?.length ?? 0), 0), 'set')}`}</Txt></View>)}</View></View>
      : t.resting ? <Rest key={`rest-${live.at}-${live.set}`} t={t} live={live} chapter={now} before={before} busy={c.coach.on} />
      : <Stage key={t.move!.key} m={t.move!} chapter={now} held={t.held || t.paused} walking={c.walking} busy={c.coach.on} call={c.call} setNo={live.set} c={c} />}
    <CoachBand c={c} t={t} reason={now.reason} />
    <Panel t={t} chapter={now} bottom={spot.bottom} tight={short || (roomy && (c.coach.on || c.walking))} />
  </View>;
}

/** Chapters, the movements inside them, and the sets inside those: three sizes of the same bead. */
function Trail({ live, chapters, now }: { live: Live; chapters: (Chapter & { from: number })[]; now: Chapter }) {
  const styles = useStyles(), chapter = chapters.findIndex((c) => c.key === now.key);
  return <View accessible accessibilityLabel={`Part ${chapter + 1} of ${chapters.length}${now.reason ? `, for ${now.reason.about}` : ''}. Movement ${Math.min(live.at + 1, live.moves.length)} of ${live.moves.length}`} style={styles.trail}>
    {chapters.map((c, n) => { const on = n === chapter; return <View key={c.key} style={[on ? styles.beadNow : styles.bead, { flex: c.moves.reduce((x, m) => x + m.sets.length, 0) + (on ? 2 : 0) }]}>
      {c.moves.map((m, i) => { const done = live.done[m.key]?.length ?? 0, here = c.from + i === live.at; return <View key={m.key} style={[styles.piece, { flex: m.sets.length }]}>{m.sets.map((_, k) => <View key={k} style={[styles.mark, k < done ? styles.markDone : here && k === live.set ? styles.markNow : null]} />)}</View>; })}</View>; })}
  </View>;
}

/* ---------------- above the numbers ---------------- */

/** The person large, then the cues with the person small in the top left corner and the last time beside them. Either one brings the other back. */
function Stage({ m, chapter, held, walking, busy, call, setNo, c }: { c: Coaching; m: PlannedMove; chapter: Chapter; held: boolean; /** Coach goes through it, so the person leads. */ walking: boolean; busy: boolean; call: string | null; setNo: number }) {
  const { s, go } = useForm(), styles = useStyles(), { calm, short, roomy } = useLook(), turns = useTurns(m.id, m.key, held), big = turns.person || walking, tight = short && roomy, [room, setRoom] = useState<{ w: number; h: number } | null>(null), [t] = useState(() => new Animated.Value(big ? 0 : 1)), mini = tight ? 0 : short ? at.miniShort : at.mini;
  useEffect(() => { const run = Animated.timing(t, { toValue: big ? 0 : 1, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [big, calm, t]);
  const cues = cuesFor(s, m.id).filter((x) => !x.hidden), side = room ? Math.min(room.w, room.h) : 0, to = (x: number) => t.interpolate({ inputRange: [0, 1], outputRange: [0, x] }), why = chapter.reason ? adds(chapter.reason, m.id) : null, name = nameOf(m.id), beside = !roomy && !busy;
  const size2 = (e: LayoutChangeEvent) => { const { width: w, height: h } = e.nativeEvent.layout; setRoom((was) => (was?.w === w && was.h === h ? was : { w, h })); };
  const edit = <Tap testID="edit-cues" label={`Change the cues for ${name}`} onPress={() => go('cues', { id: m.id })} style={styles.edit}><Icon name="pencil" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" tone="action">Edit cues</Txt></Tap>;
  const words = <Pressable testID="cue-words" accessibilityRole="button" accessibilityLabel={`${cues.map((x) => x.text).join(' ')} Show the person large`} onPress={turns.showPerson} style={styles.cueWords}>{cues.length ? cues.map((x) => <Txt key={x.text} role={tight || busy ? 'bodyStrong' : short ? 'button' : 'sectionTitle'}>{x.text}</Txt>) : <Txt>You’ve hidden every cue for this one.</Txt>}</Pressable>;
  return <View style={[styles.middle, { minHeight: short ? 0 : mini }]} testID={big ? 'stage-person' : 'stage-cues'} onLayout={size2}>
    <Animated.View pointerEvents={big ? 'none' : 'auto'} aria-hidden={big} accessibilityElementsHidden={big} importantForAccessibility={big ? 'no-hide-descendants' : 'auto'} style={[StyleSheet.absoluteFill, { opacity: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }]}>
      <ScrollView testID="cue-list" contentContainerStyle={styles.cues}>
        {tight ? null : <View style={[styles.miniGround, { width: mini, height: mini }]} />}
        {tight ? words : <View style={{ minHeight: mini, paddingLeft: mini + space.s16, justifyContent: 'center' }}>{beside ? <LastLog small id={m.id} now={setNo} /> : busy ? words : roomy ? edit : null}</View>}
        {tight || (busy && !roomy) ? null : words}
        {why && !busy ? <Txt tone="soft">{why}</Txt> : null}{roomy && !tight ? null : edit}{tight ? <Pills><Pill ground testID="show-person" label="Show me" onPress={turns.showPerson} />{busy || !c.canWalk ? null : <Pill ground testID="walk" label="Talk me through" onPress={c.walk} />}{busy ? null : <Pill ground testID="live-start" label="Live coach" onPress={c.coach.start} />}</Pills> : null}{(roomy || short) && !busy && c.canCount ? <Pills><Pill ground testID="count" label="Count slowly" onPress={c.count} /></Pills> : null}
        {beside ? null : <LastLog id={m.id} now={setNo} />}
      </ScrollView>
    </Animated.View>
    {/* On a small phone a walk-through carries the person beside its words. */}{room && !(tight && !big) && !(walking && short) ? <Animated.View pointerEvents="box-none" style={[styles.person, { left: (room.w - side) / 2, top: (room.h - side) / 2, width: side, height: side }, calm ? { opacity: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) } : null,
      { transform: [{ translateX: to(gutter + mini / 2 - room.w / 2) }, { translateY: to(mini / 2 - room.h / 2) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, side ? mini / side : 1] }) }] }]}>
      <Pressable testID="person" accessibilityRole="button" accessibilityLabel={big ? `${name}. Show the cues` : `Show ${name} large`} onPress={big ? turns.showCues : turns.showPerson} style={StyleSheet.absoluteFill}><View pointerEvents="none" style={StyleSheet.absoluteFill}><Person id={m.id} playing={!held} /></View></Pressable></Animated.View> : null}
    {big && !walking && (!roomy || short) ? <View pointerEvents="box-none" style={styles.peek}><Pill ground label={short ? 'Cues' : 'See the cues'} spoken="See the cues" testID="peek" onPress={turns.showCues} /></View> : null}
    <Call words={call} />
  </View>;
}
/** The movement last time, always as it was logged: its name, the day, then every set. */
function LastLog({ id, small, now }: { id: string; small?: boolean; /** The set someone is on. */ now?: number }) {
  const { s } = useForm(), last = lastTime(s, id), styles = useStyles(), { short } = useLook();
  return <View testID="last-log" style={small ? undefined : styles.lastLog}><Txt role="bodyStrong">{last ? `${nameOf(id)}${small && short ? `, ${shortDate(last.date)}` : ''}` : `Your first ${nameOf(id).toLowerCase()}`}</Txt>{last ? <>{small && short ? null : <Txt role="meta" tone="soft">{`Last time, ${shortDate(last.date)}`}</Txt>}<Sets small={small} id={id} sets={last.sets} now={now} /></> : <Txt tone="soft">Nothing to compare with yet. Start easy.</Txt>}</View>;
}

/** The time left. Then what comes next: the same movement with its last time, or the new one with the person and what it adds. */
function Rest({ t, live, chapter, before, busy }: { t: Training; live: Live; chapter: Chapter; /** The reason that just ended, when another one begins. */ before?: Chapter; busy: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), m = t.move!, fresh = live.set === 0, prev = fresh ? live.moves[live.at - 1] : m, just = prev ? live.done[prev.key]?.at(-1) : undefined, units = s.profile.units, r = chapter.reason, was = useTone(before?.reason), deep = useTone(r, true), why = r ? adds(r, m.id) : null, about = r ? r.about : 'all the rest of you';
  const head = before ? `Now for ${about}` : fresh ? `Next, also for ${about}` : `Set ${live.set + 1} is next`, sets = before ? before.moves.reduce((n, x) => n + (live.done[x.key]?.length ?? 0), 0) : 0;
  return <Arrive rise={0} style={styles.middle}><ScrollView testID="rest" contentContainerStyle={styles.restAll}>
    <View style={[styles.rest, before && { backgroundColor: was, paddingBottom: at.over + space.s12 }]}>
      <View style={styles.restTop}><View style={styles.grow}>{short && !before ? null : <Txt role={short ? 'meta' : 'bodyStrong'} tone="soft">{before ? `${before.reason ? Name(before.reason) : 'That part'}: ${plural(sets, 'set')} done. Rest` : 'Rest'}</Txt>}<Txt role={short ? roomy ? 'sectionTitle' : 'display' : 'stat'} numberOfLines={1} maxFontSizeMultiplier={1.3} digits testID="rest-clock" accessibilityLabel={`${Math.ceil(t.rest.left / 1000)} seconds left`}>{t.rest.words}</Txt></View><Pill ground testID="more-rest" label={short && roomy ? '+30' : '30 more'} spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></View>
      <View style={styles.restTrack}><View style={[styles.restFill, { width: `${t.rest.share * 100}%` }]} /></View>
      {just && prev ? <Tap testID="fix-set" label={`Logged ${saySet(just, prev.id, units)}. Change it`} onPress={() => go('change', { part: 'sets', title: 'Logged so far' })} style={styles.just}><Icon name="check" tone="action" /><Txt style={styles.grow}>{`${roomy || short ? '' : `${nameOf(prev.id)}: `}${saySet(just, prev.id, units)}`}</Txt><Txt role="bodyStrong" tone="action">Fix</Txt></Tap> : null}
    </View>
    <View testID={before ? 'chapter' : undefined} style={[styles.next, { backgroundColor: deep }]}>
      {short && !fresh ? null : <Txt role={short || roomy ? 'bodyStrong' : 'sectionTitle'} accessibilityRole="header">{head}</Txt>}
      <View style={styles.nextRow}>{roomy || (busy && short) ? null : <View style={short ? at.restPersonShort : at.restPerson}><Person id={m.id} /></View>}<View style={styles.grow}>{fresh && why && !busy ? <Txt role="meta" style={styles.nextWhy}>{why}</Txt> : null}<LastLog small id={m.id} now={live.set} /></View></View>
      {before && chapter.moves.length > 1 && !short ? <Txt role="meta" tone="soft">{`Then ${chapter.moves.slice(1).map((x) => nameOf(x.id)).join(', ')}.`}</Txt> : null}
    </View>
  </ScrollView></Arrive>;
}

/* ---------------- the numbers ---------------- */

/** Never moves. The same height for a weight, for body weight and for a hold. */
function Panel({ t, chapter, bottom, tight }: { t: Training; chapter: Chapter; bottom: number; /** Coach needs the room, so the numbers wait on one line. */ tight: boolean }) {
  const { s } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { live, move: m, draft } = t, units = s.profile.units, [timed, setTimed] = useState<string | null>(null), [open, setOpen] = useState<string | null>(null); if (!live) return null;
  if (!m) return <View style={[styles.panel, { paddingBottom: bottom }]}><Txt role="sectionTitle">{live.name}</Txt><Button label="Finish" testID="finish" onPress={t.finish} /></View>;
  const each = sayLoad({ load: 10 }, m.id, units).includes('each'), lastOne = t.setsLeft === 1, id = `${m.key}-${live.set}`, line = tight && open !== id && !t.hold.on;
  return <View testID="panel" style={[styles.panel, { paddingBottom: bottom }]}>
    <View style={styles.name}><Txt role="sectionTitle" accessibilityRole="header" numberOfLines={roomy && !short ? 2 : 1} maxFontSizeMultiplier={short ? 1.4 : undefined}>{nameOf(m.id)}</Txt>{short && roomy ? null : <Txt role={short ? 'meta' : 'body'} tone="soft" digits numberOfLines={1}>{`Set ${live.set + 1} of ${m.sets.length}${perSide(m.id) ? ', each side' : ''}${chapter.reason && !roomy ? `, for ${chapter.reason.about}` : ''}`}</Txt>}</View>
    {line ? <Tap testID="numbers" label={`${saySet(draft, m.id, units)}. Change`} onPress={() => setOpen(id)} style={styles.numbers}><Txt role={roomy ? 'bodyStrong' : 'sectionTitle'} numberOfLines={1} maxFontSizeMultiplier={1.3} digits style={styles.grow}>{saySet(draft, m.id, units)}</Txt><Icon name="pencil" tone="action" box={size.iconSmall} /></Tap> : <>{t.timed ? <Slider testID="secs" label="Seconds" unit="sec" value={t.hold.on ? t.hold.left : draft.secs ?? 0} step={5} least={5} most={300} locked={t.hold.on} onChange={(secs) => t.change({ secs })} /> : <Slider testID="reps" label="Reps" unit="reps" value={draft.reps ?? 0} step={1} least={1} most={60} onChange={(reps) => t.change({ reps })} />}
    {t.loaded ? <LoadSlider testID="load" label={each ? 'Weight in each hand' : 'Weight'} each={each} value={draft.load} onChange={(load) => t.change({ load })} /> : <View style={styles.noLoad}><Txt tone="soft">{movementById[m.id]?.gear.includes('chair') ? 'Your own weight, and a chair' : 'Your own weight'}</Txt></View>}</>}
    {t.resting ? <Button testID="skip-rest" label={`Start set ${live.set + 1}`} onPress={t.rest.skip} />
      : t.hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={t.hold.stop} />
      : t.timed && timed !== id ? <Button testID="hold-start" label={`Start ${draft.secs} seconds`} onPress={() => { setTimed(id); t.hold.start(); }} />
      : <Button testID="log" icon="check" label={lastOne ? 'Log the last set' : `Log set ${live.set + 1}`} spoken={`Log set ${live.set + 1}, ${saySet(draft, m.id, units)}`} onPress={() => t.log()} />}
  </View>;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1 }, none: { paddingHorizontal: gutter, gap: space.s16, justifyContent: 'center' }, grow: { flex: 1, minWidth: 0 }, all: { flex: 1, justifyContent: 'center', paddingHorizontal: gutter },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gutter - space.s12 }, barEnd: { flexDirection: 'row', alignItems: 'center' }, clock: { minHeight: size.target, paddingHorizontal: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, pause: { flexDirection: 'row', ...at.pauseGap }, pauseBar: { ...at.pauseBar, backgroundColor: c.ink }, change: { minHeight: size.target, paddingHorizontal: space.s12, justifyContent: 'center' },
  trail: { ...at.trail, flexDirection: 'row', alignItems: 'center', marginHorizontal: gutter, marginBottom: short ? space.s8 : space.s12 }, bead: { ...at.bead, flexDirection: 'row', overflow: 'hidden' }, beadNow: { ...at.beadNow, flexDirection: 'row', overflow: 'hidden' }, piece: { ...at.piece, flexDirection: 'row', alignSelf: 'stretch' }, mark: { ...at.mark, flex: 1, backgroundColor: c.stageDeep }, markDone: { backgroundColor: c.action }, markNow: { backgroundColor: c.soft },
  middle: { flex: 1 }, miniGround: { position: 'absolute', left: gutter, top: 0, borderRadius: size.card, backgroundColor: c.panel }, cues: { paddingHorizontal: gutter, paddingBottom: space.s20, gap: space.s16 }, edit: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, cueWords: { gap: short ? space.s8 : space.s16 },
  person: { position: 'absolute' }, peek: { position: 'absolute', left: gutter, top: 0 }, lastLog: { gap: space.s4, paddingTop: space.s12 },
  restAll: { flexGrow: 1 }, rest: { paddingHorizontal: gutter, gap: short ? space.s8 : space.s12, paddingBottom: space.s12 }, next: { flexGrow: 1, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over + space.s32, paddingHorizontal: gutter, paddingTop: short ? space.s16 : space.s24, paddingBottom: at.over, gap: space.s8 }, nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.s16 }, nextWhy: { paddingBottom: space.s8 }, numbers: { ...at.numbers, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.quiet, borderRadius: at.strip.borderRadius, paddingHorizontal: space.s20 }, restTop: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s12 }, restTrack: { ...at.rest, backgroundColor: c.stageDeep, overflow: 'hidden' }, restFill: { height: '100%', backgroundColor: c.action }, just: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  panel: { backgroundColor: c.panel, borderTopLeftRadius: at.panelRound, borderTopRightRadius: at.panelRound, paddingHorizontal: gutter, paddingTop: short ? space.s12 : space.s20, gap: short ? space.s8 : space.s12 }, name: at.panelTitle, noLoad: { minHeight: short ? at.stripShort.height : at.strip.height, borderRadius: at.strip.borderRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  wordDone: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, allDone: { paddingTop: space.s16, gap: space.s12 },
}));
