// The whole workout in view. One list, one opening in it, and one place at the bottom to log, which never moves.
// Opened by the gallery at `?gallery=1&page=flow-wk5&chrome=0`, and part way through with `&state=<scene>`.
import { useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { useMotionState } from '../../shared/motionProvider';
import { Dock } from './Dock';
import { doneWords, itemOf, leftOf, minutesLeft, MOST_SETS, planWords, plural, reduce, restLeft, sceneOf, screenOf, setsDone, setsLeft, WORKOUT, type Action, type Item, type State } from './model';
import { Person } from './person/Person';
import { BIG, C, DEEP, LIGHT, Press, s, Scale, steady, T, TextButton, type Tone } from './skin';

const asked = (key: string): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(key); } catch { return null; } };
/** The gallery's own names for its larger text sizes. */
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35 };
const EDGE = 20, MOVE_MS = 260, UNDO = 60;
type Act = (a: Action) => void;

export function Wk5Page() {
  const [state, send] = useReducer(reduce, null, () => sceneOf(asked('state'), Date.now()));
  const [now, setNow] = useState(() => Date.now()), insets = useSafeAreaInsets(), { height: tall } = useWindowDimensions();
  const system = useTextScale().fontScale, scale = Math.max(1, TEXT[asked('text') ?? ''] ?? system);
  const calm = useMotionState().reduceMotion || asked('motion') === 'reduced';
  const left = restLeft(state.rest, now), resting = left > 0, tone = resting ? DEEP : LIGHT;

  // The end of a rest is a time, not a count, so a phone call or a locked screen cannot stretch it.
  useEffect(() => { if (!state.rest) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [state.rest]);
  const was = useRef(false);
  useEffect(() => { if (was.current && !resting && state.rest) AccessibilityInfo.announceForAccessibility?.('Rest is over'); was.current = resting; }, [resting, state.rest]);
  const screen = screenOf(state, resting);
  useEffect(() => { if (Platform.OS === 'web') window.parent?.postMessage?.({ type: 'form-preview:screen', screen }, '*'); }, [screen]);

  const light = useRef(new Animated.Value(resting ? 1 : 0)).current;
  useEffect(() => { Animated.timing(light, { toValue: resting ? 1 : 0, duration: calm ? 0 : 420, useNativeDriver: false }).start(); }, [resting, calm, light]);
  // A second tap that lands just after a set is logged belongs to that set, not to the next one.
  const logged = useRef(0);
  const act = useCallback<Act>((a) => { if (a.type === 'log') { if (a.now - logged.current < 450) return; logged.current = a.now; } send(a); }, []);
  const small = tall < 740;
  return (
    <Scale.Provider value={scale}>
      <Animated.View testID="wk5" style={[s.fill, steady, { backgroundColor: light.interpolate({ inputRange: [0, 1], outputRange: [LIGHT.bg, DEEP.bg] }) }]}>
        <View style={[s.fill, { paddingTop: insets.top + (small ? 6 : 14) }]}>
          <Header state={state} act={act} tone={tone} small={small} />
          <Exercises state={state} act={act} tone={tone} calm={calm} small={small} scale={scale} />
          <Dock state={state} act={act} left={left} small={small} bottom={insets.bottom} />
        </View>
      </Animated.View>
    </Scale.Provider>
  );
}

function Header({ state, act, tone, small }: { state: State; act: Act; tone: Tone; small: boolean }) {
  const left = setsLeft(state), done = setsDone(state), title = !state.open;
  const [lead, more] = state.phase === 'plan' ? [WORKOUT, `${plural(left, 'set')}, about ${minutesLeft(state)} minutes`]
    : state.phase === 'saved' ? ['Workout saved', `${WORKOUT}, ${plural(done, 'set')}`]
    : left ? [`${plural(left, 'set')} left`, `${WORKOUT}, about ${minutesLeft(state)} min`] : ['Every set done', `${WORKOUT}, ${plural(done, 'set')}`];
  return (
    <View style={[p.header, { minHeight: small ? 50 : 58 }]}>
      <View style={s.fill} accessible accessibilityRole="header" accessibilityLabel={`${lead}. ${more}`} testID="wk5-left">
        <T title={title} size={title ? 30 : 20} weight="700" color={tone.ink} most={1.5}>{lead}</T>
        <T size={16} color={tone.soft} most={1.5}>{more}</T>
      </View>
      {state.phase === 'on' && left && !state.asking ? <TextButton label="Finish" color={tone.link} onPress={() => act({ type: 'ask' })} testID="wk5-finish" a11y="Finish the workout here" /> : null}
    </View>
  );
}

type Shared = { state: State; act: Act; tone: Tone };

function Exercises({ state, act, tone, calm, small, scale }: Shared & { calm: boolean; small: boolean; scale: number }) {
  const [box, setBox] = useState({ w: 0, h: 0 }), [cues, setCues] = useState(0), scroll = useRef<ScrollView | null>(null);
  const [ask, setAsk] = useState({ n: 0, play: true }), [playing, setPlaying] = useState(false), [missing, setMissing] = useState(false);
  const onMissing = useCallback(() => setMissing(true), []);
  const { items, open } = state, n = items.length, at = items.findIndex((x) => x.id === open), item = itemOf(state, open), big = scale > BIG, k = Math.min(scale, 1.5);
  // Every closed line has one height and the opening takes what is left, so the page is always exactly full.
  // Before the start there is room for each line to say what it holds.
  const roomy = !open || (state.phase === 'plan' && !small && !big);
  const line = Math.round(!open ? Math.max((big ? 78 : 62) * k, Math.min(112, box.h / n)) : roomy ? 64 : (small ? 46 : 50) * k);
  const nameH = Math.round((small ? 44 : 50) * k), trackH = Math.round((small ? 60 : 66) * Math.min(k, 1.3)), stage = big && !missing ? 210 : 0;
  const least = big ? cues + stage + 24 : 128, room = Math.max(nameH + trackH + least, box.h - (n - 1) * line), middle = room - nameH - trackH;
  const total = open ? room + (n - 1) * line : n * line;
  useEffect(() => { if (at >= 0 && total > box.h + 1) scroll.current?.scrollTo({ y: Math.max(0, at * line - 8), animated: !calm }); }, [at, line, total, box.h, calm]);
  // The person stays for a moment as the opening closes, so the last one shown is kept.
  const latest = useRef(item); if (item) latest.current = item;
  const person = latest.current;
  const canClose = state.phase === 'plan' || !setsLeft(state);
  // With very large text the sets come first, so they are never behind the controls.
  const track = item ? <Track item={item} state={state} act={act} tone={tone} height={trackH} width={box.w - EDGE * 2} /> : null;
  return (
    <View style={s.fill} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox((b) => (Math.abs(b.w - w) < 1 && Math.abs(b.h - h) < 1 ? b : { w, h })); }}>
      <ScrollView ref={scroll} scrollEnabled={total > box.h + 1} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: Math.max(total, box.h) }}>
        {items.map((x, i) => (
          <Slide key={x.id} y={i * line + (at >= 0 && i > at ? room - line : 0)} calm={calm} height={line} hidden={x.id === open}>
            <Line item={x} state={state} act={act} tone={tone} tall={roomy} wrap={big} away={x.id === open} />
          </Slide>
        ))}
        <Slide y={Math.max(0, at) * line + nameH + (big ? trackH + cues + 12 : 0)} calm={calm} height={big ? stage : middle} hidden={!item || state.options || missing} still>
          <View style={[p.person, big && p.personBig]}>
            {person && box.h ? <Person move={person.id} ask={ask} calm={calm} onPlaying={setPlaying} onMissing={onMissing} /> : null}
          </View>
        </Slide>
        {item ? (
          <Opening key={item.id} y={at * line} height={room} calm={calm}>
            <View style={[p.name, { height: nameH }]}>
              <T title size={small ? 26 : 30} color={tone.ink} most={1.5} style={s.fill} numberOfLines={1} accessibilityRole="header" testID="wk5-open">{item.name}</T>
              {canClose ? <TextButton label="Close" color={tone.link} onPress={() => act({ type: 'close' })} testID="wk5-close" />
                : leftOf(item) ? <TextButton label={state.options ? 'Back' : 'Change'} color={tone.link} onPress={() => act({ type: 'options' })} testID="wk5-options" a11y={state.options ? 'Back to the cues' : `Change ${item.name}`} /> : null}
            </View>
            {big ? track : null}
            <View style={{ height: middle }}>
              {state.options ? <Options item={item} state={state} act={act} tone={tone} /> : (
                <>
                  <View style={[p.cues, !big && !missing && p.cuesHalf]} onLayout={(e) => setCues(e.nativeEvent.layout.height)}>
                    {item.cues.slice(0, !big && middle < 165 ? 2 : 3).map((cue, i) => <T key={cue} size={i ? 17 : small ? 20 : 22} most={1.7} weight={i ? '400' : '600'} color={i ? tone.soft : tone.ink}>{cue}</T>)}
                    {!big && middle > 250 ? <T size={16} color={tone.soft} style={p.last}>{`Last time\n${item.last}`}</T> : null}
                  </View>
                  {missing ? null : (
                    <Press style={[p.watch, big && { top: cues + 12 }]} onPress={() => setAsk({ n: ask.n + 1, play: !playing })} testID="wk5-watch" accessibilityLabel={playing ? 'Stop the movement' : `Show the ${item.name.toLowerCase()} again`}>
                      {playing ? null : <View style={p.play}><Icon name="play" size={18} color={tone.link} />{small ? null : <T size={16} weight="600" color={tone.link} most={1.5}>Watch</T>}</View>}
                    </Press>
                  )}
                </>
              )}
            </View>
            {big ? null : track}
          </Opening>
        ) : null}
      </ScrollView>
    </View>
  );
}

/** A part of the list that travels to its new place, then stops. */
function Slide({ y, height, calm, hidden, still, children }: { y: number; height: number; calm: boolean; hidden: boolean; still?: boolean; children: ReactNode }) {
  const top = useRef(new Animated.Value(y)).current, show = useRef(new Animated.Value(hidden ? 0 : 1)).current;
  useEffect(() => { Animated.timing(top, { toValue: y, duration: calm ? 0 : MOVE_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [y, calm, top]);
  useEffect(() => { Animated.timing(show, { toValue: hidden ? 0 : 1, duration: calm ? 0 : hidden ? 90 : MOVE_MS, useNativeDriver: false }).start(); }, [hidden, calm, show]);
  return <Animated.View pointerEvents={hidden || still ? 'none' : 'auto'} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} aria-hidden={hidden || undefined} style={[p.slide, { height, opacity: show, transform: [{ translateY: top }] }]}>{children}</Animated.View>;
}

function Opening({ y, height, calm, children }: { y: number; height: number; calm: boolean; children: ReactNode }) {
  const come = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { Animated.timing(come, { toValue: 1, duration: calm ? 0 : MOVE_MS, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); }, [come, calm]);
  return <Animated.View style={[p.slide, p.opening, { top: y, height, opacity: come }]}>{children}</Animated.View>;
}

function Line({ item: x, state, act, tone, tall, wrap, away }: Shared & { item: Item; tall: boolean; wrap: boolean; /** Its place is taken by the opening. */ away: boolean }) {
  const left = leftOf(x), done = !left && !x.out, live = state.phase === 'on', undo = live && !away && state.undo?.id === x.id;
  const words = state.phase === 'saved' ? (x.logged.length ? doneWords(x) : 'Not done') : x.out ? 'Left out' : done ? doneWords(x) : x.logged.length ? `${x.logged.length} of ${x.sets} sets done` : tall ? planWords(x) : plural(x.sets, 'set');
  return (
    <View style={p.line}>
      <Press tabIndex={away ? -1 : 0} style={[p.lineMain, tall && p.lineTall]} testID={`wk5-line-${x.id}`} accessibilityLabel={`${x.name}. ${x.out ? 'Left out' : done ? `Done. ${words}` : words}`} accessibilityState={{ expanded: false }} disabled={state.phase === 'saved'}
        onPress={() => act(x.out ? { type: 'put-back', id: x.id } : { type: 'open', id: x.id })}>
        <View style={p.lineName}>{done ? <Icon name="check" size={18} color={tone.link} /> : null}<T size={tall ? 20 : 18} weight="600" color={left ? tone.ink : tone.soft} most={1.5} numberOfLines={1}>{x.name}</T></View>
        <T size={tall ? 17 : 16} color={left && !tall ? tone.ink : tone.soft} most={1.5} numberOfLines={tall && wrap ? 2 : 1} style={tall ? null : p.lineWords}>{words}</T>
      </Press>
      {undo ? <TextButton label="Undo" color={tone.link} onPress={() => act({ type: 'undo' })} testID="wk5-undo" a11y={`Undo the last change to ${x.name}`} />
        : x.out && live ? <TextButton label="Put back" color={tone.link} onPress={() => act({ type: 'put-back', id: x.id })} testID={`wk5-back-${x.id}`} a11y={`Put ${x.name} back`} /> : null}
    </View>
  );
}

function Options({ item, state, act, tone }: Shared & { item: Item }) {
  const others = state.items.some((x) => x.id !== item.id && leftOf(x) > 0);
  const row = (label: string, a: Action, id: string) => <TextButton label={label} color={tone.ink} onPress={() => act(a)} testID={`wk5-option-${id}`} style={p.option} />;
  return (
    <View style={p.options}>
      {others ? row('Do it last', { type: 'later' }, 'later') : null}
      {item.sets < MOST_SETS ? row('Add a set', { type: 'add-set' }, 'add') : null}
      {row(item.logged.length ? 'Leave out the rest' : 'Leave it out today', { type: 'leave-out' }, 'out')}
    </View>
  );
}

/** The sets of the open exercise, side by side. A logged one opens for a change. Undo keeps its own place at the end. */
function Track({ item, state, act, tone, height, width }: Shared & { item: Item; height: number; width: number }) {
  const cells = Math.max(item.sets, item.logged.length), per = (width - UNDO - 8) / cells, grow = Math.min(useContext(Scale), per > 80 ? 1.3 : 1.1), undo = state.undo?.id === item.id && state.phase === 'on';
  return (
    <View style={[p.trackRow, { height }]}>
      <View style={[p.track, { backgroundColor: tone.track, height: height - 14 }]} testID="wk5-track">
        {Array.from({ length: cells }, (_, i) => {
          const log = item.logged[i], here = state.phase === 'on' && i === item.logged.length && state.editing === null, chosen = state.editing === i;
          // Before the start the sets show what is planned; after it, what was done.
          const told = log ?? (state.phase === 'plan' ? item : null);
          const fits = (label: string) => label.length * 8.8 * grow < per - 6;
          const words = (told ? [told.kg ? `${told.reps} × ${told.kg}` : `${told.reps} reps`, `${told.reps}`] : [`Set ${i + 1}`, `${i + 1}`]).find(fits) ?? `${told?.reps ?? i + 1}`;
          const look = [p.cell, log && { backgroundColor: tone.doneSet }, (here || chosen) && p.here];
          const text = <T size={17} weight={log || here ? '600' : '400'} most={grow} color={chosen || here ? C.ink : log ? C.paper : tone.soft} numberOfLines={1} style={s.figures}>{words}</T>;
          return log ? <Press key={i} style={look} onPress={() => act(chosen ? { type: 'edit-cancel' } : { type: 'edit', set: i })} testID={`wk5-set-${i + 1}`} accessibilityLabel={`Set ${i + 1}: ${log.reps} reps, ${log.kg ? `${log.kg} kg` : 'bodyweight'}. Change it`} accessibilityState={{ selected: chosen }}>{text}</Press>
            : <View key={i} style={look} accessible accessibilityLabel={`Set ${i + 1}${here ? ', now' : ', to do'}`}>{text}</View>;
        })}
      </View>
      <View style={p.undo}>{undo ? <TextButton label="Undo" color={tone.link} onPress={() => act({ type: 'undo' })} testID="wk5-undo" a11y="Undo the last change" /> : null}</View>
    </View>
  );
}

const p = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: EDGE, marginBottom: 4 },
  slide: { position: 'absolute', left: 0, right: 0, top: 0 }, opening: { paddingHorizontal: EDGE },
  person: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '60%' }, personBig: { width: '100%' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cues: { gap: 8, paddingTop: 4 }, cuesHalf: { width: '46%' }, last: { marginTop: 8 },
  watch: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '54%', justifyContent: 'flex-end', alignItems: 'flex-end' }, play: { minHeight: 44, minWidth: 44, justifyContent: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6 },
  options: { alignItems: 'flex-start' }, option: { alignItems: 'flex-start', minHeight: 46 },
  line: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: EDGE }, lineMain: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, lineTall: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 0 },
  lineName: { flexDirection: 'row', alignItems: 'center', gap: 6 }, lineWords: { flexShrink: 1 },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, track: { flex: 1, flexDirection: 'row', borderRadius: 14, overflow: 'hidden', gap: 2 }, cell: { flex: 1, alignItems: 'center', justifyContent: 'center' }, here: { backgroundColor: C.paper }, undo: { width: UNDO, alignItems: 'flex-end' },
});
