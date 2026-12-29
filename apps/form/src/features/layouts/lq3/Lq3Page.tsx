// Straight into the workout, cues first: ten working versions of one flow. Opened at
// `?gallery=1&page=layouts-lq3&chrome=0&v=1` to `v=10`, part way through with `&state=<scene>` (see plan.ts), at a larger
// text size with `&text=ax2`, and without motion with `&motion=reduced`. Sample data only; nothing is saved or sent.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../../variants/a/theme';
import { useMotionState } from '../../shared/motionProvider';
import { Ending } from './Ending';
import { In, k, Room, steady, web, type RoomInfo } from './kit';
import { reduce, sceneOf, type Act } from './plan';
import { VERSIONS } from './versions';

const asked = (key: string): string | null => { if (!web) return null; try { return new URLSearchParams(window.location.search).get(key); } catch { return null; } };
const TEXT: Readonly<Record<string, number>> = { ax2: 1.94, large: 2.35 };
const WIDEST = 440, TALLEST = 956;

export function Lq3Page({ v, scene }: { v?: number; scene?: string }) {
  const version = VERSIONS[Math.min(VERSIONS.length, Math.max(1, v ?? (Number(asked('v')) || 1))) - 1], { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const [state, send] = useReducer(reduce, null, () => sceneOf(scene ?? asked('state'), Date.now())), [now, setNow] = useState(() => Date.now());
  const system = useTextScale().fontScale, scale = Math.max(1, TEXT[asked('text') ?? ''] ?? system), calm = useMotionState().reduceMotion || asked('motion') === 'reduced';
  // Rest is an end time, not a count, so a phone call or a locked screen cannot stretch it.
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), state.restEnds ? 250 : 15_000); return () => clearInterval(id); }, [state.restEnds]);
  useEffect(() => { if (state.restEnds && now >= state.restEnds) { send({ type: 'rest-over' }); AccessibilityInfo.announceForAccessibility?.('Rest is over'); } }, [now, state.restEnds]);
  // The gallery names its own page when it opens, so the version's name follows just after it.
  useEffect(() => { if (!web || !window.parent) return undefined; const tell = () => window.parent.postMessage({ type: 'form-preview:screen', screen: version.title }, '*'); tell(); const id = setTimeout(tell, 60); return () => clearTimeout(id); }, [version, state]);
  // A second tap that lands just after a set is logged belongs to that set, not to the next one.
  const last = useRef(0), act = useCallback<Act>((a) => { if (a.type === 'log') { if (a.now - last.current < 450) return; last.current = a.now; } send(a); }, []);
  const sideways = !!version.lies && width > height && height < 520, w = sideways ? width : Math.min(width, WIDEST), h = Math.min(height, TALLEST), small = h < 740;
  const room = useMemo<RoomInfo>(() => ({ w, h, small, scale, calm, now, top: insets.top + (small ? 10 : 22), bottom: Math.max(insets.bottom, small ? 10 : 18) }), [w, h, small, scale, calm, now, insets.top, insets.bottom]);
  const { Screen, tone, ownEnding } = version, over = state.phase === 'moved' || state.phase === 'done' || state.phase === 'saved';
  return (
    <Room.Provider value={room}>
      <View style={[k.fill, s.stage, { backgroundColor: tone.bg }]}>
        <View testID={`lq3-v${VERSIONS.indexOf(version) + 1}`} style={[s.phone, steady, { width: w, height: h, backgroundColor: tone.bg }]}>
          <In tone={tone}>{over && !ownEnding ? <Ending state={state} act={act} /> : <Screen state={state} act={act} />}</In>
        </View>
      </View>
    </Room.Provider>
  );
}
const s = StyleSheet.create({ stage: { alignItems: 'center', justifyContent: 'center' }, phone: { overflow: 'hidden' } });
