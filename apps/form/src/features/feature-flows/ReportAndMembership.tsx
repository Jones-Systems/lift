// The two calm flows, joined where a person meets them: the workout. Closing Membership leads back to the workout, and the workout
// leads to reporting, to earlier reports and to Membership. Each flow keeps what was done in it while the other one is open.
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { fadeTiming } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { calm } from './calm/tokens';
import { MarginNote, type MarginState } from './margin/MarginNote';
import { Membership, type MembershipState } from './membership/Membership';

type Flow = 'report' | 'membership';

export function ReportAndMembership({ report, membership }: { report?: MarginState; membership?: MembershipState }) {
  const [at, setAt] = useState<Flow>(membership ? 'membership' : 'report');
  /** A flow is made the first time it is needed, and stays. */
  const [both, setBoth] = useState(false);
  const go = (next: Flow) => { setBoth(true); setAt(next); };
  return (
    <View style={s.fill}>
      {both || at === 'report' ? <Layer hidden={at !== 'report'} still={!both}><MarginNote state={report ?? 'closed'} hidden={at !== 'report'} onMembership={() => go('membership')} /></Layer> : null}
      {both || at === 'membership' ? <Layer hidden={at !== 'membership'} still={!both}><Membership state={membership ?? 'member'} hidden={at !== 'membership'} onClose={() => go('report')} /></Layer> : null}
    </View>
  );
}

/** Browsers take what is hidden this way out of the keyboard's path too, while its layout stays. */
const unseenOnWeb = Platform.OS === 'web' ? ({ visibility: 'hidden' } as object) : null;
/** The flow that comes fades in over the one that was there, and can be used at once. */
function Layer({ hidden, still, children }: { hidden: boolean; still: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const shown = useSharedValue(still ? 1 : 0);
  const [gone, setGone] = useState(hidden);
  useEffect(() => {
    if (hidden) {
      const later = setTimeout(() => { setGone(true); shown.value = 0; }, calm.crossMs);
      return () => clearTimeout(later);
    }
    setGone(false);
    shown.value = withTiming(1, fadeTiming(reduce, calm.crossMs));
    return undefined;
  }, [hidden, reduce, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Reanimated.View style={[s.layer, !hidden && s.front, fade, hidden && gone ? unseenOnWeb : null]} pointerEvents={hidden ? 'none' : 'auto'} aria-hidden={hidden} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>
      {children}
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  layer: { ...StyleSheet.absoluteFill },
  front: { zIndex: 1 },
});
