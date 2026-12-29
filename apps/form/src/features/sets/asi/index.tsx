// Sign in, getting back in, and using Form before signing in: ten takes. See README.md.
import { useCallback, useMemo, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { StageProvider, useAsiFonts } from './kit';
import { LOOKS, styleOf } from './look';
import { openAt, VERSIONS } from './model';
import { V1 } from './v1';
import { V10 } from './v10';
import { V2 } from './v2';
import { V3 } from './v3';
import { V4 } from './v4';
import { V5 } from './v5';
import { V6 } from './v6';
import { V7 } from './v7';
import { V8 } from './v8';
import { V9 } from './v9';

const TAKES: readonly ComponentType<{ state: string }>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];

/** Tells a page that frames this one which version shows: its title and nothing else. */
function announce(screen: string) { if (Platform.OS === 'web' && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }

export function SignInSet({ version, state }: { version: number; state?: string | null }) {
  const fonts = useAsiFonts(), calm = useReduceMotion(), { top, bottom } = useSafeAreaInsets(), look = LOOKS[styleOf(version)], title = VERSIONS[version - 1].title, Take = TAKES[version - 1];
  // After the gallery round this page has said its own name.
  const say = useCallback(() => { setTimeout(() => announce(title), 0); }, [title]);
  const stage = useMemo(() => ({ look, calm, top, bottom, say }), [look, calm, top, bottom, say]);
  if (!fonts) return <View style={{ flex: 1, backgroundColor: look.paper }} />;
  return <StageProvider value={stage}><Take key={`${version}-${state ?? ''}`} state={openAt(version, state)} /></StageProvider>;
}
