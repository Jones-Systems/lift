// A question or a list with someone beside it. They stay in view, and say what the last answer means, while the words scroll past.
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Arrive, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Steady } from './parts';
import { Stand, useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

export type Act = { id: string; /** Nobody has answered yet, so they wait. */ still?: boolean; says?: string; sub?: string };
export function Split({ who, tint = tone.today, fill, full, children, testID, mirror, playing = true, pad = 0, wide }: { who: Act; tint?: string; /** What runs out of the field, and how much is left of it. */ fill?: string; full?: number; children?: ReactNode; testID: string; /** Stands on the right. */ mirror?: boolean; playing?: boolean; /** Kept free under the words. */ pad?: number; /** With the largest words the list needs the whole width, so they stand over it. */ wide?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), { seam, gap, edge, width } = useSeam(), [h, setH] = useState(0), [said, setSaid] = useState(0), field = mirror ? { left: width - seam, width: seam } : { left: 0, width: seam };
  if (wide && roomy) return <ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.split} contentContainerStyle={{ paddingBottom: space.s24 + pad }}><View style={{ height: k.over2 }}><Stand id={who.id} w={width} h={k.over2} upright tint={tint} {...(who.still ? { playing: false, phase: 0, warm: false } : { playing })} />{who.says ? <View style={[styles.beside, { left: seam + gap, right: edge }]}><Steady to={k.chrome}><Txt role="bodyStrong" testID="act-says" accessibilityLiveRegion="polite">{who.says}</Txt></Steady></View> : null}</View><View style={{ paddingHorizontal: edge, paddingTop: space.s8 }}>{children}</View></ScrollView>;
  return <View testID={`${testID}-split`} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))} style={styles.split}>
    {h ? <Stand id={who.id} w={width} h={h} top={said} upright mirror={mirror} tint={tint} fill={fill} full={full} {...(who.still ? { playing: false, phase: 0, warm: false } : { playing })} /> : null}
    {who.says ? <View pointerEvents="none" onLayout={(e) => setSaid(Math.round(e.nativeEvent.layout.height))} style={[styles.says, field, mirror ? { paddingLeft: space.s16, paddingRight: edge } : { paddingLeft: edge, paddingRight: space.s8 }]}><Arrive key={who.says} fast rise={6}><Steady to={k.chrome}><Txt role="bodyStrong" testID="act-says" accessibilityLiveRegion="polite">{who.says}</Txt>{who.sub && !roomy ? <Txt role="meta">{who.sub}</Txt> : null}</Steady></Arrive></View> : null}
    <ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={[styles.words, mirror ? { left: 0, right: seam } : { left: seam, right: 0 }]} contentContainerStyle={{ paddingLeft: mirror ? edge : gap, paddingRight: mirror ? gap : edge, paddingTop: space.s8, paddingBottom: space.s24 + pad }}>{children}</ScrollView></View>;
}
const useStyles = makeStyles(() => ({ split: { flex: 1, marginTop: space.s12, overflow: 'hidden' }, says: { position: 'absolute', top: 0, paddingTop: space.s16, ...sizes.fieldEnd }, words: { position: 'absolute', top: 0, bottom: 0 }, beside: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' } }));
