// The whole lesson, built around the movement you do. It works like the workout: the person repeats your movement, and with each time
// through one more line joins the list. A tap on a line shows it again. Then it's your turn, one question, and when it comes up next.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Curve, Glass } from '../../daylight/open/Mat';
import { Round } from '../../daylight/open/parts';
import { SAFE } from '../../daylight/open/tokens';
import { TODAY } from '../../whole/core/dates';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { StopLine } from '../base/parts';
import { useLessons, type NoteOf } from '../core/keep';
import { lessonOf } from '../core/lessons';
import { lookIn, many, moveFor, movesOf, nextTime, noticedOf } from './match';
import { sayNote } from './looks';
import { asIn, lookOn, Stage, stepOn, type Shown } from './person';
import { sayShow } from '../figure/clips';
import { k, sizes } from './tokens';

type Scene = 'watch' | 'try' | 'ask' | 'end' | 'hurt';
const at: Record<Scene, number> = { watch: 0, try: 1, ask: 2, end: 0, hurt: 0 };
export function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), { s, go } = useForm(), { kept, finish, leaveAt, close } = useLessons(), { calm, roomy, short } = useLook(), { height } = useWindowDimensions(), { bottom } = useSpot(), showing = useShowing(), styles = useStyles();
  const [move] = useState(() => (p.move && l.moves.includes(p.move) ? p.move : moveFor(s, l, movesOf(s)))), check = p.from === 'check', mid = p.from === 'set', left = kept.at?.id === l.id ? kept.at.step : 0;
  const [scene, setScene] = useState<Scene>((p.scene as Scene | undefined) ?? (left ? 'try' : 'watch')), [shown, setShown] = useState(calm ? 3 : 0), [line, setLine] = useState(-1), [mine, setMine] = useState(false), [easy, setEasy] = useState(check && l.id === 'squat'), [said, setSaid] = useState<Omit<NoteOf, 'date' | 'lesson'>>({});
  const scroll = useRef<ScrollView>(null), added = useRef(0), body = useRef<number[]>([]), goTo = (next: Scene) => { setScene(next); scroll.current?.scrollTo({ y: 0, animated: false }); };
  // One more line with each time through. It only ever adds. Nobody is moved on.
  const add = () => { added.current = Date.now(); setShown((n) => Math.min(3, n + 1)); setLine(Math.min(2, shown)); };
  useEffect(() => { if (scene !== 'watch' || shown >= 3 || mine || calm || !showing) return undefined; const words = (shown ? l.steps[shown - 1] : l.point).split(' ').length, timer = setTimeout(add, k.line + words * k.word); return () => clearTimeout(timer); }, [scene, shown, mine, calm, showing]); // eslint-disable-line react-hooks/exhaustive-deps
  // With less motion nothing joins by itself, so every line is there from the start.
  useEffect(() => { if (calm) setShown(3); }, [calm]);
  useEffect(() => { if (line > 0 && shown > 1) scroll.current?.scrollTo({ y: Math.max(0, (body.current[line] ?? 0) - space.s32 * 2), animated: !calm }); }, [line]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { if (Date.now() - added.current < k.guard) return; if (shown < 3) add(); else goTo('try'); }, leave = () => { if (scene !== 'end' && scene !== 'hurt') leaveAt(l.id, at[scene]); close(); };
  const done = (n: Omit<NoteOf, 'date' | 'lesson'>) => { setSaid(n); finish(l.id, n); goTo('end'); }, hurt = () => { goTo('hurt'); go('lesson-help', { lesson: l.id, hurt: '1' }); };
  const tryIt = easy ? l.gentler ?? l.tryIt : l.tryIt, person: Shown = scene === 'watch' ? (line < 0 ? lookOn(l, move) : stepOn(l, line as 0 | 1 | 2, move)) : scene === 'end' || scene === 'hurt' ? lookOn(l, move) : { ...tryIt, show: asIn(move, tryIt.show), say: sayShow(tryIt.show) };
  const h = Math.round(Math.max(k.least, height * (roomy ? k.roomy : scene === 'watch' ? (short ? k.end : k.watch) : scene === 'end' ? k.end : short ? k.attemptShort : k.attempt))), again = (i: number) => { setMine(true); setShown(3); setLine(i); }, coming = nextTime(s, l), run = lookIn(s), onNow = coming?.today && !(run?.over);
  const quiet = <View style={styles.quiet}><Button small kind="plain" testID="hurt" label="It hurt" onPress={hurt} /><Button small kind="plain" testID="skip" label="Skip this" onPress={() => done({ answer: 'skip' })} /></View>;
  const twoSides = !!l.noticed.sides, both = !!said.onRight && !!said.onLeft, pick = (id: string, on: boolean, press: () => void, key: string) => <Tap key={key} role="radio" testID={key} chosen={on} label={l.noticed.answers.find((a) => a.id === id)!.label} onPress={press} style={[styles.answer, on && styles.answerOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={styles.mid}>{l.noticed.answers.find((a) => a.id === id)!.label}</Txt></Tap>;
  const where = scene === 'watch' && move && (person.show === move || (/squat/.test(person.show) && /squat/.test(move))) ? `In your ${nameOf(move).toLowerCase()}` : null;

  // On a small phone or with large words, when to stop comes straight after what to do.
  const soonStop = short || roomy; let words: ReactNode, foot: ReactNode;
  if (scene === 'watch') {
    words = <><View style={styles.head}><Txt role="pageTitle" accessibilityRole="header">{l.title}</Txt><Txt role={line < 0 ? 'bodyStrong' : 'body'} tone={line < 0 ? 'ink' : 'soft'}>{l.point}</Txt></View>
      <View style={styles.lines}>{l.steps.slice(0, shown).map((x, i) => { const on = i === line; return <View key={x} onLayout={(e) => { body.current[i] = h + e.nativeEvent.layout.y; }}><Arrive rise={12}><Tap testID={`line-${i}`} role="radio" chosen={on} label={`${i + 1}. ${x}`} hint="Shows it on the person" onPress={() => again(i)} style={[styles.line, on && styles.lineOn]}><View style={[styles.number, on && styles.numberOn]}><Txt role="caption" digits tone={on ? 'onAction' : 'action'} maxFontSizeMultiplier={k.tagMost}>{i + 1}</Txt></View><Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'soft'} style={styles.grow}>{x}</Txt></Tap></Arrive></View>; })}</View></>;
    foot = <Button testID="next" label={shown < 3 ? 'Next' : 'My turn'} onPress={next} />;
  } else if (scene === 'try') {
    words = <><View style={styles.head}><Txt role="sectionTitle" accessibilityRole="header">{easy ? 'Your turn, the easier way' : 'Your turn'}</Txt><Txt testID="do-this">{easy ? l.easier : l.doThis}</Txt></View>
      {soonStop ? <StopLine lesson={l} /> : null}
      <Button small kind="quiet" testID="easier" icon="repeat" label={easy ? (check ? 'Without the chair' : 'The first way') : 'An easier way'} onPress={() => setEasy(!easy)} style={styles.start} />
      <View style={styles.notice}><Icon name="eye" tone="action" /><View style={styles.grow}><Txt role="meta" tone="soft">Notice</Txt><Txt role="bodyStrong">{l.notice}</Txt></View></View>{soonStop ? null : <StopLine lesson={l} />}</>;
    foot = <><Button testID="next" label="I did it" onPress={() => goTo('ask')} />{quiet}</>;
  } else if (scene === 'ask') {
    words = <View style={styles.head}><Txt role="sectionTitle" accessibilityRole="header">{l.noticed.ask}</Txt>
      {twoSides ? (['onRight', 'onLeft'] as const).map((side) => <View key={side} style={styles.side}><Txt role="bodyStrong">{side === 'onRight' ? 'Right' : 'Left'}</Txt><View accessibilityRole="radiogroup" accessibilityLabel={side === 'onRight' ? 'Right' : 'Left'} style={styles.answers}>{l.noticed.answers.map((a) => pick(a.id, said[side] === a.id, () => setSaid((was) => ({ ...was, [side]: a.id })), `${side === 'onRight' ? 'right' : 'left'}-${a.id}`))}</View></View>)
        : <View accessibilityLabel={l.noticed.ask} style={styles.list}>{l.noticed.answers.map((a) => <Tap key={a.id} testID={`answer-${a.id}`} label={a.label} onPress={() => done({ answer: a.id })} style={styles.big}><Txt role="bodyStrong">{a.label}</Txt></Tap>)}</View>}</View>;
    foot = <>{twoSides ? <Button testID="finish" label="Done" disabled={!both} onPress={() => done({ onRight: said.onRight, onLeft: said.onLeft })} /> : null}{quiet}</>;
  } else if (scene === 'hurt') {
    words = <><Txt role="sectionTitle" accessibilityRole="header">Leave it there for today.</Txt><StopLine lesson={l} /></>; foot = <Button testID="lesson-done" label="Close" onPress={leave} />;
  } else {
    const before = noticedOf(s, l.id).find((x) => x.date !== TODAY && !x.move);
    words = <><View style={styles.head}><Txt role="bodyStrong" tone="action">To remember</Txt><Txt role="pageTitle" accessibilityRole="header">{l.remember}</Txt></View>
      <View style={styles.facts}><View><Txt role="meta" tone="soft">You noticed</Txt><Txt role="bodyStrong">{sayNote({ lesson: l.id, ...said })}</Txt>{before ? <Txt role="meta" tone="soft">{`Last time: ${before.say}`}</Txt> : null}</View>
        {coming ? <View style={styles.coming}><Round id={coming.move} small /><View style={styles.grow}><Txt role="bodyStrong">{l.cue}</Txt><Txt role="meta" tone="soft">{onNow ? `${s.live ? 'In this workout' : 'Today'}, in your ${many(coming.move)}` : `${coming.day}, ${coming.name}, in your ${many(coming.move)}`}</Txt></View></View> : null}</View></>;
    foot = <Button testID="lesson-done" label={mid || s.live ? 'Back to your workout' : 'Done'} onPress={close} />;
  }
  return <View testID="lesson" style={styles.page}>
    <ScrollView ref={scroll} testID="lesson-scroll" showsVerticalScrollIndicator={false} contentContainerStyle={styles.in}>
      <Stage shown={person} h={h} top={scene === 'watch' && move && !short ? SAFE.top + sizes.close.height - space.s4 : SAFE.top - space.s20} />
      <View style={styles.rise}><View style={styles.curve}><Curve /></View><Arrive key={scene} rise={14} style={styles.body}>{words}</Arrive></View>
    </ScrollView>
    <View pointerEvents="box-none" style={styles.bar}><Glass icon="x" label="Close" testID="lesson-close" onPress={leave} />{where ? <View style={styles.pill}><Txt role="bodyStrong" maxFontSizeMultiplier={k.tagMost}>{where}</Txt></View> : null}{scene === 'try' || scene === 'ask' ? <Glass icon="chevron-left" label="Back" testID="back" onPress={() => goTo(scene === 'ask' ? 'try' : 'watch')} /> : <View style={styles.room} />}</View>
    <View style={[styles.foot, { paddingBottom: bottom }]}>{foot}</View>
  </View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, mid: { textAlign: 'center' as const }, start: { alignSelf: 'flex-start' }, in: { paddingBottom: space.s16 }, rise: { marginTop: -k.edge, zIndex: 1 }, curve: { height: k.edge }, body: { backgroundColor: c.page, paddingHorizontal: size.gutter, paddingTop: space.s4, gap: space.s16 }, head: { gap: space.s8 },
  bar: { position: 'absolute', left: space.s16, right: space.s16, top: SAFE.top - space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pill: { ...sizes.pill, ...sizes.close, width: undefined, backgroundColor: c.panel, paddingHorizontal: space.s16, justifyContent: 'center' }, room: { width: sizes.close.width },
  lines: { gap: space.s4, marginHorizontal: -space.s12 }, line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, paddingHorizontal: space.s12, paddingVertical: space.s12, ...sizes.lineRow }, lineOn: { backgroundColor: c.chosen }, number: { ...sizes.number, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center' }, numberOn: { backgroundColor: c.action },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, side: { gap: space.s8, paddingTop: space.s8 }, answers: { flexDirection: roomy ? 'column' : 'row', flexWrap: 'wrap', gap: space.s8 }, answer: { ...sizes.answer, flexGrow: 1, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16, paddingVertical: space.s8 }, answerOn: { backgroundColor: c.action },
  list: { gap: space.s8, paddingTop: space.s8 }, big: { ...sizes.big, backgroundColor: c.quiet, justifyContent: 'center', paddingHorizontal: space.s20, paddingVertical: space.s12 }, facts: { gap: space.s20 }, coming: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s4, backgroundColor: c.page }, quiet: { flexDirection: 'row', justifyContent: 'space-evenly' },
}));
