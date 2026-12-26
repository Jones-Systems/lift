import React, { type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useSkin, Words } from '../theme';
import { Cutout } from './Cutout';
import { Icon, type Glyph } from './Icon';
import { Tap } from './motion';
import { p } from './paper.tokens';
import { c } from './controls.tokens';
import type { Shape } from './shapes';

export function Button({ label, icon, onPress, quiet, disabled, style, hint, testID }: {
  label: string; icon?: Glyph; onPress(): void; quiet?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string; testID?: string;
}) {
  const skin = useSkin();
  const ink = quiet ? skin.action : skin.onAction;
  return <Tap label={label} hint={hint} onPress={onPress} disabled={disabled} style={style} lift={0.6} testID={testID}>
    <View style={[p.button, { backgroundColor: quiet ? skin.quiet : skin.action }]}>
      {icon && <Icon name={icon} color={ink} size={22} />}
      <Words as="label" color={ink} center>{label}</Words>
    </View>
  </Tap>;
}

/** A round control drawn on a small paper dot. */
export function Round({ label, icon, onPress, color, ink, fill, selected, shape = 'dot', size = 24, style, hint, disabled }: {
  label: string; icon: Glyph; onPress(): void; color?: string; ink?: string; fill?: boolean; selected?: boolean; shape?: Shape; size?: number;
  style?: StyleProp<ViewStyle>; hint?: string; disabled?: boolean;
}) {
  const skin = useSkin();
  return <Tap label={label} hint={hint} onPress={onPress} state={selected === undefined ? undefined : { selected }} style={style} disabled={disabled}>
    <View style={p.round}>
      <Cutout flat shape={shape} color={color ?? skin.quiet} style={c.fill} />
      <Icon name={icon} color={ink ?? skin.ink} size={size} fill={fill} />
    </View>
  </Tap>;
}

export function Chip({ label, icon, selected, onPress, color, ink, children }: {
  label: string; icon?: Glyph; selected: boolean; onPress(): void; color?: string; ink?: string; children?: ReactNode;
}) {
  const skin = useSkin();
  const words = selected ? ink ?? skin.onAction : skin.ink;
  return <Tap label={label} onPress={onPress} state={{ selected }}>
    <View style={[p.chip, { backgroundColor: selected ? color ?? skin.action : skin.quiet }]}>
      {children}
      {icon && <Icon name={icon} color={words} size={19} />}
      <Words as="label" color={words}>{label}</Words>
    </View>
  </Tap>;
}

export function TextLink({ label, icon, onPress, color, hint }: { label: string; icon?: Glyph; onPress(): void; color?: string; hint?: string }) {
  const skin = useSkin();
  const ink = color ?? skin.action;
  return <Tap label={label} hint={hint} onPress={onPress} role="link">
    <View style={p.link}>
      {icon && <Icon name={icon} color={ink} size={20} />}
      <Words as="label" color={ink}>{label}</Words>
    </View>
  </Tap>;
}
