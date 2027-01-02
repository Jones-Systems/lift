// What the red and the blue on the person mean, in words: the main muscle and the ones that help. Goes beside anyone large who is exercising.
import { View } from 'react-native';
import { working } from '../daylight/shared/tokens';
import { movementById } from '../movements/data/movements';
import { muscles } from '../movements/data/muscles';
import { Txt } from '../whole/kit';
import { key } from './tokens';

export function Muscles({ id, most = 2, column }: { /** A movement or a figure. */ id: string; /** How many of each to name. */ most?: number; column?: boolean }) {
  const m = movementById[id]; if (!m?.main.length) return null;
  const rows = [{ words: m.main.slice(0, most), color: working.main[1], does: 'Main' }, { words: m.also.slice(0, most), color: working.help[1], does: 'Helping' }].filter((x) => x.words.length);
  return <View testID="muscles" style={column ? key.column : key.row}>{rows.map((x) => { const said = x.words.map((w, i) => (i ? muscles[w].name.toLowerCase() : muscles[w].name)).join(', '); return <View key={x.does} accessible accessibilityLabel={`${x.does}: ${said}`} style={key.one}><View style={[key.dot, { backgroundColor: x.color }]} /><Txt role="meta" maxFontSizeMultiplier={1.5}>{said}</Txt></View>; })}</View>;
}
