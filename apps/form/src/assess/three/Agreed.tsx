// The plan is taken up. When to check again, what will be compared, and a short lesson or two.
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { addDays, daysBetween, sayDay, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Section, SheetBody, Stack, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useLesson } from '../Lesson';
import { AGAIN, AGAIN_FROM, AGAIN_TO, againOn } from '../results';
import { putBack } from '../useCheck';
import { useMarks } from './marks';
import { Choice, Choices, Link, Sky, Top } from './parts';
import { Standing, useTurn } from './Standing';
import { k } from './tokens';
import { useMap } from './useMap';

const inWeeks = (days: number) => ['four', 'five', 'six'][Math.max(0, Math.min(2, Math.round(days / 7) - 4))];
export const COMPARE = 'The same checks, with today’s answers beside the new ones.';
export function Agreed() {
  const { go, back, home, set } = useForm(), map = useMap(), marks = useMarks(map), styles = useStyles(), openLesson = useLesson(), { bottom } = useSpot(), { width } = useWindowDimensions(), { short } = useLook(), hand = useTurn(k.front - 20), date = map.again ?? againOn();
  return <Sky testID="check-agreed" tone="plan"><Top coach={false} onClose={() => home('today')} />
    <ScrollView contentContainerStyle={{ paddingBottom: bottom }}>
      <Standing w={width} h={short ? k.standHighShort : k.standHigh} hand={hand} marks={marks} words={false} />
      <Arrive style={styles.body}>
        <View style={styles.say}><Txt role="pageTitle" accessibilityRole="header">Your plan starts where you are</Txt><Button kind="plain" small icon="undo-2" testID="agreed-undo" label="Undo" spoken="Undo. Put the old plan back" onPress={() => { set(putBack); back(); }} style={styles.undo} /></View>
        <Section title={`Check again in about ${inWeeks(daysBetween(map.finished ?? TODAY, date))} weeks`}><Link icon="calendar-days" testID="again" title={sayDay(date)} sub={COMPARE} onPress={() => go('check-again')} color="aqua" /></Section>
        {map.lessons.length ? <Section title={map.lessons.length > 1 ? 'Two short lessons' : 'A short lesson'}><Stack gap="s8">{map.lessons.map((x) => <Link key={x.id} icon="book-open" testID={`lesson-${x.id}`} title={x.title} sub={`${x.because} ${x.minutes} minutes.`} onPress={() => openLesson(x.id)} />)}</Stack></Section> : null}
        <Button testID="agreed-today" label="Go to Today" onPress={() => home('today')} />
      </Arrive>
    </ScrollView></Sky>;
}
/** Four to six weeks on. Five is the usual. */
export function Again() {
  const { back } = useForm(), map = useMap(), from = map.finished ?? TODAY, now = map.again ?? againOn(from), weeks = [AGAIN_FROM, AGAIN, AGAIN_TO];
  return <SheetBody testID="check-again"><Txt tone="soft">{COMPARE}</Txt><Choices label="When to check again">{weeks.map((d) => { const date = addDays(from, d); return <Choice key={d} testID={`again-${d / 7}`} label={`In ${inWeeks(d)} weeks`} sub={sayDay(date)} on={daysBetween(date, now) === 0} onPress={() => { back(); map.setAgain(date, `Your next check is ${sayDay(date)}.`); }} />; })}</Choices></SheetBody>;
}
const useStyles = makeStyles(() => ({ body: { paddingHorizontal: size.gutter, gap: space.s32 }, say: { gap: space.s4 }, undo: { alignSelf: 'flex-start', marginLeft: -space.s8 } }));
