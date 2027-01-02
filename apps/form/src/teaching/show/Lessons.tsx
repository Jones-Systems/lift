// Where past lessons live. One large person leads the page. A part of the body brings its movement to the person, with what you noticed
// and when beside it. A day you tried it puts the person where you said you were.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { Curve } from '../../daylight/open/Mat';
import { k as app } from '../../daylight/open/tokens';
import { shortDate, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Icon, IconButton, Row, Rows, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { LEFT } from '../base/parts';
import { isDone, isHurt, lastDone, notesOf, sayOften, useLessons, type NoteOf } from '../core/keep';
import { lessonOf, type Beat } from '../core/lessons';
import { Beside, Body } from './Body';
import { useMove } from './hold';
import { parts, poseOf, pullOf, sayNote } from './say';
import { k, sizes } from './tokens';

export function Lessons({ p }: { p: Params }) {
  const { kept, next, open } = useLessons(), { go, back } = useForm(), { calm, width, short, roomy } = useLook(), on = useShowing(), spot = useSpot(), { height } = useWindowDimensions(), styles = useStyles();
  const recent = [...kept.notes].sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.lesson ?? next?.lesson.id ?? 'ankles', [id, setId] = useState(() => lessonOf(p.lesson ?? recent).id), l = lessonOf(id), part = parts.find((x) => x.lessons.includes(l.id))!, notes = notesOf(kept, l.id), [day, setDay] = useState<string | null>(null);
  /** A lesson that isn't for everyone says so first. Until then the person only stands. */ const hurt = isHurt(kept, l.id), /* On a day it hurt the person stands too, and nothing says what to do. */ waits = hurt || (!!l.stopFirst && !isDone(kept, l.id)), pull = pullOf(l, false), beat: Beat = { show: pull.show, marks: pull.marks?.map((m) => ('word' in m ? { ...m, word: undefined } : m)), face: pull.face }, move = useMove({ key: `learn-${l.id}`, show: pull.show, calm, nudges: !waits, on }), h = Math.round(height * (short ? k.pageShort : roomy ? k.bodyRoomy : k.page)), head = spot.top + size.target, /** A small person's feet stay clear of the page's edge, so the handle is never half hidden. */ high = h - head - (short || roomy ? app.curve + space.s8 : app.curve * k.half);
  const seen = !roomy && !short, shift = seen ? width * k.learnAt : 0, done = isDone(kept, l.id), last = lastDone(kept, l.id);
  const pick = (to: typeof l.id) => { setId(to); setDay(null); }, look = (n: NoteOf) => { setDay(n.date); const a = n.onLeft && n.onLeft !== n.onRight ? { ...poseOf(n.onLeft), side: 'left' as const } : poseOf(n.onRight ?? n.answer); if (a) move.to(a.share ?? 0, a.side); };
  // The chosen part is always in view in its row.
  const row = useRef<ScrollView>(null), spots = useRef<Record<string, number>>({}), reach = (x: string, still = false) => row.current?.scrollTo?.({ x: Math.max(0, (spots.current[x] ?? 0) - size.gutter * 2), animated: !still && !calm });
  useEffect(() => { reach(part.id); }, [part.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const past = <View style={styles.notes}>{notes.some((n) => n.answer !== 'skip') ? <Txt role="meta" tone="soft" style={styles.asked}>{l.noticed.ask}</Txt> : null}{notes.length ? notes.slice(0, 3).map((n) => <Tap key={n.date} testID={`noted-${n.date}`} chosen={day === n.date} label={`${shortDate(n.date)}. ${sayNote(l, n).join('. ')}`} hint="Shows it on the person" onPress={() => look(n)} style={[styles.past, day === n.date && styles.pastOn]}><Txt role="meta" tone="soft">{n.date === TODAY ? 'Today' : shortDate(n.date)}</Txt>{sayNote(l, n).map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>)}</Tap>) : <View style={styles.past}><Txt role="meta" tone="soft">{done && last ? shortDate(last) : 'Not tried yet'}</Txt>{done ? <Txt role="bodyStrong">Done</Txt> : null}</View>}</View>;
  return <View testID="lessons" style={styles.page}>
    <ScrollView testID="lessons-scroll" contentContainerStyle={{ paddingBottom: spot.bottom }}>
      <View style={{ height: h }}><Ground w={width} h={h} disc={{ x: width / 2 + shift, y: head + high * 0.52, r: Math.min(width * k.disc, high * k.disc) }} />
        <View style={{ height: head }} /><View style={{ marginLeft: shift, marginRight: -shift }}><Body testID="lessons-body" still={waits} scrolls move={move} beat={beat} at={pull.at} w={width} h={high} word={pull.word} say={(x) => (x < k.low ? pull.low : x < k.high ? pull.mid : pull.high)} /></View>
        {seen ? <View pointerEvents="box-none" style={[styles.beside, { top: head + space.s8 }]}><Txt role="sectionTitle">{part.label}</Txt>{past}</View> : null}
        {waits ? null : <Beside move={move} show={beat.show} style={{ bottom: app.curve + space.s8 }} />}<View pointerEvents="none" style={styles.curve}><Curve /></View></View>
      <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.parts} accessibilityRole="radiogroup" accessibilityLabel="Part of the body">{parts.map((x) => <View key={x.id} onLayout={(e) => { spots.current[x.id] = e.nativeEvent.layout.x; if (x.id === part.id) reach(x.id, true); }}><Tap role="radio" testID={`part-${x.id}`} label={`${x.label}${x.lessons.some((y) => isDone(kept, y)) ? ', done before' : ''}`} chosen={x.id === part.id} onPress={() => pick(x.lessons[0])} style={[styles.part, x.id === part.id && styles.partOn]}><Txt role="bodyStrong" tone={x.id === part.id ? 'onAction' : 'ink'} maxFontSizeMultiplier={k.chipMost}>{x.label}</Txt></Tap></View>)}</ScrollView>
      <View style={styles.body}>
        {seen ? null : past}
        <View style={styles.one}><Txt role="exerciseTitle" accessibilityRole="header">{l.title}</Txt>{done && !hurt ? <Txt>{l.remember}</Txt> : null}{hurt ? <Txt role="bodyStrong" tone="care" testID="left">{LEFT}</Txt> : <Button testID="open-lesson" kind={done ? 'quiet' : 'main'} label={kept.at?.id === l.id ? 'Go on' : done ? 'Do it again' : 'Start the lesson'} onPress={() => open(l.id)} />}</View>
        {part.lessons.length > 1 ? <View>{part.lessons.filter((x) => x !== l.id).map((x) => <Tap key={x} testID={`also-${x}`} label={`${part.label}: ${lessonOf(x).title}`} onPress={() => pick(x)} style={styles.also}><View style={styles.grow}><Txt role="meta" tone="soft">{`Also about ${part.label.toLowerCase()}`}</Txt><Txt role="bodyStrong">{lessonOf(x).title}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</View> : null}
        <Rows>{next && next.lesson.id !== l.id ? <Row testID="next-lesson" title={next.lesson.title} sub={next.kind === 'resume' ? 'Where you left off' : next.kind === 'again' ? 'Worth another look' : 'Next'} onPress={() => open(next.lesson.id)} /> : null}<Row testID="lessons-often" title="How often one comes up" sub={sayOften(kept)} onPress={() => go('lesson-often')} /></Rows>
      </View>
    </ScrollView>
    <View style={[styles.head, { top: spot.top }]}>{spot.canBack ? <View style={styles.round}><IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} /></View> : null}</View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, head: { position: 'absolute', left: space.s12 }, round: { backgroundColor: c.panel, borderRadius: size.target / 2 }, curve: { position: 'absolute', left: 0, right: 0, ...sizes.curve },
  beside: { position: 'absolute', left: size.gutter, ...sizes.notes, gap: space.s8 }, asked: { paddingHorizontal: space.s8 }, notes: { gap: space.s4, marginLeft: -space.s8 }, past: { paddingHorizontal: space.s8, paddingVertical: space.s4, borderRadius: size.small, minHeight: size.target }, pastOn: { backgroundColor: c.panel },
  parts: { paddingHorizontal: size.gutter, gap: space.s8, paddingVertical: space.s4 }, part: { minHeight: size.target, borderRadius: size.target / 2, paddingHorizontal: space.s16, justifyContent: 'center', backgroundColor: c.quiet }, partOn: { backgroundColor: c.action },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s20, gap: space.s24 }, one: { gap: space.s12 }, also: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button },
}));
