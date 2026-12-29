// Moving an exercise by its handle, and keeping the list still under the finger while other things open and close.
// Positions are read from the page itself, so rows of any height work.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, type GestureResponderHandlers, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type View, type ViewProps } from 'react-native';
import { size, time } from './tokens';

const WEB = Platform.OS === 'web', START = 5;
type Drag = { id: string; from: number; to: number };
/** What follows the last exercise moves along with the list. */
export const END = 'end';
type Spot = { top: number; high: number };
export type Reorder = ReturnType<typeof useReorder>;

export function useReorder({ ids, calm, onLift, onDrop }: { ids: readonly string[]; calm: boolean; onLift: () => void; onDrop: (from: number, to: number) => void }) {
  const [drag, setDrag] = useState<Drag | null>(null), live = useRef<Drag | null>(null), list = useRef(ids); list.current = ids;
  const views = useRef(new Map<string, View | null>()), laid = useRef(new Map<string, Spot>()), spots = useRef<Spot[]>([]), offsets = useRef(new Map<string, Animated.Value>());
  const scroller = useRef<ScrollView | null>(null), scrolled = useRef(0), frame = useRef<Spot>({ top: 0, high: 0 });
  const finger = useRef({ dy: 0, y: 0 }), lift = useRef({ base: 0, scroll: 0, top: 0 }), roll = useRef(0);
  const waiting = useRef<{ id: string | null; show: boolean; was: Map<string, number> } | null>(null), show = useRef<string | null>(null);
  const calls = useRef({ onLift, onDrop, calm }); calls.current = { onLift, onDrop, calm };

  const page = () => (WEB ? (scroller.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.() ?? null : null);
  const spot = (id: string): Spot => {
    const e = WEB ? (views.current.get(id) as unknown as HTMLElement | null | undefined) : null, p = page(); if (!e || !p) return laid.current.get(id) ?? { top: 0, high: 0 };
    let top = 0; for (let n: HTMLElement | null = e; n && n !== p; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
    return { top, high: e.offsetHeight };
  };
  const at = () => page()?.scrollTop ?? scrolled.current;
  const scrollTo = (y: number, animated: boolean) => { scroller.current?.scrollTo({ y: Math.max(0, y), animated: animated && !calls.current.calm }); if (!animated) scrolled.current = Math.max(0, y); };
  const offset = (id: string) => { let v = offsets.current.get(id); if (!v) { v = new Animated.Value(0); offsets.current.set(id, v); } return v; };
  const glide = (id: string, to: number, done?: () => void) => {
    if (calls.current.calm) { offset(id).setValue(to); done?.(); return; }
    Animated.timing(offset(id), { toValue: to, duration: time.shift, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(done ? () => done() : undefined);
  };

  /** Puts the lifted row under the finger and makes room where it would land. */
  const follow = () => {
    const d = live.current, mine = d ? spots.current[d.from] : undefined; if (!d || !mine) return;
    const by = lift.current.base + finger.current.dy + at() - lift.current.scroll, middle = mine.top + mine.high / 2 + by; offset(d.id).setValue(by);
    const to = spots.current.filter((p, i) => i !== d.from && p.top + p.high / 2 < middle).length; if (to === d.to) return;
    live.current = { ...d, to }; setDrag(live.current);
    list.current.forEach((id, i) => { if (i !== d.from) glide(id, i > d.from && i <= to ? -mine.high : i < d.from && i >= to ? mine.high : 0); });
  };
  /** Near the top or bottom edge the list keeps rolling while the finger holds still. */
  const edges = () => {
    if (!live.current) return;
    const p = page(), top = p ? p.getBoundingClientRect().top : frame.current.top, high = p ? p.clientHeight : frame.current.high, y = finger.current.y - top;
    const by = !finger.current.y ? 0 : y < size.edge ? -size.scrollBy : y > high - size.edge ? size.scrollBy : 0;
    if (by) { const was = at(); scrollTo(was + by, false); if (at() !== was) follow(); }
    roll.current = requestAnimationFrame(edges);
  };
  const start = (id: string) => {
    const from = list.current.indexOf(id); if (from < 0 || live.current) return;
    lift.current = { base: 0, scroll: at(), top: spot(id).top - at() }; live.current = { id, from, to: from }; setDrag(live.current); calls.current.onLift();
    roll.current = requestAnimationFrame(edges);
  };
  const end = () => {
    const d = live.current; if (!d) return; cancelAnimationFrame(roll.current);
    const crossed = d.to > d.from ? spots.current.slice(d.from + 1, d.to + 1) : spots.current.slice(d.to, d.from), by = crossed.reduce((n, p) => n + p.high, 0) * Math.sign(d.to - d.from);
    glide(d.id, by, () => { if (live.current?.id !== d.id) return; live.current = null; calls.current.onDrop(d.from, d.to); setDrag(null); });
  };
  // Lifting closes whatever was open. The rows are measured again after that, and the lifted one stays where the finger is.
  const id = drag?.id ?? null;
  useLayoutEffect(() => {
    if (!id) { offsets.current.forEach((v) => { v.stopAnimation(); v.setValue(0); }); return; }
    const d = live.current; if (!d) return;
    spots.current = list.current.map(spot); lift.current.scroll = at(); lift.current.base = lift.current.top - (spots.current[d.from].top - at()); follow();
    // Measured once per lift.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // After something opened, closed or moved, the row that was tapped is where it was before, as far as the page can scroll.
  // Every other row slides from its old place to its new one, so nothing jumps.
  useLayoutEffect(() => {
    const w = waiting.current; waiting.current = null;
    if (w) {
      const was = w.id ? w.was.get(w.id) : undefined;
      if (w.id && was !== undefined && list.current.includes(w.id)) { const by = spot(w.id).top - at() - was; if (Math.abs(by) > 1) scrollTo(at() + by, false); if (w.show) show.current = w.id; }
      for (const [row, old] of w.was) { if (row !== END && !list.current.includes(row)) continue; const by = old - (spot(row).top - at()); if (Math.abs(by) > 1 && !calls.current.calm) { offset(row).setValue(by); glide(row, 0); } }
    }
    const row = show.current; if (!row || !list.current.includes(row)) return; show.current = null;
    requestAnimationFrame(() => { const p = spot(row), high = page()?.clientHeight ?? frame.current.high, hidden = p.top + p.high - (at() + high); if (hidden > 0) scrollTo(at() + Math.min(hidden + START, p.top - at()), true); });
  });

  const grips = useRef(new Map<string, GestureResponderHandlers>()), tap = useRef(new Map<string, () => void>());
  const panOf = (row: string) => {
    let g = grips.current.get(row);
    if (!g) {
      g = PanResponder.create({
        onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => true,
        onPanResponderMove: (_, m) => { finger.current = { dy: m.dy, y: m.moveY }; if (live.current) follow(); else if (Math.abs(m.dy) > START) start(row); },
        onPanResponderRelease: () => { if (live.current) end(); else tap.current.get(row)?.(); }, onPanResponderTerminate: end,
      }).panHandlers;
      grips.current.set(row, g);
    }
    return g;
  };
  return {
    lifted: id, scroller, offset,
    bind: (row: string) => (v: unknown) => { views.current.set(row, v as View | null); },
    measure: (row: string) => (e: LayoutChangeEvent) => { const { y, height } = e.nativeEvent.layout; laid.current.set(row, { top: y, high: height }); },
    onScroll: useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => { scrolled.current = e.nativeEvent.contentOffset.y; }, []),
    onFrame: useCallback((e: LayoutChangeEvent) => { const { y, height } = e.nativeEvent.layout; frame.current = { top: y, high: height }; }, []),
    /** The workout as it would be if the finger let go now. */
    order: <T extends { id: string }>(items: readonly T[]): readonly T[] => {
      if (!drag || drag.from === drag.to || items[drag.from]?.id !== drag.id) return items;
      const next = [...items], [one] = next.splice(drag.from, 1); next.splice(drag.to, 0, one); return next;
    },
    /** Call before a change to the list. Keeps `row` where it is through it; `opening` also brings all of that row into view. */
    hold: (row: string | null, opening = false) => { waiting.current = { id: row, show: opening, was: new Map([...list.current, END].map((r) => [r, spot(r).top - at()])) }; },
    reveal: (row: string) => { show.current = row; },
    top: () => scrollTo(0, true),
    grip: (row: string, onTap: () => void, onKey: (by: 1 | -1) => void): ViewProps => {
      tap.current.set(row, onTap);
      const key = (e: { key: string; preventDefault: () => void }) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); onKey(e.key === 'ArrowUp' ? -1 : 1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); }
      };
      return {
        ...panOf(row), ...(WEB ? { tabIndex: 0, onKeyDown: key } as object : {}),
        accessible: true, accessibilityRole: 'button', accessibilityLabel: 'Move this exercise', accessibilityHint: 'Drag up or down, or use the arrow keys',
        accessibilityActions: [{ name: 'increment', label: 'Later' }, { name: 'decrement', label: 'Earlier' }, { name: 'activate' }],
        onAccessibilityAction: (e) => { const n = e.nativeEvent.actionName; if (n === 'activate') onTap(); else onKey(n === 'decrement' ? -1 : 1); },
      };
    },
  };
}
