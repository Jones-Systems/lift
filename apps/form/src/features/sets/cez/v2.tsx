// 2. No settings: spread two fingers on any screen, or pull the Aa down, and that screen stays the way you left it.
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { larger, midWork, SIZE_NAMES, sizeStep, stepForPhone, type Look, USUAL } from './model';
import { App, useNav, type Place } from './screens';
import { Sizer } from './kept';
import { k, sp } from './tokens';
import { Aa, BandContext, Btn, fill, Glyph, Note, RoomContext, Sheet, Sight, Title, useSight, Words } from './ui';

type Looks = Record<Place, Look>;
const PLACES: readonly [Place, string][] = [['today', 'Today'], ['workout', 'Your sets'], ['plan', 'Plan'], ['coach', 'Coach'], ['progress', 'Progress']];
const all = (look: Look): Looks => ({ today: look, plan: look, workout: look, coach: look, progress: look });
const nameOf = (p: Place) => PLACES.find(([id]) => id === p)![1];
/** Words and ink go together with the hand; buttons grow with them. */
const at = (look: Look, size: number): Look => { const step = sizeStep(size); return { ...look, size: step, dark: step >= 3, big: step >= 2, still: step >= 3, things: 'all' }; };
/** How far a pull or a spread has to go for one step. */
const PULL = 44, SPREAD = 1.17;
const span = (e: GestureResponderEvent): number | null => { const t = e.nativeEvent.touches; return t && t.length === 2 ? Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) : null; };
type Told = 'hint' | 'changed' | 'everywhere' | 'most' | 'limit' | 'one' | 'other' | null;

export function V2({ state }: { state: string | null }) {
  const set = state === 'set' || state === 'other', nav = useNav(set ? 'workout' : 'today', set ? midWork() : null);
  const start: Looks = state === 'largest' ? all(at(USUAL, 4)) : state === 'set' ? { ...all(USUAL), workout: at(USUAL, 3) } : state === 'changed' || state === 'later' || state === 'list' || state === 'other' ? { ...all(USUAL), today: at(USUAL, 2) } : all(USUAL);
  const [looks, setLooks] = useState(start), [before, setBefore] = useState<Looks | null>(state === 'changed' ? all(USUAL) : null), [told, setTold] = useState<Told>(state === 'changed' ? 'changed' : state === 'later' ? null : state === 'other' ? 'other' : set || state === 'list' || state === 'largest' ? null : 'hint'), [list, setList] = useState(state === 'list');
  const short = useContext(RoomContext).height < k.tall, place = nav.place, look = looks[place], live = useRef({ looks, place }); live.current = { looks, place };
  const from = useRef<{ looks: Looks; size: number } | null>(null), pinch = useRef<number | null>(null), asked = useRef(new Set<Place>()), arrived = useRef(false), hit = useRef(false);
  const begin = () => { hit.current = false; from.current = { looks: live.current.looks, size: live.current.looks[live.current.place].size }; };
  const move = (steps: number) => { const f = from.current, p = live.current.place; if (!f) return; const want = Math.round(f.size + steps); setLooks({ ...f.looks, [p]: at(f.looks[p], want) }); hit.current = want > 4; };
  const end = () => { const f = from.current, now = live.current; from.current = null; if (!f) return; if (f.looks[now.place].size === now.looks[now.place].size) { if (hit.current) setTold('limit'); return; } setBefore(f.looks); setTold(hit.current ? 'most' : 'changed'); };
  // On the web a picture that steps aside while a finger is on it would take the rest of the gesture with it, so the fingers are followed where they began.
  const follow = (e: GestureResponderEvent) => {
    if (Platform.OS !== 'web') return;
    const began = [...new Set(Array.from(e.nativeEvent.touches as unknown as ArrayLike<{ target: EventTarget }>, (t) => t.target))];
    const go = (ev: Event) => { const t = (ev as TouchEvent).touches; if (pinch.current && t.length === 2) move(Math.log(Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) / pinch.current) / Math.log(SPREAD)); };
    const stop = () => { began.forEach((el) => { el.removeEventListener('touchmove', go); el.removeEventListener('touchend', stop); el.removeEventListener('touchcancel', stop); }); if (pinch.current) { pinch.current = null; end(); } };
    began.forEach((el) => { el.addEventListener('touchmove', go); el.addEventListener('touchend', stop); el.addEventListener('touchcancel', stop); });
  };
  // Going to a screen that is still its usual size says so once, instead of changing it unasked.
  useEffect(() => { if (!arrived.current) { arrived.current = true; return; } const other = PLACES.find(([p]) => p !== place && looks[p].size > look.size); if (other && look.size === 0 && !asked.current.has(place)) { asked.current.add(place); setTold('other'); } else setTold((t) => (t === 'other' || t === 'changed' || t === 'everywhere' ? null : t)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [place, nav.going]);
  const change = (next: Looks, say: Told) => { setBefore(looks); setLooks(next); setTold(say); };
  const undo = () => { if (before) setLooks(before); setBefore(null); setTold(null); };
  // The same sizes for one finger. Undo still goes back to how it was before the first change.
  const step = (size: number) => { if (!before) setBefore(looks); setLooks({ ...looks, [place]: at(look, size) }); };
  const back = <Btn label="Undo" glyph="undo" tone="plain" onPress={undo} testID="v2-undo" />;
  const biggest = PLACES.map(([p]) => looks[p]).reduce((a, b) => (b.size > a.size ? b : a));
  const notice = told === 'hint' ? <Note say="Too small? Spread two fingers on any screen, or pull the Aa down." testID="v2-hint"><Btn label="Got it" tone="plain" onPress={() => setTold(null)} testID="v2-got" /></Note>
    : told === 'changed' ? <Note say={`${nameOf(place)}: ${SIZE_NAMES[look.size].toLowerCase()}.`} testID="v2-changed">{short && place === 'workout' ? null : <Steps at={look.size} onPick={step} />}{back}<Btn label="Every screen" tone="panel" onPress={() => change(all(look), 'everywhere')} testID="v2-every" /></Note>
    : told === 'everywhere' ? <Note say="Every screen looks like this now." testID="v2-everywhere">{back}</Note>
    : told === 'most' || told === 'limit' ? <Note say="That is the largest." testID="v2-most">{told === 'most' ? back : <Btn label="Fine" tone="plain" onPress={() => setTold(null)} testID="v2-no" />}<Btn label="One at a time" tone="panel" onPress={() => change({ ...looks, [place]: { ...look, things: 'one' } }, 'one')} testID="v2-one" /></Note>
    : told === 'one' ? <Note say="One thing at a time here." testID="v2-one-on">{back}</Note>
    : told === 'other' ? <Note say={`${nameOf(place)}: still the usual size.`} testID="v2-other"><Btn label="Same as before" tone="panel" onPress={() => change({ ...looks, [place]: biggest }, 'changed')} testID="v2-same" /><Btn label="Leave it" tone="plain" onPress={() => setTold(null)} testID="v2-leave" /></Note> : null;
  return (
    <Sight skin="standard" look={look}>
      <View style={[fill.fill, s.hands]} testID="v2-hands"
        onTouchStart={(e) => { const d = span(e); if (d) { pinch.current = d; begin(); follow(e); } }}
        onTouchMove={(e) => { const d = span(e); if (d && pinch.current) move(Math.log(d / pinch.current) / Math.log(SPREAD)); }}
        onTouchEnd={() => { if (pinch.current) { pinch.current = null; end(); } }}
        {...(Platform.OS === 'web' ? { onWheel: (e: { ctrlKey?: boolean; nativeEvent?: { ctrlKey?: boolean; deltaY?: number } }) => { const n = e.nativeEvent; if (!n?.ctrlKey || !n.deltaY) return; begin(); move(n.deltaY < 0 ? 1 : -1); setTimeout(end, 0); } } : null)}>
        <App nav={nav} settle={false} today={{ art: 'middle' }} notice={list ? null : notice} onEasier={() => { nav.go('today'); setTold('hint'); }} corner={<Pull size={look.size} onTap={() => setList(true)} onBegin={begin} onMove={(dy) => move(dy / PULL)} onEnd={end} />}>
          {list ? <List looks={looks} here={place} onChange={(p, by) => { setBefore(looks); setLooks({ ...looks, [p]: at(looks[p], looks[p].size + by) }); }} onNormal={() => { change(all(USUAL), null); }} onClose={() => { setList(false); setTold(null); }} /> : null}
        </App>
      </View>
    </Sight>
  );
}

/** The one-hand way: pull down to make things larger, up to make them smaller. A tap opens the list. */
function Pull({ size, onTap, onBegin, onMove, onEnd }: { size: number; onTap: () => void; onBegin: () => void; onMove: (dy: number) => void; onEnd: () => void }) {
  const { skin } = useSight(), band = useContext(BandContext), [held, setHeld] = useState(false), cb = useRef({ onTap, onBegin, onMove, onEnd }); cb.current = { onTap, onBegin, onMove, onEnd };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { setHeld(true); cb.current.onBegin(); }, onPanResponderMove: (_e, g) => { if (Math.abs(g.dy) > 8) cb.current.onMove(g.dy); },
    onPanResponderRelease: (_e, g) => { setHeld(false); if (Math.abs(g.dy) <= 8) cb.current.onTap(); cb.current.onEnd(); }, onPanResponderTerminate: () => { setHeld(false); cb.current.onEnd(); },
  }), []);
  return <View {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel="Size of this screen" accessibilityValue={{ text: SIZE_NAMES[size] }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]} onAccessibilityAction={(e) => { const a = e.nativeEvent.actionName; if (a === 'activate') onTap(); else { onBegin(); onMove(a === 'increment' ? PULL : -PULL); setTimeout(() => cb.current.onEnd(), 0); } }} testID="cez-open" style={[s.pull, { backgroundColor: held ? skin.picked : band ? skin.panel : skin.mist, borderColor: held ? skin.accent : skin.edge }]}><Aa /><Glyph name="down" size={18} /></View>;
}
/** Five letters, each as large as it would make this screen. For one finger, and for anyone who can't spread two. */
const LETTERS = [17, 21, 25, 30, 35] as const;
function Steps({ at: now, onPick }: { at: number; onPick: (size: number) => void }) {
  const { skin, phone } = useSight(), least = stepForPhone(phone);
  return <View accessibilityRole="radiogroup" accessibilityLabel="Size of this screen" style={s.steps} testID="v2-steps">{LETTERS.map((px, i) => <Pressable key={px} accessibilityRole="radio" accessibilityLabel={SIZE_NAMES[i]} accessibilityState={{ checked: i === Math.max(now, least), disabled: i < least }} disabled={i < least} onPress={() => onPick(i)} testID={`v2-step-${i}`} style={[s.step, { backgroundColor: i === Math.max(now, least) ? skin.panel : k.clear, borderColor: i === Math.max(now, least) ? skin.accent : k.clear }, i < least && s.off]}><Words bold size={px} grow="fixed" lead={1.1}>A</Words></Pressable>)}</View>;
}
function List({ looks, here, onChange, onNormal, onClose }: { looks: Looks; here: Place; onChange: (p: Place, by: 1 | -1) => void; onNormal: () => void; onClose: () => void }) {
  const { phone } = useSight(), least = stepForPhone(phone), changed = PLACES.some(([p]) => looks[p].size > 0 || looks[p].things !== 'all');
  const order = [...PLACES].sort((a, b) => Number(b[0] === here) - Number(a[0] === here));
  return (
    <Sheet testID="v2-list" foot={<Btn label="Done" tone="main" onPress={onClose} testID="v2-done" />}>
      <Title size={26}>Each screen keeps its own size</Title>
      {least > 0 ? <Words size={17} grow="control" soft>Your phone already uses larger words. Form never goes below that.</Words> : null}
      {order.map(([p, name]) => <Sizer key={p} label={name} name={looks[p].things === 'one' ? 'One thing at a time' : SIZE_NAMES[Math.max(least, looks[p].size)]} onStep={(by) => onChange(p, by)} least={looks[p].size <= least} most={larger(looks[p], 1).size === looks[p].size} testID={`v2-size-${p}`} />)}
      {changed ? <Btn label="All back to normal" glyph="undo" tone="plain" onPress={onNormal} testID="v2-normal" /> : null}
    </Sheet>
  );
}
const s = StyleSheet.create({ off: { opacity: k.off }, steps: { width: '100%', flexDirection: 'row', justifyContent: 'space-between' }, step: { width: k.touch, height: k.touch, borderRadius: k.touch / 2, borderWidth: k.edge, alignItems: 'center', justifyContent: 'center' }, hands: { touchAction: 'pan-y' } as object, pull: { height: k.corner, borderRadius: k.round, borderWidth: k.edge, paddingHorizontal: sp[12], flexDirection: 'row', alignItems: 'center', gap: sp[6], touchAction: 'none', cursor: 'ns-resize', userSelect: 'none' } as object });
