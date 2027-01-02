// Plain full-width lines for panels: something to do, and a word about it.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { sizes } from './tokens';

export function Line({ title, sub, icon, left, right, onPress, testID, tone = 'ink', open, chosen }: { title: string; sub?: string; icon?: IconName; left?: ReactNode; right?: ReactNode; onPress?: () => void; testID?: string; tone?: 'ink' | 'stop' | 'action'; open?: boolean; chosen?: boolean }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), inside = <>{(roomy && narrow ? null : left) ?? (icon ? <Icon name={icon} tone={tone === 'stop' ? 'stop' : 'action'} /> : null)}<View style={styles.grow}><Txt role="bodyStrong" tone={chosen ? 'action' : tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{typeof right === 'string' ? <Txt role="bodyStrong" tone="soft" digits>{right}</Txt> : right}{chosen ? <Icon name="check" tone="action" /> : onPress && right === undefined ? <Icon name={open === undefined ? 'chevron-right' : open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /> : null}</>;
  return onPress ? <Tap testID={testID} label={[title, sub, typeof right === 'string' ? right : ''].filter(Boolean).join('. ')} open={open} chosen={chosen} onPress={onPress} down={styles.down} style={styles.line}>{inside}</Tap> : <View testID={testID} style={styles.line}>{inside}</View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: sizes.row.minHeight, paddingVertical: space.s8, borderTopWidth: sizes.hair, borderTopColor: c.line }, down: { backgroundColor: wash.leafPale } }));
