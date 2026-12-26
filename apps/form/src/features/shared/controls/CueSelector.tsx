// Primary cue selector: one cue is the focus for the set and carries the active indicator (accent bar, filled
// radio and a "Primary" tag that says it in words). Basic mode shows only the chosen cue with a "Change cue"
// disclosure; Advanced lists every option with its reason. A single choice: a radio group. At large text the
// heading and its "Change cue" toggle stack, so neither is squeezed into a narrow column.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Arrive, Wash } from '../arrive';
import { Icon } from '../icons';
import type { CueOption } from './fixtures';
import { ControlButton, CText, useControls } from './skin';
import { controlLayout as L, hairline, selectionStroke, space } from './tokens';

export type CueSelectorProps = {
  cues: readonly CueOption[];
  primaryId: string;
  onChange: (id: string) => void;
  title?: string;
  testID?: string;
  /** Forces the expanded list regardless of Experience mode (gallery comparisons). */
  expanded?: boolean;
};

export function CueSelector({ cues, primaryId, onChange, title = 'Cue for this set', testID = 'cue-selector', expanded }: CueSelectorProps) {
  const { advanced, large } = useControls();
  const [open, setOpen] = useState(false);
  const primary = cues.find((cue) => cue.id === primaryId) ?? cues[0];
  if (!primary) return null;
  const showAll = expanded ?? (advanced || open);
  return (
    <View testID={testID} style={s.root}>
      <View style={large ? s.headLarge : s.head}>
        <CText role="label" tone="secondary" accessibilityRole="header" style={large ? undefined : s.headText}>{title}</CText>
        {!advanced && expanded === undefined ? (
          <ControlButton kind="quiet" compact label={open ? 'Done' : 'Change cue'} icon={open ? 'check' : 'chevron-down'} trailingIcon
            accessibilityHint={open ? 'Closes the cue list' : `Shows ${cues.length} cues`} onPress={() => setOpen((value) => !value)}
            testID={`${testID}-toggle`} />
        ) : null}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={s.list}>
        {(showAll ? cues : [primary]).map((cue, index) => (
          <Arrive key={cue.id} index={index}>
            <CueRow cue={cue} active={cue.id === primary.id} detail={showAll}
              onPress={() => { onChange(cue.id); if (!advanced) setOpen(false); }} testID={`${testID}-${cue.id}`} />
          </Arrive>
        ))}
      </View>
    </View>
  );
}

function CueRow({ cue, active, detail, onPress, testID }: { cue: CueOption; active: boolean; detail: boolean; onPress: () => void; testID: string }) {
  const { skin } = useControls();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: active, selected: active }}
      accessibilityLabel={`${cue.text}${active ? ', primary cue' : ''}`}
      accessibilityHint={detail && cue.why ? cue.why : undefined}
      onPress={onPress}
      style={({ pressed }) => [s.row, {
        borderRadius: skin.radius.small,
        backgroundColor: pressed && !active ? skin.color.sunken : skin.color.surface,
        borderColor: active ? skin.color.action : skin.color.line,
        borderWidth: active ? selectionStroke : hairline,
      }]}
    >
      <Wash on={active} color={skin.color.selection} from="left" inset={L.cue.indicatorWidth} radius={Math.max(0, skin.radius.small - selectionStroke)} />
      <View style={s.barSlot}>
        {active ? <Arrive from="grow" style={[s.bar, { backgroundColor: skin.color.action, borderTopLeftRadius: skin.radius.small, borderBottomLeftRadius: skin.radius.small }]} /> : null}
      </View>
      <View style={[s.radio, { borderColor: active ? skin.color.action : skin.color.controlBorder }]}>
        {active ? <Arrive from="pop" style={[s.radioDot, { backgroundColor: skin.color.action }]} /> : null}
      </View>
      <View style={s.copyText}>
        <CText role="bodyStrong">{cue.text}</CText>
        {detail && cue.why ? <CText role="meta" tone="secondary">{cue.why}</CText> : null}
        {active ? (
          <Arrive from="stamp" style={[s.tag, { backgroundColor: skin.color.surface, borderColor: skin.color.action, borderRadius: skin.radius.small }]}>
            <Icon name="check" size="status" color={skin.color.action} />
            <CText role="caption" tone="action">Primary</CText>
          </Arrive>
        ) : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { gap: space.s8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8, minHeight: L.target },
  headLarge: { alignItems: 'flex-start', gap: space.s4 },
  headText: { flex: 1 },
  list: { gap: space.s8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: L.cue.rowMinHeight, paddingVertical: space.s12, paddingRight: space.s12, overflow: 'hidden' },
  barSlot: { alignSelf: 'stretch', width: L.cue.indicatorWidth, marginVertical: -space.s12 },
  bar: { flex: 1 },
  radio: { width: L.cue.indicatorDot * 2, height: L.cue.indicatorDot * 2, borderRadius: L.cue.indicatorDot, borderWidth: selectionStroke, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: L.cue.indicatorDot, height: L.cue.indicatorDot, borderRadius: L.cue.indicatorDot / 2 },
  copyText: { flex: 1, gap: space.s4, alignItems: 'flex-start' },
  tag: { marginTop: space.s2, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s8, paddingVertical: space.s2, borderWidth: hairline },
});
