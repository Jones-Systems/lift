// The moment itself, with the phone propped up: a short countdown, very large numbers and one big stop. Nobody has to read or type.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { CheckId, Side } from '../checks';
import type { Who } from './moves';
import { Round, Sample, Shot, Under, useHigh } from './parts';
import { at } from './tokens';

const READY = 5;
export function Hold({ id, side, sided, figure, who, timed, max, at: fixed, ended, until, onBack, onDone, onHurt }: {
  id: CheckId; side: Side; sided: boolean; figure: string; who: Who; /** Counts up to how long they stayed. */ timed: boolean; /** Only a timed one ends by itself. */ max: number; /** Stands still at this second, for a picture of it. */ at?: number; ended?: boolean; onBack: () => void; onDone: (seconds: number) => void; /** Something hurts: in view the whole time. */ onHurt: () => void; /** When to stop, where there is no clock. */ until: string;
}) {
  const styles = useStyles(), spot = useSpot(), high = useHigh('hold'), { calm, short, roomy } = useLook(), [left, setLeft] = useState(fixed === undefined ? READY : 0), [sec, setSec] = useState(fixed ?? 0), [over, setOver] = useState(!!ended), ready = left > 0;
  useEffect(() => { if (fixed !== undefined || over) return undefined; const timer = setInterval(() => (ready ? setLeft((x) => x - 1) : timed && setSec((x) => Math.min(max, x + 1))), 1000); return () => clearInterval(timer); }, [fixed, max, over, ready, timed]);
  useEffect(() => { if (timed && sec >= max && fixed === undefined) setOver(true); }, [fixed, max, sec, timed]);
  const on = `your ${side} ${id === 'balance' ? 'leg' : 'side'}`, title = ready ? 'Get ready' : over ? (timed ? (id === 'balance' ? 'You can put it down' : 'You can come down') : 'Saved') : sided ? (id === 'hips' ? `Lift your ${side} knee` : id === 'ankles' ? `Your ${side} knee` : `On ${on}`) : id === 'shoulders' ? 'Raise both arms' : 'Your own pace', again = () => { setSec(0); setLeft(READY); setOver(false); };
  return <View testID="check-hold" style={styles.page}>
    <Under top={spot.top} high={high}><Shot muscles={!ready && !over} check={id} id={figure} who={who} playing={!ready && !over && !calm && !timed} phase={ready ? 0 : 0.4} label={who === 'you' ? 'Sample picture of you' : `The person holds ${on}`} />{who === 'you' ? <Sample /> : null}</Under>
    <View style={[styles.top, { top: spot.top }]}><Round icon="chevron-left" label="Back" testID="back" onPress={onBack} /></View>
    <View style={styles.mid}><Txt role={short || roomy ? 'sectionTitle' : 'display'} maxFontSizeMultiplier={1.3} accessibilityRole="header" style={styles.center}>{title}</Txt>
      {ready || timed ? <Txt testID="hold-number" digits maxFontSizeMultiplier={1} role="stat" style={[styles.center, short || roomy ? at.digitsShort : at.digits]} accessibilityLabel={`${ready ? left : sec} seconds`}>{String(ready ? left : sec)}</Txt> : null}
      {/* Said out loud by a screen reader only when it matters. */}
      <Txt role={!ready && !over && !timed ? 'sectionTitle' : 'meta'} tone="soft" accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.3} style={styles.center}>{ready ? 'Starts when this reaches zero' : over ? (timed ? `${sec} ${sec === 1 ? 'second' : 'seconds'}` : 'Your clip is on this phone') : timed ? `Up to ${max} seconds` : until}</Txt></View>
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}>{over ? <><Button testID="hold-next" label="Next" style={short ? at.stopShort : at.stop} onPress={() => onDone(sec)} /><Button kind="plain" testID="hold-again" label="Do it again" onPress={again} /></> : <Button testID="hold-stop" label={ready ? 'Cancel' : 'Stop'} kind={ready ? 'quiet' : 'main'} style={short ? at.stopShort : at.stop} onPress={() => (ready ? onBack() : setOver(true))} />}{over ? null : <Button kind="quiet" testID="hold-hurt" label="Something hurts" onPress={onHurt} />}</View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, top: { position: 'absolute', ...at.top, flexDirection: 'row' }, mid: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: size.gutter, gap: space.s8 }, center: { textAlign: 'center' as const }, foot: { paddingHorizontal: size.gutter, gap: space.s8 },
}));
