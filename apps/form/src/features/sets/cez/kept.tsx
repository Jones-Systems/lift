// Small things several versions share: a choice with one step back, a sample set to look at, and a switch.
import { useReducer, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { midWork, type Look, USUAL, work } from './model';
import { SetScreen } from './screens';
import { k, sp } from './tokens';
import { Glyph, Round, useSight, Words } from './ui';

/** The look that is kept, and the one before it. */
export function useLook(first: Look = USUAL) {
  const [{ now, before }, set] = useState<{ now: Look; before: Look | null }>({ now: first, before: null });
  return { look: now, before, keep: (next: Look) => set({ now: next, before: now }), undo: () => set(before ? { now: before, before: null } : { now, before }), settle: () => set({ now, before: null }) };
}
/** A real set to look at. It is a sample: logging here changes nothing in anyone's workout. */
export function SampleSet({ corner, notice, strip, onLeave }: { corner?: ReactNode; notice?: ReactNode; strip?: ReactNode; onLeave: () => void }) {
  const [w, act] = useReducer(work, midWork());
  return <SetScreen w={w} act={act} corner={corner} notice={notice} strip={strip} onDone={onLeave} />;
}
/** On or off, said in words as well as shown. */
export function Toggle({ label, on, onChange, testID, words = ['On', 'Off'] }: { label: string; on: boolean; onChange: (on: boolean) => void; testID?: string; words?: readonly [string, string] }) {
  const { skin, look } = useSight();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => onChange(!on)} testID={testID} style={({ pressed }) => [s.row, { minHeight: look.big ? k.touchBig : k.touch }, pressed && s.pressed]}>
      <Words size={18} grow="control" lead={1.25} style={s.fill}>{label}</Words>
      <View style={[s.state, { backgroundColor: on ? skin.accent : skin.mist, borderColor: on ? skin.accent : skin.edge, borderRadius: skin.button }]}>{on ? <Glyph name="check" size={18} color={skin.onAccent} /> : null}<Words bold size={16} grow="control" lead={1.2} color={on ? skin.onAccent : skin.ink}>{on ? words[0] : words[1]}</Words></View>
    </Pressable>
  );
}
/** Smaller and larger, with the present size said in words between them. */
export function Sizer({ label, name, onStep, least, most, testID }: { label: string; name: string; onStep: (by: 1 | -1) => void; least?: boolean; most?: boolean; testID: string }) {
  return <View style={s.sizer}><View style={s.fill}><Words size={18} grow="control" lead={1.25}>{label}</Words><Words size={16} grow="control" soft lead={1.25} testID={`${testID}-name`}>{name}</Words></View><Round glyph="minus" spoken={`Smaller, ${label.toLowerCase()}`} disabled={least} onPress={() => onStep(-1)} testID={`${testID}-less`} /><Round glyph="plus" spoken={`Larger, ${label.toLowerCase()}`} disabled={most} onPress={() => onStep(1)} testID={`${testID}-more`} /></View>;
}
const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 }, pressed: { opacity: k.pressed }, row: { flexDirection: 'row', alignItems: 'center', gap: sp[12] }, state: { minHeight: k.stop, minWidth: k.stop + sp[32], paddingHorizontal: sp[16], flexDirection: 'row', gap: sp[6], alignItems: 'center', justifyContent: 'center', borderWidth: k.edge }, sizer: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: k.touch },
});
