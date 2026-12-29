// Snacks that count: today's planned workout done in parts. Each part ticks off its share, and what is left is always one
// number and one bar. Opens at `?gallery=1&page=flow-sn3&chrome=0`, with `&state=<name>` for each main state.
import { useCallback, useEffect, useReducer, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { preparePerson } from './Person';
import { current, reducer, screenName, stateFor } from './plan';
import { c, z } from './tokens';
import { Today } from './Today';
import { Env } from './ui';
import { PartDone, Work } from './Work';

const TEXT: Record<string, number> = { bigger: 1.3, ax2: 1.94, large: 2.35 };
const asked = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function SnacksThatCount({ state }: { state?: string }) {
  const [st, send] = useReducer(reducer, state ?? asked('state'), (name) => stateFor(name, Date.now()));
  const [calm, setCalm] = useState(asked('motion') === 'reduced'), inset = useSafeAreaInsets(), now = useCallback(() => Date.now(), []);
  useEffect(() => {
    if (asked('motion')) return undefined;
    let here = true; AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (here) setCalm(on); }).catch(() => undefined);
    const listen = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => { here = false; listen.remove(); };
  }, []);
  // The person loads while Today is being read, so starting a part answers at once.
  const next = st.screen === 'work' ? null : current(st)?.move ?? null;
  useEffect(() => { if (!next) return undefined; const id = setTimeout(() => preparePerson(next), 300); return () => clearTimeout(id); }, [next]);
  const name = screenName(st);
  // After the gallery's own message, so a page that frames this flow ends on the screen that shows.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent) return undefined;
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*'), 0); return () => clearTimeout(id);
  }, [name]);
  const deep = st.screen === 'work' ? (st.rest && !st.editing ? c.rest : c.work) : st.screen === 'done' ? c.done : c.paper;
  return (
    <Env.Provider value={{ scale: TEXT[asked('text') ?? ''] ?? 1, calm }}>
      <View style={[p.fill, { backgroundColor: deep }]}>
        <View style={[p.app, { paddingTop: Math.max(z.top, inset.top), paddingBottom: inset.bottom }]}>
          {st.screen === 'today' ? <Today st={st} send={send} /> : st.screen === 'work' ? <Work st={st} send={send} now={now} /> : <PartDone st={st} send={send} />}
        </View>
      </View>
    </Env.Provider>
  );
}

const p = StyleSheet.create({ fill: { flex: 1, alignItems: 'center' }, app: { flex: 1, width: '100%', maxWidth: z.widest } });
