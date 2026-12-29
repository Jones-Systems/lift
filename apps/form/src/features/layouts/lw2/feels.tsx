// Three plain answers after a set. For the same exercise they set the weight for the next one.
import { z } from './tokens';
import { View } from 'react-native';
import { lastLog, lastWorked, type Feel } from './data';
import { T } from './text';
import { Soft, useApi } from './ui';

export const FEELS: readonly (readonly [Feel, string])[] = [['easy', 'Comfortable'], ['right', 'About right'], ['hard', 'Too much']];
export function Feels({ ask = 'How did that set feel?', stack, center }: { ask?: string; stack?: boolean; center?: boolean }) {
  const { s, act } = useApi(), felt = lastWorked(s), now = felt ? lastLog(felt)?.feel : undefined; if (!felt) return null;
  return <View style={{ gap: z.n10 }}><T quiet center={center}>{ask}</T><View style={{ flexDirection: stack ? 'column' : 'row', flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start', gap: z.n8 }}>{FEELS.map(([id, label]) => <Soft key={id} label={label} on={now === id} left={stack} disabled={!!now && now !== id} onPress={() => { if (!now) act({ type: 'feel', feel: id }); }} testID={`lw2-feel-${id}`} style={stack ? undefined : { paddingHorizontal: z.n15 }} />)}</View></View>;
}
