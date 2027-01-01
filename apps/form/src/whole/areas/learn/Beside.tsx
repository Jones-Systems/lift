// What to say beside something this person can do with help, or would rather skip. Nothing when it is simply fine.
import { View } from 'react-native';
import type { Answer } from '../../core/care';
import { Icon, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';

export function Beside({ said, plain }: { said: Pick<Answer, 'is' | 'why' | 'help'>; /** On a tinted card already. */ plain?: boolean }) {
  const styles = useStyles(), words = said.is === 'help' ? said.help : said.is === 'rather' ? `${said.why}. This one is up to you.` : null;
  return words ? <View testID="beside" style={[styles.line, !plain && styles.panel]}><Icon name={said.is === 'help' ? 'shield-check' : 'info'} tone="action" box={size.iconSmall} /><Txt role="bodyStrong" style={styles.grow}>{words}</Txt></View> : null;
}
const useStyles = makeStyles(({ c }) => ({ line: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, panel: { backgroundColor: c.chosen, borderRadius: size.small, paddingVertical: space.s12, paddingHorizontal: space.s16 }, grow: { flex: 1, minWidth: 0 } }));
