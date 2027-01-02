// The whole lesson, built around the movement you do. One idea on each screen, and the person is somewhere else for each: tall beside the
// first words, close on the part that matters, small in the corner while it's your turn, away while you answer, and back in your own
// movement at the end. Nothing moves on by itself.
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Curve, Fade, Glass, Ground } from '../../daylight/open/Mat';
import { SAFE } from '../../daylight/open/tokens';
import { wash } from '../../daylight/shared/tokens';
import { lifeFor } from '../../daylight/shared/training/life';
import { TODAY } from '../../whole/core/dates';
import { nameOf, pause } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { MuscleKey, StopLine } from '../base/parts';
import { Veil } from '../base/Veil';
import { useLessons, type NoteOf } from '../core/keep';
import { cueFor, lessonOf } from '../core/lessons';
import { sayNote, stopParts } from './looks';
import { lookIn, many, moveFor, movesOf, nextTime, noticedOf } from './match';
import { Hurt } from './Moment';
import { bare, closeIn, isLow, lookOn, Person, Stage, stepOn, Travels, tryOn, type Shown, type Spot } from './person';
import { k, sizes } from './tokens';

type Scene = 'open' | 'step' | 'try' | 'ask' | 'end';
export function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), steps = l.steps.length, { s, set, go } = useForm(), { kept, finish, leaveAt, hurts, close } = useLessons(), { c, palette, roomy, short, scale, width: w } = useLook(), { height } = useWindowDimensions(), { bottom } = useSpot(), styles = useStyles();
  const [move] = useState(() => (p.move && l.moves.includes(p.move) && cueFor(l, p.move) ? p.move : moveFor(s, l, movesOf(s)))), check = p.from === 'check', mid = p.from === 'set', left = kept.at?.id === l.id ? kept.at.step : 0;
  // 0 is the first screen, then one for each step, then your turn and the question.
  const [at, setAt] = useState(() => (p.scene === 'step' ? Math.min(steps, Number(p.step ?? 1)) : p.scene === 'try' ? steps + 1 : p.scene === 'ask' ? steps + 2 : Math.min(left, steps + 2))), [after, setAfter] = useState<'end' | null>(p.scene === 'end' ? p.scene : null);
  const [easy, setEasy] = useState(check && l.id === 'squat'), [said, setSaid] = useState<Omit<NoteOf, 'date' | 'lesson'>>({}), [room, setRoom] = useState(height - k.footHigh), [wordsHigh, setWordsHigh] = useState<number | null>(null), scroll = useRef<ScrollView>(null), pressed = useRef(0);
  const scene: Scene = after ?? (at === 0 ? 'open' : at <= steps ? 'step' : at === steps + 1 ? 'try' : 'ask'), first = scene === 'open' && !!l.stopFirst;
  const turn = (to: number) => { if (Date.now() - pressed.current < k.guard) return; pressed.current = Date.now(); setAt(to); scroll.current?.scrollTo({ y: 0, animated: false }); }, leave = () => { if (!after) leaveAt(l.id, at); close(); };
  const done = (n: Omit<NoteOf, 'date' | 'lesson'>) => { setSaid(n); finish(l.id, n); setAfter('end'); }, hurt = () => { /* A workout under way waits too, so no rest runs out behind this. */ set((f) => pause(f, Date.now())); hurts(l.id); go('lesson-help', { lesson: l.id, hurt: '1' }); };
  const coming = nextTime(s, l), run = lookIn(s), onNow = coming?.today && !run?.over, flows = roomy || scale > k.flows, /* On a small phone or with large words, when to stop comes straight after what to do. */ soon = short || flows, now = at - 1;

  /* ---------------- who stands where ---------------- */
  const headH = SAFE.top + sizes.close.height + space.s16, stepH = Math.round(height * (short ? k.stepShort : k.step)), /* What the last words leave free. */ free = room - (wordsHigh ?? room - Math.round(height * k.end)), endH = free < k.endLeast ? 0 : free, corner = short || flows ? k.cornerShort : k.corner;
  const shown: Shown | null = first || scene === 'ask' ? null : scene === 'step' ? stepOn(l, now, move) : scene === 'try' ? tryOn(l, easy) : lookOn(l, move), person = shown && scene === 'step' ? closeIn(shown) : scene === 'end' && !endH ? null : shown, near = !!person?.near, wide = !!shown && scene === 'open' && (!!shown.pair || isLow(shown.show));
  const openTop = headH + (short ? k.openShort : k.openTall), spot: Spot = scene === 'open' ? (wide ? { x: 0, y: openTop + (room - openTop - w * k.pairHigh) * k.pairShare, w, h: w * k.pairHigh } : { x: w * k.openLeft, y: openTop, w: w * k.openWide, h: Math.max(k.least, room - openTop) })
    : scene === 'step' ? { x: 0, y: near ? 0 : SAFE.top, w, h: stepH - (near ? 0 : SAFE.top) - k.edge } : scene === 'try' ? { x: w - size.gutter - corner, y: headH, w: corner, h: corner } : { x: 0, y: room - endH + k.edge, w, h: endH - k.edge };

  /* ---------------- the words and the buttons ---------------- */
  const twoSides = !!l.noticed.sides, both = !!said.onRight && !!said.onLeft, where = (scene === 'open' || scene === 'step') && move && shown?.show === move ? `In your ${nameOf(move).toLowerCase()}` : null;
  const tiny = flows && short, skip = <Button small kind="plain" testID="skip" label="Skip this" onPress={() => done({ answer: 'skip' })} style={tiny ? styles.start : null} />, quiet = <View style={styles.quiet}><Hurt onPress={hurt} />{tiny ? null : skip}</View>, colored = shown?.warm ? <View style={styles.start}><MuscleKey /></View> : null;
  let words: ReactNode, foot: ReactNode;
  if (first) {
    const named = <View style={styles.head}><Txt role="pageTitle" accessibilityRole="header">{l.title}</Txt><Txt role="bodyStrong">{l.point}</Txt></View>;
    // With little room, when to stop leads, so nobody goes on without seeing it.
    words = <>{tiny ? null : named}
      <View style={styles.before}><Txt role="sectionTitle" tone="care">Before you try it</Txt>{stopParts(l).map((x) => <Txt key={x} tone="care">{x}</Txt>)}<Tap testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: l.id })} style={styles.link}><Txt role="bodyStrong" tone="care">When to get help</Txt><Icon name="chevron-right" tone="care" box={size.iconSmall} /></Tap></View>{tiny ? named : null}</>;
    foot = <><Button testID="next" label="Go on" onPress={() => turn(1)} /><View style={styles.quiet}><Button small kind="plain" testID="skip" label="Not for me today" onPress={leave} /></View></>;
  } else if (scene === 'open') {
    words = <><Txt role="pageTitle" accessibilityRole="header">{l.title}</Txt>{colored}<Txt role="bodyStrong" style={flows || wide ? null : styles.narrow}>{l.point}</Txt></>; foot = <Button testID="next" label="Show me how" onPress={() => turn(1)} />;
  } else if (scene === 'step') {
    words = <><View accessible accessibilityLabel={`${at} of ${steps}`} style={styles.dots}>{l.steps.map((x, i) => <View key={x} style={[styles.dot, i <= now && styles.dotOn]} />)}</View>
      <Arrive key={at} side={18} rise={0}><Txt testID={`line-${now}`} role={short ? 'bodyStrong' : 'sectionTitle'} accessibilityLiveRegion="polite">{l.steps[now]}</Txt></Arrive>{colored}</>;
    foot = <Button testID="next" label={at < steps ? 'Next' : 'My turn'} onPress={() => turn(at + 1)} />;
  } else if (scene === 'try') {
    const top = <><Txt role="pageTitle" accessibilityRole="header">Your turn</Txt><Button small kind="quiet" testID="easier" icon="repeat" label={easy ? (check ? 'No chair' : 'First way') : 'Easier way'} onPress={() => setEasy(!easy)} style={styles.start} /></>;
    words = <>{flows ? <View style={styles.beginBig}>{shown && !tiny ? <View style={[styles.corner, { width: corner, height: corner }]}><Person shown={shown} w={corner} h={corner} turns={false} /></View> : null}<View style={[styles.head, styles.beginWords]}>{top}</View></View> : <View style={[styles.beside, { height: corner, width: w - size.gutter * 2 - corner - space.s12 }]}>{top}</View>}
      {flows ? <StopLine lesson={l} /> : null}<Arrive key={easy ? 'easy' : 'first'} fast rise={6}><Txt testID="do-this" role={short ? 'body' : 'bodyStrong'}>{easy ? l.easier : l.doThis}</Txt></Arrive>{soon && !flows ? <StopLine lesson={l} /> : null}
      <View style={styles.notice}><Icon name="eye" tone="action" /><View style={styles.grow}><Txt role="meta" tone="action">Notice</Txt><Txt role="bodyStrong">{l.notice}</Txt></View></View>{colored}{soon || flows ? null : <StopLine lesson={l} />}</>;
    foot = <><Button testID="next" label="I did it" onPress={() => turn(at + 1)} />{quiet}</>;
  } else if (scene === 'ask') {
    const answer = [styles.big, short && sizes.answer, flows && styles.bigPage], label = (id: string) => l.noticed.answers.find((a) => a.id === id)!.label;
    words = <><Txt role={short ? 'sectionTitle' : 'pageTitle'} accessibilityRole="header">{l.noticed.ask}</Txt>
      {twoSides ? <View style={styles.sides}>{(['onRight', 'onLeft'] as const).map((side) => <View key={side} accessibilityRole="radiogroup" accessibilityLabel={side === 'onRight' ? 'Right' : 'Left'} style={styles.side}><Txt role="sectionTitle">{side === 'onRight' ? 'Right' : 'Left'}</Txt>{l.noticed.answers.map((a) => { const on = said[side] === a.id; return <Tap key={a.id} role="radio" testID={`${side === 'onRight' ? 'right' : 'left'}-${a.id}`} chosen={on} label={label(a.id)} onPress={() => setSaid((was) => ({ ...was, [side]: a.id }))} style={[answer, on && styles.bigOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={styles.mid}>{label(a.id)}</Txt></Tap>; })}</View>)}</View>
        : <View style={styles.list}>{l.noticed.answers.map((a) => <Tap key={a.id} testID={`answer-${a.id}`} label={a.label} onPress={() => done({ answer: a.id })} style={answer}><Txt role="bodyStrong">{a.label}</Txt></Tap>)}</View>}</>;
    foot = <>{twoSides ? <Button testID="finish" label="Done" disabled={!both} onPress={() => done({ onRight: said.onRight, onLeft: said.onLeft })} /> : null}{quiet}</>;
  } else {
    const was = noticedOf(s, l.id).find((x) => x.date !== TODAY && !x.move), skipped = !said.answer && !said.onRight || said.answer === 'skip';
    words = <><View style={styles.head}><Txt role="bodyStrong" tone="action">To remember</Txt><Txt role="pageTitle" accessibilityRole="header">{l.remember}</Txt></View>
      {skipped ? null : <View><Txt role="meta" tone="action">You noticed</Txt><Txt role="bodyStrong">{sayNote({ lesson: l.id, ...said })}</Txt>{was ? <Txt role="meta" tone="soft">{`Last time: ${was.say}`}</Txt> : null}</View>}</>;
    foot = <Button testID="lesson-done" label={mid || s.live ? 'Back to your workout' : 'Done'} onPress={close} />;
  }
  const comes = scene === 'end' && coming && l.cue ? <View testID="coming" style={[styles.coming, flows ? null : styles.comingOver, flows || !endH ? styles.comingPage : null]}><Txt role="meta" tone="action">{onNow ? `${s.live ? 'In this workout' : 'Today'}, in your ${many(coming.move)}` : `${coming.day}, in your ${many(coming.move)}`}</Txt><Txt role="bodyStrong">{l.cue}</Txt><View style={styles.life}><Icon name="heart" tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>{lifeFor(s, coming.move).words}</Txt></View></View> : null;

  /* ---------------- each screen's own layout ---------------- */
  const over = scene === 'open' && !first, bar = <View pointerEvents="box-none" style={styles.bar}><Glass icon="x" label="Close" testID="lesson-close" onPress={leave} />{where && !flows && !short ? <View style={styles.pill}><Txt role="bodyStrong" maxFontSizeMultiplier={k.tagMost}>{where}</Txt></View> : null}{at > 0 && !after ? <Glass icon="chevron-left" label="Back" testID="back" onPress={() => turn(at - 1)} /> : <View style={styles.room} />}</View>;
  const feet = <View style={[styles.foot, { paddingBottom: bottom }, flows ? styles.footPage : null]}>{foot}</View>;
  // With large words the page scrolls: the person first and smaller, then the words in full.
  if (flows) return <View testID="lesson" style={styles.page}><ScrollView ref={scroll} testID="lesson-scroll" showsVerticalScrollIndicator={false} contentContainerStyle={styles.in}>
    {shown && scene !== 'try' && !(tiny && scene === 'end') ? <><Stage shown={{ ...shown, marks: bare(shown.marks) }} h={Math.max(k.leastFlow, height * k.flow)} top={SAFE.top - space.s16} /><View style={styles.rise}><Curve /></View></> : <View style={{ height: headH }} />}<Arrive key={scene} rise={10} style={styles.body}>{words}{comes}{tiny && (scene === 'try' || scene === 'ask') ? skip : null}</Arrive></ScrollView>{bar}{feet}</View>;
  return <View testID="lesson" style={styles.page}>
    {over || scene === 'ask' ? <Ground w={w} h={height} disc={over && !wide ? { x: spot.x + spot.w / 2, y: spot.y + spot.h * 0.55, r: spot.w * k.openDisc } : undefined} /> : scene === 'step' ? <View style={[styles.top, { height: stepH }]}><Ground w={w} h={stepH} disc={near ? undefined : { x: w / 2, y: spot.y + spot.h / 2, r: Math.min(w * k.discWide, spot.h * k.disc) }} /></View>
      : scene === 'end' && endH ? <><View style={styles.top}><Fade /></View><View style={[styles.low, { top: room - endH }]}><Ground w={w} h={height - room + endH} disc={shown?.pair ? undefined : { x: w / 2, y: k.edge + (endH - k.edge) / 2, r: Math.min(w * k.discWide, (endH - k.edge) * k.disc) }} /><View style={styles.turned}><Curve /></View></View></> : <View style={styles.top}><Fade /></View>}
    {scene === 'try' ? <View style={[styles.corner, styles.cornerAt, { left: spot.x, top: spot.y, width: corner, height: corner }]} /> : null}
    {/* Close up, the person stays inside the stage and the page's edge goes over them. */}<View pointerEvents="box-none" style={[styles.top, { height: scene === 'step' ? stepH : height }]}>{person ? <Travels to={spot}><Person shown={person} w={spot.w} h={spot.h} turns={scene !== 'try'} /></Travels> : null}{scene === 'step' ? <Curve /> : null}</View>
    <View pointerEvents="box-none" style={styles.grow} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}>
      {over ? <View pointerEvents="none" style={[styles.body, { paddingTop: headH }]}><Arrive rise={10} style={styles.openIn}>{words}</Arrive></View>
        : <ScrollView ref={scroll} testID="lesson-scroll" key={scene} style={scene === 'step' ? { marginTop: stepH } : scene === 'end' ? { maxHeight: room - endH } : null} onContentSizeChange={(_, h) => { if (scene === 'end') setWordsHigh(Math.round(h)); }} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, styles.in, scene === 'step' ? styles.stepIn : scene === 'ask' ? { paddingTop: headH + (short ? space.s8 : height * k.askDown) } : { paddingTop: headH }]}>{scene === 'step' ? words : <Arrive rise={10} style={styles.inside}>{words}</Arrive>}</ScrollView>}
    </View>{comes}{scene === 'step' && near ? <Veil color={palette === 'day' ? wash.aquaDeep : c.stage} /> : null}{bar}{feet}
  </View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  beginBig: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s12 }, beginWords: { flexShrink: 1 }, page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, mid: { textAlign: 'center' as const }, start: { alignSelf: 'flex-start' }, in: { paddingBottom: space.s16 }, rise: { height: k.edge }, body: { paddingHorizontal: size.gutter, gap: space.s16 }, inside: { gap: space.s16 }, head: { gap: space.s8 }, stepIn: { paddingTop: space.s8, gap: space.s16 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' }, low: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' }, turned: { position: 'absolute', top: 0, left: 0, right: 0, height: k.edge, transform: [{ rotate: '180deg' }] }, openIn: { gap: space.s12 }, narrow: sizes.narrow,
  bar: { position: 'absolute', left: space.s16, right: space.s16, top: SAFE.top - space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pill: { ...sizes.pill, ...sizes.close, width: undefined, backgroundColor: c.panel, paddingHorizontal: space.s16, justifyContent: 'center' }, room: { width: sizes.close.width },
  dots: { flexDirection: 'row', gap: space.s4 }, dot: { ...sizes.step, backgroundColor: c.line }, dotOn: { backgroundColor: c.action }, before: { backgroundColor: c.careSoft, ...sizes.before, padding: space.s20, paddingBottom: space.s8, gap: space.s12 }, link: { ...sizes.link, flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  corner: { backgroundColor: c.stage, ...sizes.corner, overflow: 'hidden' }, cornerAt: { position: 'absolute' }, beside: { justifyContent: 'center', gap: space.s12 }, notice: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  sides: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, side: { flex: roomy ? undefined : 1, gap: space.s8 }, list: { gap: space.s12 }, big: { ...sizes.big, backgroundColor: c.panel, justifyContent: 'center', paddingHorizontal: space.s20, paddingVertical: space.s12 }, bigPage: { backgroundColor: c.quiet }, bigOn: { backgroundColor: c.action },
  coming: { backgroundColor: c.panel, ...sizes.card, paddingHorizontal: space.s16, paddingVertical: space.s12, gap: space.s2 }, comingPage: { backgroundColor: c.quiet }, comingOver: { marginHorizontal: size.gutter, marginBottom: space.s4 }, life: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s4 }, footPage: { backgroundColor: c.page }, quiet: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
}));
