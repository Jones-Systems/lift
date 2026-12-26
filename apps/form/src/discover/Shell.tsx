import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Route, ScreenName } from './contract';
import { useHost, useNav } from './nav';
import { Bar } from './Bar';
import { AskProvider } from './ask/Ask';
import { Cutout } from './paper/Cutout';
import { Icon } from './paper/Icon';
import { fold, native, Tap, useUnfold } from './paper/motion';
import { useCalm, useSkin, Words } from './theme';
import { space } from './theme.tokens';
import { AddSheet } from './screens/AddSheet';
import { ArticleScreen } from './screens/Article';
import { CoachSheet } from './screens/Coach';
import { History } from './screens/History';
import { Learn } from './screens/Learn';
import { Library } from './screens/Library';
import { More } from './screens/More';
import { MovementScreen } from './screens/Movement';
import { ProgressScreen } from './screens/Progress';
import { Settings } from './screens/Settings';
import { StartSheet } from './screens/Start';
import { Today } from './screens/Today';
import { WorkoutScreen } from './screens/Workout';
import { x } from './shell.tokens';

function Screen({ route, site, reset }: { route: Route; site: boolean; reset(): void }) {
  switch (route.screen) {
    case 'today': return <Today />;
    case 'workout': return <WorkoutScreen />;
    case 'progress': return <ProgressScreen />;
    case 'history': return <History />;
    case 'settings': return <Settings reset={reset} />;
    case 'favourites': return <Library favourites />;
    case 'library': return <Library family={route.family} />;
    case 'movement': return <MovementScreen key={route.id} id={route.id ?? ''} />;
    case 'learn': return <Learn site={site} />;
    case 'article': return <ArticleScreen key={route.id} slug={route.id ?? ''} site={site} />;
  }
}

/** Screens with their own big action keep the bar away so there is one clear thing to press. */
const barless = new Set<ScreenName>(['movement', 'article']);
/** The learning center is also the website, so these can fill a wide window. */
export const isReading = (route: Route) => route.screen === 'article' || route.screen === 'learn';
const tabs = new Set<ScreenName>(['today', 'workout', 'progress']);

/** A new screen is laid on top like a sheet of paper, a little crooked, then straightens. Fully visible from the first frame. */
function Sheet({ route, top, shown, move, children }: { route: Route; top: boolean; /** Still in view beside the panel on top. */ shown: boolean; move: boolean; children: React.ReactNode }) {
  const calm = useCalm();
  const lay = useRef(new Animated.Value(calm || !move ? 0 : 1)).current;
  const { page } = useSkin();
  useEffect(() => {
    if (calm || !top) { lay.setValue(0); return; }
    const settle = Animated.spring(lay, { toValue: 0, stiffness: 260, damping: 24, mass: 0.8, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [calm, top, lay]);
  // The page underneath stays in view until the new one has settled on top of it.
  const [covered, cover] = useState(!top);
  useEffect(() => {
    if (top) { cover(false); return; }
    const timer = setTimeout(() => cover(true), calm ? 0 : 340);
    return () => clearTimeout(timer);
  }, [top, calm]);
  const tab = tabs.has(route.screen);
  return <Animated.View accessibilityElementsHidden={!top} importantForAccessibility={top ? 'auto' : 'no-hide-descendants'} testID={top ? 'screen-' + route.screen : undefined}
    style={[x.layer, { backgroundColor: page, transform: [
      { translateX: lay.interpolate({ inputRange: [0, 1], outputRange: [0, tab ? 0 : 46] }) },
      { translateY: lay.interpolate({ inputRange: [0, 1], outputRange: [0, tab ? 14 : 8] }) },
      { rotate: lay.interpolate({ inputRange: [0, 1], outputRange: ['0deg', tab ? '0deg' : '2.4deg'] }) }] }, !top && covered && !shown && x.under]}>
    {children}
  </Animated.View>;
}

function CoachButton({ tuck }: { /** 1 slides it most of the way off the edge. */ tuck: Animated.Value }) {
  const nav = useNav();
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  return <Animated.View style={[x.coach, { bottom: space.bar + Math.max(bottom, 10) + 14, transform: [{ translateX: tuck.interpolate({ inputRange: [0, 1], outputRange: [0, x.coach.width - 10] }) }] }]}>
    <Tap label="Ask the coach" onPress={() => nav.open({ kind: 'coach' })}>
      <View style={x.coachInner}>
        <Cutout shape="tab" color={skin.sun} style={x.full} />
        <Icon name="coach" color={skin.ink} size={28} />
      </View>
    </Tap>
  </Animated.View>;
}

function Message({ message, dismiss, beside }: { /** The coach button is showing, so stop short of it. */ beside: boolean; message: { text: string; undo?: () => void; n: number }; dismiss(): void }) {
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  const open = useUnfold(true);
  return <View pointerEvents="box-none" style={[x.message, beside && x.beside, { bottom: space.bar + Math.max(bottom, 10) + 16 }]}>
    <Animated.View style={[x.messageCard, { backgroundColor: skin.ink }, fold(open, 'bottom')]}>
      <Words as="label" color={skin.onAction} live style={x.messageText}>{message.text}</Words>
      {message.undo && <Tap label="Undo" onPress={() => { message.undo?.(); dismiss(); }}>
        <View style={[x.undo, { backgroundColor: skin.sun }]}><Words as="label" color={skin.ink}>Undo</Words></View>
      </Tap>}
    </Animated.View>
  </View>;
}

export function Shell({ stack, message, dismiss, site, note, reset, tuck, busy }: {
  stack: Route[]; message: { text: string; undo?: () => void; n: number } | null; dismiss(): void;
  /** The window is wide and an article or the shelf is open, laid out as a web page. */ site: boolean;
  note: string | null; reset(): void; tuck: Animated.Value; busy: boolean;
}) {
  const { overlay, route, back } = useNav();
  const { prefs } = useHost();
  const skin = useSkin();
  const [first] = useState(route);
  const reading = isReading(route);
  // On a wide window, anything opened from the web page slides in beside it. The page stays where it was.
  const beside = site && !reading;
  const bar = !site && !barless.has(route.screen);
  const coach = bar && !busy && overlay?.kind !== 'more';
  const page = stack.reduce((last, entry, i) => isReading(entry) ? i : last, -1);
  const sheet = (entry: Route, i: number) => {
    // Tabs swap in place. Pages keep their scroll position while something is laid on top.
    const key = tabs.has(entry.screen) ? entry.screen : `${i}-${entry.screen}-${entry.id ?? ''}`;
    return <Sheet key={key} route={entry} top={i === stack.length - 1} shown={beside && i === page} move={entry !== first}>
      <Screen route={entry} site={site && isReading(entry)} reset={reset} /></Sheet>;
  };
  const over = <>
    {coach && <CoachButton tuck={tuck} />}
    {overlay?.kind === 'more' && <More />}
    {bar && <Bar />}
    {overlay?.kind === 'add' && <AddSheet id={overlay.id} />}
    {overlay?.kind === 'coach' && <CoachSheet about={overlay.about} />}
    {overlay?.kind === 'start' && <StartSheet workoutId={overlay.workoutId} />}
    {message && <Message key={message.n} message={message} dismiss={dismiss} beside={coach} />}
  </>;
  return <AskProvider enabled={prefs.notes} first={note}>
    <View style={x.fill}>
      {stack.map((entry, i) => site && !isReading(entry) ? null : sheet(entry, i))}
      {beside ? <>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to the page" onPress={back} style={[x.full, x.behind, { backgroundColor: skin.veil }]} />
        <View style={x.panel}>{stack.map((entry, i) => isReading(entry) ? null : sheet(entry, i))}{over}</View>
      </> : over}
    </View>
  </AskProvider>;
}
