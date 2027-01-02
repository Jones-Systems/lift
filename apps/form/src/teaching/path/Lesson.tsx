// A lesson is one person who carries on. Swipe or tap and the same body goes into the next step: the camera turns, goes closer, and the
// mark moves from the part you know to the part that is new. Then it is your turn, what you noticed, and how it fits together.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, useWindowDimensions, View } from 'react-native';
import { Curve } from '../../daylight/open/Mat';
import { k as open } from '../../daylight/open/tokens';
import { wash } from '../../daylight/shared/tokens';
import { ease, mix } from '../../movements/figure/poses';
import { longDay, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { MuscleKey, StopLine } from '../base/parts';
import { isDone, nextLesson, sayOften, useLessons } from '../core/keep';
import { lessonOf } from '../core/lessons';
import { Actor, keyOf, useActor, type Beat } from './Actor';
import { dayOf, easierBeat, fitsTogether, nameFor, noteBefore, sayNote, sayWhen, start, stopsOf, type Stop } from './course';
import { between, boxOf, paperOf, roomyFloorOf, placeOf, placeTwo, wordsOf, type Place, type Room } from './places';
import { Time } from './Time';
import { k, sizes } from './tokens';

type Said = { answer?: string; onRight?: string; onLeft?: string };
export function LessonPage({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), { go, back } = useForm(), { kept, finish, leaveAt, keep, close } = useLessons(), { c, palette, width: w, calm, roomy, short, narrow } = useLook(), spot = useSpot(), { height } = useWindowDimensions(), styles = useStyles();
  const [opened] = useState(() => kept), again = !!p.again && isDone(opened, l.id), check = p.from === 'check', stops = useMemo(() => stopsOf(l, opened, { again, check }), [again, check, l, opened]);
  const care = stops.findIndex((x) => x.kind === 'care'), resumes = !again && opened.at?.id === l.id ? Math.min(opened.at.step, care < 0 ? stops.findIndex((x) => x.kind === 'try') : care) : 0;
  const [i, setI] = useState(resumes), [move, setMove] = useState<{ from: number; to: number } | null>(null), [easy, setEasy] = useState(check && l.id === 'squat'), [told, setTold] = useState<Record<string, boolean>>({}), [said, setSaid] = useState<Said>({}), [hurt, setHurt] = useState(false), [playing, setPlaying] = useState(true);
  const beatOf = (x: Stop): Beat => (easy && x.kind === 'try' ? easierBeat(l) : easy && x.kind === 'noticed' ? { ...easierBeat(l), still: true } : x.beat);
  const stop = stops[i], a = useActor(beatOf(stop), playing && spot.showing), shown = move ? (a.now.t < 0.5 ? move.from : move.to) : i, on = stops[shown], scroll = useRef<ScrollView>(null);

  /* ---------------- going on and going back ---------------- */
  const now = useRef({ i, move }); now.current = { i, move };
  const landed = (to: number) => (there: boolean) => { setMove(null); if (there) setI(to); };
  const goTo = (to: number) => { a.land(); const from = now.current.move ? now.current.move.to : now.current.i; if (to === from || !stops[to]) return; setMove({ from, to }); a.go(beatOf(stops[to]), landed(to)); };
  // A change on the spot, such as the easier way or the side someone names, happens on the same body.
  const want = beatOf(stop), key = keyOf(want); useEffect(() => { if (!now.current.move && keyOf(a.now.beat) !== key) a.go(want); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scroll.current?.scrollTo?.({ y: 0, animated: false }); }, [shown, easy, told]);
  const led = useRef<{ to: number; beat: Beat } | null>(null), free = (kind: Stop['kind']) => !['care', 'try', 'noticed', 'end'].includes(kind), latest = useRef({ stops, beatOf, a, w, landed, free, calm }); latest.current = { stops, beatOf, a, w, landed, free, calm };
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

  const [rolled, setRolled] = useState(0); useEffect(() => setRolled(0), [shown]);
  /* ---------------- where everything is ---------------- */
  const foot = spot.bottom + size.button + space.s12 + space.s4 + (roomy ? k.roomyFoot : 0), room: Room = { w, h: height, head: short ? k.headShort : k.head, foot, roomy }, box = boxOf(w), t = a.now.t;
  const ahead = move ? stops[move.to] : null, placed = placeOf(stops[move?.from ?? i].lay, beatOf(stops[move?.from ?? i]), room), place = ahead && !calm ? between(placed, placeOf(ahead.lay, beatOf(ahead), room), ease(t, 0.04, 0.96)) : placed;
  // The second of two comes in while the first makes room. It is ready one step early, so nobody waits.
  const pair = [ahead, stop, stops[i + 1]].find((x) => x?.two), beside = pair?.two ? placeTwo(pair.two[1], room) : null, pairSeen = !pair ? 0 : ahead === pair ? (calm ? 1 : ease(t, 0.5, 1)) : stop === pair ? (ahead && !calm ? 1 - ease(t, 0, 0.5) : 1) : 0;
  // On a small phone the small person goes up with the words they stand beside.
  if (on.lay === 'corner' && !move) { place.y -= rolled; place.cy -= rolled; place.o *= Math.max(0, 1 - rolled / k.fades); }
  const words = wordsOf(on.lay, room, size.gutter), sheetAt = (x: Stop | null) => (x && wordsOf(x.lay, room, 0).sheet ? 1 : 0), sheet = ahead && !calm ? mix(sheetAt(stops[move!.from]), sheetAt(ahead), ease(t, 0.1, 0.9)) : sheetAt(stop), sheetTop = paperOf(room);
  const tint = (x: Stop) => (palette === 'day' ? toneOf(x, stops) : x.kind === 'try' || x.kind === 'care' ? c.page : c.stage);

  const [read, setRead] = useState<{ all: number; view: number; at: string }>({ all: 0, view: 0, at: '' });
  /* ---------------- leaving, trying, finishing ---------------- */
  const leave = () => { if (hurt) keep({ at: null, putOff: TODAY }); else if (!again && !isDone(kept, l.id) && stop.kind !== 'end') leaveAt(l.id, Math.min(i, stops.findIndex((x) => x.kind === 'try'))); close(); };
  const ends = stops.length - 1, ready = l.noticed.sides ? !!said.onRight && !!said.onLeft : !!said.answer, done = (answer?: string) => { finish(l.id, answer ? { answer } : said); if (answer) setSaid({ answer }); goTo(ends); };
  const asks = on.look && !told[on.id], then = noteBefore(opened, l.id), next = nextLesson(kept), follow = next && next.kind === 'new' && next.lesson.id !== l.id ? next.lesson : null, finished = stop.kind === 'end' && !move;
  // On a small screen or with large words, the rest of the page comes before the try, so when to stop is always read first.
  const page = `${on.id}${easy ? '-easy' : ''}`, more = read.all > read.view + space.s12, unread = (on.kind === 'try' || on.kind === 'care') && !hurt && (more || (roomy && read.view > 0)) && read.at !== page;
  const readOn = () => { if (more) scroll.current?.scrollToEnd({ animated: !calm }); else setRead((was) => ({ ...was, at: page })); }, tell = () => { setTold((was) => ({ ...was, [on.id]: true })); };
  // Two answers side by side only fit at standard sizes. With large words they follow the question, one under the other.
  const answers = asks ? on.look!.answers.map((x) => <Button key={x} kind="quiet" testID={`look-${idOf(x)}`} label={x} onPress={tell} style={[!roomy && styles.grow, styles.white]} />) : null;
  const main = asks ? (roomy ? null : answers)
    : unread ? <Button testID="next" label="Read on" onPress={readOn} style={styles.grow} />
      : on.kind === 'try' ? (hurt ? <Button testID="leave-it" label="Leave it for today" onPress={leave} style={styles.grow} /> : <Button testID="next" label="I tried it" onPress={() => goTo(i + 1)} style={styles.grow} />)
        : on.kind === 'noticed' ? <Button testID="finish" label="Finish" disabled={!ready} onPress={() => done()} style={styles.grow} />
          : on.kind === 'end' ? <Button testID="lesson-done" label="Done" onPress={close} style={styles.grow} />
            : <Button testID="next" label={on.next ?? 'Next'} onPress={() => goTo((move?.to ?? i) + 1)} style={styles.grow} />;
  const hurts = () => { setHurt(true); if (on.kind === 'noticed') goTo(stops.findIndex((x) => x.kind === 'try')); go('lesson-help', { lesson: l.id, hurt: '1' }); };
  const links = on.kind === 'try' || on.kind === 'noticed' ? <View style={styles.links}>{on.kind === 'try' ? <Button small kind="plain" testID="easier" label={easy ? 'The usual way' : 'An easier way'} onPress={() => setEasy(!easy)} /> : null}<Button small kind="plain" testID="hurt" label="It hurt" onPress={hurts} /><Button small kind="plain" testID="skip" label="Skip this" onPress={() => done('skip')} /></View>
    : on.kind === 'care' ? <View style={styles.links}><Button small kind="plain" testID="skip-lesson" label="Skip this lesson" onPress={() => done('skip')} /></View>
      : finished && follow ? <View style={styles.links}><Button small kind="plain" testID="go-next" label={`Go on to ${nameFor(follow.id)}`} onPress={() => { back(); go('lesson', { lesson: follow.id }); }} /></View> : null;

  const part = !move ? 1 : t < 0.5 ? Math.max(0, 1 - t * 2.4) : Math.min(1, (t - 0.5) * 2.4), way = move ? Math.sign(move.to - move.from) : 1, slip = !move || calm ? 0 : t < 0.5 ? -t * k.slip * way : (1 - t) * k.slip * way;
  const narrowed = on.lay === 'left' || on.lay === 'right', role = on.words.length <= k.large && !narrow && !roomy ? 'exerciseTitle' as const : on.words.length > k.long || (narrow && on.words.length > (narrowed ? 44 : 60)) ? 'bodyStrong' as const : 'sectionTitle' as const, wordsWide = w - words.left - words.right;
  const header = (say: string, as: 'pageTitle' | 'exerciseTitle' | 'sectionTitle' = 'exerciseTitle') => <Txt role={narrow || roomy ? 'sectionTitle' : as} accessibilityRole="header">{say}</Txt>;
  // The answers and the stop line sit low, near the thumb and the button.
  const apart = !roomy && (on.kind === 'noticed' || on.kind === 'try');
  const moves = on.lay !== 'corner' && on.lay !== 'end' && place.o > 0.5, key2 = on.beat.warm ? <MuscleKey /> : null;
  return <View testID="lesson" style={[styles.page, { backgroundColor: tint(stops[move?.from ?? i]) }]}>
    {ahead && !calm ? <View pointerEvents="none" style={[styles.fill, { backgroundColor: tint(ahead), opacity: ease(t, 0.1, 0.9) }]} /> : null}
    <View style={styles.fill} {...swipe.panHandlers}>
      {[place, ...(beside ? [{ ...beside, o: pairSeen }] : [])].map((p, n) => <View key={n} pointerEvents="none" style={[styles.disc, { left: p.cx - p.r, top: p.cy - p.r, width: p.r * 2, height: p.r * 2, borderRadius: p.r, opacity: p.o * (on.lay === 'corner' ? 1 : k.discSeen) }, on.lay === 'corner' && { backgroundColor: palette === 'day' ? wash.aqua : c.stage }]} />)}
      <View pointerEvents={on.lay === 'corner' ? 'auto' : 'none'} style={[styles.person, { opacity: place.o, transform: [{ translateX: place.x - box.w / 2 }, { translateY: place.y - box.h / 2 }, { scale: place.s }] }]}><Actor a={a} w={box.w} h={box.h} turns={on.lay === 'corner'} drawn={place.s} view={{ left: box.w / 2 - place.x / place.s, right: box.w / 2 + (w - place.x) / place.s }} label={`${start(nameFor(l.id))}, shown by a person`} /></View>
      {pair?.two && beside ? <View pointerEvents="none" style={[styles.person, { opacity: pairSeen, transform: [{ translateX: beside.x - box.w / 2 + (1 - pairSeen) * k.slip }, { translateY: beside.y - box.h / 2 }, { scale: beside.s }] }]}><Second key={pair.id} beat={pair.two[1]} box={box} at={beside} w={w} playing={playing && spot.showing && pairSeen > 0} label={pair.two[1].word} /></View> : null}
    </View>
    {sheet > 0.01 ? <View pointerEvents="none" style={[styles.sheet, { top: sheetTop, transform: [{ translateY: (1 - sheet) * (height - sheetTop + open.curve) }] }]}><View style={styles.edge}><Curve /></View></View> : null}
    {on.two && !move ? on.two.map((x, n) => <View key={x.word} pointerEvents="none" style={[styles.two, { left: w * (n ? k.pairRight : k.pairLeft), top: roomy ? roomyFloorOf(height) + k.toes : room.head + (height - room.head - foot) * k.pairFloor + k.toes }]}><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1.4} style={styles.middle}>{x.word}</Txt></View>) : null}
    <View pointerEvents="box-none" style={[styles.top, { top: spot.top - space.s4 }]}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${shown + 1} of ${stops.length}`} style={styles.bits}>{stops.map((x, n) => <View key={x.id} style={[styles.bit, n <= shown && styles.bitOn]} />)}</View>
      <View style={styles.glass}><IconButton icon="x" label={finished ? 'Close' : 'Leave. Your place is kept'} testID="lesson-close" bare onPress={finished ? close : leave} /></View>
    </View>
    <View testID="lesson-words" pointerEvents={free(on.kind) && !roomy ? 'box-none' : 'auto'} style={[styles.words, { top: words.top + (on.two && roomy ? space.s40 : 0), left: words.left, right: words.right, bottom: (asks && roomy && !shown ? spot.bottom : words.bottom) + (links && !roomy ? size.target + space.s4 : 0) }]} {...(free(on.kind) ? swipe.panHandlers : null)}>
      <ScrollView ref={scroll} testID="lesson-scroll" showsVerticalScrollIndicator={false} scrollEnabled={more} style={styles.scroll} scrollEventThrottle={32} onLayout={(e) => { const view = Math.round(e.nativeEvent.layout.height); setRead((was) => ({ ...was, view })); }} onContentSizeChange={(_, all) => setRead((was) => ({ ...was, all: Math.round(all) }))} onScroll={(e) => { const { contentOffset: at, contentSize: all, layoutMeasurement: view } = e.nativeEvent; if (on.lay === 'corner') setRolled(at.y); if (at.y + view.height >= all.height - space.s16 && !move && read.at !== page) setRead((was) => ({ ...was, at: page })); }} contentContainerStyle={styles.scrolled}>
        <View key={on.id} accessibilityLiveRegion="polite" style={[styles.said, apart && styles.apart, { opacity: part, transform: [{ translateX: slip }] }]}>
          {on.kind === 'try' ? <><View style={styles.said}><View style={roomy ? styles.said : styles.corner}>{header(easy ? 'The easier way' : again ? 'Try it again' : 'Now you')}<Txt>{easy ? l.easier : l.doThis}</Txt></View>{key2}{hurt ? <Txt role="bodyStrong">Leave it there for today. Nothing was marked as done.</Txt> : null}<View style={styles.notice}><Txt role="bodyStrong" tone="action">Notice</Txt><Txt role="sectionTitle">{l.notice}</Txt></View></View><StopLine lesson={l} /></>
            : on.kind === 'care' ? <><Txt role="bodyStrong" tone="action">{l.title}</Txt>{header('Read this first', 'pageTitle')}<StopLine lesson={l} /></>
              : on.kind === 'noticed' ? <>{header(l.noticed.ask, 'pageTitle')}{l.noticed.sides ? <View style={roomy ? styles.said : styles.beside}>{(['onLeft', 'onRight'] as const).map((side) => <View key={side} style={styles.side}><Txt role="sectionTitle" tone="action">{side === 'onRight' ? 'Right' : 'Left'}</Txt><Picks list={l.noticed.answers} at={said[side]} id={side} label={side === 'onRight' ? 'Right' : 'Left'} onPick={(id) => setSaid((was) => ({ ...was, [side]: id }))} /></View>)}</View> : <Picks list={l.noticed.answers} at={said.answer} id="answer" label={l.noticed.ask} onPick={(id) => setSaid({ answer: id })} />}</>
                : on.kind === 'end' ? <End l={l.id} said={said} again={again} />
                  : on.kind === 'then' ? <><Txt role="bodyStrong" tone="action">{then ? `On ${longDay(then.date)}, ${dayOf(then.date)}, you noticed` : 'From the last time'}</Txt>{header(then ? sayNote(l, then) : l.title, 'sectionTitle')}<Txt>{l.remember}</Txt></>
                    : on.kind === 'point' ? <>{header(l.title, on.lay === 'time' ? 'pageTitle' : 'exerciseTitle')}{key2}{on.time ? <Time show={on.time} w={wordsWide} h={short ? k.timeShort : k.time} /> : null}<Txt role={on.time && !roomy ? 'sectionTitle' : 'body'}>{on.words}</Txt></>
                      : <>{on.kicker && !(asks && roomy && short) ? <Txt role="bodyStrong" tone="action">{on.kicker}</Txt> : null}<Txt role={asks ? (narrowed || narrow || roomy ? 'sectionTitle' : 'exerciseTitle') : role} accessibilityRole="header">{asks ? on.look!.ask : on.words}</Txt>{roomy ? answers : null}{key2}{on.time ? <Time show={on.time} w={wordsWide} h={short ? k.timeShort : k.time} /> : null}</>}
          {roomy ? links : null}
        </View>
      </ScrollView>
    </View>
    {calm || !moves ? null : <View pointerEvents="box-none" style={[styles.hold, on.lay === 'right' ? styles.holdLeft : styles.holdRight, { bottom: words.sheet ? height - sheetTop + space.s24 : foot + space.s8 }]}><View style={styles.glass}><IconButton bare icon={playing ? 'pause' : 'play'} label={playing ? 'Hold the person still' : 'Let the person move'} testID="hold" onPress={() => setPlaying(!playing)} /></View></View>}
    <View pointerEvents="box-none" style={[styles.foot, { paddingBottom: spot.bottom }]}>{roomy ? null : links}<View style={styles.beside}>{shown > 0 && on.kind !== 'end' ? <Tap testID="back" label="Back a step" onPress={() => goTo((move?.to ?? i) - 1)} style={styles.round}><Icon name="chevron-left" /></Tap> : null}{main}</View></View>
  </View>;
}
const idOf = (words: string) => words.replace(/\W+/g, '-').toLowerCase();
/** A clear soft tone for each kind of step: warm for what you know, aqua and green for what is new, paper while you do it yourself. */
function toneOf(x: Stop, stops: readonly Stop[]): string {
  if (x.kind === 'try' || x.kind === 'care') return wash.paper; if (x.kind === 'look' || x.kind === 'then') return wash.sun; if (x.kind === 'noticed') return wash.leaf; if (x.kind === 'end') return wash.leafDeep;
  if (x.kind === 'point') return wash.aqua; return [wash.leaf, wash.aqua, wash.sand][stops.filter((s) => s.kind === 'step').indexOf(x) % 3];
}
/** The other one of two, side by side. */
function Second({ beat, box, at, w, playing, label }: { beat: Beat; box: { w: number; h: number }; at: Place; w: number; playing: boolean; label: string }) { const a = useActor(beat, playing); return <Actor solo a={a} w={box.w} h={box.h} drawn={at.s} view={{ left: box.w / 2 - at.x / at.s, right: box.w / 2 + (w - at.x) / at.s }} label={label} testID="second" />; }
/** One answer, or one for each side. Both sides and every answer look the same. */
function Picks({ list, at, onPick, label, id }: { list: readonly { id: string; label: string }[]; at?: string; onPick: (id: string) => void; label: string; id: string }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.picks}>{list.map((x) => <Tap key={x.id} role="radio" testID={`${id}-${idOf(x.id)}`} chosen={at === x.id} label={x.label} onPress={() => onPick(x.id)} style={[styles.pick, at === x.id && styles.picked]}><Txt role="bodyStrong" tone={at === x.id ? 'onAction' : 'ink'} style={styles.middle}>{x.label}</Txt></Tap>)}</View>;
}
/** The line to remember, what they noticed in their own words, how it fits with what they know, and what comes next. */
function End({ l: id, said, again }: { l: ReturnType<typeof lessonOf>['id']; said: Said; again: boolean }) {
  const l = lessonOf(id), { kept } = useLessons(), { go } = useForm(), { narrow, roomy } = useLook(), styles = useStyles(), before = noteBefore(kept, id), mine = sayNote(l, { lesson: id, date: TODAY, ...said }), next = nextLesson(kept), fits = fitsTogether(id), follow = next?.kind === 'new' ? next.lesson : null;
  return <><Txt role="bodyStrong" tone="action">Remember</Txt><Txt role={narrow || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{l.remember}</Txt>
    {mine && said.answer !== 'skip' ? again && before ? <View style={styles.noted}><Txt><Txt role="bodyStrong">{`${dayOf(before.date)}  `}</Txt>{sayNote(l, before)}</Txt><Txt><Txt role="bodyStrong">{'Today  '}</Txt>{mine}</Txt></View> : <Txt><Txt role="bodyStrong">You noticed: </Txt>{mine}</Txt> : said.answer === 'skip' ? <Txt>You can try it another day. It’s in Learn.</Txt> : null}
    {again ? null : fits ? <Txt>{fits}</Txt> : null}
    {again ? null : follow ? <View><Txt><Txt role="bodyStrong">{`Next: ${nameFor(follow.id)}. `}</Txt>{kept.often ? sayWhen(kept) : 'It’s there when you come back.'}</Txt><Tap testID="end-often" label={`How often: ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="bodyStrong" tone="action" style={styles.shrink}>{kept.often ? sayOften(kept) : 'Choose how often'}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap></View> : null}</>;
}
const useStyles = makeStyles(({ c, narrow }) => ({
  page: { flex: 1, overflow: 'hidden', userSelect: 'none' as const }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, person: { position: 'absolute', top: 0, left: 0 }, disc: { position: 'absolute', backgroundColor: c.panel }, grow: { flex: 1 }, white: { backgroundColor: c.panel }, shrink: { flexShrink: 1 }, middle: { textAlign: 'center' as const },
  top: { position: 'absolute', left: size.gutter, right: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s16 }, bits: { flex: 1, flexDirection: 'row', gap: space.s4 }, bit: { flex: 1, ...sizes.bit, backgroundColor: c.stageDeep }, bitOn: { backgroundColor: c.action }, glass: { borderRadius: size.target, backgroundColor: c.panel }, hold: { position: 'absolute' }, holdLeft: { left: space.s12 }, holdRight: { right: space.s12 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.page }, edge: { position: 'absolute', left: 0, right: 0, top: -open.curve + 1, height: open.curve }, two: { position: 'absolute', ...sizes.two },
  words: { position: 'absolute' }, scroll: { flexGrow: 1, flexShrink: 1 }, scrolled: { paddingBottom: space.s8, flexGrow: 1 }, said: { gap: space.s12 }, apart: { flexGrow: 1, justifyContent: 'space-between' }, corner: { ...(narrow ? sizes.cornerSmall : sizes.corner), gap: space.s8 }, notice: { gap: space.s2 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: size.gutter, gap: space.s4 }, beside: { flexDirection: 'row', gap: space.s12 }, round: { ...sizes.round, ...sizes.edge, borderColor: c.line, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginHorizontal: -space.s8, minHeight: size.target },
  side: { flex: 1, gap: space.s8 }, picks: { gap: space.s8 }, pick: { ...sizes.answer, paddingHorizontal: space.s12, paddingVertical: space.s8, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, picked: { backgroundColor: c.action },
  noted: { gap: space.s4 }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.buttonSmall },
}));
