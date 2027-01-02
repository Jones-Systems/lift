// Coach's own word at the top of a full-screen moment, where there is no line of words at the foot.
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Steady } from './parts';
import { k } from './tokens';

export function CoachWord() { const { s, coach } = useForm(), styles = useStyles(); return <Tap testID="coach-button" label="Coach. Talk or type" open={s.nav.coach} onPress={() => coach(!s.nav.coach)} style={styles.word}><Steady to={1.3}><Txt role="bodyStrong" tone="action">Coach</Txt></Steady></Tap>; }
const useStyles = makeStyles(() => ({ word: { minHeight: k.head, justifyContent: 'center', paddingLeft: space.s16 } }));
