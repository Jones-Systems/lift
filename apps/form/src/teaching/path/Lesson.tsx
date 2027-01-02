// A lesson is one person who carries on. Swipe or tap and the same body goes into the next step: the camera turns, goes closer, and the
// mark moves from the part you know to the part that is new. Then it is your turn, what you noticed, and how it fits together.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, ScrollView, useWindowDimensions, View } from 'react-native';
import { Curve, Ground } from '../../daylight/open/Mat';
import { k as open } from '../../daylight/open/tokens';
import { longDay, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { StopLine } from '../base/parts';
import { isDone, nextLesson, sayOften, useLessons } from '../core/keep';
import { lessonOf } from '../core/lessons';
import { Actor, keyOf, useActor, type Beat } from './Actor';
import { answerBeat, dayOf, easierBeat, fitsTogether, nameFor, noteBefore, sayNote, sayWhen, start, stopsOf, type Stop } from './course';
import { Time } from './Time';
import { k, sizes } from './tokens';

type Said = { answer?: string; onRight?: string; onLeft?: string };
export function LessonPage({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), { go, back } = useForm(), { kept, finish, leaveAt, keep, close } = useLessons(), { width: w, calm, roomy, short, narrow } = useLook(), spot = useSpot(), { height } = useWindowDimensions(), styles = useStyles();
  const [opened] = useState(() => kept), again = !!p.again && isDone(opened, l.id), check = p.from === 'check', stops = useMemo(() => stopsOf(l, opened, { again, check }), [again, check, l, opened]);
  const resumes = !again && opened.at?.id === l.id ? Math.min(opened.at.step, stops.findIndex((x) => x.kind === 'try')) : 0;
  const [i, setI] = useState(resumes), [move, setMove] = useState<{ from: number; to: number } | null>(null), [easy, setEasy] = useState(check && l.id === 'squat'), [told, setTold] = useState<Record<string, boolean>>({}), [said, setSaid] = useState<Said>({}), [hurt, setHurt] = useState(false), [playing, setPlaying] = useState(true);
  const named = useMemo(() => (['right', 'left'] as const).filter((side) => said[side === 'right' ? 'onRight' : 'onLeft'] || said.answer === side || said.answer === 'same'), [said]);
  const beatOf = (stop: Stop): Beat => (stop.kind === 'try' && easy ? easierBeat(l) : stop.kind === 'noticed' ? answerBeat(l, named) ?? (easy ? { ...easierBeat(l), still: true } : stop.beat) : stop.beat);
  const stop = stops[i], a = useActor(beatOf(stop), playing && spot.showing), shown = move ? (a.now.t < 0.5 ? move.from : move.to) : i, on = stops[shown], words = useRef<ScrollView>(null);

  /* ---------------- going on and going back ---------------- */
  const now = useRef({ i, move }); now.current = { i, move };
  const landed = (to: number) => (there: boolean) => { setMove(null); if (there) setI(to); };
  const goTo = (to: number) => { a.land(); const from = now.current.move ? now.current.move.to : now.current.i; if (to === from || !stops[to]) return; setMove({ from, to }); a.go(beatOf(stops[to]), landed(to)); };
  // A change on the spot, such as the easier way or the side someone names, happens on the same body.
  const want = beatOf(stop), key = keyOf(want); useEffect(() => { if (!now.current.move && keyOf(a.now.beat) !== key) a.go(want); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { words.current?.scrollTo?.({ y: 0, animated: false }); }, [shown]);
  const led = useRef<{ to: number; beat: Beat } | null>(null), free = (kind: Stop['kind']) => !['try', 'noticed', 'end'].includes(kind), latest = useRef({ stops, beatOf, a, w, landed, free, calm }); latest.current = { stops, beatOf, a, w, landed, free, calm };
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => { const { stops: list, free: may } = latest.current, { i: at, move: busy } = now.current; return !busy && may(list[at].kind) && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3 && !!list[at + (g.dx < 0 ? 1 : -1)]; },
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => {
      const { stops: list, beatOf: beat, a: act, w: wide, calm: still } = latest.current, { i: at } = now.current, to = at + (g.dx < 0 ? 1 : -1); if (still || !list[to]) return;
      if (led.current?.to !== to) { led.current = { to, beat: beat(list[to]) }; setMove({ from: at, to }); } act.lead(led.current.beat, Math.abs(g.dx) / (wide * k.swipe));
    },
    onPanResponderRelease: (_, g) => {
      const { stops: list, a: act, w: wide, landed: then, calm: still } = latest.current, { i: at } = now.current; if (still) { const to = at + (g.dx < 0 ? 1 : -1); if (list[to]) setI(to); return; } const going = led.current; led.current = null; if (!going) return;
      const sure = (Math.abs(g.dx) > wide * k.enough || Math.abs(g.vx) > k.flick) && Math.sign(-g.dx) === Math.sign(going.to - at); act.letGo(sure, then(going.to));
    },
    onPanResponderTerminate: () => { const { a: act, landed: then } = latest.current, going = led.current; led.current = null; if (going) act.letGo(false, then(going.to)); },
  })).current;

  /* ---------------- the person's room ---------------- */
  const box = { w, h: Math.round(w * k.tall) }, least = Math.round(height * (short ? k.leastShort : k.least)), most = Math.round(height * (on.kind !== 'try' ? k.most : roomy ? k.mostRoomy : short ? k.mostShort : k.most)), [tall, setTall] = useState(least), head = short ? k.topShort : k.top, room = height - tall - head, scale = Math.min(k.grow, room / box.h), rest = head + (room - box.h * scale) / 2 + box.h * scale / 2 - box.h / 2;
  const [fit] = useState(() => new Animated.Value(scale)), [down] = useState(() => new Animated.Value(rest)), placed = useRef(false);
  useEffect(() => { if (!placed.current || calm) { placed.current = true; fit.setValue(scale); down.setValue(rest); return undefined; } const to = (v: Animated.Value, toValue: number) => Animated.timing(v, { toValue, duration: k.glide, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), run = Animated.parallel([to(fit, scale), to(down, rest)]); run.start(); return () => run.stop(); }, [calm, down, fit, rest, scale]);

  const [read, setRoom] = useState<{ all: number; view: number; at: string }>({ all: 0, view: 0, at: '' });
  /* ---------------- leaving, trying, finishing ---------------- */
  const leave = () => { if (hurt) keep({ at: null, putOff: TODAY }); else if (!again && !isDone(kept, l.id) && stop.kind !== 'end') leaveAt(l.id, Math.min(i, stops.findIndex((x) => x.kind === 'try'))); close(); };
  const ends = stops.length - 1, ready = l.noticed.sides ? !!said.onRight && !!said.onLeft : !!said.answer, done = (answer?: string) => { finish(l.id, answer ? { answer } : said); if (answer) setSaid({ answer }); goTo(ends); };
  const asks = on.look && !told[on.id], then = noteBefore(opened, l.id), next = nextLesson(kept), follow = next && next.kind === 'new' && next.lesson.id !== l.id ? next.lesson : null, finished = stop.kind === 'end' && !move;
  // On a small screen or with large words, the rest of the page comes before the try, so when to stop is always read first.
  const packed = short || roomy, unread = on.kind === 'try' && !hurt && read.all > read.view + space.s12 && read.at !== key;
  const main = on.kind === 'try' ? (hurt ? <Button testID="leave-it" label="Leave it for today" onPress={leave} style={styles.grow} /> : <Button testID="next" label={unread ? 'Read on' : 'I tried it'} onPress={() => (unread ? words.current?.scrollToEnd({ animated: !calm }) : goTo(i + 1))} style={styles.grow} />)
    : on.kind === 'noticed' ? <Button testID="finish" label="Finish" disabled={!ready} onPress={() => done()} style={styles.grow} />
      : on.kind === 'end' ? <Button testID="lesson-done" label="Done" onPress={close} style={styles.grow} />
        : <Button testID="next" label={asks ? 'Show me' : on.next ?? 'Next'} onPress={() => (asks ? setTold((t) => ({ ...t, [on.id]: true })) : goTo((move?.to ?? i) + 1))} style={styles.grow} />;

  const links = on.kind === 'try' || on.kind === 'noticed' ? <View style={styles.links}>{on.kind === 'try' ? <Button small kind="plain" testID="easier" label={easy ? 'The usual way' : 'An easier way'} onPress={() => setEasy(!easy)} /> : null}<Button small kind="plain" testID="hurt" label="It hurt" onPress={() => { setHurt(true); if (on.kind === 'noticed') goTo(stops.findIndex((x) => x.kind === 'try')); go('lesson-help', { lesson: l.id, hurt: '1' }); }} /><Button small kind="plain" testID="skip" label="Skip this" onPress={() => done('skip')} /></View> : null;
  const onward = finished && follow ? <Button kind="quiet" testID="go-next" label={`Go on to ${nameFor(follow.id)}`} onPress={() => { back(); go('lesson', { lesson: follow.id }); }} /> : null;

  const t = a.now.t, part = !move ? 1 : t < 0.5 ? Math.max(0, 1 - t * 2.4) : Math.min(1, (t - 0.5) * 2.4), way = move ? Math.sign(move.to - move.from) : 1, slip = !move || calm ? 0 : t < 0.5 ? -t * k.slip * way : (1 - t) * k.slip * way;
  const long = on.words.length > k.long || (narrow && on.words.length > 70), role = long ? 'bodyStrong' as const : 'sectionTitle' as const;
  return <View testID="lesson" style={styles.page}>
    <Ground w={w} h={height} disc={{ x: w / 2, y: head + room * 0.5, r: Math.min(w * open.discWide, room * open.disc) }} />
    <View style={styles.fill} {...swipe.panHandlers}><Animated.View pointerEvents={free(on.kind) ? 'none' : 'auto'} style={[styles.person, { transform: [{ translateY: down }, { scale: fit }] }]}><Actor a={a} w={box.w} h={box.h} turns={!free(on.kind)} drawn={scale} label={`${start(nameFor(l.id))}, shown by a person`} /></Animated.View></View>
    <View pointerEvents="box-none" style={[styles.top, { top: spot.top - space.s4 }]}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${shown + 1} of ${stops.length}`} style={styles.bits}>{stops.map((x, n) => <View key={x.id} style={[styles.bit, n <= shown && styles.bitOn]} />)}</View>
      <View style={styles.glass}><IconButton icon="x" label={finished ? 'Close' : 'Leave. Your place is kept'} testID="lesson-close" bare onPress={finished ? close : leave} /></View>
    </View>
    {calm || finished ? null : <View pointerEvents="box-none" style={[styles.hold, { bottom: tall + space.s12 }]}><View style={styles.glass}><IconButton bare icon={playing ? 'pause' : 'play'} label={playing ? 'Hold the person still' : 'Let the person move'} testID="hold" onPress={() => setPlaying(!playing)} /></View></View>}
    <View testID="lesson-words" onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); setTall((was) => (Math.abs(was - h) < 2 ? was : h)); }} style={[styles.panel, { minHeight: least, maxHeight: most }]} {...(free(on.kind) ? swipe.panHandlers : null)}>
      <View style={styles.edge}><Curve /></View>
      <ScrollView ref={words} testID="lesson-scroll" showsVerticalScrollIndicator={false} style={styles.scroll} scrollEventThrottle={32} onLayout={(e) => { const view = Math.round(e.nativeEvent.layout.height); setRoom((was) => ({ ...was, view })); }} onContentSizeChange={(_, all) => setRoom((was) => ({ ...was, all: Math.round(all) }))} onScroll={(e) => { const { contentOffset: at, contentSize: all, layoutMeasurement: view } = e.nativeEvent; if (at.y + view.height >= all.height - space.s16 && read.at !== key) setRoom((was) => ({ ...was, at: key })); }} contentContainerStyle={styles.scrolled}>
        <View key={on.id} accessibilityLiveRegion="polite" style={[styles.words, { opacity: part, transform: [{ translateX: slip }] }]}>
          {on.kind === 'try' ? <><Txt role="sectionTitle" accessibilityRole="header">{easy ? 'The easier way' : again ? 'Try it again' : 'Now you'}</Txt><Txt>{easy ? l.easier : l.doThis}</Txt>{hurt ? <Txt role="bodyStrong">Leave it there for today. Nothing was marked as done.</Txt> : null}<StopLine lesson={l} /><Txt><Txt role="bodyStrong">Notice: </Txt>{l.notice}</Txt></>
            : on.kind === 'noticed' ? <><Txt role="sectionTitle" accessibilityRole="header">{l.noticed.ask}</Txt>{l.noticed.sides ? (['onRight', 'onLeft'] as const).map((side) => <View key={side} style={styles.side}><Txt role="bodyStrong" style={roomy ? undefined : styles.sideName}>{side === 'onRight' ? 'Right' : 'Left'}</Txt><Picks list={l.noticed.answers} at={said[side]} id={side} label={side === 'onRight' ? 'Right' : 'Left'} onPick={(id) => setSaid((was) => ({ ...was, [side]: id }))} /></View>) : <Picks list={l.noticed.answers} at={said.answer} id="answer" label={l.noticed.ask} onPick={(id) => setSaid({ answer: id })} />}</>
              : on.kind === 'end' ? <End l={l.id} said={said} again={again} /> : on.kind === 'then' ? <><Txt role="meta" tone="soft">{then ? `On ${longDay(then.date)}, ${dayOf(then.date)}, you noticed` : 'From the last time'}</Txt><Txt role="sectionTitle" accessibilityRole="header">{then ? sayNote(l, then) : l.title}</Txt><Txt>{l.remember}</Txt></>
                : <>{on.when !== undefined ? <Time when={on.when} w={w - size.gutter * 2} /> : null}{on.kind === 'point' ? <Txt role="pageTitle" accessibilityRole="header">{on.kicker}</Txt> : on.kicker ? <Txt role="bodyStrong" tone="action">{on.kicker}</Txt> : null}
                  {asks ? <><Txt role="sectionTitle" accessibilityRole="header">{on.look!.ask}</Txt><Picks beside id="look" list={on.look!.answers.map((x) => ({ id: x, label: x }))} label={on.look!.ask} onPick={() => setTold((was) => ({ ...was, [on.id]: true }))} /></> : <Txt role={on.kind === 'point' ? 'body' : role}>{on.words}</Txt>}</>}
          {packed ? links : null}{packed ? onward : null}
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: spot.bottom }]}>
        {packed ? null : links}
        {packed ? null : onward}
        <View style={styles.beside}>{shown > 0 && on.kind !== 'end' ? <Tap testID="back" label="Back a step" onPress={() => goTo((move?.to ?? i) - 1)} style={styles.round}><Icon name="chevron-left" /></Tap> : null}{main}</View>
      </View>
    </View>
  </View>;
}
/** One answer, or one for each side. Both sides and every answer look the same. */
function Picks({ list, at, onPick, label, id, beside }: { list: readonly { id: string; label: string }[]; at?: string; onPick: (id: string) => void; label: string; id: string; beside?: boolean }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.picks, roomy && styles.tall]}>{list.map((x) => <Tap key={x.id} role="radio" testID={`${id}-${x.id.replace(/\W+/g, '-').toLowerCase()}`} chosen={at === x.id} label={x.label} onPress={() => onPick(x.id)} style={[styles.pick, (beside || list.length < 4) && !roomy && styles.grow, at === x.id && styles.picked]}><Txt role="bodyStrong" tone={at === x.id ? 'onAction' : 'ink'} style={styles.middle}>{x.label}</Txt></Tap>)}</View>;
}
/** The line to remember, what they noticed in their own words, how it fits with what they know, and what comes next. */
function End({ l: id, said, again }: { l: ReturnType<typeof lessonOf>['id']; said: Said; again: boolean }) {
  const l = lessonOf(id), { kept } = useLessons(), { go } = useForm(), styles = useStyles(), before = noteBefore(kept, id), mine = sayNote(l, { lesson: id, date: TODAY, ...said }), next = nextLesson(kept), fits = fitsTogether(id), follow = next?.kind === 'new' ? next.lesson : null;
  return <><Txt role="bodyStrong" tone="action">Remember</Txt><Txt role="sectionTitle" accessibilityRole="header">{l.remember}</Txt>
    {mine && said.answer !== 'skip' ? again && before ? <View style={styles.noted}><Txt><Txt role="bodyStrong">{`${dayOf(before.date)}  `}</Txt>{sayNote(l, before)}</Txt><Txt><Txt role="bodyStrong">{'Today  '}</Txt>{mine}</Txt></View> : <Txt><Txt role="bodyStrong">You noticed: </Txt>{mine}</Txt> : said.answer === 'skip' ? <Txt tone="soft">You can try it another day. It’s in Learn.</Txt> : null}
    {again ? null : fits ? <Txt>{fits}</Txt> : null}
    {again ? null : follow ? <View style={styles.then}><Txt><Txt role="bodyStrong">{`Next: ${nameFor(follow.id)}. `}</Txt>{kept.often ? sayWhen(kept) : 'It’s there when you come back.'}</Txt><Tap testID="end-often" label={`How often: ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="bodyStrong" tone="action">{kept.often ? sayOften(kept) : 'Choose how often'}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap></View> : null}</>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1, backgroundColor: c.stage, overflow: 'hidden' }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, person: { position: 'absolute', top: 0, left: 0 }, grow: { flex: 1 }, middle: { textAlign: 'center' as const },
  top: { position: 'absolute', left: size.gutter, right: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s16 }, bits: { flex: 1, flexDirection: 'row', gap: space.s4 }, bit: { flex: 1, ...sizes.bit, backgroundColor: c.panel }, bitOn: { backgroundColor: c.action }, glass: { borderRadius: size.target, backgroundColor: c.panel }, hold: { position: 'absolute', right: space.s12 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.page }, edge: { position: 'absolute', left: 0, right: 0, top: -open.curve + 1, height: open.curve }, scroll: { flexGrow: 1, flexShrink: 1 }, scrolled: { paddingHorizontal: size.gutter, paddingTop: space.s12, paddingBottom: space.s12 }, words: { gap: short ? space.s8 : space.s12 },
  foot: { paddingHorizontal: size.gutter, gap: space.s8, paddingTop: space.s4 }, beside: { flexDirection: 'row', gap: space.s12 }, round: { ...sizes.round, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: roomy ? 'flex-start' : 'space-between', marginHorizontal: -space.s8 },
  side: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: space.s8 }, sideName: sizes.side, picks: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, tall: { flexDirection: 'column', flexWrap: 'nowrap' }, pick: { ...sizes.pick, paddingHorizontal: space.s12, paddingVertical: space.s8, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, picked: { backgroundColor: c.action },
  noted: { gap: space.s4 }, then: { gap: 0 }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.buttonSmall },
}));
