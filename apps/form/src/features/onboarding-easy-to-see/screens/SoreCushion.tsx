// A sore spot as a cushion with its name sewn on. Tapped, the cushion hops onto the stack and leaves a ticked place
// behind; tapped again, it comes back.
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { COVERS, Pillow } from '../art/pillow';
import { Say, useLook } from '../look';
import { Hop, Settle, Tick } from '../parts';
import { lights, measure as M } from '../tokens';
import { pick as P } from './choicetokens';

/** The name tag is sewn cloth: it keeps its own colours in every light. */
const CLOTH = lights.sunny.art;

export function SoreCushion({ index, label, on, onPress, onLayout, testID }: { index: number; label: string; on: boolean; onPress: () => void; onLayout: (e: LayoutChangeEvent) => void; testID: string }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} onLayout={onLayout}
      style={({ pressed }) => [s.spot, { marginTop: P.drop[index % P.drop.length], transform: [{ rotate: P.tilt[index % P.tilt.length] }, { scale: pressed ? 0.95 : 1 }] }]}>
      <Hop on={on} lift={M.tight}>
        <Pillow cover={COVERS[index % COVERS.length]} chosen={on} style={s.cushion}>
          <View style={[s.tag, on ? null : { backgroundColor: CLOTH.cream, borderColor: c.edge, borderWidth: c.edgeWidth ? c.edgeWidth - 1 : 0 }]}>
            <Say role="strong" color={on ? c.onChosen : CLOTH.ink} style={s.shrink}>{label}</Say>
          </View>
        </Pillow>
      </Hop>
      {on ? <Chosen /> : null}
    </Pressable>
  );
}

/** "Nothing right now": no cushion needed, so it is only a tag. */
export function NoCushion({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress}
      style={({ pressed }) => [s.none, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
      <Say role="strong" color={on ? c.onChosen : c.tileInk} style={s.shrink}>{label}</Say>
      {on ? <Chosen /> : null}
    </Pressable>
  );
}

/** The tick sits on the corner, so nothing on the page shifts when it appears. */
function Chosen() {
  const { c } = useLook();
  return <View style={s.badge} pointerEvents="none"><Settle from={1.6}><Tick size={P.badge} color={c.onTick} back={c.tick} /></Settle></View>;
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  spot: { maxWidth: '100%' },
  badge: { position: 'absolute', top: P.badgeOut, right: P.badgeOut / 2 },
  cushion: { minHeight: P.cushionMin, paddingHorizontal: P.cushionPadX, paddingVertical: P.cushionPadY, justifyContent: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: M.tight, borderRadius: P.tagRadius, paddingHorizontal: P.tagPadX, paddingVertical: P.tagPadY },
  none: { minHeight: M.target, borderRadius: P.noneRadius, paddingHorizontal: M.gutter, paddingVertical: M.tight, flexDirection: 'row', alignItems: 'center', gap: M.tight, maxWidth: '100%', alignSelf: 'flex-start' },
});
