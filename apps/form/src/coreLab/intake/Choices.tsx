import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import { Entrance } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { webChoice } from '../../features/shared/webChoice';
import type { Theme } from '../contract';
import { Tick, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import type { Option } from './model';

export function Choices<T extends string | number>({ theme, label, options, value, change, hint, testID }: {
  theme: Theme;
  label: string;
  options: Option<T>[];
  value: T;
  change(next: T): void;
  hint?: string;
  testID: string;
}) {
  const fontScale = useStudioFontScale();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(false);
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const dawn = theme.id === 'dawn';
  const numeric = typeof value === 'number';
  const pair = options.length === 2 && width >= 300 && fontScale <= 1.15;
  const grid = width >= 300 && fontScale <= 1.2 && (
    pair || dawn && options.length === 4 || numeric && !pace
  );
  const columns = numeric && options.length === 3 ? 3 : 2;
  const tabStop = Math.max(0, options.findIndex(option => option.value === value));

  return (
    <View style={s.block} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View accessibilityRole="radiogroup" accessibilityLabel={label}
        style={[dawn && s.tiles, grid && s.grid, pace && !pair && { borderTopWidth: 2, borderColor: theme.ink }]}>
        {options.map(({ title, icon, value: key, detail }, index) => {
          const active = value === key;
          const color = active ? theme.action : theme.ink;
          return (
            <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: active }}
              {...webChoice('radio', { checked: active })}
              tabIndex={Platform.OS === 'web' ? (index === tabStop ? 0 : -1) : undefined}
              accessibilityLabel={detail ? `${title}, ${detail}` : title} testID={`intake-${testID}-${key}`}
              onPress={() => {
                if (active) return;
                haptic('selection');
                setPicked(true);
                change(key);
              }}
              style={({ pressed }) => [
                s.option,
                dawn && [s.tile, { borderRadius: theme.radius, backgroundColor: theme.card }],
                grove && !grid && s.groveRow,
                !dawn && !grid && s.ruled,
                grid && [s.gridItem, { width: Math.floor((width - (columns - 1) * 8) / columns), borderRadius: theme.radius }],
                pair && s.pair,
                grid && numeric && s.numberTile,
                { borderColor: active && (dawn || grid) ? theme.action : theme.line },
                (active || pressed) && { backgroundColor: theme.soft },
                pressed && s.pressed,
              ]}>
              {pace && !numeric && !pair && fontScale <= 1.25 && (
                <Type theme={theme} color={active ? theme.action : theme.muted} style={s.index}>
                  {String(index + 1).padStart(2, '0')}
                </Type>
              )}
              {grove && !grid && (
                <View style={[s.bud, { backgroundColor: active ? theme.action : theme.paper, borderColor: active ? theme.action : theme.muted }]}>
                  {active && <Icon name="check" color={theme.onAction} size={17} />}
                </View>
              )}
              {icon && dawn && fontScale <= 1.25 && <Icon name={icon} color={color} size={grid ? 28 : 24} />}
              <View style={[s.words, (!grid || pair) && s.fill]}>
                <Type theme={theme} role="strong" color={color} style={[
                  grid && numeric && s.center, numeric && { fontFamily: pace ? 'BarlowSemiCondensed700' : theme.display, fontSize: 25, lineHeight: 31 },
                ]}>{title}</Type>
                {detail && !pair && <Type theme={theme} color={theme.muted}>{detail}</Type>}
                {pace && numeric && (
                  <View style={s.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <View style={[s.ink, { flex: Number(key), backgroundColor: color }]} />
                    <View style={{ flex: Number(options[options.length - 1].value) - Number(key) }} />
                  </View>
                )}
              </View>
              {(!grove || grid) && (
                <View style={grid && !numeric && icon ? s.corner : undefined}>
                  <Tick theme={theme} checked={active} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {hint && <Feedback theme={theme} changed={picked}>{hint}</Feedback>}
    </View>
  );
}

export function Feedback({ theme, children, changed = false }: { theme: Theme; children: string; changed?: boolean }) {
  const reduced = useReduceMotion();
  return (
    <View accessibilityLiveRegion="polite" aria-live="polite" style={s.feedback}>
      <Entrance key={children} from="up" distance={4} play={changed && !reduced}>
        <Icon name="circle-check" color={theme.action} size={20} />
      </Entrance>
      <Type theme={theme} style={s.fill}>{children}</Type>
    </View>
  );
}

export function LinkRow({ theme, title, text, icon, action, onPress, testID, planRow }: {
  theme: Theme; title: string; text?: string; icon?: IconName; action?: string; onPress(): void; testID?: string;
  planRow?: boolean;
}) {
  const { width } = useWindowDimensions();
  const fontScale = useStudioFontScale();
  const compact = planRow && width >= 365 && fontScale <= 1.05;
  const columns = compact && !!action;
  const stacked = fontScale > 1.3 && !!action;
  const label = text ? <Type theme={theme} role="caption" color={theme.muted} style={columns && s.label}>{title}</Type> : null;
  const value = <Type theme={theme} role="strong" style={columns && s.value}>{text || title}</Type>;
  const affordance = action
    ? <Type theme={theme} color={theme.action} style={{ fontFamily: theme.bold }}>{action}</Type>
    : <Icon name="chevron-right" color={theme.action} size={22} />;
  return (
    <Pressable accessibilityRole="button" testID={testID}
      accessibilityLabel={[action, title, text].filter(Boolean).join(', ')} onPress={onPress}
      style={({ pressed }) => [
        s.link, compact && s.planRow, stacked && s.stacked, { borderColor: theme.line }, pressed && { backgroundColor: theme.soft },
      ]}>
      {icon && fontScale <= 1.3 && <Icon name={icon} color={theme.ink} size={compact ? 20 : 22} />}
      {stacked ? <>
        <View style={s.rowHeading}>{label}{affordance}</View>
        {value}
      </> : <>
        <View style={[s.fill, columns && s.columns]}>{label}{value}</View>
        {affordance}
      </>}
    </Pressable>
  );
}

export function NameField({ theme, name, change, next }: {
  theme: Theme; name: string; change(name: string): void; next(): void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.block}>
      <TextInput value={name} onChangeText={change} accessibilityLabel="Nickname, optional" testID="intake-name-field"
        autoCorrect={false} autoCapitalize="words" maxLength={32}
        placeholder="Nickname" placeholderTextColor={theme.muted} returnKeyType="done" onSubmitEditing={next}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={[s.input, {
          backgroundColor: theme.card, color: theme.ink, fontFamily: theme.bold, borderRadius: theme.radius,
          borderColor: focused ? theme.action : theme.muted,
        }]} />
      <Type theme={theme} color={theme.muted}>Leave this blank to go without a name.</Type>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  block: { gap: 16 },
  tiles: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 12, paddingVertical: 12, paddingHorizontal: 12 },
  tile: { borderWidth: 1.5, paddingHorizontal: 16 },
  ruled: { borderBottomWidth: 1 },
  groveRow: { paddingHorizontal: 16, borderTopRightRadius: 20, borderBottomLeftRadius: 20 },
  gridItem: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, borderWidth: 1.5 },
  pair: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 4 },
  numberTile: { alignItems: 'center', paddingHorizontal: 4 },
  meter: { flexDirection: 'row', marginTop: 4, height: 5 },
  ink: { transform: [{ skewX: '-16deg' }] },
  words: { gap: 2, maxWidth: '100%' },
  pressed: { opacity: 0.76 },
  index: { fontFamily: 'BarlowSemiCondensed700', fontSize: 21, lineHeight: 26, fontVariant: ['tabular-nums'] },
  center: { textAlign: 'center' },
  corner: { position: 'absolute', top: 12, right: 12 },
  bud: { width: 25, height: 25, borderWidth: 1.5, borderTopLeftRadius: 16, borderBottomRightRadius: 16,
    borderBottomLeftRadius: 5, borderTopRightRadius: 5, alignItems: 'center', justifyContent: 'center' },
  feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 4 },
  link: { minHeight: 60, paddingVertical: 10, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  planRow: { flexGrow: 1, minHeight: 44, paddingVertical: 4, gap: 8 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 4, paddingVertical: 14 },
  rowHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  columns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { width: 92 },
  value: { flex: 1, fontSize: 17, lineHeight: 22 },
  input: { minHeight: 60, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 12, fontSize: 21 },
});
