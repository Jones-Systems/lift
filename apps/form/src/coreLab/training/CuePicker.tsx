import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import { webChoice } from '../../features/shared/webChoice';
import type { Move, Theme } from '../contract';
import { Action, Pair, Type } from '../kit';
import { Sheet } from '../Sheet';

export const cuesFor = (move: Move) => move.cues?.length ? move.cues : [move.cue];

/** The one reminder shown above the log. The star marks it wherever it appears. */
export function CueLine({ theme, cue, choices, compact, onPress }: {
  theme: Theme; cue: string; choices: number; compact: boolean; onPress(): void;
}) {
  const grove = theme.id === 'grove';
  const content = (
    <>
      <Icon name="star" size={compact ? 15 : 17} color={theme.accent} />
      <Type theme={theme} style={[s.cue, compact && s.cueCompact]}>{cue}</Type>
      {choices > 1 && <Icon name="chevron-down" size={17} color={theme.action} />}
    </>
  );
  const frame = [s.line, grove && { backgroundColor: theme.soft, borderRadius: theme.radius, paddingHorizontal: v3.space.s10 }];
  if (choices < 2) return <View style={frame}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Main cue. ${cue}`} accessibilityHint="Choose a different cue"
      testID="workout-cue" onPress={onPress} style={({ pressed }) => [frame, s.button, pressed && { opacity: v3.alpha.a65 }]}>
      {content}
    </Pressable>
  );
}

export function CuePicker({ theme, move, current, choose, close }: {
  theme: Theme; move: Move; current: string; choose(cue: string): void; close(): void;
}) {
  const [picked, setPicked] = useState(current);
  const cues = cuesFor(move);
  return (
    <Sheet theme={theme} title="Main cue" detail={`${move.name} · One reminder stays above your log.`} onClose={close} testID="cue-picker"
      footer={(
        <Pair>
          <Action theme={theme} kind="tonal" label="Cancel" onPress={close} fill />
          <Action theme={theme} label="Use this cue" text="Use cue" onPress={() => { choose(picked); close(); }} fill />
        </Pair>
      )}>
      <View accessibilityRole="radiogroup" accessibilityLabel={`Main cue for ${move.name}`} style={s.options}>
        {cues.map(cue => {
          const checked = cue === picked;
          return (
            <Pressable key={cue} accessibilityRole="radio" accessibilityLabel={cue} accessibilityState={{ checked }}
              {...webChoice('radio', { checked })} tabIndex={Platform.OS === 'web' ? (checked ? 0 : -1) : undefined}
              onPress={() => { setPicked(cue); haptic('selection'); }}
              style={({ pressed }) => [s.option, {
                borderColor: checked ? theme.action : theme.line, backgroundColor: checked ? theme.soft : theme.card,
                borderRadius: theme.id === 'pace' ? v3.radius.r12 : v3.radius.r16, opacity: pressed ? v3.alpha.a75 : 1,
              }]}>
              <View style={[s.dot, { borderColor: checked ? theme.action : theme.muted }]}>
                {checked && <View style={[s.fill, { backgroundColor: theme.action }]} />}
              </View>
              <View style={s.text}>
                <Type theme={theme} style={checked && { fontFamily: theme.bold }}>{cue}</Type>
                {checked && (
                  <View style={s.badge}>
                    <Icon name="star" size={14} color={theme.accent} />
                    <Type theme={theme} role="caption" color={theme.accent} style={{ fontFamily: theme.bold }}>Main cue</Type>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6, paddingVertical: v3.space.s4 },
  button: { minHeight: v3.size.touchMinimum },
  cue: { flexShrink: 1 },
  cueCompact: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt20 },
  options: { gap: v3.space.s8 },
  option: { flexDirection: 'row', alignItems: 'flex-start', gap: v3.space.s12, minHeight: v3.size.pt52, padding: v3.space.s12, borderWidth: v3.stroke.outline },
  dot: { width: v3.size.pt24, height: v3.size.pt24, borderRadius: v3.radius.r12, borderWidth: v3.stroke.focus, alignItems: 'center', justifyContent: 'center' },
  fill: { width: v3.size.pt12, height: v3.size.pt12, borderRadius: v3.radius.r6 },
  text: { flex: 1, gap: v3.space.s4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s4 },
});
