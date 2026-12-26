// Theme 07, Motion Color: every movement has a colour, and the colour moves. This is the shell: status bar, the floating
// navigation with its sliding blob, the notice, and which screen shows.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import type { ScreenId, VariantProps } from '../../types';
import { readyWorkout } from '../core/model';
import { useChrome, useFormApp, useThemeText, type Chrome, type FormApp } from '../core/useFormApp';
import { Calm, Glyph, Pill, rememberTouch, ShellContext, springOf, Squash, Txt, useCalm, type GlyphName, type Shell } from './kit';
import { c, hueOf, layer, radius, shadow, sp, time, type, type Hue } from './tokens';
import { Coach } from './Coach';
import { History } from './History';
import { Plan } from './Plan';
import { Progress } from './Progress';
import { Today } from './Today';
import { Workout } from './Workout';

const NAV_HEIGHT = sp[68];
const TABS: readonly { id: ScreenId; label: string; icon: GlyphName }[] = [
  { id: 'today', label: 'Today', icon: 'home' }, { id: 'plan', label: 'Plan', icon: 'calendar' }, { id: 'workout', label: 'Workout', icon: 'move' },
  { id: 'coach', label: 'Coach', icon: 'chat' }, { id: 'progress', label: 'Progress', icon: 'chart' },
];

export default function MotionColor(props: VariantProps) {
  const app = useFormApp(props);
  const chrome = useChrome(useSafeAreaInsets());
  const [status, setStatus] = useState<string>(c.ink);
  const [covered, setCovered] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [nav, setNav] = useState(() => !(app.state.tab === 'workout' && app.state.session));
  const [blob, setBlob] = useState<Hue>(() => hueOf(readyWorkout(app.state).items[0].exerciseId));
  const [offsets] = useState<Record<string, number>>({});
  const shell = useMemo<Shell>(() => ({ top: chrome.top, bottom: chrome.bottom + NAV_HEIGHT + sp[12], setStatus, setCovered, setSheet, setNav, setBlob, offsets }), [chrome.top, chrome.bottom, offsets]);
  const { tab, launch } = app.state;
  const ink = covered ? c.ink : status;
  return (
    <Calm.Provider value={app.reduceMotion}>
      <ShellContext.Provider value={shell}>
        <View style={s.root} testID="t07-root"
          onStartShouldSetResponderCapture={(e) => { rememberTouch(e.nativeEvent.pageX, e.nativeEvent.pageY); return false; }}>
          <StatusBar barStyle={ink === c.white ? 'light-content' : 'dark-content'} />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
            {tab === 'today' ? <Today app={app} /> : tab === 'plan' ? <Plan app={app} /> : tab === 'workout' ? <Workout app={app} />
              : tab === 'coach' ? <Coach app={app} /> : launch === 'history' ? <History app={app} /> : <Progress app={app} />}
          </KeyboardAvoidingView>
          <Notice app={app} waiting={sheet} place={nav ? { bottom: shell.bottom + sp[8] } : { top: chrome.top + sp[112] }} />
          <Nav app={app} shown={nav} blob={blob} inset={chrome.bottom} />
          {chrome.simulated ? <Simulated chrome={chrome} ink={ink} /> : null}
        </View>
      </ShellContext.Provider>
    </Calm.Provider>
  );
}

/** The blob's leading edge is quick and its trailing edge lazy, so it stretches on the way and lands as a circle again. */
function Nav({ app, shown, blob, inset }: { app: FormApp; shown: boolean; blob: Hue; inset: number }) {
  const calm = useCalm();
  const { width: screen } = useWindowDimensions();
  const { large } = useThemeText();
  const width = Math.min(screen, 402) - (large ? sp[8] : sp[24]);
  const cell = (width - sp[12]) / TABS.length;
  const index = Math.max(0, TABS.findIndex((tab) => tab.id === app.state.tab));
  const left = useSharedValue(index * cell);
  const right = useSharedValue((index + 1) * cell);
  const away = useSharedValue(shown ? 0 : 1);
  useEffect(() => {
    const to = index * cell;
    if (calm) { left.value = to; right.value = to + cell; return; }
    const forward = to > left.value;
    left.value = withSpring(to, springOf(forward ? 'swing' : 'snap'));
    right.value = withSpring(to + cell, springOf(forward ? 'snap' : 'swing'));
  }, [index, cell, calm, left, right]);
  useEffect(() => { away.value = calm ? Number(!shown) : withSpring(shown ? 0 : 1, springOf('heavy')); }, [shown, calm, away]);
  const slide = useAnimatedStyle(() => ({ left: left.value, width: Math.max(sp[48], right.value - left.value) }));
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: away.value * (NAV_HEIGHT + inset + sp[32]) }] }));
  // Off screen it is gone, so a keyboard or screen reader cannot wander into it.
  const [gone, setGone] = useState(!shown);
  useEffect(() => {
    if (shown) { setGone(false); return undefined; }
    const timer = setTimeout(() => setGone(true), calm ? 0 : time.flood);
    return () => clearTimeout(timer);
  }, [shown, calm]);
  if (gone && !shown) return null;
  return (
    <Reanimated.View style={[s.nav, { width, bottom: Math.max(sp[10], inset) }, drop]} accessibilityRole="tablist" aria-hidden={!shown || undefined} pointerEvents={shown ? 'auto' : 'none'}>
      <Reanimated.View style={[s.blob, { backgroundColor: blob.base }, slide]} />
      {TABS.map((tab, i) => {
        const on = i === index;
        const ink = on ? blob.on : c.soft;
        return (
          <Squash key={tab.id} testID={`t07-tab-${tab.id}`} role="tab" label={tab.label} state={{ selected: on }} give={0.1} onPress={() => app.act({ type: 'tab', to: tab.id })}
            style={[s.tab, { width: cell }]}>
            <Glyph name={tab.icon} size={24} color={ink} />
            <Txt role="tiny" color={ink}>{tab.label}</Txt>
          </Squash>
        );
      })}
    </Reanimated.View>
  );
}

/** Above the tabs, or under the workout's header while the tabs are away, so it never covers the button in use. */
function Notice({ app, waiting, place }: { app: FormApp; waiting: boolean; place: { top?: number; bottom?: number } }) {
  const { notice } = app.state;
  const { act } = app;
  const calm = useCalm();
  const up = useSharedValue(calm ? 1 : 0);
  const id = notice?.id;
  const undo = !!notice?.undo;
  const side = place.top === undefined ? 1 : -1;
  useEffect(() => {
    if (id === undefined || waiting) return undefined;
    up.value = 0;
    up.value = calm ? 1 : withSpring(1, springOf('bounce'));
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), undo ? 10000 : 5000);
    return () => clearTimeout(timer);
  }, [id, waiting, undo, calm, up, act]);
  const pop = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * side * sp[60] }, { scale: 0.8 + 0.2 * up.value }] }));
  const dismiss = useCallback(() => act({ type: 'dismiss-notice' }), [act]);
  if (!notice || waiting) return null;
  return (
    <Reanimated.View style={[s.notice, place, pop]}>
      <Txt role="strong" color={c.white} live style={s.noticeText}>{notice.text}</Txt>
      {notice.undo ? <Pill small tone="white" label="Undo" onPress={() => act({ type: 'undo' })} />
        : <Squash label="Dismiss" onPress={dismiss} style={s.noticeClose}><Glyph name="close" size={20} color={c.white} /></Squash>}
    </Reanimated.View>
  );
}

function Simulated({ chrome, ink }: { chrome: Chrome; ink: string }) {
  const phone = chrome.simulated === 'phone';
  return (
    <View pointerEvents="none" aria-hidden style={[s.status, { height: chrome.top }]}>
      <View style={[s.statusRow, phone && s.statusPhone]}>
        <Text allowFontScaling={false} style={[s.clock, { color: ink }]}>9:41</Text>
        <Svg width={52} height={14} viewBox="0 0 52 14">
          <Path d="M2 12V9M6.5 12V7M11 12V4.5M15.5 12V2" stroke={ink} strokeWidth={3} strokeLinecap="round" />
          <Rect x={25} y={2} width={22} height={10.5} rx={3.6} stroke={ink} strokeWidth={1.6} fill="none" /><Rect x={27.4} y={4.4} width={15} height={5.7} rx={1.8} fill={ink} />
          <Path d="M50 6V8.6" stroke={ink} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>
      {phone ? <View style={s.island} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper, overflow: 'hidden' },
  fill: { flex: 1 },
  nav: {
    position: 'absolute', alignSelf: 'center', height: NAV_HEIGHT, padding: sp[6], flexDirection: 'row', backgroundColor: c.white, borderRadius: radius.pill, boxShadow: shadow.float, zIndex: layer.nav,
  },
  blob: { position: 'absolute', top: sp[6], bottom: sp[6], marginLeft: sp[6], borderRadius: radius.pill },
  tab: { height: NAV_HEIGHT - sp[12], alignItems: 'center', justifyContent: 'center', gap: sp[2] },
  notice: {
    position: 'absolute', left: sp[16], right: sp[16], zIndex: layer.notice, minHeight: sp[60], paddingLeft: sp[22], paddingRight: sp[8], paddingVertical: sp[6],
    borderRadius: radius.card, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: sp[12], boxShadow: shadow.float,
  },
  noticeText: { flex: 1 },
  noticeClose: { width: sp[48], height: sp[48], alignItems: 'center', justifyContent: 'center' },
  status: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: layer.chrome },
  statusRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp[20] },
  statusPhone: { paddingHorizontal: sp[36] },
  clock: { fontFamily: type.strong.fontFamily, fontSize: sp[14] },
  island: { position: 'absolute', top: sp[12], alignSelf: 'center', width: sp[112], height: sp[32], borderRadius: radius.pill, backgroundColor: c.island },
});
