// After pain, feeling unwell or unsteady. Every version's lesson goes through here, so nothing in it can offer another try, a cue or an
// easier way that day: not by going back, closing and opening it again, or coming from a check or a set.
import type { ComponentType } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Fade } from '../../daylight/open/Mat';
import type { Params } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { isHurt, useLessons } from '../core/keep';
import { lessonOf, type Lesson } from '../core/lessons';
import { StopLine } from './parts';

/** The lesson, unless it hurt today. */
export function keepsShut(Open: ComponentType<{ p: Params }>): ComponentType<{ p: Params }> {
  return function LessonOrLeft({ p }) { const { kept } = useLessons(), l = lessonOf(p.lesson); return isHurt(kept, l.id) ? <Left l={l} /> : <Open p={p} />; };
}
function Left({ l }: { l: Lesson }) {
  const { close } = useLessons(), { roomy, short } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), styles = useStyles(), tight = roomy || short;
  return <View testID="lesson" style={styles.page}><View style={styles.sky}><Fade /></View>
    <ScrollView contentContainerStyle={[styles.in, { paddingTop: tight ? top + space.s24 : Math.round(height * 0.2) }]}><View style={styles.words}><Txt role="bodyStrong" tone="action">{l.title}</Txt><Txt testID="stopped" role={tight ? 'pageTitle' : 'display'} accessibilityRole="header">Leave it there for today.</Txt><Txt>Nothing was marked as done. The lesson stays in Learn for another day.</Txt></View>
      <StopLine lesson={l} /></ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom }]}><Button testID="leave" label="Close" onPress={close} /></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, sky: { position: 'absolute', top: 0, left: 0, right: 0 }, in: { paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s24 }, words: { gap: space.s8 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8 },
}));
