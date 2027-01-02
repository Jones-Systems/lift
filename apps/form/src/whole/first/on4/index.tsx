// ON4 "Questions first", as the app's first launch. Finishing it opens the app's own Today with the plan it made.
// `&first=on4` shows it. `&state=` opens any of its screens, for looking at one by itself.
import { useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import { announceScreen } from '../../../gallery/announce';
import type { FirstLaunchProps } from '../index';
import type { Answers } from './model';
import { OnboardingOn4 } from './OnboardingOn4';
import { resultFor } from './result';

export function FirstLaunch({ onDone }: FirstLaunchProps) {
  const state = useMemo(() => (Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('state') ?? undefined : undefined), []);
  const finish = useCallback((a: Answers) => onDone(resultFor(a)), [onDone]);
  return <OnboardingOn4 initialStep={state} onScreen={announceScreen} onFinish={finish} />;
}
