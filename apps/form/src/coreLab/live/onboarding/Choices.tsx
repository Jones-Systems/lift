import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  AreaChip as OriginalChip, ChoiceCard as OriginalCard, OptionTile as OriginalTile, useRefusal,
} from '../../../features/onboarding/v3/controls';
import { Icon } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { Entrance, PressFeedback } from '../../../features/shared/motionPrimitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import type { Theme } from '../../contract';
import { useLiveDesign } from '../context';

type Choice = ComponentProps<typeof OriginalCard> & { compact?: boolean };

function Selection({ title, detail, selected, multi, onPress, testID, accessibilityHint, accessibilityLabel, theme, kind, compact }: Choice & {
  theme: Theme; kind: 'row' | 'chip' | 'tile'; accessibilityLabel?: string;
}) {
  const gate = useRefusal();
  const outline = useEssentialOutline();
  const { large, scaleFor } = useTextScale();
  const row = kind === 'row';
  const tile = kind === 'tile';
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const fill = tile && selected;
  const ink = fill ? theme.onAction : selected ? theme.action : theme.ink;
  const mark = (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.mark, multi && s.box, grove && s.bud, {
        borderColor: selected ? theme.action : theme.muted, backgroundColor: selected ? theme.action : theme.card,
      }]}>
      {selected && <Entrance from="scale"><Icon name="check" size={17} color={theme.onAction} /></Entrance>}
    </View>
  );
  return (
    <PressFeedback testID={testID} kind={row ? 'card' : 'row'} accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityLabel={accessibilityLabel ?? (detail ? `${title}. ${detail}` : title)}
      accessibilityState={{ checked: selected }} accessibilityHint={accessibilityHint}
      onPress={() => {
        const result = onPress();
        if (result.refused) gate.refuse();
        else if (result.changed) haptic('selection');
      }}
      style={[s.option, {
        backgroundColor: fill ? theme.action : selected ? theme.soft : theme.card,
        borderColor: selected ? theme.action : theme.line, borderRadius: theme.radius,
      }, row && pace && s.rule, row && grove && s.leaf, tile && [s.tile, { minWidth: 70 * scaleFor('bodyStrong') }],
      !row && !tile && s.chip, compact && s.compact, large && s.large, outline]}>
      {row && grove && mark}
      {!row && selected && <Icon name="check" size={16} color={ink} />}
      <View style={row ? s.copy : s.shrink}>
        <Text style={[s.label, tile && s.number, { fontFamily: theme.bold, color: ink }]}>{title}</Text>
        {detail && <Text style={[s.detail, { fontFamily: theme.body, color: theme.muted }]}>{detail}</Text>}
      </View>
      {row && !grove && mark}
    </PressFeedback>
  );
}

export function ChoiceCard({ compact, ...props }: Choice) {
  const design = useLiveDesign();
  return design ? <Selection {...props} compact={compact} theme={design.theme} kind="row" /> : <OriginalCard {...props} />;
}

export function OptionTile(props: ComponentProps<typeof OriginalTile>) {
  const design = useLiveDesign();
  return design ? <Selection {...props} title={props.label} theme={design.theme} kind="tile" /> : <OriginalTile {...props} />;
}

export function AreaChip(props: ComponentProps<typeof OriginalChip>) {
  const design = useLiveDesign();
  return design ? <Selection {...props} multi title={props.label} theme={design.theme} kind="chip" /> : <OriginalChip {...props} />;
}

const s = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt56, paddingVertical: v3.space.s12, paddingHorizontal: v3.space.s16, borderWidth: v3.stroke.outline },
  compact: { gap: v3.space.s8, paddingHorizontal: v3.space.s10, paddingVertical: v3.space.s8 },
  large: { minHeight: v3.size.pt64 },
  rule: { borderRadius: 0, borderWidth: 0, borderBottomWidth: v3.stroke.focus, paddingHorizontal: v3.space.s10 },
  leaf: { borderTopLeftRadius: v3.radius.r6, borderBottomRightRadius: v3.radius.r6 },
  chip: { minHeight: v3.size.pt46, maxWidth: '100%', gap: v3.space.s6 },
  tile: { flexGrow: 1, flexBasis: 0, justifyContent: 'center', gap: v3.space.s3, paddingHorizontal: v3.space.s6 },
  number: { fontVariant: ['tabular-nums'], textAlign: 'center' },
  copy: { flex: 1, gap: v3.space.s2 },
  shrink: { flexShrink: 1 },
  label: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24 },
  detail: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt21 },
  mark: { width: v3.size.pt24, height: v3.size.pt24, alignItems: 'center', justifyContent: 'center', borderWidth: v3.stroke.outline, borderRadius: v3.radius.r12 },
  box: { borderRadius: v3.radius.r6 },
  bud: { borderRadius: v3.radius.r4, borderTopLeftRadius: v3.radius.r16, borderBottomRightRadius: v3.radius.r16 },
});
