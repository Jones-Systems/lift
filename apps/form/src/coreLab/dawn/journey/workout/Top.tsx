import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { formatRest } from '../../../../features/training/workoutView';
import type { useSession } from '../../../training/useSession';
import { Tap } from '../motion';
import { IconButton, theme, Txt, useGutter, useLarge } from '../ui';
import { d } from './tokens';

type State = ReturnType<typeof useSession>;

/** Large words on a small phone step down one size here, so the time and Finish keep to one line each. */
const useTight = () => { const large = useLarge(); return useWindowDimensions().width < 360 && large; };

/** The time so far. It keeps its own seconds, so the screen around it does not redraw. */
function Elapsed({ state }: { state: State }) {
  const { elapsed, next, screen, pause } = state;
  const running = screen === 'workout' && !!next;
  const tight = useTight();
  const [seconds, setSeconds] = useState(elapsed);
  useEffect(() => {
    setSeconds(elapsed());
    if (!running) return;
    const timer = setInterval(() => setSeconds(elapsed()), 1000);
    return () => clearInterval(timer);
  }, [elapsed, running]);
  const time = formatRest(seconds * 1000);
  const text = <Text style={[d.type[tight ? 'small' : 'lead'], s.time]}>{time}</Text>;
  if (!running) return <View accessible accessibilityLabel={`${time} so far`} style={[s.pill, s.quiet]}>{text}</View>;
  return (
    <Tap accessibilityLabel="Pause workout" accessibilityValue={{ text: `${time} elapsed` }} onPress={pause} testID="workout-pause" style={[s.pill, tight && s.pillTight]}>
      <Icon name="pause" color={theme.ink} size={19} />
      {text}
    </Tap>
  );
}

/** Leave on the left, the time in the middle, finishing on the right. */
export function Top({ state, back }: { state: State; back(): void }) {
  const gutter = useGutter();
  const tight = useTight();
  const large = useLarge();
  const review = state.screen === 'review';
  return (
    <View style={[s.top, { paddingHorizontal: gutter }]}>
      <View style={[s.side, large && s.whole]}><IconButton label="Back" hint="Leave and resume this workout later" icon="chevron-left" onPress={back} /></View>
      <Elapsed state={state} />
      <View style={[s.side, s.end, large && s.whole]}>
        {!review && (
          <Tap accessibilityLabel="Finish" accessibilityHint="Review your confirmed sets" onPress={state.review} testID="workout-finish" style={s.finish}>
            <Txt role={tight ? 'small' : 'strong'} tone="action" style={{ fontFamily: theme.bold }}>Finish</Txt>
          </Tap>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, paddingTop: d.gap.xs },
  side: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  // Large words take the room they need instead of an equal share, so none is ever broken.
  whole: { flexShrink: 0, flexBasis: 'auto' },
  end: { alignItems: 'flex-end' },
  pill: { minHeight: d.touch, minWidth: d.touch * 2, paddingHorizontal: d.gap.lg, borderRadius: d.round.lg, backgroundColor: theme.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.sm },
  pillTight: { minWidth: 0, paddingHorizontal: d.gap.md, gap: d.gap.xs },
  quiet: { backgroundColor: theme.paper },
  time: { fontFamily: theme.bold, color: theme.ink, fontVariant: ['tabular-nums'] },
  finish: { minHeight: d.touch, minWidth: d.touch + d.gap.md, alignItems: 'flex-end', justifyContent: 'center' },
});
