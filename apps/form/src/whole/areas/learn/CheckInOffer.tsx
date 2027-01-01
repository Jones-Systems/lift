// For the start of a workout: a small offer to see how a goal feels now, only when one is due and uses a part trained that day.
// Renders nothing otherwise. Place it where the workout begins: `<CheckInOffer />`. It reads the open workout, or today's.
import { View } from 'react-native';
import { addDays, TODAY } from '../../core/dates';
import { todays } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { dueGoals, partsOf, useLearn } from './data';

export function CheckInOffer({ moves }: { /** What is trained. Today's workout when left out. */ moves?: readonly { id: string }[] }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), [, keep] = useLearn(), due = dueGoals(s, partsOf(moves ?? s.live?.moves ?? todays(s)?.moves ?? []));
  if (!due.length) return null;
  return <View testID="check-in-offer" style={styles.card}><View style={styles.top}>{roomy ? null : <Pic id={due[0].move} />}<View style={styles.grow}><Txt role="bodyStrong">{due.length > 1 ? `How do ${due.length} of your goals feel now?` : 'How does this feel now?'}</Txt><Txt role="meta" tone="soft">{`${due.map((t, i) => (i ? `${t.name[0].toLowerCase()}${t.name.slice(1)}` : t.name)).join(', ')}. About ${due.length > 2 ? 'two minutes' : 'a minute'}.`}</Txt></View></View>
    <View style={styles.row}><Button small fill testID="offer-go" label="Check in" onPress={() => go('check-in', { from: 'workout' })} /><Button small fill kind="quiet" testID="offer-later" label="Not today" onPress={() => keep({ notBefore: addDays(TODAY, 7) }, 'Check-in moved to next week.')} /></View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({ card: { backgroundColor: c.panel, borderRadius: size.card, padding: space.s16, gap: space.s12 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, grow: { flex: 1, minWidth: 0 }, row: { flexDirection: roomy ? 'column' : 'row', gap: space.s8 } }));
