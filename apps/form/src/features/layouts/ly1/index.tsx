// Ten versions of one flow: noticing how you line up, and giving the small muscles something to do.
// The gallery opens them at `?gallery=1&page=layouts-ly1&chrome=0&v=1` to `v=10`, and part way through with `&state=<scene>`.
import { useCallback, useEffect, useMemo, useReducer, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import figureHeader from '../../../../assets/figure/figure.json';
import { useTextScale } from '../../../variants/a/theme';
import { useMotionState } from '../../shared/motionProvider';
import { FlowProvider, Look, SeeSheet, STEEL, steady, type Flow, type Theme } from './kit';
import { reduce, sceneOf } from './model';
import { V1 } from './V1';
import { V2 } from './V2';
import { V3 } from './V3';
import { V4 } from './V4';
import { V5 } from './V5';
import { V6 } from './V6';
import { V10, GLASS } from './V10';
import { V7 } from './V7';
import { V8, WHITE } from './V8';
import { FIELD, V9 } from './V9';

type Version = Readonly<{ title: string; Component: ComponentType; theme: Theme }>;
/** In the order they are numbered. */
export const VERSIONS: readonly Version[] = [
  { title: '1. Front and side, answers below', Component: V1, theme: STEEL },
  { title: '2. A mirror, left and right', Component: V2, theme: STEEL },
  { title: '3. One thing at a time, hands-free', Component: V3, theme: STEEL },
  { title: '4. One drawing across time', Component: V4, theme: STEEL },
  { title: '5. Muscle by muscle, sideways', Component: V5, theme: STEEL },
  { title: '6. A conversation with Coach', Component: V6, theme: STEEL },
  { title: '7. Inside today’s workout', Component: V7, theme: STEEL },
  { title: '8. The mirror, measured on white', Component: V8, theme: WHITE },
  { title: '9. One thing at a time, in a calm color', Component: V9, theme: FIELD },
  { title: '10. One body, glass and daylight', Component: V10, theme: GLASS },
];

const asked = (key: string): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(key); } catch { return null; } };
/** The gallery's own names for its larger text sizes. */
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
const WIDEST = 430, TALLEST = 932;
/** The credit the 3D person's license asks for on every screen that shows it. Each version keeps this much free at the foot. */
const CREDIT = `3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`, CREDIT_HIGH = 36;

export function LayoutsLy1() {
  const v = Math.min(VERSIONS.length, Math.max(1, Number.parseInt(asked('v') ?? '1', 10) || 1)), { title, Component, theme } = VERSIONS[v - 1];
  const [s, act] = useReducer(reduce, null, () => sceneOf(asked('state'))), [seeing, setSeeing] = useState(false);
  const insets = useSafeAreaInsets(), { width, height } = useWindowDimensions(), scale = Math.max(1, TEXT[asked('text') ?? ''] ?? useTextScale().fontScale);
  const calm = useMotionState().reduceMotion || asked('motion') === 'reduced', wide = Math.min(width, WIDEST), tall = Math.min(height, TALLEST), see = useCallback(() => setSeeing(true), []);
  useEffect(() => { if (Platform.OS === 'web') window.parent?.postMessage?.({ type: 'form-preview:screen', screen: title }, '*'); }, [title, s.step, s.round, seeing]);
  const flow = useMemo<Flow>(() => ({ s, act, calm, scale, small: tall < 740, big: scale > 1.35, wide, tall, top: Math.max(insets.top, 14), bottom: insets.bottom + CREDIT_HIGH + 8, see }), [s, calm, scale, wide, tall, insets.top, insets.bottom, see]);
  return (
    <Look.Provider value={theme}>
      <FlowProvider value={flow}>
        <View style={[p.page, { backgroundColor: theme.bg }]}>
          <View testID={`ly1-v${v}`} style={[p.app, steady, { maxWidth: WIDEST, maxHeight: TALLEST, backgroundColor: theme.bg }]}>
            <Component />
            <Text allowFontScaling={false} style={[p.credit, { color: theme.soft, bottom: insets.bottom + 4 }]}>{CREDIT}</Text>
            {seeing ? <SeeSheet onClose={() => setSeeing(false)} /> : null}
          </View>
        </View>
      </FlowProvider>
    </Look.Provider>
  );
}
const p = StyleSheet.create({ page: { flex: 1, alignItems: 'center', justifyContent: 'center' }, app: { flex: 1, width: '100%', overflow: 'hidden' }, credit: { position: 'absolute', left: 16, right: 16, height: CREDIT_HIGH, textAlign: 'center', fontFamily: 'AtkinsonNext400', fontSize: 10, lineHeight: 12, pointerEvents: 'none' } });
