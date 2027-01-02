// The main button and the line to type in. Until something is picked or typed, the button waits in pale green with dark words.
import { type ComponentProps, type ReactNode } from 'react';
import { View } from 'react-native';
import { Button as Shared, Field, Icon, Tap } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { sizes } from './tokens';

export function Button(p: ComponentProps<typeof Shared>) { return p.disabled ? <Shared {...p} kind={p.kind === 'plain' ? 'plain' : 'quiet'} style={[p.style, sizes.full]} /> : <Shared {...p} />; }
/** One line to type in, and Send beside it. */
export function Writer({ value, onChange, onSend, label, placeholder = label, testID, leading, focus }: { value: string; onChange: (words: string) => void; onSend: (words: string) => void; label: string; placeholder?: string; testID: string; /** A control before the words. */ leading?: ReactNode; /** Ready to type at once. */ focus?: boolean }) {
  const styles = useStyles(), words = value.trim(), send = () => { if (words) onSend(words); };
  return <View style={styles.row}>{leading}<View style={styles.grow}><Field hideLabel label={label} placeholder={placeholder} value={value} onChangeText={onChange} onSubmitEditing={send} submitBehavior="submit" returnKeyType="send" autoFocus={focus} testID={`${testID}-input`} style={styles.input} /></View>
    <Tap testID={`${testID}-send`} label="Send" disabled={!words} onPress={send} style={[styles.round, words ? styles.ready : null]}><Icon name="send" tone={words ? 'onAction' : 'ink'} /></Tap></View>;
}
const useStyles = makeStyles(({ c }) => ({ row: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, grow: { flex: 1, minWidth: 0 }, input: { ...sizes.writer, borderRadius: size.radius, paddingHorizontal: space.s20 }, round: { ...sizes.send, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, ready: { backgroundColor: c.action } }));
