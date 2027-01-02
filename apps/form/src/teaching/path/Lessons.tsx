// The whole course on one body: what you know now, what comes next and what comes later, by part. Choosing a lesson moves the person
// into it. Any lesson opens at any time.
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Curve, Ground } from '../../daylight/open/Mat';
import { k as open } from '../../daylight/open/tokens';
import { daysBetween, TODAY } from '../../whole/core/dates';
import type { Params } from '../../whole/core/types';
import { useForm } from '../../whole/core/store';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { isDone, lastDone, notesOf, sayOften, useLessons } from '../core/keep';
import type { Lesson } from '../core/lessons';
import { Actor, useActor } from './Actor';
import { adds, comesNext, courseBeat, dayOf, nameFor, parts, sayKnown, sayNote, start } from './course';
import { k, sizes } from './tokens';

export function Lessons({ p }: { p: Params }) {
  const { kept, lessons, open: openIt } = useLessons(), { go, back } = useForm(), spot = useSpot(), styles = useStyles(), { width: w, roomy, short } = useLook(), { height } = useWindowDimensions(), next = comesNext(kept), isNext = (l: Lesson) => next?.lesson.id === l.id && next.kind !== 'again';
  const [id, setId] = useState(() => lessons.find((l) => l.id === p.lesson)?.id ?? (next?.lesson ?? lessons[0]).id), lesson = lessons.find((l) => l.id === id)!, first = useMemo(() => courseBeat(kept, lesson), []), a = useActor(first, spot.showing); // eslint-disable-line react-hooks/exhaustive-deps
  const h = Math.round(height * (roomy ? k.courseRoomy : short ? k.courseShort : k.course)), box = { w, h: Math.round(w * k.tall) }, head = short ? k.topShort : k.top - space.s8, room = h - head + space.s16, scale = Math.min(1, room / box.h), pick = (l: Lesson) => { if (l.id === id) return; setId(l.id); a.go(courseBeat(kept, l)); };
  const word = (l: Lesson) => (kept.at?.id === l.id ? 'Part way' : isDone(kept, l.id) ? dayOf(lastDone(kept, l.id)!) : isNext(l) ? 'Next' : 'Later');
  return <View testID="lessons" style={styles.page}>
    <View style={[styles.stage, { height: h }]}><Ground w={w} h={h} disc={{ x: w / 2, y: head + room * 0.48, r: Math.min(w * open.discWide, room * open.disc) }} />
      <View style={[styles.person, { transform: [{ translateY: head - space.s16 + (room - box.h) / 2 }, { scale }] }]}><Actor a={a} w={box.w} h={box.h} turns drawn={scale} label={`${lesson.title}, shown by a person`} /></View><View style={styles.edge}><Curve /></View></View>
    {spot.canBack ? <View style={styles.back}><IconButton icon="chevron-left" label="Back" testID="back" bare onPress={back} /></View> : null}
    <ScrollView testID="lessons-scroll" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.body, { paddingBottom: spot.bottom }]}>
      <View style={styles.head}><Txt role="pageTitle" accessibilityRole="header">How you move</Txt><Txt>{sayKnown(kept)}</Txt>
        <View style={styles.begin}>{next ? <Button small testID="start-next" label={next.kind === 'resume' ? 'Carry on' : next.kind === 'again' ? `Look again at ${nameFor(next.lesson.id)}` : `Start ${nameFor(next.lesson.id)}`} onPress={() => openIt(next.lesson.id, next.kind === 'again' ? { again: '1' } : {})} /> : null}
        <Tap testID="often" label={`How often a lesson comes up: ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="bodyStrong" tone="action" style={styles.shrink}>{kept.often ? sayOften(kept) : 'Choose how often'}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap></View></View>
      {parts.map((part) => <View key={part.group} style={styles.part}><Txt role="sectionTitle" accessibilityRole="header">{part.group}</Txt><View style={styles.list}>{part.lessons.map((l) => { const on = l.id === id, done = isDone(kept, l.id), notes = notesOf(kept, l.id).slice(0, 3), old = done && daysBetween(lastDone(kept, l.id)!, TODAY) > 0; return <View key={l.id} style={[styles.one, on && styles.on]}>
        <Tap testID={`row-${l.id}`} open={on} label={`${l.title}. ${word(l)}`} onPress={() => pick(l)} style={[styles.row, roomy && styles.rowTall]}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>{l.title}</Txt>{isNext(l) ? <View style={styles.next}><Txt role="caption" tone="onAction" maxFontSizeMultiplier={1.3}>{word(l)}</Txt></View> : <Txt role="meta" tone="soft" digits>{word(l)}</Txt>}</Tap>
        {on ? <View style={styles.more}><Txt>{done ? l.remember : l.point}</Txt>{notes.map((n) => <View key={n.date} style={roomy ? undefined : styles.note}><Txt role="meta" tone="soft" digits style={roomy ? undefined : styles.when}>{dayOf(n.date)}</Txt><Txt role="meta" style={styles.shrink}>{sayNote(l, n)}</Txt></View>)}{done ? null : <Txt role="meta" tone="soft">{adds(l.id)}</Txt>}
          <View style={styles.ways}><Button small testID="start" label={kept.at?.id === l.id ? 'Carry on' : done ? 'See it again' : 'Start'} spoken={`${done ? 'See it again' : 'Start'}: ${start(nameFor(l.id))}`} onPress={() => openIt(l.id)} />{old && notes.length ? <Button small kind="quiet" testID="again" label="Just try it" onPress={() => openIt(l.id, { again: '1' })} /> : null}</View></View> : null}
      </View>; })}</View></View>)}
    </ScrollView>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, stage: { overflow: 'hidden' }, person: { position: 'absolute', left: 0, top: 0 }, edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: open.curve }, back: { position: 'absolute', left: space.s12, top: k.topShort, borderRadius: size.target, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 },
  body: { paddingHorizontal: size.gutter, gap: space.s24, paddingTop: space.s4 }, head: { gap: space.s4 }, begin: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s16, rowGap: space.s4, paddingTop: space.s8 }, often: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target }, part: { gap: space.s4 }, list: { marginHorizontal: -space.s12 }, one: { ...sizes.lit }, on: { backgroundColor: c.chosen },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingHorizontal: space.s12, paddingVertical: space.s8 }, rowTall: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s4 }, next: { ...sizes.next, backgroundColor: c.action, paddingHorizontal: space.s12, justifyContent: 'center' }, more: { paddingHorizontal: space.s12, paddingBottom: space.s12, gap: space.s8 }, note: { flexDirection: 'row', gap: space.s12 }, when: sizes.when, ways: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s4 },
}));
