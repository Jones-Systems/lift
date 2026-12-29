// Apple's surfaces at true size on a quiet ground: the 46 mm watch with its crown, the lock screen, the home screen, and Form itself.
// The row under them holds what a hand does that a picture cannot: lower the wrist, tap two fingers, walk away from the phone.
import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { apart } from './logic';
import { useTwl, type Place } from './store';
import { activity, GROUNDS, metal, S, state, type Ground } from './tokens';
import { BIG, Box, boxStyle, DimContext, I, P, Tap, useCalm, useLook, W, web } from './ui';
import type { IconName } from '../../shared/icons';

const useGround = (): Ground => GROUNDS[useTwl().take.n];
/** The width the design has: a phone, or a phone-sized column in a wider window. */
export const useWide = () => Math.min(S.phone.w, useWindowDimensions().width);

/* ---------------- the stage ---------------- */

const PLACES: readonly { id: Place; name: string; short: string }[] = [{ id: 'wrist', name: 'Wrist', short: 'Wrist' }, { id: 'lock', name: 'Lock screen', short: 'Lock' }, { id: 'home', name: 'Home screen', short: 'Home' }, { id: 'form', name: 'Form', short: 'Form' }];
export function Stage() {
  const { take, place, go } = useTwl(), look = useLook(), ground = useGround(), { height } = useWindowDimensions(), brief = BIG || useWide() < S.narrow;
  const bg = place === 'form' ? look.paper : place === 'wrist' ? ground.wrist : place === 'lock' ? ground.lock : ground.home;
  return (
    <Box f={1} a="center" bg={bg}>
      <Box w="100%" maxW={S.phone.w} f={1} maxH={Math.max(S.phone.h, Math.min(height, S.phone.h + 58))}>
        <Box f={1} minH={0}>{place === 'wrist' ? <WristView /> : place === 'lock' ? <LockView /> : place === 'home' ? <HomeView /> : <take.Form />}</Box>
        {place === 'form' ? null : <Rig />}
        <Box row wrap j="center" g={2} px={8} pb={8} pt={4}>
          {PLACES.map((p) => {
            const picked = p.id === place;
            return <Tap key={p.id} id={`place-${p.id}`} say={p.name} as="radio" picked={picked} on={() => go(p.id)} minH={44} px={12} j="center" a="center" r={22} bg={picked ? activity.pick : undefined}><P s="small" font={look.strong} c={picked ? look.ink : look.soft}>{brief ? p.short : p.name}</P></Tap>;
          })}
        </Box>
      </Box>
    </Box>
  );
}

function Rig() {
  const { place, s, act, lowered, lower, pinch, held, hold, take, of } = useTwl(), look = useLook(), t = of('watch'), busy = t.phase === 'set' || t.phase === 'rest' || t.phase === 'over', away = apart(s);
  const tries: { id: string; name: string; on: () => void; picked?: boolean }[] = [];
  if (place === 'wrist' && (s.parts.watch || take.stack)) {
    tries.push({ id: 'pinch', name: 'Double tap', on: pinch }, { id: 'lower', name: lowered ? 'Raise wrist' : 'Lower wrist', on: () => lower(!lowered), picked: lowered });
  }
  if (place !== 'home' && t.phase === 'rest') tries.push({ id: 'late', name: 'End the rest', on: () => act({ t: 'late' }) });
  if (place !== 'home' && busy) tries.push({ id: 'apart', name: away ? 'Back in reach' : place === 'lock' ? 'Leave the watch' : 'Leave the phone', on: () => act({ t: away ? 'meet' : 'part' }), picked: away });
  if (place === 'lock' && busy) tries.push({ id: 'hide', name: s.hide ? 'Show numbers' : 'Hide numbers', on: () => act({ t: 'hide', on: !s.hide }), picked: s.hide });
  if (place === 'home') {
    if (busy && s.day === 'today') tries.push({ id: 'island', name: held ? 'Let go' : 'Hold the island', on: () => hold(!held), picked: held });
    tries.push({ id: 'day-today', name: 'Workout day', on: () => act({ t: 'day', day: 'today' }), picked: s.day === 'today' }, { id: 'day-rest', name: 'Rest day', on: () => act({ t: 'day', day: 'rest' }), picked: s.day === 'rest' }, { id: 'day-missed', name: 'Missed week', on: () => act({ t: 'day', day: 'missed' }), picked: s.day === 'missed' });
  }
  if (!tries.length) return <Box h={6} />;
  return (
    <Box row wrap j="center" g={6} px={8} py={4}>
      {tries.map((x) => <Tap key={x.id} id={`try-${x.id}`} say={x.name} on={x.on} picked={x.picked} minH={44} px={13} j="center" r={22} bg={activity.wash} b={x.picked ? look.ink : 'transparent'} bw={1.5}><P s="small" c={look.ink}>{x.name}</P></Tap>)}
    </Box>
  );
}

/* ---------------- the watch ---------------- */

const { w: WW, h: WH, rim } = S.watch, CW = WW + rim * 2, CH = WH + rim * 2;
function WristView() {
  const { take, felt, s } = useTwl(), look = useLook(), { height } = useWindowDimensions(), room = height - 166, pair = take.pair && s.parts.lock && room > CH + 180, bands = room - CH - (pair ? 190 : 40) > 70;
  return (
    <Box f={1} a="center" j="center" g={pair ? 14 : 10}>
      {pair && take.pair === 'over' ? <Activity /> : null}
      <Box a="center"><Case bands={bands ? (pair ? 26 : Math.min(96, (room - CH - 60) / 2)) : 0} /></Box>
      <Box minH={24} px={16} live><P s="small" c={look.soft} center>{felt ? `You feel: ${felt.text}` : ' '}</P></Box>
      {pair && take.pair === 'under' ? <Activity /> : null}
    </Box>
  );
}

/** The top of the watch at true size, inside a page of Form. */
export function WatchPeek({ children, h = 190 }: { children: ReactNode; h?: number }) {
  return (
    <Box h={h} hide a="center" pt={22}>
      <Box w={CW} h={CH} r={S.watch.caseR} bg={metal.case} b={metal.caseEdge} bw={1.5} a="center" j="center"><Box w={WW} h={WH} r={S.watch.r} bg={metal.black} hide>{children}</Box></Box>
    </Box>
  );
}
function Case({ bands }: { bands: number }) {
  const { take, felt, lowered, lower, s } = useTwl(), ground = useGround(), calm = useCalm(), pulse = useRef(new Animated.Value(0)).current, key = felt?.at;
  useEffect(() => { if (!key || calm) return; pulse.setValue(0); Animated.sequence([0, 1].map(() => Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: false }), Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: false })]))).start(); }, [key, calm, pulse]);
  const on = s.parts.watch || take.stack;
  return (
    <Box w={CW + 24} h={CH + bands * 2} a="center" j="center">
      {bands ? <Svg width={CW} height={CH + bands * 2} style={StyleSheet.absoluteFill as object} viewBox={`-12 0 ${CW + 24} ${CH + bands * 2}`} preserveAspectRatio="xMidYMid meet">
        <Defs><LinearGradient id="band" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={ground.band} stopOpacity="0" /><Stop offset="0.3" stopColor={ground.band} stopOpacity="1" /><Stop offset="0.7" stopColor={ground.band} stopOpacity="1" /><Stop offset="1" stopColor={ground.band} stopOpacity="0" /></LinearGradient></Defs>
        <Rect x={(CW - S.watch.band) / 2} y={0} width={S.watch.band} height={CH + bands * 2} rx={26} fill="url(#band)" />
      </Svg> : null}
      <Animated.View pointerEvents="none" style={[boxStyle({ at: { t: bands, l: 12 }, w: CW, h: CH, r: S.watch.caseR, b: take.look.action, bw: 3 }), { opacity: pulse.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.7, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }]} />
      <Crown top={bands + S.watch.crownTop} />
      <Box w={CW} h={CH} r={S.watch.caseR} bg={metal.case} b={metal.caseEdge} bw={1.5} a="center" j="center">
        <Box w={WW} h={WH} r={S.watch.r} bg={metal.black} hide testID="watch-screen">
          <DimContext.Provider value={lowered}><View style={[st.fill, lowered ? st.low : null]} pointerEvents={lowered ? 'none' : 'auto'}>{on ? <take.Wrist /> : <WatchFace />}</View></DimContext.Provider>
          {lowered ? <Tap say="Tap the watch to wake it" id="wake" on={() => lower(false)} style={StyleSheet.absoluteFill} /> : null}
        </Box>
      </Box>
    </Box>
  );
}

/** The crown: drag it up or down, scroll over it, tap its upper or lower half, or use the arrow keys. */
function Crown({ top }: { top: number }) {
  const { turn } = useTwl(), look = useLook(), last = useRef(turn); last.current = turn;
  const drag = useRef({ y: 0, moved: false }), spin = useRef(new Animated.Value(0)).current, wheel = useRef(0);
  const step = (by: number) => { last.current(by); Animated.sequence([Animated.timing(spin, { toValue: by, duration: 60, useNativeDriver: false }), Animated.timing(spin, { toValue: 0, duration: 0, useNativeDriver: false })]).start(); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { drag.current = { y: 0, moved: false }; },
    onPanResponderMove: (_, g) => { const d = drag.current; while (g.dy - d.y <= -14) { d.y -= 14; d.moved = true; step(1); } while (g.dy - d.y >= 14) { d.y += 14; d.moved = true; step(-1); } },
    onPanResponderRelease: (e) => { if (!drag.current.moved) step(e.nativeEvent.locationY < 55 ? 1 : -1); },
  })).current;
  const keys: object = web ? { tabIndex: 0, onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1); } }, onWheel: (e: { deltaY: number; nativeEvent?: { deltaY: number } }) => { wheel.current += e.deltaY ?? e.nativeEvent?.deltaY ?? 0; while (wheel.current <= -40) { wheel.current += 40; step(1); } while (wheel.current >= 40) { wheel.current -= 40; step(-1); } } } : {};
  const { crownW, crownH } = S.watch, grooves = [6, 12, 18, 24, 30, 36];
  return (
    <View {...pan.panHandlers} {...keys} testID="crown" accessible accessibilityRole="adjustable" accessibilityLabel="Digital Crown" accessibilityHint="Turn it up or down" accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={[boxStyle({ at: { t: top - 34, r: -24 }, w: 52, h: 110, j: 'center' }), web ? ({ cursor: 'ns-resize', touchAction: 'none' } as object) : null]}>
      <View pointerEvents="none" style={boxStyle({ w: crownW, h: crownH, r: 4, ml: 14, bg: metal.crown, b: metal.crownEdge, hide: true })}>
        {grooves.map((y) => <Animated.View key={y} style={[boxStyle({ at: { t: y - 1, l: 0, r: 0 }, h: 1.5, bg: metal.groove }), { transform: [{ translateY: spin.interpolate({ inputRange: [-1, 1], outputRange: [4, -4] }) }] }]} />)}
      </View>
      <View pointerEvents="none" style={boxStyle({ at: { t: 14, l: 28 } })}><I n="chevron-up" s={18} c={look.soft} /></View>
      <View pointerEvents="none" style={boxStyle({ at: { b: 14, l: 28 } })}><I n="chevron-down" s={18} c={look.soft} /></View>
    </View>
  );
}

/** A watch screen: Apple keeps the time at the top right; the rest is the version's. `turns` shows where the crown is. */
export function WristScreen({ title, children, pad = 12, bg, turns, foot = 10, g = 0, j }: { title?: ReactNode; children: ReactNode; pad?: number; bg?: string; turns?: { at: number; of: number }; foot?: number; g?: number; j?: 'start' | 'center' | 'end' | 'between' }) {
  const { time } = useTwl(), look = useLook(), dim = useContext(DimContext);
  return (
    <Box f={1} bg={dim ? undefined : bg}>
      <Box row a="center" pl={24} pr={26} pt={13} h={BIG ? 42 : 38} g={6}>
        <Box f={1} minW={0}>{typeof title === 'string' ? <W s="cap2" strong c={look.glow} lines={1}>{title}</W> : title}</Box><W s="cap2" strong>{time()}</W>
      </Box>
      <Box f={1} px={pad} pb={foot} g={g} j={j}>{children}</Box>
      {turns && turns.of > 1 ? <Box at={{ r: 3, t: 70 }} w={4} h={40} r={2} bg={look.faceQuiet}><Box at={{ t: (turns.at / Math.max(1, turns.of - 1)) * 26 }} w={4} h={14} r={2} bg={look.glow} /></Box> : null}
    </Box>
  );
}
/** The watch's own button. `main` is what a double tap presses: it lights up first, as Apple shows it. */
export function WristButton({ say, children, on, main, id, quiet, h = 46, f, w, r = 23, bg, icon }: { say: string; children?: ReactNode; on: () => void; main?: boolean; id?: string; quiet?: boolean; h?: number; f?: number; w?: number; r?: number; bg?: string; icon?: IconName }) {
  const look = useLook(), dim = useContext(DimContext), { pinching } = useTwl(), lit = main && pinching, color = quiet ? look.face : look.onFill;
  return (
    <Tap id={id} say={say} on={on} row g={6} a="center" j="center" minH={h} f={f} w={w} px={8} r={r} bg={dim ? undefined : bg ?? (quiet ? look.faceQuiet : look.fill)} b={lit ? look.face : dim ? look.faceQuiet : 'transparent'} bw={2}>
      {children ?? <>{icon ? <I n={icon} s={18} c={dim ? look.faceSoft : color} /> : null}<W s="body" strong c={dim ? look.faceSoft : color} center lines={BIG ? 2 : 1}>{say}</W></>}
    </Tap>
  );
}
/** Less and more on either side of the main button: what the crown does, for a finger. */
export function WristSteps({ what, step, children }: { what: string; step: (by: number) => void; children: ReactNode }) {
  const look = useLook(), key = (by: number) => <WristButton say={by < 0 ? `Less ${what}` : `More ${what}`} id={by < 0 ? 'step-less' : 'step-more'} quiet w={46} on={() => step(by)}><I n={by < 0 ? 'minus' : 'plus'} s={20} c={look.face} /></WristButton>;
  return <Box row g={5}>{key(-1)}<Box f={1}>{children}</Box>{key(1)}</Box>;
}
/** An ordinary watch face, for when Form is not on the wrist. `children` is the Smart Stack under the time. */
export function WatchFace({ children }: { children?: ReactNode }) {
  const { time } = useTwl(), look = useLook();
  return (
    <Box f={1} a="center" j={children ? 'end' : 'center'} pb={children ? 14 : 0} g={children ? 14 : 4}>
      <Box a="center"><W s="cap2" soft>Tuesday 29</W><W s="hero" num c={look.face}>{time()}</W></Box>{children}
    </Box>
  );
}

/* ---------------- the lock screen ---------------- */

function LockView() {
  const { take, s, time, of } = useTwl(), look = useLook(), { height } = useWindowDimensions(), short = height < 740, t = of('phone'), busy = s.day === 'today' && (t.phase === 'set' || t.phase === 'rest' || t.phase === 'over' || t.phase === 'done' && !!s.note);
  return (
    <Box f={1} pt={short ? 22 : 56} pb={6}>
      <Box a="center" g={2}><P s="lead" font={look.strong} c={look.soft} tight>Tuesday, December 29</P><P s="clock" font={look.num} tight num>{time()}</P></Box>
      {take.LockWidget && !busy ? <Box a="center" mt={10}><take.LockWidget /></Box> : null}
      <Box f={1} />
      {busy && s.parts.lock ? <Activity /> : null}
      <Box h={short ? 6 : 40} />
    </Box>
  );
}
/** The strip on the lock screen: Apple's Live Activity, 11 points in from each side, 84 to 160 tall, 14 points of margin. */
export function Activity() {
  const { take } = useTwl(), wide = useWide();
  return <Box self="center" w={wide - S.activity.side * 2} minH={S.activity.least} maxH={S.activity.most} p={S.activity.pad} r={S.activity.r} bg={activity.card} lift hide j="center" testID="strip"><take.Strip /></Box>;
}

/* ---------------- the home screen ---------------- */

function HomeView() {
  const { take, s, held, hold, of } = useTwl(), look = useLook(), wide = useWide(), { height } = useWindowDimensions(), t = of('phone'), busy = s.day === 'today' && (t.phase === 'set' || t.phase === 'rest' || t.phase === 'over'), small = wide < S.narrow, half = S.small[small ? 1 : 0], full = S.medium[small ? 1 : 0], gap = full - half * 2;
  const size = take.widget, on = s.parts.home, icon = small ? 56 : 62, rows = height < 740 ? 1 : 3, icons = (n: number, key: string) => <Box key={key} row w={full} j="between" o={1 - Number(key) * 0.32}>{Array.from({ length: n }, (_, i) => <Box key={i} w={icon} h={icon} r={15} bg={activity.icon} />)}</Box>;
  const card = (w: number, node: ReactNode) => <Box w={w} h={half} r={24} bg={activity.card} hide lift p={take.widget === 'medium' ? 16 : 14} testID="widget">{node}</Box>;
  return (
    <Box f={1} a="center" pt={S.island.top}>
      {busy && s.parts.lock ? (held ? <Box w={wide - 22} minH={S.activity.least} maxH={S.activity.most} r={S.island.openR} bg={activity.island} hide testID="island-open"><take.Island /></Box>
        : <Tap id="island" say="Form in the Dynamic Island" hint="Touch and hold to open it" on={() => hold(true)} hold={() => hold(true)} row h={S.island.h} r={19} bg={activity.island} a="center" slop={6}><Box w={S.island.part} a="center" j="center" pl={6}><take.Lead /></Box><Box w={S.island.w - 16} /><Box w={S.island.part} a="center" j="center" pr={6}><take.Trail /></Box></Tap>)
        : <Box w={S.island.w} h={S.island.h} r={19} bg={activity.island} />}
      <Box mt={held ? 18 : 34} g={height < 740 ? 16 : 24} a="center">
        {on ? (size === 'small' ? <Box row w={full} j="between"><Box>{card(half, <take.Widget />)}</Box><Box w={half} j="between" h={half}>{[0, 1].map((r) => <Box key={r} row j="between">{[0, 1].map((c) => <Box key={c} w={icon} h={icon} r={15} bg={activity.icon} />)}</Box>)}</Box></Box> : card(full, <take.Widget />)) : <Box w={full} minH={half} j="center"><P s="body" soft center>No Form widget here. You can add one from Form at any time.</P></Box>}
        {Array.from({ length: rows + (gap < 0 ? 1 : 0) }, (_, i) => icons(4, String(i)))}
      </Box>
      <Box f={1} />{height > 740 ? <Box row w={wide - 24} j="around" py={12} px={8} r={32} bg={activity.wash}>{[0, 1, 2, 3].map((i) => <Box key={i} w={icon} h={icon} r={15} bg={activity.icon} />)}</Box> : null}<Box h={6} />
    </Box>
  );
}

/* ---------------- Form ---------------- */

/** A page of the phone app itself. */
export function Page({ title, children, foot, lead, g = 20 }: { title: string; lead?: string; children: ReactNode; foot?: ReactNode; g?: number }) {
  const { height } = useWindowDimensions();
  return (
    <Box f={1}>
      <ScrollView style={st.fill} contentContainerStyle={[boxStyle({ px: 22, pt: height < 740 ? 24 : 58, pb: 20, g }), st.grow]}>
        <Box g={8}><P s="title" head>{title}</P>{lead ? <P s="body" soft>{lead}</P> : null}</Box>
        {children}
      </ScrollView>
      {foot ? <Box px={22} pt={8} pb={6} g={4}>{foot}</Box> : null}
    </Box>
  );
}

const st = StyleSheet.create({ fill: { flex: 1 }, grow: { flexGrow: 1 }, low: { opacity: state.lowered } });
