// One movement beside its words, for a page that is about that movement. The details go wherever the person leaves room.
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { makeStyles, space, useLook } from '../../whole/look';
import { fitIn } from './fit';
import { partsOf } from './parts';
import { Stand, useSeam } from './Stand';
import { k } from './tokens';

export function Aside({ id, mirror, tint, h, children, detail, lineTo, warm = true, seen }: { id: string; mirror?: boolean; tint?: string; /** At least this tall. */ h: number; children: ReactNode; /** Large numbers, under the words or where the person is not. */ detail?: ReactNode; /** How far down the words the line ends. */ lineTo?: number | null; warm?: boolean; /** The height that shows at once. The person never stands below it. */ seen?: number }) {
  const { roomy, short } = useLook(), { seam, gap, edge, width } = useSeam(), [low, setLow] = useState(0), [more, setMore] = useState(0), styles = useStyles(), least = short ? k.bandShort : k.bandLeast;
  const close = short || (!!seen && seen < k.stageLeast), way = useMemo(() => fitIn(id, width, h, seam, { only: close ? 'stand' : undefined, band: least }).way, [close, h, id, least, seam, width]), lies = way === 'lie', tall = Math.max(h, low + space.s12 + (lies ? least : more ? more + space.s16 : 0)), band = Math.round(Math.max(least, Math.min(k.bandMost, tall - low - space.s8))), stage = seen && !lies ? Math.min(tall, seen) : tall;
  const side = (wide: boolean) => (wide ? { left: edge, right: edge } : mirror ? { left: edge, right: seam + gap } : { left: seam + gap, right: edge });
  return <View style={{ height: tall }}><Stand mirror={mirror} tint={tint} id={id} w={width} h={stage} band={band} upright={!lies} hold warm={warm} muscle={partsOf(id)[0]} to={lineTo && !roomy && !mirror ? { x: seam + gap, y: lineTo } : null} />
    <View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[styles.at, styles.top, side(roomy && lies)]}>{children}</View>
    {detail ? <View onLayout={(e) => setMore(e.nativeEvent.layout.height)} style={[styles.at, lies && !roomy ? [styles.top, { [mirror ? 'right' : 'left']: edge, width: seam - edge - space.s8 }] : [styles.foot, side(false)], lies && roomy && styles.none]}>{detail}</View> : null}</View>;
}
const useStyles = makeStyles(() => ({ at: { position: 'absolute' }, top: { top: 0 }, foot: { bottom: space.s8 }, none: { display: 'none' } }));
