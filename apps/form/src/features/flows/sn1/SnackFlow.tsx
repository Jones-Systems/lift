// SN1, "From a nudge to done": a message offers five minutes, one tap starts the first movement, one tap finishes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { Done } from './Done';
import { Lock } from './Lock';
import { MOVES, offered, openState, reducer, screenOf, type Action, type State } from './model';
import { Moving } from './Moving';
import { Person } from './Person';
import { edges, motion, phone, s, show } from './tokens';
import { ApiContext, type Api } from './ui';
import { When } from './When';

const web = Platform.OS === 'web' && typeof window !== 'undefined';
const asked = (name: string): string | null => { try { return web ? new URLSearchParams(window.location.search).get(name) : null; } catch { return null; } };
const SCALES: Record<string, number> = { ax2: 1.94, large: 2.35 };

/** Follows the phone's Reduce Motion setting; the gallery's `motion` choice wins. */
function useCalm(): boolean {
  const choice = asked('motion'), [system, setSystem] = useState(false);
  useEffect(() => { let on = true; void AccessibilityInfo.isReduceMotionEnabled().then((x) => { if (on) setSystem(x); }); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem); return () => { on = false; sub.remove(); }; }, []);
  return choice === 'reduced' || (choice !== 'full' && system);
}

export function SnackFlow({ initial }: { initial?: string }) {
  const [state, setState] = useState<State>(() => openState(initial ?? asked('state'))), [size, setSize] = useState<{ width: number; height: number }>({ width: phone.width, height: phone.height });
  // A shaky double tap on Done must not skip the next movement, or touch what takes its place on the finish.
  const last = useRef(0), act = useCallback((a: Action) => {
    if (a.type === 'done' || a.type === 'close' || a.type === 'again') { const now = Date.now(); if (now - last.current < motion.settle) return; last.current = a.type === 'done' ? now : 0; }
    setState((was) => reducer(was, a));
  }, []), calm = useCalm(), scale = SCALES[asked('text') ?? ''] ?? 1;
  const [room, setRoom] = useState({ head: 150, foot: 330 }), [live, setLive] = useState(false), [playing, setPlaying] = useState(!calm);
  const onRoom = useCallback((head: number, foot: number) => setRoom((was) => (was.head === head && was.foot === foot ? was : { head, foot })), []), crowded = size.height - room.head - room.foot < show.crowded;
  const { snack } = state, item = snack?.items[snack.at], move = item?.move ?? offered(state.day)[0], moving = state.place === 'move', name = screenOf(state);
  // A new movement is shown a few times, then the person stands still. Nothing plays by itself with Reduce Motion.
  useEffect(() => { setPlaying(moving && !calm); }, [move, moving, calm]);
  useEffect(() => { if (!web) return undefined; const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*'), 0); return () => clearTimeout(id); }, [name]);
  const api = useMemo<Api>(() => ({ state, act, size, edge: edges(size.height), scale, calm }), [state, act, size, scale, calm]);
  return (
    <ApiContext.Provider value={api}>
      <View style={s.stage}>
        <View testID="sn1-flow" style={s.phone} onLayout={({ nativeEvent: { layout: l } }) => setSize((was) => (was.width === l.width && was.height === l.height ? was : { width: l.width, height: l.height }))}>
          <Person move={move} loaded={(item?.sets?.[snack!.set]?.weight ?? MOVES[move].weight) > 0} tone={snack?.at ?? 0} top={room.head} bottom={room.foot - 30} playing={playing} calm={calm} visible={moving} hidden={crowded}
            label={`A person doing a ${MOVES[move].name.toLowerCase()}`} onShown={() => setPlaying(false)} onLive={() => setLive(true)} />
          {moving ? <Moving playing={playing} onPlay={setPlaying} live={live} crowded={crowded} onRoom={onRoom} /> : null}
          {state.place === 'lock' ? <Lock /> : null}
          {state.place === 'done' ? <Done /> : null}
          {state.place === 'when' ? <When /> : null}
        </View>
      </View>
    </ApiContext.Provider>
  );
}
