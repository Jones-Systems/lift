// "How long have you got?": Today starting from time. Opens at ?gallery=1&page=flow-to1&chrome=0, with &state=<name> for
// each main state, &text=ax2 or large for larger words and &motion=reduced for a still screen.
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { TextScaleOverride, useTextScale } from '../../../variants/a/theme';
import { useReduceMotion } from '../../shared/motionProvider';
import { Check } from './Check';
import { reducer, screenName, stateFor, type State } from './model';
import { Today } from './Today';
import { c, d } from './tokens';
import { CalmContext, RoomContext, type Room } from './ui';
import { Done, Workout } from './Workout';

const asked = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
function tell(screen: string): void { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }

export function FlowTO1({ initial }: { initial?: State }) {
  const [state, act] = useReducer(reducer, undefined, () => initial ?? stateFor(asked('state'), Date.now()));
  const [box, setBox] = useState<{ width: number; height: number }>({ width: d.width, height: d.height }), [now, setNow] = useState(() => Date.now()), system = useReduceMotion(), motion = asked('motion'), calm = motion === 'reduced' || (motion !== 'full' && system);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(id); }, []);
  const name = screenName(state);
  // The gallery names the page itself once on load; this follows it with the screen inside the page.
  useEffect(() => { const id = setTimeout(() => tell(name), 0); return () => clearTimeout(id); }, [name]);
  const room = useMemo<Room>(() => { const tall = box.height >= d.tall; return { ...box, tall, top: tall ? d.topTall : d.topShort, bottom: tall ? d.bottomTall : d.bottomShort }; }, [box]);
  const Shown = { today: Today, check: Check, workout: Workout, done: Done }[state.screen], scale = useTextScale().fontScale, text = asked('text'), size = text === 'ax2' ? 1.94 : text === 'large' ? 2.35 : scale;
  return (
    <TextScaleOverride fontScale={size}>
      <CalmContext.Provider value={calm}>
        <RoomContext.Provider value={room}>
          <View style={s.page}><View testID="flow-to1" style={s.phone} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width && height) setBox({ width, height }); }}>
            <Shown key={state.screen} state={state} act={act} now={now} />
          </View></View>
        </RoomContext.Provider>
      </CalmContext.Provider>
    </TextScaleOverride>
  );
}
const s = StyleSheet.create({ page: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet }, phone: { flex: 1, width: '100%', maxWidth: d.frame, maxHeight: d.frameHigh, backgroundColor: c.paper, overflow: 'hidden' } });
