// The plainest panel, lesson and list that work. A version replaces them one by one.
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Teacher, useTeachClock } from '../figure/Teacher';
import type { Params } from '../../whole/core/types';
import type { Screens } from '../../whole/core/screen';
import { Button, Page, Row, Rows, Stack, Txt } from '../../whole/kit';
import { size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { lessonOf } from '../core/lessons';
import { moments, useLessons } from '../core/keep';
import { StopLine } from './parts';

export function Panel() { const { due, open, notNow } = useLessons(), { bottom } = useSpot(); return due ? <View style={{ padding: size.gutter, paddingBottom: bottom, gap: space.s12 }}><Txt role="sectionTitle">{due.lesson.title}</Txt><Button testID="panel-open" label="Show me" onPress={() => open(due.lesson.id)} /><Button testID="panel-later" kind="quiet" label="Not today" onPress={notNow} /></View> : null; }
function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), { finish, close } = useLessons(), { width } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), [i, setI] = useState(0), last = l.steps.length, beat = l.beats[Math.min(i, last - 1)], h = height * 0.42, { phase } = useTeachClock(beat.show, true);
  return <ScrollView testID="lesson" contentContainerStyle={{ paddingTop: top, paddingBottom: bottom }}><Teacher show={beat.show} marks={beat.marks} near={beat.near} face={beat.face} w={width} h={h} phase={phase} />
    <View style={{ padding: size.gutter }}><Stack><Txt role="pageTitle">{l.title}</Txt><Txt>{i < last ? l.steps[i] : l.doThis}</Txt>{i === last ? <StopLine lesson={l} /> : null}<Button testID="next" label={i < last ? 'Next' : 'Done'} onPress={() => { if (i < last) setI(i + 1); else { finish(l.id); close(); } }} /></Stack></View></ScrollView>;
}
function Lessons() { const { lessons, open } = useLessons(); return <Page testID="lessons" title="Lessons"><Rows>{lessons.map((l) => <Row key={l.id} title={l.title} onPress={() => open(l.id)} />)}</Rows></Page>; }
export const stub: Screens = { lesson: { title: 'Lesson', place: 'cover', Component: Lesson, sample: { lesson: 'ankles' }, states: { ...moments, start: moments.ankles } }, lessons: { title: 'Lessons', place: 'page', Component: Lessons, tab: 'more', states: { ...moments, start: moments.midway } } };
