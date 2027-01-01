// First launch, from the welcome to the app itself: onboarding fills the phone with no tabs, and finishing it opens the
// app's own Today. `&state=` opens any screen, `&text=ax2` shows the largest words, `&motion=reduced` stops movement.
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { TextScaleOverride } from '../../variants/a/theme';
import OpenMat from '../../variants/d';
import { MotionProvider } from '../shared/motionProvider';
import { OnboardingOn4 } from './OnboardingOn4';
import { color, size } from './tokens';

const SCALE: Record<string, number> = { ax2: 2, large: 2.35 };
function address(): { state?: string; text: number | null; reduce?: boolean } {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return { text: null };
  const q = new URLSearchParams(window.location.search); return { state: q.get('state') ?? undefined, text: SCALE[q.get('text') ?? ''] ?? null, reduce: q.get('motion') === 'reduced' ? true : undefined };
}
const announce = (screen: string) => { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); };

export function FirstLaunch() {
  const [{ state, text, reduce }] = useState(address), [done, setDone] = useState(false), onFinish = useCallback(() => { setDone(true); announce('Today'); }, []);
  return (
    <TextScaleOverride fontScale={text}><MotionProvider reduceMotion={reduce}>
      <View style={s.phone}>{done ? <OpenMat initialScreen="today" /> : <OnboardingOn4 initialStep={state} onScreen={announce} onFinish={onFinish} />}</View>
    </MotionProvider></TextScaleOverride>
  );
}
const s = StyleSheet.create({ phone: { flex: 1, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center', backgroundColor: color.paper } });
