// The one place for "how does this feel now?" at the start of a workout. The learning area knows when a check-in is due and for what
// (`learn/CheckInOffer.tsx` is the same offer as a card). Here it is one small button, so the person and the cues keep their room.
import { pause } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Row } from '../../kit';
import { makeStyles } from '../../look';
import { dueGoals, partsOf } from '../learn/data';

function useDue() {
  const { s, set, go } = useForm(), due = dueGoals(s, partsOf(s.live?.moves ?? []));
  // The workout's clock waits. It goes on when they come back.
  return { due, open: () => { set((f) => pause(f, Date.now())); go('check-in', { from: 'workout' }); }, minutes: due.length > 2 ? 2 : 1 };
}
export function CheckInSpot({ brief }: { /** Without the minutes, when the text is large. */ brief?: boolean }) {
  const { due, open, minutes } = useDue(), styles = useStyles(); if (!due.length) return null;
  return <Button small kind="quiet" testID="check-in-spot" label={brief ? 'Check in' : `Check in, ${minutes} min`} spoken={`Check in on ${due.length > 1 ? 'your goals' : 'your goal'}, about ${minutes} min. You can skip this.`} onPress={open} style={styles.offer} />;
}
/** The same way in, from the list of changes. */
export function CheckInRow() {
  const { due, open, minutes } = useDue(); if (!due.length) return null;
  return <Row icon="target" testID="check-in-row" title="Check in on your goals" sub={`${due.map((t) => t.name).join(', ')}. About ${minutes} min.`} onPress={open} />;
}
const useStyles = makeStyles(({ c }) => ({ offer: { backgroundColor: c.panel } }));
