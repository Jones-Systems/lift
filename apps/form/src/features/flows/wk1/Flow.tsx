// Doing a set, where the cues take over. The movement fills the screen for two reps, steps aside into a small live view, and
// the cues take the middle. One number, `share`, runs from 0 (movement large) to 1 (small); the picture, the light, the title
// and the words all follow it, so the change reads as one move.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { Finished, LeaveSheet } from './Pauses';
import { LogPanel } from './LogPanel';
import { openState, reduce, restLeft, screenName, type State } from './model';
import { Button, Glyph, useSize, Words } from './parts';
import type { Frames } from './person/frames';
import { PersonStage } from './person/PersonStage';
import { INTRO_REPS, PLAN } from './plan';
import { k, skin, sp, type } from './tokens';

/** Critically damped: it arrives without a bounce, and a change of mind half way turns it round smoothly. */
const SPRING = { stiffness: 120, damping: 22, mass: 1, useNativeDriver: false } as const;
const UNDO_MS = 12000, TICK_MS = 250, FIRST_PANEL = 236;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** What the person on screen does now. */
function showing(s: State, calm: boolean): { playing: boolean; at: number | null } {
  if (s.leftAt !== null || s.phase === 'done') return { playing: false, at: null };
  if (s.view === 'movement') { const playing = s.playing ?? !calm; return { playing, at: playing || s.playing === false ? null : 0 }; }
  if (s.cue !== null) return { playing: false, at: PLAN[s.at.move].cues[s.cue].at };
  return s.phase === 'set' && !calm ? { playing: true, at: null } : { playing: false, at: 0 };
}

export function Flow({ initial, onScreen }: { initial?: string | null; onScreen?: (name: string) => void }) {
  const [state, act] = useReducer(reduce, undefined, () => openState(initial, Date.now())), calm = useReduceMotion(), window = useWindowDimensions(), insets = useSafeAreaInsets(), sized = useSize();
  const [box, setBox] = useState({ w: window.width, h: window.height }), [panel, setPanel] = useState(FIRST_PANEL), [head, setHead] = useState(110), [first, setFirst] = useState(50), [live, setLive] = useState(true), [side, setSide] = useState(false), [now, setNow] = useState(() => Date.now());
  const large = state.view === 'movement', resting = state.phase === 'rest', move = PLAN[state.at.move], share = useRef(new Animated.Value(large ? 0 : 1)).current, scroll = useRef<ScrollView | null>(null);

  useEffect(() => {
    if (large) scroll.current?.scrollTo({ y: 0, animated: false }); else setSide(false);
    if (calm) { share.stopAnimation(); share.setValue(large ? 0 : 1); return; }
    Animated.spring(share, { toValue: large ? 0 : 1, ...SPRING }).start();
  }, [large, calm, share]);
  useEffect(() => {
    if (!resting || state.leftAt !== null) return undefined;
    const tick = () => setNow(Date.now()); tick(); const id = setInterval(tick, TICK_MS); return () => clearInterval(id);
  }, [resting, state.leftAt, state.restEndsAt]);
  const fixUndo = state.undo?.kind === 'fix' ? state.undo : null;
  useEffect(() => { if (!fixUndo) return undefined; const id = setTimeout(() => act({ type: 'undo-gone' }), UNDO_MS); return () => clearTimeout(id); }, [fixUndo]);
  const name = screenName(state); useEffect(() => onScreen?.(name), [name, onScreen]);

  const short = box.h < k.short, top = short ? k.shortTop : insets.top, bottom = short ? k.shortBottom : insets.bottom, stageH = box.h - panel;
  const strip = first + (resting ? 16 : k.target + 22), smallW = Math.round(Math.min(k.small.max, Math.max(k.small.min, box.w * k.small.share))), smallH = Math.round(smallW * k.small.tall), wordsTop = top + Math.max(smallH + 4, head) + (short ? 6 : 14);
  const frames = useMemo<Frames>(() => ({
    large: { x: 0, y: 0, w: box.w, h: stageH - strip, top: short ? top + 86 : top + head - 6, bottom: sp.s14, radius: 0 },
    small: { x: box.w - k.gutter - smallW, y: top + 4, w: smallW, h: smallH, top: sp.s6, bottom: sp.s28, radius: k.radius },
  }), [box.w, stageH, strip, short, top, head, smallW, smallH]);
  const to = (a: number, b: number) => share.interpolate({ inputRange: [0, 1], outputRange: [a, b], extrapolate: 'clamp' });
  const ink = (a: string, b: string) => share.interpolate({ inputRange: [0, 0.35], outputRange: [a, b], extrapolate: 'clamp' });
  const early = share.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }), late = share.interpolate({ inputRange: [0.45, 1], outputRange: [0, 1], extrapolate: 'clamp' });

  const clockSize = short ? 58 : 80, scrolled = useRef(0);
  /** An opened cue is shown whole, even where large text has pushed it under the log. */
  const reveal = (y: number, height: number) => { const over = y + height - (stageH - wordsTop); if (over > scrolled.current) scroll.current?.scrollTo({ y: over + sp.s12, animated: !calm }); };

  const onReps = useCallback((reps: number) => act({ type: 'rep-shown', reps }), []), onTurn = useCallback(() => act({ type: 'took-over' }), []);
  const { playing, at } = showing(state, calm), hold = useCallback(() => act({ type: 'play', on: !playing }), [playing]);
  const back = () => act({ type: 'show-cues' }), left = restLeft(state, now), last = resting ? state.logged[state.logged.length - 1] : undefined;
  const line = !live ? 'Start and lowest point' : state.intro ? (playing ? `Rep ${Math.min(state.seen + 1, INTRO_REPS)} of ${INTRO_REPS}, then cues` : 'Play it, or go to the cues') : playing ? 'Plays until you go back' : 'Held still';
  // The line keeps its words while it fades away.
  const spoken = useRef(line); if (large) spoken.current = line; const status = spoken.current;
  const setLine = state.fixing ? `Changing set ${state.fixing.set}` : resting ? `Next: set ${state.at.set} of ${move.sets}` : `Set ${state.at.set} of ${move.sets}`;

  return (
    <View style={s.root} testID="wk1-root" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox((was) => (was.w === width && was.h === height ? was : { w: width, h: height })); }}>
      <View style={[s.stage, { height: stageH }]}>
        <Animated.View style={[s.words, { top: wordsTop, height: stageH - wordsTop, transform: [{ translateY: to(stageH - strip + 2 - wordsTop, 0) }] }]}>
          <ScrollView ref={scroll} scrollEnabled={!large} scrollEventThrottle={32} onScroll={(e) => { scrolled.current = e.nativeEvent.contentOffset.y; }} showsVerticalScrollIndicator={false} contentContainerStyle={s.wordsIn}>
            {resting ? (
              <>
                <View style={[s.clockRow, { minHeight: Math.round(sized(clockSize, 1.15) * 1.04) }]} onLayout={(e) => setFirst(e.nativeEvent.layout.height)}>
                  <View accessible accessibilityRole="timer" accessibilityLabel={left ? `Rest, ${left} seconds left` : 'Rest is over'} testID="wk1-rest" style={s.grow}>
                    {left ? <Words title size={clockSize} lead={1.04} most={1.15} style={s.number}>{clock(left)}</Words> : <Words title size={30} lead={1.15} most={1.3}>Ready when you are</Words>}
                  </View>
                  {large ? <Button icon="up" label="Back to rest" onPress={back} testID="wk1-back" /> : <Button label="Add 30 s" spoken="Add 30 seconds of rest" onPress={() => act({ type: 'more-rest', seconds: 30, now: Date.now() })} testID="wk1-more-rest" />}
                </View>
                <Animated.View style={{ opacity: late }} pointerEvents={large ? 'none' : 'auto'} aria-hidden={large}>
                  {last ? (
                    <View style={s.logged} accessibilityLiveRegion="polite">
                      <View style={s.grow}><Words size={20} strong testID="wk1-logged">{`${last.move === state.at.move ? '' : `${PLAN[last.move].name}, `}${last.move === state.at.move ? 'Set' : 'set'} ${last.set} logged`}</Words><Words color={skin.soft}>{`${last.reps} reps${last.kg === null ? '' : ` at ${last.kg} kg`}`}</Words></View>
                      {state.undo?.kind === 'log' ? <Button icon="undo" label="Undo" onPress={() => act({ type: 'undo' })} focusable={!large} testID="wk1-undo" /> : null}
                    </View>
                  ) : null}
                  {state.at.set === 1 ? <Words style={s.next} color={skin.soft} testID="wk1-next">{`${move.name} is next: ${move.sets} sets of ${move.reps}.`}</Words> : (
                    <View style={s.next} testID="wk1-remember"><Words color={skin.soft}>{`For set ${state.at.set}`}</Words>{move.cues.map((cue) => <Words key={cue.say} size={short ? 18 : 20} style={s.reminder}>{cue.say}</Words>)}</View>
                  )}
                </Animated.View>
              </>
            ) : move.cues.map((cue, i) => {
              const open = state.cue === i, lead = i === 0;
              return (
                <Animated.View key={cue.say} style={lead ? null : { opacity: late }} pointerEvents={large && !lead ? 'none' : 'auto'} aria-hidden={large && !lead} onLayout={(e) => { const { y, height } = e.nativeEvent.layout; if (open) reveal(y, height); else if (lead) setFirst(height); }}>
                  <Pressable focusable={!large || lead} accessibilityRole="button" accessibilityLabel={large ? `${cue.say}. Show all ${move.cues.length} cues` : cue.say} accessibilityState={large ? undefined : { expanded: open }} testID={`wk1-cue-${i + 1}`}
                    onPress={() => (large ? back() : act({ type: 'cue', index: i }))} style={({ pressed }) => [short ? s.cueShort : s.cue, pressed && s.pressed]}>
                    <View style={s.cueRow}><Words size={short ? 23 : 31} lead={1.2} most={1.35} strong style={s.grow}>{cue.say}</Words><Animated.View style={[s.chevron, { opacity: late }]}><Glyph name={open ? 'up' : 'down'} color={skin.soft} /></Animated.View></View>
                    {open ? <Words size={18} color={skin.soft} style={s.more} testID="wk1-cue-more">{cue.more}</Words> : null}
                  </Pressable>
                </Animated.View>
              );
            })}
            {resting ? null : (
              <Animated.View style={[s.status, { top: first, opacity: early }]} pointerEvents={large ? 'auto' : 'none'} aria-hidden={!large}>
                <Words size={16} most={1.4} color={skin.soft} style={s.grow} accessibilityLiveRegion="polite" testID="wk1-status">{status}</Words>
                <Button icon="up" label="Show cues" onPress={back} focusable={large} testID="wk1-show-cues" />
              </Animated.View>
            )}
          </ScrollView>
        </Animated.View>

        <PersonStage move={move.id} playing={playing} at={at} side={side} calm={calm} frames={frames} share={share} run={state.intro ? state.at.move + 1 : 0} onReps={onReps} onTurn={onTurn} onTap={hold} onLive={setLive} />

        <View style={[s.head, { top: top + 4, width: frames.small.x - k.gutter - 10 }]} pointerEvents="box-none" onLayout={(e) => setHead(e.nativeEvent.layout.height)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave the workout" onPress={() => act({ type: 'leave', now: Date.now() })} testID="wk1-leave" style={({ pressed }) => pressed && s.pressed}>
            <Animated.View style={[s.pill, { backgroundColor: ink(skin.deepControl, skin.mist) }]}><Animated.Text allowFontScaling={false} style={[s.pillText, { fontSize: sized(17, 1.3), color: ink(skin.onDeep, skin.ink) }]}>Leave</Animated.Text></Animated.View>
          </Pressable>
          <Animated.Text accessibilityRole="header" allowFontScaling={false} testID="wk1-title" style={{ fontFamily: resting ? type.strong : type.title, fontSize: sized(resting ? 24 : 30, 1.12), lineHeight: sized(resting ? 30 : 36, 1.12), marginTop: short ? 4 : 10, color: ink(skin.onDeep, skin.ink) }}>{move.name}</Animated.Text>
          <Animated.Text allowFontScaling={false} testID="wk1-set-line" style={{ fontFamily: type.text, fontSize: sized(17, 1.5), lineHeight: sized(24, 1.5), color: ink(skin.onDeepSoft, skin.soft) }}>{setLine}</Animated.Text>
        </View>

        {large ? (
          <View style={[s.controls, { top: top + 4 }]} pointerEvents="box-none">
            {live ? <Deep label={playing ? 'Hold' : 'Play'} spoken={playing ? 'Hold the movement still' : 'Play the movement'} onPress={hold} testID="wk1-hold" /> : null}
            {live ? <Deep label="Turn" spoken={side ? 'See it at an angle' : 'See it from the side'} onPress={() => { onTurn(); setSide(!side); }} testID="wk1-turn" /> : null}
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Make the movement large" onPress={() => act({ type: 'show-movement' })} testID="wk1-small" style={({ pressed }) => [s.small, { left: frames.small.x, top: frames.small.y, width: smallW, height: smallH }, pressed && s.pressed]}>
            <Animated.View style={[s.smallWords, { opacity: late }]}>{state.cue === null ? <Glyph name="larger" size={15} /> : null}<Words size={15} lead={1.3} most={1.15} strong numberOfLines={1}>{state.cue === null ? 'Enlarge' : move.cues[state.cue].moment}</Words></Animated.View>
          </Pressable>
        )}
        {fixUndo ? (
          <View style={s.notice} accessibilityLiveRegion="polite" testID="wk1-fixed"><Words strong style={s.grow}>{`Set ${fixUndo.place.set} changed`}</Words><Button icon="undo" label="Undo" onPress={() => act({ type: 'undo' })} testID="wk1-undo-fix" /></View>
        ) : null}
      </View>
      <LogPanel state={state} act={act} bottom={bottom} onLayout={(e) => setPanel(e.nativeEvent.layout.height)} />
      {state.leftAt !== null && state.phase !== 'done' ? <LeaveSheet state={state} act={act} bottom={bottom} calm={calm} /> : null}
      {state.phase === 'done' ? <Finished state={state} act={act} top={top} bottom={bottom} /> : null}
    </View>
  );
}

/** A control on the deep tone. */
const Deep = ({ label, spoken, onPress, testID }: { label: string; spoken: string; onPress: () => void; testID: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} testID={testID} style={({ pressed }) => [s.pill, s.deep, pressed && s.pressed]}><Words strong most={1.3} color={skin.onDeep}>{label}</Words></Pressable>
);

/** On web a plain `hidden` box can still be scrolled by focus, which would push the log off the screen. `clip` cannot. */
const CUT = (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden';
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: skin.paper, overflow: CUT }, stage: { position: 'absolute', left: 0, right: 0, top: 0, overflow: CUT }, grow: { flex: 1 }, pressed: { opacity: k.pressed },
  words: { position: 'absolute', left: 0, right: 0 }, wordsIn: { paddingHorizontal: k.gutter, paddingBottom: sp.s24 },
  cue: { paddingVertical: sp.s18 }, cueShort: { paddingVertical: sp.s9 }, cueRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 }, chevron: { width: sp.s24, alignItems: 'center' }, more: { marginTop: sp.s6, paddingRight: sp.s34 },
  status: { position: 'absolute', left: k.gutter, right: k.gutter, flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
  clockRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s12 }, number: { fontVariant: ['tabular-nums'] }, logged: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, marginTop: sp.s18 }, next: { marginTop: sp.s24 }, reminder: { marginTop: sp.s8 },
  head: { position: 'absolute', left: k.gutter, alignItems: 'flex-start' }, pill: { minHeight: k.target, borderRadius: k.target / 2, paddingHorizontal: sp.s18, justifyContent: 'center', alignItems: 'center' }, pillText: { fontFamily: type.strong }, deep: { backgroundColor: skin.deepControl },
  controls: { position: 'absolute', right: k.gutter, flexDirection: 'row', gap: sp.s8 },
  small: { position: 'absolute', borderRadius: k.radius, justifyContent: 'flex-end' }, smallWords: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s6, paddingBottom: sp.s6 },
  notice: { position: 'absolute', left: sp.s12, right: sp.s12, bottom: sp.s8, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingLeft: sp.s16, paddingRight: sp.s6, paddingVertical: sp.s6, borderRadius: k.buttonRadius, backgroundColor: skin.paper, borderWidth: k.hair, borderColor: skin.line },
});
