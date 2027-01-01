// ON7, "Easy to see", as the app's first launch. `&state=` opens one of its steps and `&look=` a light and word size.
import { useState } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EasyToSee, startingLook } from '../../features/onboarding-easy-to-see/Flow';
import { firstResult } from '../../features/onboarding-easy-to-see/result';
import { L } from '../../variants/a/theme';
import { useForm } from '../core/store';
import type { FirstLaunchProps } from './index';

export function EasyToSeeFirst({ onDone }: FirstLaunchProps) {
  const { s } = useForm(), phone = useSafeAreaInsets();
  const [query] = useState(() => new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location?.search ?? '' : ''));
  const insets = Platform.OS === 'web' ? { top: L.viewport.safeTop, bottom: L.viewport.safeBottom } : phone;
  return <EasyToSee initialState={query.get('state') ?? undefined} look={query.get('look')} start={startingLook(s.prefs)} insets={insets} onDone={(answers) => onDone(firstResult(answers))} />;
}
