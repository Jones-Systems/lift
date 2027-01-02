// A sentence whose words open right under it: tap one, choose, and it closes again. For everything that is quick to change and easy to see.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Arrive } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Sentence, type Bit, type Mark } from './say';

export type Fill = { text: string; hint?: string; icon?: Mark['icon']; /** What opens under the sentence. */ panel?: (close: () => void) => ReactNode; /** Goes somewhere, or changes at once. */ onPress?: () => void };
/** `say` holds the whole sentence, with each word that can change in braces: "Show me {what} for {part}." */
export function Tell({ say, fills, role, start, testID }: { say: string; fills: Record<string, Fill>; role?: 'sectionTitle'; /** Open from the start. */ start?: string; testID?: string }) {
  const styles = useStyles(), [open, setOpen] = useState<string | null>(start ?? null), close = () => setOpen(null), shown = open ? fills[open]?.panel : undefined;
  const bits = say.split(/(\{[\w-]+\})/).filter((x) => x.trim()).map((x): Bit => { const id = /^\{(.+)\}$/.exec(x)?.[1], f = id ? fills[id] : undefined; return id && f ? { id, text: f.text, hint: f.hint, icon: f.icon, on: open === id, onPress: f.onPress ?? (() => setOpen(open === id ? null : id)) } : x.trim(); });
  return <View style={styles.all}><Sentence testID={testID} role={role} bits={bits} />{shown ? <Arrive key={open} fast rise={12} style={styles.panel}>{shown(close)}</Arrive> : null}</View>;
}
const useStyles = makeStyles(() => ({ all: { gap: space.s16 }, panel: { gap: space.s16 } }));
