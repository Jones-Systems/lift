// Say it and watch it change. The workout is the screen; Coach is a strip over it. Whatever someone says or types changes
// the workout itself, row by row, and every row that changed says so with its own Undo until the changes are kept.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { useTextScale } from '../../../variants/a/theme';
import { CoachStrip } from './CoachStrip';
import { changesIn, currentOf, FIRST, limits, linesOf, pendingKeys, reduce, sampleWords, screenOf, shownLines, stateFor, type State } from './flow';
import { useGlide } from './glide';
import { active, gearWords, minutesOf, moveOf, nowOf, setsWords, WORKOUT_NAME, WARM_UP } from './model';
import { Button, Chip, T } from './parts';
import { c, s, time } from './tokens';
import { listen, type Listener } from './voice';
import { WorkoutNow } from './WorkoutNow';
import { WorkoutRow } from './WorkoutRow';

const WEB = Platform.OS === 'web' && typeof window !== 'undefined', SAVED = 'form-flow-ed3';
const asked = (): string | null => { if (!WEB) return null; try { return new URLSearchParams(window.location.search).get('state'); } catch { return null; } };
/** Changes that were waiting when the app was closed come back, and say so. */
function opening(name: string | null): { state: State; hold: boolean } {
  if (!WEB || name) return stateFor(name);
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(SAVED) ?? 'null') as Pick<State, 'base' | 'request' | 'standing'> | null;
    if (saved?.request.wishes.length) return { state: { ...FIRST, ...saved, note: { kind: 'waiting' } }, hold: false };
  } catch { /* A fresh start is always possible. */ }
  return stateFor(null);
}
function save(state: State): void {
  if (!WEB) return;
  try { if (state.request.wishes.length && !state.begun) window.sessionStorage.setItem(SAVED, JSON.stringify({ base: state.base, request: state.request, standing: state.standing })); else window.sessionStorage.removeItem(SAVED); } catch { /* Private windows may refuse. */ }
}

export function SayItFlow({ initial }: { initial?: string }) {
  const [first] = useState(() => opening(initial ?? asked())), [state, act] = useReducer(reduce, first.state), [hold, setHold] = useState(first.hold);
  const insets = useSafeAreaInsets(), window_ = useWindowDimensions(), reduceMotion = useReduceMotion(), [typing, setTyping] = useState(false), scroll = useRef<ScrollView>(null);
  const { phase } = state, lines = shownLines(state), pending = pendingKeys(state), rows = active(lines), minutes = minutesOf(rows, state.begun ? 0 : WARM_UP), was = minutesOf(state.base, state.begun ? 0 : WARM_UP);
  const waiting = changesIn(linesOf(state)), busy = phase !== 'rest', reviewing = (waiting > 0 || busy && state.request.wishes.length > 0) && !state.begun;

  /* The clock: thinking, then one row after another. With reduced motion every row changes at once. */
  useEffect(() => {
    if (phase !== 'thinking' && phase !== 'doing') return undefined;
    const step = reduceMotion ? 0 : Math.min(time.step, time.steps / Math.max(1, state.order.length));
    const timer = setTimeout(() => { setHold(false); act({ type: phase === 'thinking' ? 'thought' : 'step' }); }, hold ? time.hold : phase === 'thinking' ? time.think : step);
    return () => clearTimeout(timer);
  }, [phase, state.step, state.order.length, hold, reduceMotion]);

  /* Listening. Leaving the app stops it and keeps the words. */
  const heard = useRef(''); heard.current = state.heard;
  useEffect(() => {
    if (phase !== 'listening') return undefined;
    let listener: Listener | null = null;
    if (!hold) listener = listen({ sample: sampleWords(state), sampleOnly: !!asked(), onWords: (text, sample) => act({ type: 'words', text, sample }), onEnd: () => act({ type: 'say', text: heard.current }) });
    const hidden = () => { if (document.hidden) act({ type: 'edit-words', cutOff: true }); };
    if (WEB) document.addEventListener('visibilitychange', hidden);
    return () => { listener?.stop(); setHold(false); if (WEB) document.removeEventListener('visibilitychange', hidden); };
    // One listener for each time someone starts to speak.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'listening']);

  useEffect(() => { if (phase === 'rest') save(state); }, [state, phase]);
  const screen = screenOf(state);
  useEffect(() => { if (WEB && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }, [screen]);

  /* The keyboard covers the bottom of a phone's page without shrinking it, so the screen shrinks itself. */
  const [visible, setVisible] = useState<number | null>(null);
  useEffect(() => {
    const view = WEB ? window.visualViewport : null; if (!view) return undefined;
    const fit = () => { const covered = window.innerHeight - view.height > s.stage / 2; setVisible(covered ? view.height : null); if (covered) window.scrollTo(0, 0); };
    view.addEventListener('resize', fit); view.addEventListener('scroll', fit); return () => { view.removeEventListener('resize', fit); view.removeEventListener('scroll', fit); };
  }, []);
  const cramped = typing && (visible ?? window_.height) < s.statusSmallest - s.stage / 2;

  /* What is about to change, or has just been opened, comes into view. */
  const faces = useMemo(() => Object.fromEntries(lines.map((l) => [l.key, JSON.stringify([nowOf(l), l.kind, l.back])])), [lines]);
  const row = useGlide(faces, reduceMotion), target = phase === 'doing' ? state.order[state.step] : state.open;
  useEffect(() => {
    if (!WEB || !target) return;
    document.querySelector(`[data-testid="ed3-row-${target}"]`)?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [target, reduceMotion]);

  /* When the last change is in, the list goes back to its top, where reading it starts. */
  const worked = useRef(false);
  useEffect(() => { if (phase === 'doing') worked.current = true; else if (worked.current) { worked.current = false; scroll.current?.scrollTo({ y: 0, animated: !reduceMotion }); } }, [phase, reduceMotion]);

  const large = useTextScale().fontScale > 1.3;
  const small = window_.height < s.statusSmallest, top = small ? s.s12 : insets.top, bottom = Math.max(s.s12, small ? s.s12 : insets.bottom);
  const strip = <CoachStrip state={state} act={act} raised={!state.started && (waiting > 0 || busy)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} />;
  const now = state.begun ? currentOf(state) : null;
  if (state.started) return <View style={[st.room, visible !== null && { height: visible, flex: 0 }]}><WorkoutNow state={state} act={act} strip={strip} top={top} bottom={bottom} hideAction={cramped} reduceMotion={reduceMotion} picture={!(small && large)} /></View>;

  return (
    <View testID="ed3-screen" style={[st.room, (waiting > 0 || busy) && st.mist, visible !== null && { height: visible, flex: 0 }]}>
      <View style={[st.column, { paddingTop: top + s.s4 }]}>
        <View style={st.head}>
          <T as="body" color={c.soft} accessibilityRole="header">{WORKOUT_NAME}</T>
          <View style={st.numberLine}>
            <T as="number" testID="ed3-minutes" accessibilityLabel={`${minutes} minutes`}>{minutes} minutes</T>
            <T as="body" color={c.soft} style={st.was} testID="ed3-was">{minutes !== was ? `was ${was}` : state.begun ? 'left' : 'with warm-up'}</T>
          </View>
        </View>
        {/* What was asked for stands with the workout it shapes. Taking one back takes back everything it changed. */}
        {state.request.wishes.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.wishes} contentContainerStyle={st.wishList}>
            {state.request.wishes.map((w) => <Chip key={w.id} testID={`ed3-wish-${w.id}`} label={w.label} removable disabled={busy} onPress={() => act({ type: 'withdraw', id: w.id })} />)}
          </ScrollView>
        ) : <View style={[st.wishes, st.gear]}><T as="body" color={c.soft} testID="ed3-gear">{`${rows.length} ${rows.length === 1 ? 'exercise' : 'exercises'}, ${gearWords(rows)}`}</T></View>}
        <ScrollView ref={scroll} style={st.list} contentContainerStyle={st.rows} keyboardShouldPersistTaps="handled">
          {state.done.map((r) => <View key={`done-${r.key}`} style={st.finished}><T color={c.soft}>{`${moveOf(r.move).name}, ${setsWords(r.sets)} done`}</T></View>)}
          {lines.map((l) => (
            <View key={l.key} ref={row(l.key)}>
              <WorkoutRow line={l} lines={lines} pending={pending.includes(l.key)} soon={phase === 'rest' || phase === 'listening'} dim={pending.length > 0 && !pending.includes(l.key) && phase !== 'doing' && phase !== 'rest'} limits={limits(state)} compact={small} open={state.open === l.key} busy={busy} act={act} reduceMotion={reduceMotion}
                status={now?.line.key === l.key && now.set > 1 ? `Set ${now.set} of ${now.row.sets} next` : undefined} />
            </View>
          ))}
        </ScrollView>
        {strip}
        {cramped ? <View style={st.tight} /> : (
          <View style={[st.actions, { paddingBottom: bottom }]}>
            {reviewing ? <>
              <Button testID="ed3-undo-all" tone="quiet" label="Undo all" onPress={() => act({ type: 'undo-all' })} disabled={busy} />
              <Button testID="ed3-keep" label={large ? 'Keep' : 'Keep changes'} onPress={() => act({ type: 'keep' })} disabled={busy} style={st.grow} />
            </> : <Button testID="ed3-start" label={state.begun ? 'Back to your set' : 'Start workout'} onPress={() => act({ type: 'start' })} disabled={busy || !rows.length || state.note.kind === 'care'} style={st.grow} />}
          </View>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  room: { flex: 1, width: '100%', backgroundColor: c.paper, alignItems: 'center' },
  mist: { backgroundColor: c.mist },
  column: { flex: 1, width: '100%', maxWidth: s.maxWidth },
  head: { paddingHorizontal: s.s24 },
  numberLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: s.s10 },
  was: { flexShrink: 1 },
  wishes: { flexGrow: 0, minHeight: s.target },
  gear: { justifyContent: 'center', paddingHorizontal: s.s24 },
  wishList: { gap: s.s6, paddingHorizontal: s.s16, alignItems: 'center' },
  list: { flex: 1 },
  rows: { gap: s.s4, paddingHorizontal: s.s12, paddingTop: s.s6, paddingBottom: s.s12 },
  finished: { minHeight: s.target, justifyContent: 'center', paddingHorizontal: s.s12 },
  actions: { flexDirection: 'row', gap: s.s8, paddingHorizontal: s.s12, paddingTop: s.s10 },
  grow: { flex: 1 },
  tight: { height: s.s8 },
});
