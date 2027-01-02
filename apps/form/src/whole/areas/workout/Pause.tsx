// A pause keeps everything where it is, and asks the two questions worth asking: is it you, or is it the workout?
import { allDone, nameOf, pause, plural, setsDone, stopWorkout } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import { ReportRow, useReport } from '../../report/in-place/start';
import { Button, Buttons, Empty, Row, Rows, SheetBody, Txt } from '../../kit';

export function Pause() {
  const { s, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), report = useReport(), live = s.live; if (!live) return <SheetBody><Empty title="No workout is open" /></SheetBody>;
  const count = setsDone(live), m = live.moves[live.at], place = allDone(live) ? 'Every movement is behind you.' : `${nameOf(m.id)}, set ${live.set + 1} of ${m.sets.length}.`;
  return <SheetBody testID="pause-sheet" footer={<Button icon="play" label="Keep going" testID="resume" onPress={back} />}>
    <Txt>{`${place} Both clocks have stopped and your place is kept.`}</Txt>
    <Rows>
      <Row icon="heart" testID="unwell" title="I’m not feeling well" sub="Ease off, move it, or get help" onPress={() => go('unwell', { from: 'workout' })} />
      <Row icon="settings-2" testID="not-right" title="This workout isn’t right for me" sub="Lighter, swap, skip or shorten" onPress={() => go('change')} />
      <Row icon="message-circle" testID="ask-coach" title="Ask Coach" sub="Talk or type" onPress={() => coach(true)} />
      <Row icon="house" testID="leave" title="Look around the app" sub="A strip above the tabs brings you back" onPress={() => home('today')} />
      {report ? <ReportRow from="under" sub="Point at what’s wrong in the workout" /> : null}
    </Rows>
    <Buttons>{count ? <Button fill kind="quiet" icon="flag" label="Finish here" spoken={`Finish here and keep ${plural(count, 'set')}`} testID="end-save" onPress={finish} /> : null}
      <Button fill kind="stop" label={count ? 'Leave, save nothing' : 'Leave the workout'} testID="end-drop" onPress={() => { home('today'); change(count ? 'Workout closed. Nothing was saved.' : 'Workout closed.', (f) => stopWorkout(pause(f, Date.now()))); }} /></Buttons>
  </SheetBody>;
}
