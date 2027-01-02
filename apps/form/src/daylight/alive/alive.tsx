// How a page comes alive: a page is a stack of wide sections, and each one wakes up once, as it is reached. Inside it numbers
// count, charts draw and the person begins to move. With less motion everything is simply there.
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useForm } from '../../whole/core/store';
import { makeStyles, size, useLook, type Palette } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { useLightClock } from '../shared/clock';
import { wash } from '../shared/tokens';
import { k } from './tokens';

/** Not measured yet, still below the screen, or reached. */
export type Woken = 'unknown' | 'waiting' | 'here';
type Entry = { y: number; h: number; person: boolean; tone: Tone; wake: (w: Woken) => void };
type Page = { add: (id: string, entry: Entry) => () => void; look: () => void; lead: string | null; y: Animated.Value };
const still = new Animated.Value(0);
const PageContext = createContext<Page>({ add: () => () => undefined, look: () => undefined, lead: null, y: still });
const BandContext = createContext<{ id: string; woken: Woken; leads: boolean }>({ id: '', woken: 'here', leads: true });
export const useBand = () => useContext(BandContext);
/** How far the page has been scrolled, for things that move a little slower than it. */
export const useScrolled = () => useContext(PageContext).y;

export function Scroll({ children, testID, scroller, foot }: { children: ReactNode; testID?: string; scroller?: Ref<ScrollView>; /** Room under the last section. */ foot?: number }) {
  const styles = useStyles(), { c } = useLook(), spot = useSpot(), bottom = spot.place === 'page' ? spot.bottom - size.coach : spot.bottom, list = useRef(new Map<string, Entry>()), at = useRef({ y: 0, h: 0 }), /** The section behind the clock. */ at2 = useRef({ y: 0, h: 1 }), [lead, setLead] = useState<string | null>(null), [over, setOver] = useState<Tone | null>(null), [up, setUp] = useState<Tone | null>(null), { top: room } = useSpot(), [y] = useState(() => new Animated.Value(0));
  const look = useCallback(() => {
    const { y: top, h } = at.current; if (!h) return;
    let best: string | null = null, least = Infinity, high: Tone | null = null;
    for (const [id, x] of list.current) {
      if (x.h) x.wake(x.y < top + h * k.near ? 'here' : 'waiting');
      if (x.h && x.y <= top + room / 2 && x.y + x.h > top + room / 2) { high = x.tone; at2.current = { y: x.y, h: x.h }; }
      // The one large person belongs to the section nearest the middle of the screen.
      if (x.person && x.h && x.y < top + h * 0.8 && x.y + x.h > top + h * 0.12) { const off = Math.abs(x.y + Math.min(x.h, h) / 2 - (top + h / 2)); if (off < least) { least = off; best = id; } }
    }
    if (best) setLead(best); setUp(high); setOver(top > 4 ? high : null);
  }, [room]);
  const add = useCallback((id: string, entry: Entry) => { list.current.set(id, entry); return () => { list.current.delete(id); }; }, []);
  const page = useMemo<Page>(() => ({ add, look, lead, y }), [add, look, lead, y]);
  const clock = over && (over in FADES ? y.interpolate({ inputRange: [at2.current.y, at2.current.y + Math.max(1, at2.current.h)], outputRange: [...fade(over)] }) : ground(over, c)), { showing } = useSpot(); useLightClock(showing && up === 'green');
  return <PageContext.Provider value={page}><ScrollView ref={scroller} testID={testID} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} scrollEventThrottle={16} style={styles.page} contentContainerStyle={{ paddingBottom: foot ?? bottom }}
    onLayout={(e) => { at.current.h = e.nativeEvent.layout.height; look(); }}
    onScroll={({ nativeEvent: e }) => { const now = e.contentOffset.y; at.current.y = now; y.setValue(now); look(); }}>{children}</ScrollView>{/* What scrolls up goes behind the clock, never through it. */ clock ? <Animated.View pointerEvents="none" style={[styles.clock, { height: room - k.clock, backgroundColor: clock }]} /> : null}</PageContext.Provider>;
}

/** The ground of a section. Every one is a Daylight tone from the shared file. */
export type Tone = 'white' | 'leaf' | 'pale' | 'fresh' | 'sun' | 'green' | 'aqua' | 'glow' | 'dawn' | 'sea';
/** Two tones of daylight running into each other. */
const fade = (tone: Tone): readonly [string, string] => (tone === 'sea' ? [wash.leafDeep, wash.aquaDeep] : [wash.aquaDeep, wash.leafDeep]), FADES: Partial<Record<Tone, true>> = { dawn: true, sea: true };
const ground = (tone: Tone, c: Palette) => ({ white: c.panel, leaf: wash.leaf, pale: wash.leafPale, fresh: wash.leafDeep, sun: wash.sun, green: c.action, aqua: wash.aqua, glow: wash.glow, dawn: wash.aquaDeep, sea: wash.leafDeep })[tone];
/** One section, edge to edge, on its own background. `first` is there from the start. */
export function Band({ id, tone = 'white', first, person, children, style, testID }: { id: string; tone?: Tone; first?: boolean; /** Holds a large person. */ person?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const page = useContext(PageContext), styles = useStyles(), { c } = useLook(), [woken, setWoken] = useState<Woken>(first ? 'here' : 'unknown');
  const entry = useRef<Entry>({ y: 0, h: 0, person: !!person, tone, wake: (w) => setWoken((was) => (was === 'here' ? was : w)) }); entry.current.person = !!person; entry.current.tone = tone;
  useEffect(() => page.add(id, entry.current), [page.add, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const band = useMemo(() => ({ id, woken, leads: page.lead === null ? !!first : page.lead === id }), [id, woken, page.lead, first]);
  return <BandContext.Provider value={band}><View testID={testID} onLayout={({ nativeEvent: { layout } }) => { entry.current.y = layout.y; entry.current.h = layout.height; page.look(); }} style={[styles.band, { backgroundColor: ground(tone, c) }, style]}>{tone in FADES ? <Fade tone={tone} /> : null}{children}</View></BandContext.Provider>;
}

function Fade({ tone }: { tone: Tone }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), [from, to] = fade(tone);
  return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" preserveAspectRatio="none"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={from} /><Stop offset="1" stopColor={to} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg></View>;
}

/** From 0 to 1 as its section is reached, and again when `again` changes. */
export function useGrow({ after = 0, lasts = k.draw, again }: { after?: number; lasts?: number; again?: string | number } = {}) {
  const { woken } = useBand(), { calm } = useLook(), [at] = useState(() => new Animated.Value(calm || woken === 'unknown' ? 1 : 0));
  useEffect(() => {
    if (calm || woken === 'unknown') { at.setValue(1); return undefined; }
    at.setValue(0); if (woken === 'waiting') return undefined;
    const run = Animated.timing(at, { toValue: 1, delay: after, duration: lasts, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [at, woken, calm, after, lasts, again]);
  return at;
}
/** The number on its way up, for anything that says it. */
export function useCount(to: number, { after, again }: { after?: number; again?: string | number } = {}) {
  const at = useGrow({ after, lasts: k.count, again }), { calm } = useLook(), { woken } = useBand(), from = useRef(0), [now, setNow] = useState(() => (calm || woken === 'unknown' ? to : 0)), goal = useRef(to);
  useEffect(() => { const ear = at.addListener(({ value }) => setNow(value >= 1 ? goal.current : Math.round(from.current + (goal.current - from.current) * value))); return () => at.removeListener(ear); }, [at]);
  // A number that changes while it is being looked at goes on from where it was.
  const shown = useRef(now); shown.current = now;
  useEffect(() => {
    if (goal.current === to) return undefined; goal.current = to; if (calm) { setNow(to); return undefined; }
    const start = shown.current, began = Date.now(); const timer = setInterval(() => { const t = Math.min(1, (Date.now() - began) / k.move), ease = 1 - (1 - t) ** 3; setNow(Math.round(start + (to - start) * ease)); if (t >= 1) clearInterval(timer); }, 16); return () => clearInterval(timer);
  }, [to, calm]);
  return now;
}
/** Moves into place as its section is reached. */
export function Rise({ children, after = 0, from = 36, side = 0, style, again }: { children: ReactNode; after?: number; from?: number; side?: number; style?: StyleProp<ViewStyle>; again?: string | number }) {
  const at = useGrow({ after, lasts: k.move, again }), way = (far: number) => at.interpolate({ inputRange: [0, 1], outputRange: [far, 0] });
  return <Animated.View style={[style, { opacity: at.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: way(from) }, { translateX: way(side) }] }]}>{children}</Animated.View>;
}
/** True while the large person of this section should be moving. */
export function useLeads() { const showing = useShowing(), { woken, leads } = useBand(), { s } = useForm(); return showing && leads && woken !== 'waiting' && !s.nav.sheet; }
const useStyles = makeStyles(({ c }) => ({ page: { flex: 1, backgroundColor: c.panel }, band: { width: '100%' }, clock: { position: 'absolute', top: 0, left: 0, right: 0 } }));
