import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import type { PerformedSet } from '../../../api/domain';
import { Icon } from '../../../features/shared/icons';
import { motionDuration, timingConfig } from '../../../features/shared/motion';
import { Txt } from '../../../features/shared/ui';
import type { SetBeat } from '../../../features/training/useSetBeats';
import type { ChipState } from '../../../variants/a/components';
import type { Theme } from '../../contract';
import { colors } from '../../pace/print';

const spoken: Record<ChipState, string> = {
  done: 'recorded', pending: 'saving', unknown: 'not confirmed', current: 'current', 'not-started': 'not started',
};

function Stamp({ theme }: { theme: Theme }) {
  const pace = theme.id === 'pace';
  return (
    <Svg width={28} height={28} viewBox="0 0 32 32">
      {theme.id === 'dawn' ? (
        <>
          <Path d="M3 13 1 12M6 7 4 5M12 4l-1-3M20 4l1-3M26 7l2-2M29 13l2-1"
            stroke="#C96A2E" strokeWidth={2} strokeLinecap="round" />
          <Circle cx={16} cy={17} r={12} fill="#FFD36F" />
          <Path d="M4 18Q17 23 28 13A12 12 0 0 1 4 18" fill="#FAAC41" />
        </>
      ) : pace ? (
        <>
          <Path d="M7 4H32L25 28H0Z" fill={theme.ink} />
          <Path d="M24 4h3l-7 24h-3Z" fill={colors.tomato} />
        </>
      ) : (
        <>
          <Path d="M3 29Q-1 4 29 3Q32 32 3 29" fill={theme.action} />
          <Path d="M3 29 29 3Q32 32 3 29" fill="#29775A" />
        </>
      )}
      <Path d="M10 17l4 4 8-9" stroke={theme.id === 'dawn' ? theme.ink : theme.onAction}
        strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

type Props = {
  theme: Theme; label: string; chips: readonly ChipState[]; confirmed: readonly PerformedSet[];
  beat: SetBeat | null; presented: boolean; reduceMotion: boolean;
};

export function SetMarks({ theme, label, chips, confirmed, beat, presented, reduceMotion }: Props) {
  const pace = theme.id === 'pace';
  const grove = theme.id === 'grove';
  const matched = beat ? confirmed.findIndex(set => set.id === beat.setId && set.occurrenceId === beat.occurrenceId
    && set.setNumber === beat.setNumber && set.status === 'confirmed') : -1;
  const seq = beat?.seq;
  const seen = useRef(seq);
  const phase = useSharedValue(1);
  // Consume even a covered or off-movement beat. Revisiting a movement never replays an old save.
  useEffect(() => {
    const fresh = seen.current !== seq;
    seen.current = seq;
    if (!fresh || matched < 0 || !presented || reduceMotion) return;
    phase.value = 0;
    phase.value = withTiming(1, timingConfig(motionDuration.confirm, reduceMotion));
    return () => { cancelAnimation(phase); phase.value = 1; };
  }, [matched, phase, presented, reduceMotion, seq]);
  const reveal = useAnimatedStyle(() => {
    const left = 1 - phase.value;
    return {
      opacity: 1 - 0.5 * left,
      transform: [
        { translateX: pace ? -9 * left : 0 }, { translateY: pace ? 0 : 7 * left },
        { rotate: `${grove ? 28 * left : 0}deg` }, { scale: 1 - 0.28 * left },
      ],
    };
  });

  return (
    <View style={[s.line, grove && s.center]}>
      <Txt role="bodyStrong" style={{ color: theme.ink, fontFamily: theme.bold }}>{label}</Txt>
      <View style={[s.slots, grove && s.center]}>
        {chips.map((state, i) => {
          const current = state === 'current';
          const done = state === 'done';
          const color = current || done ? theme.ink : state === 'unknown' ? theme.accent : theme.muted;
          return (
            <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${spoken[state]}`}
              style={[s.slot, { borderRadius: pace ? 6 : 20, borderColor: current ? theme.ink : theme.line,
                backgroundColor: current ? theme.soft : theme.card }, current && s.current, state === 'pending' && s.pending]}>
              {done && (
                <Animated.View testID={`live-set-mark-${i + 1}`} style={i === matched && presented && !reduceMotion ? reveal : undefined}>
                  <Stamp theme={theme} />
                </Animated.View>
              )}
              {state === 'pending' && <Icon name="clock" size={17} color={color} />}
              {state === 'unknown' && <Icon name="triangle-alert" size={17} color={color} />}
              <Txt role="bodyStrong" style={{ color, fontFamily: theme.bold }}>{String(i + 1)}</Txt>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: v3.space.s12, rowGap: v3.space.s4 },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s5, maxWidth: '100%' },
  center: { justifyContent: 'center' },
  slot: {
    minHeight: v3.size.pt36, minWidth: v3.size.pt54, paddingHorizontal: v3.space.s5, borderWidth: v3.stroke.line,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: v3.space.s3,
  },
  current: { borderWidth: v3.stroke.focus },
  pending: { borderStyle: 'dashed' },
});
