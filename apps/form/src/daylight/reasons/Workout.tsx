// The workout, in chapters. Each reason has its own tone and a short word as it begins. The name, the numbers and Log stay where they are
// from the first set to the last; the person, the cues and the rest change above them.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { shortDate } from '../../whole/core/dates';
import { cuesFor, lastTime, nameOf, perSide, plural, resume, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Live, PlannedMove } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { Pill, Sets, Slider, useTone } from './parts';
import { at, gutter, time } from './tokens';
import { adds, chapterAt, keep, keptBy, liveChapters, Name, type Chapter } from './why';

export function Workout() {
  const t = useTraining(), { s, set, go, home, coach } = useForm(), styles = useStyles(), spot = useSpot(), { live } = t, chapters = live ? liveChapters(s, live) : [], now = live ? chapterAt(s, live, Math.min(live.at, live.moves.length - 1)) : undefined, tone = useTone(now?.reason), heard = keptBy(s).heard;
  // Back from a pause, the clock goes on by itself.
  useEffect(() => { if (t.paused && !t.held && spot.showing) set((f) => resume(f, Date.now())); }, [t.paused, t.held, spot.showing, set]);
  if (!live || !now) return <View style={[styles.page, styles.none, { backgroundColor: tone, paddingTop: spot.top }]}><Txt role="sectionTitle">No workout is open</Txt><Button label="Go home" onPress={() => home('today')} /></View>;
  const fresh = !t.done && live.at === now.from && live.set === 0 && !heard.includes(now.key), before = chapters[chapters.indexOf(now as (typeof chapters)[number]) - 1];
  return <View testID="workout" style={[styles.page, { backgroundColor: tone, paddingTop: spot.top }]}>
    <View style={styles.bar}>
      <Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { t.pause(); go('pause'); }} style={styles.clock}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong" digits>{t.elapsed}</Txt></Tap>
      <View style={styles.barEnd}><Tap testID="change" label="Change this workout" onPress={() => go('change')} style={styles.change}><Txt role="bodyStrong">Change</Txt></Tap><IconButton bare icon="message-circle" label="Coach. Talk or type" testID="coach-button" onPress={() => coach(true)} /></View>
    </View>
    <Trail live={live} chapters={chapters} now={now} />
    {t.done ? <View style={styles.all}><Txt role="display">That’s every set.</Txt><View style={styles.allDone}>{chapters.map((c) => <View key={c.key} style={styles.wordDone}><Icon name="check" tone="action" /><Txt role="button" style={styles.grow}>{`For ${c.reason ? c.reason.about : 'all the rest of you'}: ${plural(c.moves.reduce((n, m) => n + (live.done[m.key]?.length ?? 0), 0), 'set')}`}</Txt></View>)}</View></View>
      : t.resting ? <Rest key={`rest-${live.at}-${live.set}`} t={t} live={live} />
      : <Stage key={t.move!.key} m={t.move!} chapter={now} held={t.held || t.paused || fresh} />}
    <Panel t={t} chapter={now} bottom={spot.bottom} />
    {fresh ? <Word key={now.key} c={now} before={before} held={t.held || t.paused} onDone={() => set((f) => keep(f, { heard: [...keptBy(f).heard, now.key] }))} /> : null}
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

/* ---------------- a chapter begins ---------------- */

/** A short word in the chapter's tone. It goes by itself, and a tap sends it away at once. */
function Word({ c, before, held, onDone }: { c: Chapter; before?: Chapter; held: boolean; onDone: () => void }) {
  const styles = useStyles(), { calm, short, roomy } = useLook(), tone = useTone(c.reason, true), spot = useSpot(), [t] = useState(() => new Animated.Value(0)), done = useRef(onDone), going = useRef(false); done.current = onDone;
  const away = useCallback(() => { if (going.current) return; going.current = true; Animated.timing(t, { toValue: 2, duration: calm ? motion.quick : motion.settle, easing: Easing.in(Easing.cubic), useNativeDriver: false }).start(() => done.current()); }, [calm, t]);
  useEffect(() => { const run = Animated.timing(t, { toValue: 1, duration: calm ? 1 : time.wordIn, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => { if (!going.current) run.stop(); }; }, [calm, t]);
  useEffect(() => { if (held) return undefined; const timer = setTimeout(away, time.word); return () => clearTimeout(timer); }, [away, held]);
  const names = c.moves.map((m) => nameOf(m.id)), rise = (from: number) => ({ transform: [{ translateY: t.interpolate({ inputRange: [0, 1, 2], outputRange: [calm ? 0 : from, 0, 0] }) }] });
  return <Animated.View style={[styles.word, { backgroundColor: tone, opacity: calm ? t.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1, 0] }) : 1, transform: [{ translateY: calm ? 0 : t.interpolate({ inputRange: [0, 1, 2], outputRange: [before ? '100%' : '0%', '0%', '-100%'] }) }] }]}>
    <Pressable testID="chapter" accessibilityRole="button" accessibilityLabel={`${c.reason ? `For ${c.reason.about}` : 'For all the rest of you'}. ${plural(names.length, 'movement')}. Tap to go on`} onPress={away} style={[styles.wordIn, { paddingTop: spot.top + space.s24, paddingBottom: spot.bottom + space.s24 }]}>
      {before ? <View style={styles.wordDone}><Icon name="check" tone="action" /><Txt role="bodyStrong">{`${before.reason ? Name(before.reason) : 'That part'}: done`}</Txt></View> : <View />}
      <View style={styles.wordMid}>{short || roomy ? null : <Animated.View style={[styles.wordPics, rise(space.s24)]}>{c.moves.slice(0, 3).map((m) => <Pic key={m.key} id={m.id} box={c.moves.length > 2 ? at.wordPicMany : c.moves.length > 1 ? at.wordPic : at.wordPicOne} plain />)}</Animated.View>}<Animated.View style={rise(space.s40)}><Txt role="display" accessibilityRole="header">{`For ${c.reason ? c.reason.about : 'all the rest of you'}.`}</Txt></Animated.View>
        <Animated.View style={rise(space.s64)}><Txt role="sectionTitle" tone="soft">{`${['One', 'Two', 'Three', 'Four', 'Five', 'Six'][names.length - 1] ?? names.length} ${names.length === 1 ? 'movement' : 'movements'}.`}</Txt></Animated.View>
        <Animated.View style={[styles.wordList, rise(space.s64 + space.s24)]}>{c.moves.map((m) => <Txt key={m.key} role="button">{nameOf(m.id)}</Txt>)}</Animated.View></View>
      <Txt role="meta" tone="soft">Tap to go on</Txt>
    </Pressable>
  </Animated.View>;
}

/* ---------------- above the numbers ---------------- */

/** The person large, then the cues with the person small in the top left corner. Either one brings the other back. */
function Stage({ m, chapter, held }: { m: PlannedMove; chapter: Chapter; held: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { calm, short, roomy } = useLook(), turns = useTurns(m.id, m.key, held), big = turns.person, [room, setRoom] = useState<{ w: number; h: number } | null>(null), [t] = useState(() => new Animated.Value(big ? 0 : 1)), mini = short ? at.miniShort : at.mini;
  useEffect(() => { const run = Animated.timing(t, { toValue: big ? 0 : 1, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [big, calm, t]);
  const cues = cuesFor(s, m.id).filter((x) => !x.hidden), side = room ? Math.min(room.w, room.h) : 0, to = (x: number) => t.interpolate({ inputRange: [0, 1], outputRange: [0, x] }), why = chapter.reason ? adds(chapter.reason, m.id) : null, name = nameOf(m.id);
  const size2 = (e: LayoutChangeEvent) => { const { width: w, height: h } = e.nativeEvent.layout; setRoom((was) => (was?.w === w && was.h === h ? was : { w, h })); };
  const edit = <Tap testID="edit-cues" label={`Change the cues for ${name}`} onPress={() => go('cues', { id: m.id })} style={styles.edit}><Icon name="pencil" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" tone="action">Edit cues</Txt></Tap>;
  return <View style={[styles.middle, { minHeight: mini }]} testID={big ? 'stage-person' : 'stage-cues'} onLayout={size2}>
    <Animated.View pointerEvents={big ? 'none' : 'auto'} aria-hidden={big} accessibilityElementsHidden={big} importantForAccessibility={big ? 'no-hide-descendants' : 'auto'} style={[StyleSheet.absoluteFill, { opacity: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }]}>
      <View style={[styles.miniGround, { width: mini, height: mini }]} />
      <ScrollView testID="cue-list" contentContainerStyle={styles.cues}>
        {short ? null : <View style={[styles.cueTop, { minHeight: mini, paddingLeft: mini + space.s16 }]}>{why ? <Txt>{why}</Txt> : null}{edit}</View>}
        <Pressable accessibilityRole="button" accessibilityLabel={`${cues.map((x) => x.text).join(' ')} Show the person large`} onPress={turns.showPerson} style={[styles.cueWords, short && { minHeight: mini, paddingLeft: mini + space.s16 }]}>{cues.length ? cues.map((x) => <Txt key={x.text} role={short ? 'button' : 'sectionTitle'}>{x.text}</Txt>) : <Txt>You’ve hidden every cue for this one.</Txt>}</Pressable>
        {short ? <>{why ? <Txt>{why}</Txt> : null}{edit}</> : null}
        <LastLog id={m.id} />
      </ScrollView>
    </Animated.View>
    {room ? <Animated.View pointerEvents="box-none" style={[styles.person, { left: (room.w - side) / 2, top: (room.h - side) / 2, width: side, height: side }, calm ? { opacity: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }) } : null,
      { transform: [{ translateX: to(gutter + mini / 2 - room.w / 2) }, { translateY: to(mini / 2 - room.h / 2) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, side ? mini / side : 1] }) }] }]}>
      <Pressable testID="person" accessibilityRole="button" accessibilityLabel={big ? `${name}. Show the cues` : `Show ${name} large`} onPress={big ? turns.showCues : turns.showPerson} style={StyleSheet.absoluteFill}><View pointerEvents="none" style={StyleSheet.absoluteFill}><Person id={m.id} playing={!held} /></View></Pressable></Animated.View> : null}
    {big && !roomy ? <View pointerEvents="box-none" style={styles.peek}><Pill ground label={short ? 'Cues' : 'See the cues'} spoken="See the cues" testID="peek" onPress={turns.showCues} /></View> : null}
  </View>;
}
/** The movement last time, as it was logged. */
function LastLog({ id }: { id: string }) {
  const { s } = useForm(), last = lastTime(s, id), styles = useStyles();
  return <View style={styles.lastLog}><Txt role="bodyStrong">{last ? `${nameOf(id)}, ${shortDate(last.date)}` : `Your first ${nameOf(id).toLowerCase()}`}</Txt>{last ? <Sets id={id} sets={last.sets} /> : <Txt tone="soft">Nothing to compare with yet. Start easy.</Txt>}</View>;
}

/** The time left, and the same movement as it is used in a day. */
function Rest({ t, live }: { t: Training; live: Live }) {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), m = t.move!, fresh = live.set === 0, prev = fresh ? live.moves[live.at - 1] : m, just = prev ? live.done[prev.key]?.at(-1) : undefined, units = s.profile.units;
  return <Arrive rise={0} style={styles.middle}><ScrollView testID="rest" contentContainerStyle={styles.rest}>
    <View style={styles.restTop}><View style={styles.grow}>{short && roomy ? null : <Txt role="bodyStrong" tone="soft">Rest</Txt>}<Txt role={short ? roomy ? 'sectionTitle' : 'display' : 'stat'} numberOfLines={1} maxFontSizeMultiplier={1.3} digits testID="rest-clock" accessibilityLabel={`${Math.ceil(t.rest.left / 1000)} seconds left`}>{t.rest.words}</Txt></View><Pill ground testID="more-rest" label={short && roomy ? '+30' : '30 more'} spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></View>
    <View style={styles.restTrack}><View style={[styles.restFill, { width: `${t.rest.share * 100}%` }]} /></View>
    {short ? null : <View style={styles.everyday}>{roomy ? null : <Pic id={m.id} box={at.mini} plain />}<View style={styles.grow}><Txt role="meta" tone="soft">{fresh ? `Next, ${nameOf(m.id).toLowerCase()}` : 'In your day'}</Txt><Txt role={roomy ? 'bodyStrong' : 'sectionTitle'}>{movementById[m.id]?.everyday}</Txt></View></View>}
    {just && prev ? <Tap testID="fix-set" label={`Logged ${saySet(just, prev.id, units)}. Change it`} onPress={() => go('change', { part: 'sets', title: 'Logged so far' })} style={styles.just}><Icon name="check" tone="action" /><Txt style={styles.grow}>{`${roomy ? '' : `${nameOf(prev.id)}: `}${saySet(just, prev.id, units)}`}</Txt><Txt role="bodyStrong" tone="action">Fix</Txt></Tap> : null}
  </ScrollView></Arrive>;
}

/* ---------------- the numbers ---------------- */

/** Never moves. The same height for a weight, for body weight and for a hold. */
function Panel({ t, chapter, bottom }: { t: Training; chapter: Chapter; bottom: number }) {
  const { s } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { live, move: m, draft } = t, units = s.profile.units, [timed, setTimed] = useState<string | null>(null); if (!live) return null;
  if (!m) return <View style={[styles.panel, { paddingBottom: bottom }]}><Txt role="sectionTitle">{live.name}</Txt><Button label="Finish" testID="finish" onPress={t.finish} /></View>;
  const last = lastTime(s, m.id), was = last?.sets[Math.min(live.set, last.sets.length - 1)], each = sayLoad({ load: 10 }, m.id, units).includes('each'), lastOne = t.setsLeft === 1, id = `${m.key}-${live.set}`;
  return <View testID="panel" style={[styles.panel, { paddingBottom: bottom }]}>
    <View style={styles.name}><Txt role="sectionTitle" accessibilityRole="header" numberOfLines={roomy ? 2 : 1}>{nameOf(m.id)}</Txt><Txt role={short ? 'meta' : 'body'} tone="soft" digits numberOfLines={1}>{`Set ${live.set + 1} of ${m.sets.length}${perSide(m.id) ? ', each side' : ''}${chapter.reason && !roomy ? `, for ${chapter.reason.about}` : ''}`}</Txt></View>
    {t.timed ? <Slider testID="secs" label="Seconds" unit="sec" value={t.hold.on ? t.hold.left : draft.secs ?? 0} step={5} least={5} most={300} locked={t.hold.on} onChange={(secs) => t.change({ secs })} /> : <Slider testID="reps" label="Reps" unit="reps" value={draft.reps ?? 0} step={1} least={1} most={60} onChange={(reps) => t.change({ reps })} />}
    {t.loaded ? <Slider testID="load" label={each ? 'Weight in each hand' : 'Weight'} unit={each ? `${units} each` : units} value={draft.load} empty="Weight" step={5} least={5} most={300} onChange={(load) => t.change({ load })} /> : <View style={styles.noLoad}><Txt tone="soft">{movementById[m.id]?.gear.includes('chair') ? 'Your own weight, and a chair' : 'Your own weight'}</Txt></View>}
    {roomy ? null : <Txt role="meta" tone="soft" digits numberOfLines={1} style={at.lastLine}>{was && last ? `Last time, ${shortDate(last.date)}, set ${Math.min(live.set, last.sets.length - 1) + 1}: ${saySet(was, m.id, units)}` : 'Your first time. Start easy.'}</Txt>}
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
  middle: { flex: 1 }, miniGround: { position: 'absolute', left: gutter, top: 0, borderRadius: size.card, backgroundColor: c.panel }, cues: { paddingHorizontal: gutter, paddingBottom: space.s20, gap: space.s16 }, cueTop: { justifyContent: 'center', gap: space.s4 }, edit: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, cueWords: { gap: short ? space.s8 : space.s16 },
  person: { position: 'absolute' }, peek: { position: 'absolute', left: gutter, top: 0 }, lastLog: { gap: space.s4, paddingTop: space.s12 },
  rest: { flexGrow: 1, justifyContent: roomy || short ? 'flex-start' : 'center', paddingHorizontal: gutter, gap: short ? space.s8 : space.s20, paddingBottom: space.s16 }, restTop: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s12 }, restTrack: { ...at.rest, backgroundColor: c.stageDeep, overflow: 'hidden' }, restFill: { height: '100%', backgroundColor: c.action }, everyday: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, just: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  panel: { backgroundColor: c.panel, borderTopLeftRadius: at.panelRound, borderTopRightRadius: at.panelRound, paddingHorizontal: gutter, paddingTop: short ? space.s12 : space.s20, gap: short ? space.s8 : space.s12 }, name: at.panelTitle, noLoad: { minHeight: short ? at.stripShort.height : at.strip.height, borderRadius: at.strip.borderRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  word: StyleSheet.absoluteFill, wordIn: { flex: 1, paddingHorizontal: gutter, justifyContent: 'space-between' }, wordDone: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, wordMid: { gap: space.s8 }, wordList: { paddingTop: space.s24, gap: space.s8 }, wordPics: { flexDirection: 'row', marginLeft: -space.s16, paddingBottom: space.s16 }, allDone: { paddingTop: space.s16, gap: space.s12 },
}));
