// The whole course on one body. The person stands on one side with the parts of the course beside them. Choosing a part moves the person
// into it and shows its lessons below. Nothing is locked, and any lesson opens at any time.
import { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { wash } from '../../daylight/shared/tokens';
import { daysBetween, TODAY } from '../../whole/core/dates';
import type { Params } from '../../whole/core/types';
import { useForm } from '../../whole/core/store';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { BACK, LEFT } from '../base/parts';
import { isDone, isHurt, lastDone, notesOf, sayOften, useLessons } from '../core/keep';
import type { Lesson } from '../core/lessons';
import { Actor, useActor } from './Actor';
import { adds, comesNext, courseBeat, dayOf, nameFor, parts, sayKnown, sayNote, start } from './course';
import { k, sizes } from './tokens';

export function Lessons({ p }: { p: Params }) {
  const { kept, lessons, open: openIt } = useLessons(), { go, back } = useForm(), spot = useSpot(), styles = useStyles(), { c, palette, width: w, roomy, short, narrow } = useLook(), { height } = useWindowDimensions(), next = comesNext(kept), isNext = (l: Lesson) => next?.lesson.id === l.id && next.kind !== 'again';
  const [id, setId] = useState(() => lessons.find((l) => l.id === p.lesson)?.id ?? (next?.lesson ?? lessons[0]).id), lesson = lessons.find((l) => l.id === id)!, first = useMemo(() => courseBeat(kept, lesson), []), a = useActor(first, spot.showing), here = parts.find((x) => x.group === lesson.group)!; // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (l: Lesson) => { if (l.id === id) return; setId(l.id); a.go(courseBeat(kept, l)); }, tall = Math.round(height * (roomy ? k.courseRoomy : short ? k.courseShort : k.course)), box = { w, h: Math.round(w * k.tall) }, scale = (tall * k.courseFit) / box.h, middle = roomy ? w / 2 : w * k.courseAt;
  const word = (l: Lesson) => (isHurt(kept, l.id) ? LEFT : kept.at?.id === l.id ? 'Part way' : isDone(kept, l.id) ? dayOf(lastDone(kept, l.id)!) : isNext(l) ? 'Next' : ''), known = (part: typeof here) => part.lessons.every((l) => isDone(kept, l.id));
  const names = <View accessibilityRole="tablist" style={roomy ? styles.wraps : styles.names}>{parts.map((part) => { const on = part.group === here.group; return <Tap key={part.group} role="tab" testID={`part-${part.group.replace(/\W+/g, '-').toLowerCase()}`} chosen={on} label={`${part.group}${known(part) ? '. You know this' : part.lessons.some(isNext) ? '. Next' : ''}`} onPress={() => pick(part.lessons.find((l) => isNext(l)) ?? part.lessons.find((l) => !isDone(kept, l.id)) ?? part.lessons[0])} style={[styles.name, on && styles.named]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={styles.shrink}>{part.group}</Txt>{known(part) ? <Icon name="check" tone={on ? 'onAction' : 'action'} box={size.iconSmall} /> : null}</Tap>; })}</View>;
  return <ScrollView testID="lessons" showsVerticalScrollIndicator={false} style={styles.page} contentContainerStyle={{ paddingBottom: spot.bottom }}>
    <View style={[styles.top, { backgroundColor: palette === 'day' ? wash.aqua : c.stage, paddingTop: short ? k.topShort : k.top }]}>
      <View style={styles.head}><View style={styles.title}>{spot.canBack ? <View style={styles.back}><IconButton icon="chevron-left" label="Back" testID="back" bare onPress={back} /></View> : null}<Txt role={narrow || roomy ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header" style={styles.shrink}>How you move</Txt></View>{short || roomy ? null : <Txt>{sayKnown(kept)}</Txt>}</View>
      <View style={roomy ? null : { minHeight: tall }}>
        <View pointerEvents="none" style={[styles.disc, { left: middle - tall * k.courseDisc, top: tall * (0.5 - k.courseDisc), width: tall * k.courseDisc * 2, height: tall * k.courseDisc * 2, borderRadius: tall * k.courseDisc }]} />
        <View style={[styles.person, { transform: [{ translateX: middle - box.w / 2 }, { translateY: (tall - box.h) / 2 }, { scale }] }]}><Actor a={a} w={box.w} h={box.h} turns drawn={scale} view={{ left: box.w / 2 - middle / scale, right: box.w / 2 + (w - middle) / scale }} label={`${lesson.title}, shown by a person`} /></View>
        {roomy ? <View style={{ height: tall }} /> : null}{names}
      </View>
    </View>
    <View style={styles.list}>{[...here.lessons].sort((x, y) => Number(isNext(y)) - Number(isNext(x))).map((l) => { const on = l.id === id, done = isDone(kept, l.id), note = notesOf(kept, l.id)[0], old = done && daysBetween(lastDone(kept, l.id)!, TODAY) > 0, say = word(l), hurt = isHurt(kept, l.id); return <View key={l.id} style={[styles.one, on && styles.on]}>
      <Tap testID={`row-${l.id}`} open={on} label={`${l.title}${say ? `. ${say}` : ''}`} onPress={() => pick(l)} style={[styles.row, roomy && styles.rowTall]}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>{l.title}</Txt>{isNext(l) ? <View style={styles.next}><Txt role="caption" tone="onAction" maxFontSizeMultiplier={1.3}>{say}</Txt></View> : say ? <Txt role="meta" tone="soft" digits>{say}</Txt> : null}</Tap>
      {on ? <View style={styles.more}><Txt>{hurt ? BACK : done ? l.remember : l.point}</Txt>{note ? <Txt role="meta" tone="action" digits>{`${dayOf(note.date)}: ${sayNote(l, note)}`}</Txt> : done || hurt ? null : <Txt role="meta" tone="action">{adds(l.id)}</Txt>}
        {hurt ? null : <View style={styles.ways}><Button small testID="start" label={kept.at?.id === l.id ? 'Carry on' : done ? 'See it again' : 'Start'} spoken={`${done ? 'See it again' : 'Start'}: ${start(nameFor(l.id))}`} onPress={() => openIt(l.id)} />{old && note ? <Button small kind="quiet" testID="again" label="Just try it" onPress={() => openIt(l.id, { again: '1' })} /> : null}</View>}</View> : null}
    </View>; })}
      <Tap testID="often" label={`How often a lesson comes up: ${sayOften(kept)}. Change it`} onPress={() => go('lesson-often')} style={styles.often}><Txt role="bodyStrong" tone="action" style={styles.shrink}>{kept.often ? `How often: ${sayOften(kept).toLowerCase().replace(/on (\w)/, (_, x: string) => `on ${x.toUpperCase()}`)}` : 'Choose how often'}</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap>
    </View>
  </ScrollView>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, top: { overflow: 'hidden', paddingBottom: space.s12, gap: space.s12, ...sizes.round2 }, head: { paddingHorizontal: size.gutter, gap: space.s4 }, title: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, back: { borderRadius: size.target, backgroundColor: c.panel }, disc: { position: 'absolute', backgroundColor: c.panel, opacity: k.discSeen }, person: { position: 'absolute', left: 0, top: 0 }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 },
  names: { paddingLeft: size.gutter - space.s4, ...sizes.names, flex: 1, justifyContent: 'center', alignItems: 'flex-start' }, wraps: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: size.gutter, gap: space.s8 }, name: { ...sizes.part, paddingHorizontal: space.s16, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, named: { backgroundColor: c.action },
  list: { paddingHorizontal: space.s8, paddingTop: space.s12 }, one: { ...sizes.lit }, on: { backgroundColor: c.quiet }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingHorizontal: space.s12, paddingVertical: space.s8 }, rowTall: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s4 }, next: { ...sizes.next, backgroundColor: c.action, paddingHorizontal: space.s12, justifyContent: 'center' }, more: { paddingHorizontal: space.s12, paddingBottom: space.s12, gap: space.s8 }, ways: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s4 },
  often: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target, paddingHorizontal: space.s12 },
}));
