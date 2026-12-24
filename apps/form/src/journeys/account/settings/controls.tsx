import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { useSettingsScreenModel } from '../../../settings';
import { Icon, type Glyph } from '../../shared/Icon';
import { s } from '../../shared/tokens';
import { Copy, Row, useColors } from '../../shared/ui';

export type Model = ReturnType<typeof useSettingsScreenModel>;

export function blockedReason({ snapshot }: Model) {
  if (snapshot.busy) return snapshot.session ? 'Signing out…' : 'Saving your change…';
  if (snapshot.command.status === 'unknown') return snapshot.session
    ? 'Sign-out hasn’t been confirmed. Open the same sign-out option to review it.'
    : 'Your last change hasn’t been confirmed. Other changes are paused.';
  if (snapshot.settings.status === 'ready' && snapshot.settings.refreshing) return 'Updating account details…';
  return undefined;
}

export function Group({ title, testID, children }: { title: string; testID?: string; children: ReactNode }) {
  return <View testID={testID} style={s.stack}>
    <Copy variant="heading">{title}</Copy>
    {children}
  </View>;
}

export function Note({ text, testID }: { text: string; testID?: string }) {
  return <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={text}>
    <Copy muted variant="note">{text}</Copy>
  </View>;
}

export function SettingRow({ label, detail, icon, testID, onPress }: {
  label: string; detail?: string; icon?: Glyph; testID: string; onPress?: () => void;
}) {
  const p = useColors();
  const [focused, focus] = useState(false);
  const content = <Row label={label} detail={detail} icon={icon}
    trailing={onPress ? <Icon name="next" color={p.muted} /> : null} />;
  if (!onPress) return <View testID={testID}>{content}</View>;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={[label, detail].filter(Boolean).join(', ')}
    onPress={onPress} onFocus={() => focus(true)} onBlur={() => focus(false)}
    style={({ pressed }) => [pressed && s.pressed, focused && { backgroundColor: p.tint }]}>
    {content}
  </Pressable>;
}
