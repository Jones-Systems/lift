// The whole app in one picture: the stage, the person on it, and one white panel that carries everything else. Nothing slides in
// from the side and nothing floats. Opening something changes the panel and the person where they are.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, View, useWindowDimensions, type PanResponderGestureState, type ViewStyle } from 'react-native';
import { spotOf, useTurn } from '../../movements/useTurn';
import { L } from '../../variants/a/theme';
import { nameOf, pause } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Route, TabId } from '../../whole/core/types';
import { Arrive, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { SpotContext } from '../../whole/place';
import { points } from '../../whole/areas/snacks/tokens';
import { screens } from '../../whole/areas';
import { Glow } from '../shared/Glow';
import { Behind, Layers, Screen } from '../shared/Layers';
import { Wordmark } from '../shared/Logo';
import { lift, round } from '../shared/tokens';
import { clock } from '../shared/useTraining';
import { Actor, Rings, useWarm } from './Actor';
import { Changed } from './Board';
import { Coach } from './Coach';
import { Handle, Higher, Marks, PLACES, Places, Trail, WayBack } from './Edge';
import { boundsOf, centerIn, closeTo, standIn, type Box, type Spot } from './fit';
import { pointed, seenAt, STANDS, type Where } from './joints';
import { StageContext, type Acts, type Level, type Post, type Slot } from './scene';
import { k, sizes, turnTo } from './tokens';

const TOP = L.viewport.safeTop, BOTTOM = L.viewport.safeBottom, TABS: TabId[] = PLACES.map((p) => p.id), FREE = { touchAction: 'none' } as unknown as ViewStyle, DOWN = { touchAction: 'pan-y' } as unknown as ViewStyle, /** Dragging with a mouse moves things. It never marks words. */ HELD = { userSelect: 'none' } as unknown as ViewStyle;
/** The short name of a screen, for the way back to it. */
const wordFor = (route: Route) => PLACES.find((p) => p.id === route.name)?.word ?? (route.p.id && route.name === 'movement' ? nameOf(route.p.id) : screens[route.name]?.title ?? 'Back');
/** The web draws a person a moment after they are asked for. Anywhere else they are there at once. */
const drawn = (node: unknown) => { const canvas = (node as { querySelector?: (what: string) => HTMLCanvasElement | null } | null)?.querySelector?.('canvas'); return !canvas || canvas.style.opacity === '1'; };
const clamp = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));

/** The first launch stands on the same stage, with its own edge, its own round button, and one board at a time. */
export type Opening = { body: ReactNode; edge: ReactNode; corner: ReactNode };
/** These have their own way on, so no second one is drawn. */
const CLOSES = new Set(['workout', 'finish', 'live-lock', 'broken', 'deleted', 'signed-out', 'old-version']);
export function Frame({ own, opening }: { /** This version's screens: they stand on a Board. Others are borrowed and take the whole panel. */ own: ReadonlySet<string>; opening?: Opening }) {
  const { s, home, back, go, coach, hush, set } = useForm(), { nav, live } = s, { calm, short, roomy } = useLook(), styles = useStyles(), { width: W, height: H } = useWindowDimensions();
  const covered = !opening && nav.covers.length > 0, over = !opening && (!!nav.sheet || nav.coach), slot: Slot = over ? 'sheet' : 'main', stack = covered ? nav.covers : nav.stacks[nav.tab], route = nav.sheet ?? stack[stack.length - 1], mine = !!opening || nav.coach || own.has(route.name);
  const [visited, setVisited] = useState<TabId[]>([nav.tab]); useEffect(() => { setVisited((was) => (was.includes(nav.tab) ? was : [...was, nav.tab])); }, [nav.tab]);
  useEffect(() => { if (!s.notice) return undefined; const timer = setTimeout(hush, s.notice.before ? 8000 : 4500); return () => clearTimeout(timer); }, [hush, s.notice]);

  /* ---------------- what the screen in view asks for ---------------- */
  const [posts, setPosts] = useState<Partial<Record<Slot, Post>>>({}), acts = useRef<Partial<Record<Slot, Acts>>>({}), owner = useRef<Partial<Record<Slot, string>>>({}), keys = useRef<Partial<Record<Slot, string>>>({}), known = useRef(new Set<string>()), heard = useRef<Partial<Record<Slot, boolean>>>({});
  const post = useCallback((to: Slot, id: string, next: Post, does: Acts, showing: boolean) => {
    // The screen in view speaks for the stage. One that opens already covered may too, until someone in view does.
    const fresh = !known.current.has(id); known.current.add(id); if (showing) heard.current[to] = true;
    if (!showing && owner.current[to] !== id && (heard.current[to] || !fresh)) return; owner.current[to] = id; acts.current[to] = does;
    const key = JSON.stringify(next); if (keys.current[to] === key) return; keys.current[to] = key; setPosts((was) => ({ ...was, [to]: next }));
  }, []);
  const now = mine ? posts[slot] : undefined, scene = (over && own.has(route.name) && !nav.coach ? posts.sheet?.scene : undefined) ?? posts.main?.scene, level: Level = now?.level ?? 'full', levels = now?.levels ?? ['full'], seat: Slot = posts.main?.scene === scene ? 'main' : 'sheet';
  const top = TOP + k.strip, full = H - top, low = clamp(now?.low || 300, 140, full - (short ? k.lowMostTight : k.lowMost)), half = clamp(Math.max(Math.round(H * k.half), low + (short ? k.stepShort : k.step)), low + 40, full - 40), heights = useMemo(() => ({ low, half, full }), [low, half, full]), target = heights[level];

  /* ---------------- the panel ---------------- */
  const [h] = useState(() => new Animated.Value(target)), height = useRef(target), [sway] = useState(() => new Animated.Value(0)), from = useRef(1);
  useEffect(() => { const id = h.addListener(({ value }) => { height.current = value; }); return () => h.removeListener(id); }, [h]);
  const settle = useCallback((to: number) => Animated.timing(h, { toValue: to, duration: calm ? 1 : k.moves, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(), [calm, h]);
  // The first height is where it starts, not somewhere it travels from.
  const begun = useRef(false), ready = !mine || !!now?.low;
  useEffect(() => { if (begun.current) { settle(target); return; } h.setValue(target); begun.current = ready; }, [h, ready, settle, target]);
  const dip = useCallback((by: number) => { sway.setValue(calm ? 0 : by * 26); Animated.timing(sway, { toValue: 0, duration: calm ? 1 : k.moves, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [calm, sway]);
  const goPlace = useCallback((id: TabId) => { const by = Math.sign(TABS.indexOf(id) - TABS.indexOf(nav.tab)); if (id === nav.tab) { const a = acts.current[slot]; a?.setLevel(level === 'low' ? 'half' : 'low'); return; } from.current = by || 1; dip(by); home(id); }, [dip, home, level, nav.tab, slot]);
  const step = (by: 1 | -1) => {
    if (acts.current[slot]?.swipe?.(by)) { dip(by); return; }
    if (over || covered || stack.length > 1) { if (by === -1 && !(covered && stack.length === 1)) { dip(-1); back(); } return; }
    const next = TABS[TABS.indexOf(nav.tab) + by]; if (next) goPlace(next);
  };

  /* ---------------- the person ---------------- */
  const turns = [useTurn(calm), useTurn(calm)] as const, pick = useRef<((x: number, y: number) => import('../../movements/contract').Muscle | null) | null>(null), spare = useRef<typeof pick.current>(null), [say, setSay] = useState({ w: 0, h: 0 }), [head, setHead] = useState(0), BOX = Math.round(H * 0.6), BW = Math.round(W * k.wide), wanted = scene?.pose === 'stands' ? STANDS : scene?.id ?? STANDS;
  // Who is on the stage. When someone else is wanted, they get ready at the side first. Then one walks off as the other walks on,
  // so there is always someone there.
  const [wings, setWings] = useState<readonly [string | null, string | null]>([wanted, null]), [on, setOn] = useState<0 | 1>(0), other = on === 0 ? 1 : 0, cast = wings[on] ?? wanted, [light] = useState(() => [new Animated.Value(1), new Animated.Value(0)] as const), [slides] = useState(() => [new Animated.Value(0), new Animated.Value(0)] as const), spots = useRef<(View | null)[]>([null, null]), slide = slides[on], shown = light[on], body = turns[on], { turn, face, stop } = body, leaving = useRef(scene); if (scene && cast === wanted) leaving.current = scene; const acting = cast === wanted ? scene : leaving.current;
  const bar = opening ? (scene?.brand && !(short && roomy) ? 'brand' : null) : live && covered && route.name === 'workout' ? 'pause' : live && !covered ? 'return' : scene?.brand && !short && !roomy ? 'brand' : null, sayTop = TOP + (bar ? k.strip - 2 : space.s4), sayWide = W - size.gutter - (bar ? size.gutter : k.right);
  const one = scene?.near && cast === wanted ? scene.marks?.find((m) => m.on) : undefined, near = one ? JSON.stringify({ place: one.place, side: one.side, face: scene?.face ?? turnTo.front }) : null;
  // The button that turns them stands at the end of the words, or under them when large words on a small phone leave no room there.
  const turnLow = short && roomy && !!bar, turnTop = turnLow ? sayTop + head : say.w > W - size.gutter * 3 - sizes.round.width ? Math.max(top, sayTop + head) : top;
  const placesOf = useCallback((id: string, near: string | null) => {
    // Under the words. On a small phone beside them instead, when that leaves the person more room.
    const stand = (box: Box, by: number, floor: number) => {
      const under = { left: k.side, right: W - k.side, ceiling: sayTop + (by < 1 ? head * by : say.h) + k.air, floor }, left = size.gutter + say.w * by + k.air; if (!short || !say.w) return standIn(box, BW, BOX, under);
      return [under, { left, right: W - k.right, ceiling: sayTop + k.air, floor }, { left, right: W - k.side, ceiling: (turnLow ? top : turnTop + size.target) + k.air, floor }].filter((r) => r.right - r.left > k.slim && r.floor > r.ceiling).map((r) => standIn(box, BW, BOX, r)).reduce((best, x) => (x.scale > best.scale * 1.1 ? x : best), standIn(box, BW, BOX, under));
    };
    const box = boundsOf(id, BW, BOX), at = (l: Level): Spot => l === 'full' ? centerIn(box, BW, BOX, { left: size.gutter, top: top + k.edge, side: short ? k.miniShort : k.mini })
      : stand(box, l === 'half' ? k.say.half : 1, H - heights[l] - k.air);
    const mark = near ? (JSON.parse(near) as Where & { face: number }) : null, seen = mark ? seenAt(BW, BOX, mark.face, [mark]) : []; if (!seen.length) return { low: at('low'), half: at('half'), full: at('full') };
    // Close to one place: it stands right of the middle, where the words are not.
    const aim = { x: seen.reduce((n, m) => n + m.x, 0) / seen.length, y: seen.reduce((n, m) => n + m.y, 0) / seen.length }, by = (l: Level) => closeTo(aim, BW, BOX, { x: W * k.nearX, y: (sayTop + H - heights[l]) / 2 + k.air * 2 }, k.near);
    return { low: by('low'), half: by('half'), full: at('full') };
  }, [BOX, BW, H, W, head, heights, say.h, say.w, sayTop, short, top, turnLow, turnTop]);
  const places = useMemo(() => placesOf(cast, near), [cast, near, placesOf]), coming = wings[other], placesThen = useMemo(() => (coming ? placesOf(coming, null) : places), [coming, places, placesOf]);
  const follow = (at: typeof places, read: (spot: Spot) => number) => h.interpolate({ inputRange: [low, half, full], outputRange: [read(at.low), read(at.half), read(at.full)], extrapolate: 'clamp' });
  const up = useMemo(() => h.interpolate({ inputRange: [half, full], outputRange: [0, 1], extrapolate: 'clamp' }), [full, h, half]);
  const open = useMemo(() => h.interpolate({ inputRange: [low + 8, low + 72], outputRange: [0, 1], extrapolate: 'clamp' }), [h, low]);
  const gone = useRef(false), facing = scene?.face;
  useEffect(() => {
    const put = (at: 0 | 1, id: string | null) => setWings((was) => (was[at] === id ? was : at === 0 ? [id, was[1]] : [was[0], id]));
    // Nobody has stood here yet: the first one is simply there.
    if (!leaving.current) { if (facing !== undefined) turn.set(facing); put(on, wanted); return undefined; }
    const goes = Animated.sequence([Animated.delay(k.holds), Animated.timing(light[on], { toValue: 0, duration: k.off, useNativeDriver: false })]), stays = Animated.parallel([Animated.timing(light[on], { toValue: 1, duration: k.off, useNativeDriver: false }), Animated.timing(slides[on], { toValue: 0, duration: calm ? 1 : k.off, useNativeDriver: false })]);
    if (cast === wanted) { if (wings[other]) { put(other, null); stays.start(); } return undefined; }
    const way = from.current, off = gone.current, since = Date.now(); gone.current = false; turns[other].turn.set(facing ?? 0); light[other].setValue(0); slides[other].setValue(calm ? 0 : way * W * k.aside); put(other, wanted);
    const swap = Animated.parallel([goes, Animated.timing(slides[on], { toValue: calm ? 0 : -way * W * (off ? k.away : k.aside), duration: calm ? 1 : k.off, easing: Easing.in(Easing.quad), useNativeDriver: false }), Animated.timing(light[other], { toValue: 1, duration: k.on, useNativeDriver: false }), Animated.timing(slides[other], { toValue: 0, duration: calm ? 1 : k.on, easing: Easing.out(Easing.cubic), useNativeDriver: false })]);
    // The next one is drawn before the change begins, however long that takes on a slow phone, within reason.
    const timer = setInterval(() => { if (Date.now() - since < k.ready || (!drawn(spots.current[other]) && Date.now() - since < k.readyMost)) return; clearInterval(timer); swap.start(({ finished }) => { if (!finished) return; setOn(other); slides[on].setValue(0); setWings(other === 0 ? [wanted, null] : [null, wanted]); }); }, 40);
    return () => { clearInterval(timer); swap.stop(); };
  }, [calm, cast, W, wanted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (facing !== undefined && cast === wanted) face(facing); }, [cast, face, facing, wanted]);
  const walk = (by: 1 | -1) => { from.current = by; acts.current[seat]?.walk?.(by); };

  /* ---------------- fingers ---------------- */
  const latest = { step, walk, settle, heights, levels, level, slot, seat, calm, W, turn, slide, stop }, ref = useRef(latest), dragged = useRef(false); ref.current = latest;
  // A browser still sends a click where a mouse lets go. After a drag it means nothing.
  useEffect(() => { if (typeof document === 'undefined' || !document.addEventListener) return undefined; const quiet = (e: MouseEvent) => { if (!dragged.current) return; dragged.current = false; e.stopPropagation(); e.preventDefault(); }; document.addEventListener('click', quiet, true); return () => document.removeEventListener('click', quiet, true); }, []);
  const pans = useMemo(() => {
    const make = (where: 'edge' | 'panel' | 'stage') => {
      let axis: 'x' | 'y' = 'y', start = 0, last = 0;
      // The way a finger first goes decides what it moves, up and down or sideways, until it lifts.
      const wants = (_: unknown, g: PanResponderGestureState) => { const x = Math.abs(g.dx), y = Math.abs(g.dy), tall = y > 7 && y > x * 1.2; axis = tall ? 'y' : 'x'; return tall ? where !== 'panel' && ref.current.levels.length > 1 : x > (where === 'panel' ? 14 : 8) && x > y * 1.5; };
      const release = (_: unknown, g: PanResponderGestureState) => {
        const r = ref.current; setTimeout(() => { dragged.current = false; }, 60);
        if (axis === 'y') {
          const aim = height.current - g.vy * 190, next = [...r.levels].sort((a, b) => Math.abs(r.heights[a] - aim) - Math.abs(r.heights[b] - aim))[0];
          if (next === r.level) r.settle(r.heights[next]); else acts.current[r.slot]?.setLevel(next); return;
        }
        const enough = Math.abs(g.dx) > k.swipe || Math.abs(g.vx) > k.flick, by = g.dx < 0 ? 1 : -1;
        if (where !== 'stage') { if (enough) r.step(by); else Animated.timing(sway, { toValue: 0, duration: k.quick, useNativeDriver: false }).start(); return; }
        if (!acts.current[r.seat]?.walk) { acts.current[r.seat]?.turned?.(r.turn.value); return; }
        Animated.timing(r.slide, { toValue: enough && !r.calm ? -by * r.W * k.away : 0, duration: k.quick, useNativeDriver: false }).start(() => { if (enough) { gone.current = true; r.walk(by); } });
      };
      return PanResponder.create({
        onMoveShouldSetPanResponder: wants, onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (_, g) => { dragged.current = true; start = height.current; last = g.dx; if (axis === 'y') h.stopAnimation(); else if (where === 'stage') ref.current.stop(); },
        onPanResponderMove: (_, g) => {
          const r = ref.current; if (axis === 'y') { const list = r.levels.map((l) => r.heights[l]); h.setValue(clamp(start - g.dy, Math.min(...list), Math.max(...list))); return; }
          if (where !== 'stage') sway.setValue(r.calm ? 0 : g.dx * 0.3); else if (acts.current[r.seat]?.walk) r.slide.setValue(r.calm ? 0 : g.dx * 0.8); else { r.turn.set(r.turn.value + (g.dx - last) * 0.75); last = g.dx; }
        },
        onPanResponderRelease: release, onPanResponderTerminate: release,
      }).panHandlers;
    };
    return { edge: make('edge'), panel: make('panel'), stage: make('stage') };
  }, [h, sway]);
  const stage = useMemo(() => ({ post, grip: { ...pans.edge }, up, open }), [open, pans.edge, post, up]);
  const touched = (e: Parameters<typeof spotOf>[0]) => {
    const a = acts.current[seat]; if (!a?.pick && !a?.point) { a?.tap?.(); return; }
    const [x, y] = spotOf(e), p = places[level === 'full' ? 'half' : level], px = BW / 2 + (x - BW / 2 - p.x) / p.scale, py = BOX / 2 + (y - BOX / 2 - p.y) / p.scale, hit = pick.current?.(px, py) ?? null;
    if (a.point) { const where = pointed(seenAt(BW, BOX, turn.value), px, py, BOX, hit); if (where) a.point(where); } else if (hit) a.pick?.(hit);
  };
  const smaller = () => { acts.current[slot]?.setLevel(levels.includes('low') && (level === 'half' || !levels.includes('half')) ? 'low' : levels.includes('half') ? 'half' : 'low'); }, last = level === 'full' || levels[levels.length - 1] === level;
  const sayScale = h.interpolate({ inputRange: [low, half, full], outputRange: [1, k.say.half, k.say.full], extrapolate: 'clamp' }), sayX = h.interpolate({ inputRange: [low, half, full], outputRange: [0, (-(say.w || sayWide) * (1 - k.say.half)) / 2, (-(say.w || sayWide) * (1 - k.say.full)) / 2], extrapolate: 'clamp' }), sayY = h.interpolate({ inputRange: [low, half, full], outputRange: [0, (-say.h * (1 - k.say.half)) / 2, (-say.h * (1 - k.say.full)) / 2], extrapolate: 'clamp' });
  const warm = useWarm(scene?.warm ?? 0, calm), spot = { top: space.s4, bottom: BOTTOM + space.s4 }, arrive = (inside: React.ReactNode) => <Arrive rise={14} style={StyleSheet.absoluteFill}>{inside}</Arrive>, tabs = nav.stacks[nav.tab];
  const word = (r: Route) => (r.name === 'day' && s.workouts.find((w) => w.id === r.p.id)?.name) || wordFor(r), label = nav.sheet || nav.coach ? word(stack[stack.length - 1]) : stack.length > 1 ? word(stack[stack.length - 2]) : '', away = live?.pausedAt ?? Date.now();

  return <View style={[styles.fill, HELD]}>
    <View style={[styles.light, { height: Math.round(H * 0.8) }]}><Glow sun y={0.52} /><Animated.View pointerEvents="none" style={[styles.fill, { opacity: warm }]}><Glow from="sun" to="glow" end="sun" sun y={0.52} /></Animated.View></View>
    <View {...pans.stage} style={[styles.fill, FREE]}><Pressable testID="stage" accessible={!!acts.current[seat]?.tap} accessibilityRole={acts.current[seat]?.tap ? 'button' : undefined} accessibilityLabel={acts.current[seat]?.tapLabel} onPress={touched} style={styles.fill} /></View>
    {scene ? <Animated.View pointerEvents="none" onLayout={(e) => { const { width: w, height: n } = e.nativeEvent.layout; setSay((old) => (Math.abs(old.h - n) < 1 && old.w === w ? old : { w, h: n })); }} accessibilityLiveRegion="polite" testID="stage-words"
      style={[styles.say, near ? styles.over : null, { top: sayTop, maxWidth: sayWide, opacity: bar ? up.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) : 1, transform: [{ translateX: sayX }, { translateY: sayY }, { scale: sayScale }] }]}>
      <Txt role={scene.number ? (short || roomy ? 'pageTitle' : 'stat') : short || roomy ? 'sectionTitle' : 'pageTitle'} digits={scene.number} numberOfLines={2} maxFontSizeMultiplier={short ? k.titleMost : undefined} testID="stage-title" onLayout={(e) => { const n = e.nativeEvent.layout.height; if (n) setHead(n); }}>{scene.title}</Txt>
      {scene.line && !(roomy && short) ? <Animated.View style={{ opacity: h.interpolate({ inputRange: [low, low + (half - low) * 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }}><Txt role={short ? 'meta' : 'body'} tone="soft" numberOfLines={2}>{scene.line}</Txt></Animated.View> : null}
    </Animated.View> : null}

    <StageContext.Provider value={stage}>
      <Animated.View {...pans.panel} testID="panel" style={[styles.panel, !mine && styles.plain, { height: h }]}>
        <View {...pans.edge} style={[styles.edge, FREE]}>
          {opening ? opening.edge : over ? <WayBack word={label} testID="sheet-close" onBack={back} /> : now?.trail && live ? <Trail live={live} acts={acts.current.main?.trail} /> : now?.marks ? <Marks {...now.marks} /> : stack.length > 1 && mine ? <WayBack word={label} testID="back" onBack={back} /> : covered && mine && !CLOSES.has(route.name) ? <WayBack word={word(tabs[tabs.length - 1])} testID="back" onBack={back} />: covered || stack.length > 1 ? <Handle /> : <Places at={nav.tab} onGo={goPlace} />}
          {levels.length > 1 ? <Higher level={level} last={last} onPress={() => (last ? acts.current[slot]?.setLevel(levels[0]) : acts.current[slot]?.setLevel(levels[levels.indexOf(level) + 1]))} /> : null}
        </View>
        <Animated.View style={[styles.grow, DOWN, { transform: [{ translateX: sway }], opacity: sway.interpolate({ inputRange: [-120, 0, 120], outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' }) }]}>
          {opening ? <SpotContext.Provider value={{ place: 'page', showing: true, canBack: true, ...spot }}>{opening.body}</SpotContext.Provider> : <Behind hidden={covered || over}>{TABS.filter((t) => t === nav.tab || visited.includes(t)).map((t) => <Layers key={t} routes={nav.stacks[t]} showing={t === nav.tab && !covered} spot={{ place: 'page', ...spot }} arrive={arrive} />)}</Behind>}
          {covered ? <View style={[styles.fill, styles.sheet]}><Behind hidden={over}><Layers routes={nav.covers} showing cover spot={{ place: 'cover', ...spot }} arrive={arrive} /></Behind></View> : null}
          {over ? <View style={[styles.fill, styles.sheet]}><SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, ...spot }}>
            <Arrive key={nav.coach ? 'coach' : nav.sheet!.key} rise={14} style={StyleSheet.absoluteFill}>{nav.coach ? <Coach /> : mine ? <Screen route={nav.sheet!} /> : <><View style={styles.borrowed}><Txt role="sectionTitle" accessibilityRole="header">{screens[route.name].title}</Txt></View><Screen route={nav.sheet!} /></>}</Arrive></SpotContext.Provider></View> : null}
          {s.notice && !mine ? <SpotContext.Provider value={{ place: 'sheet', showing: true, canBack: true, ...spot }}><View style={styles.note}><Changed /></View></SpotContext.Provider> : null}
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.square, { opacity: now?.square && scene ? up : 0 }]} />
      </Animated.View>
    </StageContext.Provider>

    {scene ? <Animated.View pointerEvents="none" style={[styles.clip, { height: near ? Animated.subtract(H, h) : H }]}>{([0, 1] as const).map((i) => { const who = i === on ? cast : wings[i], at = i === on ? places : placesThen, hides = !mine || (level === 'full' && !now?.square); return who ? <Animated.View key={i} ref={(node: View | null) => { spots.current[i] = node; }} style={[styles.actor, { width: BW, height: BOX, opacity: hides ? (i === on ? up.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) : 0) : light[i], transform: [{ translateX: Animated.add(follow(at, (p) => p.x), slides[i]) }, { translateY: follow(at, (p) => p.y) }, { scale: follow(at, (p) => p.scale) }] }]}>
      <Actor scene={i === on ? acting ?? scene : scene} w={BW} h={BOX} turn={turns[i].turn} pick={i === on ? pick : spare} playing={live?.pausedAt == null || !covered} />
      {i === on && scene.marks?.length && cast === STANDS && level !== 'full' ? <Rings marks={scene.marks} w={BW} h={BOX} turn={turns[i].turn} scale={places[level].scale} /> : null}</Animated.View> : null; })}</Animated.View> : null}
    {level === 'full' && now?.square && scene ? <Tap testID="person-small" label={`Show ${scene.title} large`} onPress={smaller} style={[styles.squareTap, { top: top + k.edge }]}><View /></Tap> : null}
    {scene?.tag && level !== 'full' ? <Pointed scene={scene.tag} at={places[level]} w={W} wide={BW} box={BOX} /> : null}

    <View pointerEvents="box-none" style={styles.strip}>
      {bar === 'pause' ? <Tap testID="pause" label={`Pause. ${clock(away - live!.startedAt)} so far`} onPress={() => { set((f) => pause(f, Date.now())); go('pause'); }} style={styles.pausing}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Elapsed /></Tap>
        : bar === 'return' ? <Tap testID="live-strip" label="Back to your workout" onPress={() => go('workout')} style={[styles.pausing, styles.returning]}><Icon name="play" tone="onAction" box={size.iconSmall} /><Txt role="bodyStrong" tone="onAction" numberOfLines={1} maxFontSizeMultiplier={1.4}>Back to your workout</Txt></Tap>
        : bar === 'brand' ? <Wordmark /> : <View />}
      <View style={styles.stripEnd}>{bar === 'pause' ? <IconButton bare icon="settings-2" label="Change this workout" testID="change" onPress={() => go('change')} /> : null}
        {opening ? opening.corner : <Tap testID="coach-button" label="Coach. Talk or type" chosen={nav.coach} onPress={() => coach(!nav.coach)} down={styles.coachDown} style={styles.coach}><Icon name="message-circle" tone="onAction" /></Tap>}</View>
    </View>
    {scene && scene.pose !== 'stands' && !acts.current[seat]?.walk && level !== 'full' && turnTop + size.target <= H - heights[level] ? <View style={[styles.turnSpot, turnLow && styles.turnLow, { top: turnTop }]}><Tap testID="turn" label="Turn the person" onPress={() => body.nudge()} style={styles.turn}><Icon name="rotate-cw" /></Tap></View> : null}
  </View>;
}
/** The time since the start, kept to itself so nothing else draws again each second. */
function Elapsed() {
  const { s } = useForm(), [, tick] = useState(0), on = !!s.live && s.live.pausedAt === null;
  useEffect(() => { if (!on) return undefined; const timer = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(timer); }, [on]);
  return s.live ? <Txt role="bodyStrong" digits maxFontSizeMultiplier={1.4}>{clock((s.live.pausedAt ?? Date.now()) - s.live.startedAt)}</Txt> : null;
}
/** A part of the body, pointed out from the side with its count. */
function Pointed({ scene, at, w, wide: bw, box }: { scene: { part: keyof typeof points; name: string; count: string }; at: Spot; w: number; wide: number; box: number }) {
  const styles = useStyles(), p = points[scene.part]; if (!p) return null;
  const x = bw / 2 + p.x * box * at.scale + at.x, y = box / 2 + (p.y - 0.5) * box * at.scale + at.y, left = p.side === 'left', wide = Math.max(sizes.tag.width, 0);
  return <View pointerEvents="none" style={[styles.pointed, { top: y }]}>
    <View style={[styles.lead, left ? { left: size.gutter + wide, width: Math.max(0, x - size.gutter - wide) } : { left: x, width: Math.max(0, w - size.gutter - wide - x) }]}><View style={[styles.leadDot, left ? styles.dotRight : styles.dotLeft]} /></View>
    <View style={[styles.tag, left ? styles.tagLeft : styles.tagRight]}><Txt role="bodyStrong">{scene.name}</Txt><Txt role="meta" digits>{scene.count}</Txt></View></View>;
}

const useStyles = makeStyles(({ c, short }) => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, grow: { flex: 1 }, light: { position: 'absolute', top: 0, left: 0, right: 0 },
  say: { position: 'absolute', left: size.gutter, gap: space.s2 }, actor: { position: 'absolute', left: 0, top: 0 }, clip: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' }, over: { zIndex: 1 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.panel, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, overflow: 'hidden', ...lift.high }, plain: { backgroundColor: c.page }, edge: { height: k.edge, flexDirection: 'row' }, sheet: { backgroundColor: c.panel },
  borrowed: { paddingHorizontal: size.gutter, paddingBottom: space.s12 }, note: { position: 'absolute', left: size.gutter, right: size.gutter, bottom: BOTTOM + space.s8 },
  square: { position: 'absolute', left: size.gutter, top: k.edge, width: short ? k.miniShort : k.mini, height: short ? k.miniShort : k.mini, borderRadius: k.square, backgroundColor: c.stage }, squareTap: { position: 'absolute', left: size.gutter, width: short ? k.miniShort : k.mini, height: short ? k.miniShort : k.mini, borderRadius: k.square },
  strip: { position: 'absolute', top: TOP - space.s2, left: size.gutter, right: size.gutter, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, stripEnd: { flexDirection: 'row', gap: space.s4 },
  coach: { ...sizes.round, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, coachDown: { backgroundColor: c.actionDown }, turnSpot: { position: 'absolute', right: size.gutter }, turnLow: { right: undefined, left: size.gutter }, turn: { ...sizes.round, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  pausing: { ...sizes.pausing, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingRight: space.s16, flexShrink: 1 }, returning: { backgroundColor: c.action, paddingLeft: space.s16, gap: space.s8 }, pause: { flexDirection: 'row', ...sizes.pause }, pauseBar: { ...sizes.pauseBar, backgroundColor: c.ink },
  pointed: { position: 'absolute', left: 0, right: 0, height: 0 }, lead: { position: 'absolute', ...sizes.lead, backgroundColor: c.ink }, leadDot: { position: 'absolute', ...sizes.leadDot, backgroundColor: c.ink }, dotRight: { right: -sizes.leadDot.width / 2 }, dotLeft: { left: -sizes.leadDot.width / 2 },
  tag: { position: 'absolute', ...sizes.tag, bottom: -space.s20 }, tagLeft: { left: size.gutter }, tagRight: { right: size.gutter, alignItems: 'flex-end' as const },
}));
