// The hand-over from first launch: two equal ways to start, side by side. Later it is where someone picks up again.
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button } from '../../whole/kit';
import { makeStyles, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { BEFORE, DOORS } from '../before';
import { figureOf } from '../checks';
import { useCheck } from '../useCheck';
import { Arriving, Doors } from './Doors';
import { stood } from './moves';
import { AnswerShot, Duo, On, Screen, Shot, toneOf, useHigh, useWide } from './parts';

export function Start({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, home, s, say } = useForm(), high = useHigh(), { roomy, short } = useLook(), spot = useSpot(), styles = useStyles(), next = k.next, wide = useWide(next?.id ?? 'hips');
  // Only someone standing there: nothing that looks like a workout.
  const still = <On tone="found"><Shot id={stood('aside')} phase={0.001} label="Someone standing" /></On>;
  // A warning sign, or a pain first launch heard about that has to be looked at. Nothing is asked of them until then.
  if (s.profile.onHold) return <Screen testID="check-start" title="Your checks can wait" line="Workouts wait too, until a clinician says you’re fine to start. This will be here afterwards." onBack={() => home()} high={high} pictures={still}
    footer={<><Button testID="start-home" label="Go to Today" onPress={() => home()} /><Button kind="plain" testID="start-help" label="When to get help" onPress={() => { home(); go('get-help'); }} /></>} />;
  if (k.unwell) return <Screen testID="check-start" title="Come back when you feel well" line={k.doneCount ? 'What you did is kept. Rest today.' : BEFORE.notWell} onBack={() => home()} high={high} pictures={still}
    footer={<><Button testID="start-home" label="Go to Today" onPress={() => home()} /><Button kind="plain" testID="start-again" label="I feel well again" onPress={() => { k.patch({ unwell: false, ready: false }); go('check-before'); }} /></>} />;
  if (next && k.doneCount) return <Screen testID="check-start" title="Pick up where you stopped" line={`Next is ${next.name.toLowerCase()}. ${k.left.length === 1 ? 'It’s the last one.' : `${k.left.length} left, and you can stop again any time.`}`} onBack={() => home()} high={high}
    pictures={<On tone={toneOf(next.id)}><Duo high={high} wide={wide}><Shot playing id={figureOf(s, next.id, 'left')} /><Shot playing id={figureOf(s, next.id, 'right')} /></Duo></On>}
    footer={<><Button testID="start-on" label="Keep going" onPress={() => go(k.ready ? 'check-do' : 'check-before', { id: next.id })} /><Button kind="plain" testID="start-see" label="See what you’ve done" onPress={() => go('check-seen')} /></>} />;
  if (!next) return <Screen testID="check-start" title="Your checks are done" line="See your left beside your right, and what it changes." onBack={() => home()} high={high} pictures={<Duo high={high}><AnswerShot check="shoulders" side="left" answer={k.said.shoulders?.left} beside={k.said.shoulders?.right} /><AnswerShot check="shoulders" side="right" answer={k.said.shoulders?.right} beside={k.said.shoulders?.left} /></Duo>} footer={<Button testID="start-see" label="See both sides" onPress={() => go('check-seen')} />} />;
  return <View testID="check-start" style={styles.page}><Arriving><Doors top={spot.top} bottom={spot.bottom} title={DOORS.title} foot={DOORS.same} high={Math.round(high * (roomy ? 0.8 : short ? 0.64 : 0.86))}
    items={[
      { testID: 'start-check', title: DOORS.check.name, sub: DOORS.check.sub, button: 'Do the checks', picture: <Shot playing id={figureOf(s, 'shoulders')} />, onPress: () => go('check-before') },
      { testID: 'start-easy', title: DOORS.easy.name, sub: DOORS.easy.sub, button: 'Start easy', picture: <On tone="strong"><Shot playing id="sit-to-stand" /></On>, onPress: () => { k.patch({ later: true }); home(); say('You’re set. The checks stay on Progress for any day.'); } },
    ]} /></Arriving></View>;
}
const useStyles = makeStyles(({ c }) => ({ page: { flex: 1, backgroundColor: c.panel } }));
