// After a workout, from the last set to History: finish, a moment that says one true thing, what changed, and the past days.
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MotionProvider, useReduceMotion } from '../../shared/motionProvider';
import { Changes } from './Changes';
import { Finished } from './Finished';
import { History } from './History';
import { reduce, screenName, startAt, type Action } from './model';
import { ms, s, safeBottom, safeTop, toneColor, toneOf, type Tone } from './tokens';
import { TextSize } from './ui';
import { Early, Left, Workout } from './Workout';

export type Act = (action: Action) => void;
const asked = (name: string): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };

/** Tells the page that frames this preview which screen shows. */
function announce(screen: string) { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'); }

export function FlowFn1({ start }: { start?: string }) {
  const motion = asked('motion');
  return <MotionProvider reduceMotion={motion === 'reduced' ? true : motion === 'full' ? false : undefined}><Flow start={start ?? asked('state') ?? 'workout'} /></MotionProvider>;
}

function Flow({ start }: { start: string }) {
  const [state, act] = useReducer(reduce, start, startAt), insets = useSafeAreaInsets(), name = screenName(state), tone = toneOf[state.screen];
  // After the gallery's own message, so this flow's name for the screen is the one that stays.
  useEffect(() => { const id = setTimeout(() => announce(name), 0); return () => clearTimeout(id); }, [name]);
  const pad = useMemo(() => ({ paddingTop: Math.max(insets.top, safeTop), paddingBottom: Math.max(insets.bottom, safeBottom) }), [insets.top, insets.bottom]);
  return (
    <TextSize.Provider value={TEXT[asked('text') ?? ''] ?? 1}>
      <Backdrop tone={tone}>
        <View style={[s.phone, pad]}>
          {state.screen === 'workout' ? <Workout state={state} act={act} /> : state.screen === 'left' ? <Left state={state} act={act} /> : state.screen === 'done' ? <Finished state={state} act={act} />
            : state.screen === 'changes' ? <Changes key={state.open} state={state} act={act} /> : <History state={state} act={act} />}
          {state.asking ? <Early state={state} act={act} /> : null}
</View>
      </Backdrop>
    </TextSize.Provider>
  );
}

/** One colour fills the screen. It changes softly from one part of the flow to the next, then stays. */
function Backdrop({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const still = useReduceMotion(), [shown, setShown] = useState({ from: tone, to: tone }), [at] = useState(() => new Animated.Value(1));
  if (shown.to !== tone) setShown({ from: shown.to, to: tone });
  useEffect(() => { if (still) { at.setValue(1); return; } at.setValue(0); Animated.timing(at, { toValue: 1, duration: ms.tone, useNativeDriver: false }).start(); }, [at, still, shown]);
  return <Animated.View style={[s.page, { backgroundColor: at.interpolate({ inputRange: [0, 1], outputRange: [toneColor[shown.from], toneColor[shown.to]] }) }]}>{children}</Animated.View>;
}
