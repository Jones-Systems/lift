import React, { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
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
const tabs = new Set<ScreenName>(['today', 'workout', 'progress']);

/** A new screen is laid on top like a sheet of paper, a little crooked, then straightens. Fully visible from the first frame. */
function Sheet({ route, top, move, children }: { route: Route; top: boolean; move: boolean; children: React.ReactNode }) {
  const calm = useCalm();
  const lay = useRef(new Animated.Value(calm || !move ? 0 : 1)).current;
  const { page } = useSkin();
  useEffect(() => {
    if (calm || !top) { lay.setValue(0); return; }
    const settle = Animated.spring(lay, { toValue: 0, stiffness: 260, damping: 24, mass: 0.8, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [calm, top, lay]);
  const tab = tabs.has(route.screen);
  return <Animated.View accessibilityElementsHidden={!top} importantForAccessibility={top ? 'auto' : 'no-hide-descendants'} testID={top ? 'screen-' + route.screen : undefined}
    style={[x.layer, { backgroundColor: page, transform: [
      { translateX: lay.interpolate({ inputRange: [0, 1], outputRange: [0, tab ? 0 : 46] }) },
      { translateY: lay.interpolate({ inputRange: [0, 1], outputRange: [0, tab ? 14 : 8] }) },
      { rotate: lay.interpolate({ inputRange: [0, 1], outputRange: ['0deg', tab ? '0deg' : '2.4deg'] }) }] }, !top && x.under]}>
    {children}
  </Animated.View>;
}

function CoachButton() {
  const nav = useNav();
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  return <View style={[x.coach, { bottom: space.bar + Math.max(bottom, 10) + 14 }]}>
    <Tap label="Ask the coach" onPress={() => nav.open({ kind: 'coach' })}>
      <View style={x.coachInner}>
        <Cutout shape="tab" color={skin.sun} style={x.full} />
        <Icon name="coach" color={skin.ink} size={28} />
      </View>
    </Tap>
  </View>;
}

function Message({ message, dismiss }: { message: { text: string; undo?: () => void; n: number }; dismiss(): void }) {
  const skin = useSkin();
  const { top } = useSafeAreaInsets();
  const open = useUnfold(true);
  return <View pointerEvents="box-none" style={[x.message, { top: Math.max(top, 12) }]}>
    <Animated.View style={[x.messageCard, { backgroundColor: skin.ink }, fold(open, 'top')]}>
      <Words as="label" color={skin.onAction} live>{message.text}</Words>
      {message.undo && <Tap label="Undo" onPress={() => { message.undo?.(); dismiss(); }}>
        <View style={[x.undo, { backgroundColor: skin.sun }]}><Words as="label" color={skin.ink}>Undo</Words></View>
      </Tap>}
    </Animated.View>
  </View>;
}

export function Shell({ stack, message, dismiss, site, note, reset }: {
  stack: Route[]; message: { text: string; undo?: () => void; n: number } | null; dismiss(): void; site: boolean; note: string | null; reset(): void;
}) {
  const { overlay, route } = useNav();
  const { prefs } = useHost();
  const [first] = useState(route);
  const bar = !site && !barless.has(route.screen);
  return <AskProvider enabled={prefs.notes} first={note}>
    <View style={x.fill}>
      {stack.map((entry, i) => {
        const top = i === stack.length - 1;
        // Tabs swap in place. Pages keep their scroll position while something is laid on top.
        const key = tabs.has(entry.screen) ? entry.screen : `${i}-${entry.screen}-${entry.id ?? ''}`;
        return <Sheet key={key} route={entry} top={top} move={entry !== first}><Screen route={entry} site={site} reset={reset} /></Sheet>;
      })}
      {bar && overlay?.kind !== 'more' && <CoachButton />}
      {overlay?.kind === 'more' && <More />}
      {bar && <Bar />}
      {overlay?.kind === 'add' && <AddSheet id={overlay.id} />}
      {overlay?.kind === 'coach' && <CoachSheet about={overlay.about} />}
      {overlay?.kind === 'start' && <StartSheet workoutId={overlay.workoutId} />}
      {message && <Message key={message.n} message={message} dismiss={dismiss} />}
    </View>
  </AskProvider>;
}
