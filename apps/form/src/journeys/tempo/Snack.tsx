import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { civil, clockText, monday } from '../dates';
import type { Journey } from '../model';
import { portraits } from '../portraits';
import { count } from '../progress/records';
import { Figure } from './Figure';
import { Icon } from './Icon';
import { Arrive, Squeeze, useCount } from './motion';
import { Sheet } from './Sheet';
import { snackMenu, useExtras } from './store';
import { color, s, spring } from './tokens';
import { snackArt, snackKit as t, tone } from './today.tokens';
import { chosenState, Snap } from './todayBand';
import { Quiet, useTight } from './todayHero';
import { Action, T } from './ui';

type Item = (typeof snackMenu)[number];

/** A gentle, optional timer: the band slowly lets go. It never counts a snack by itself. */
function Timer({ item }: { item: Item }) {
  const quiet = useReduceMotion();
  const total = item.minutes * 60;
  const [left, setLeft] = useState(total);
  const [ends, setEnds] = useState<number>();
  const at = useSharedValue(1);
  useEffect(() => {
    if (!ends) return;
    const tick = () => {
      const rest = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
      setLeft(rest);
      if (rest) return;
      setEnds(undefined);
      AccessibilityInfo.announceForAccessibility?.(`That’s ${count(item.minutes, 'minute')}.`);
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [ends, item.minutes]);
  const share = left / total;
  useEffect(() => { if (quiet) at.value = share; }, [at, quiet, share]);
  const band = useAnimatedStyle(() => ({ width: `${at.value * 100}%` }));
  const running = !!ends, over = left === 0;
  const toggle = () => {
    if (running) { cancelAnimation(at); setEnds(undefined); return; }
    const from = over ? total : left;
    setLeft(from);
    setEnds(Date.now() + from * 1000);
    if (quiet) return;
    at.value = from / total;
    at.value = withTiming(0, { duration: from * 1000, easing: Easing.linear });
  };
  const label = running ? 'Pause timer' : over ? 'Start the timer again' : left < total ? 'Resume timer' : `Start a ${item.minutes} minute timer`;
  const fresh = !running && left === total;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={fresh ? undefined : { text: clockText(left) + ' left' }} onPress={toggle}
    style={[t.timer, !fresh && t.timerOn]}>
    {!fresh && <Animated.View style={[t.timerFill, band]} />}
    <View><Icon name={running ? 'pause' : over ? 'replay' : fresh ? 'timer' : 'play'} size={20} tint={fresh ? color.peachInk : color.ink} /></View>
    {fresh || over ? <T kind="label" style={[s.shrink, fresh && t.timerInk]}>{over ? 'Time’s up. Nicely done.' : label}</T>
      : <T kind="value" style={s.tabular}>{clockText(left).split(':')[0]}<T kind="value" style={s.colon}>:</T>{clockText(left).split(':')[1]}</T>}
  </Pressable>;
}

function Pick({ item, on, choose }: { item: Item; on: boolean; choose(): void }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => { at.value = quiet ? Number(on) : withSpring(Number(on), spring.snap); }, [at, on, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * at.value }, { scale: 1 + 0.1 * at.value }] }));
  return <Squeeze accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.minutes} minutes`} {...chosenState(on)} onPress={choose} style={t.pick}>
    <Animated.View style={[t.pickDisc, on && t.pickOn, moving]}>
      <Image accessible={false} source={portraits[item.movement]} resizeMode="contain" style={t.pickPicture} />
    </Animated.View>
    <T kind="small" style={on ? null : s.muted}>{item.minutes} min</T>
  </Squeeze>;
}

const hills = {
  back: 'M0 96C90 20 180 120 280 60S380 40 400 52V196C330 220 230 182 140 204S40 210 0 198Z',
  front: 'M0 134C80 78 190 158 270 110S370 92 400 104V188C330 210 230 170 140 192S40 200 0 188Z',
};
function Chooser({ item, choose }: { item: Item; choose(item: Item): void }) {
  const { height } = useWindowDimensions();
  const tight = useTight();
  return <>
    <View style={[t.stage, height < snackArt.short && t.stageShort, tight && t.stageTight]}>
      <View style={t.stageArt} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" viewBox={`0 0 ${snackArt.width} ${snackArt.height}`} preserveAspectRatio="none">
          <Path d={hills.back} fill={color.peachSoft} /><Path d={hills.front} fill={tone.peachMid} />
        </Svg>
      </View>
      <Figure movement={item.movement} name={item.name} style={t.figure} />
    </View>
    <Arrive key={item.name} from="below" style={t.words}>
      <T kind="title" accessibilityRole="header" style={s.centered}>{item.name}</T>
      <T style={[s.muted, s.centered]}>{item.line}</T>
    </Arrive>
    <View style={t.picks}>
      {snackMenu.map(row => <Pick key={row.name} item={row} on={row.name === item.name} choose={() => choose(row)} />)}
    </View>
    <Timer key={'timer-' + item.name} item={item} />
  </>;
}

function Party({ item, today }: { item: Item; today: string }) {
  const { snacks } = useExtras();
  const week = snacks.filter(row => row.day >= monday(today) && row.day <= today);
  const minutes = week.reduce((sum, row) => sum + row.minutes, 0);
  const shown = useCount(minutes);
  return <View style={t.party}>
    <Snap style={[t.pickDisc, t.pickOn, t.partyDisc]}>
      <Image accessible={false} source={portraits[item.movement]} resizeMode="contain" style={t.partyPicture} />
    </Snap>
    <T kind="label" style={[s.centered, s.muted, s.top8]}>{item.name} · {item.minutes} min</T>
    <View style={t.bank} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${count(minutes, 'snack minute')} this week`}>
      <T kind="giant" style={[s.accent, s.tabular]}>{Math.round(shown)}</T>
      <T kind="label" style={t.bankWord}>snack {minutes === 1 ? 'minute' : 'minutes'}{'\n'}this week</T>
    </View>
    <View style={t.weekDots} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {week.slice(-6).map((row, i) => <Snap key={row.id} index={i + 1} style={t.dot}>
        <Image accessible={false} source={portraits[row.movement]} resizeMode="contain" style={t.dotPicture} />
      </Snap>)}
    </View>
  </View>;
}

function SnackBody({ j, onClose }: { j: Journey; onClose(): void }) {
  const store = useExtras();
  const today = j.data.schedule?.value?.today ?? civil();
  const [item, choose] = useState<Item>(() => snackMenu[store.snacks.length % snackMenu.length]);
  const [counted, setCounted] = useState(false);
  const known = useRef(new Set<string>());
  const add = () => {
    known.current = new Set(store.snacks.map(row => row.id));
    store.addSnack({ day: today, minutes: item.minutes, name: item.name, movement: item.movement });
    setCounted(true);
  };
  const undo = () => {
    const added = store.snacks.find(row => !known.current.has(row.id));
    if (added) store.removeSnack(added.id);
    setCounted(false);
  };
  return <Sheet open onClose={onClose} name="snack" title={counted ? 'That counts' : 'Exercise snack'}
    footer={counted ? <>
      <Action label="All done" onPress={onClose} />
      <View style={t.quiet}>
        <Quiet label="Undo" icon="replay" ink={color.action} onPress={undo} />
        <Quiet label="One more?" icon="plus" ink={color.action} onPress={() => { choose(snackMenu[(snackMenu.indexOf(item) + 1) % snackMenu.length]); setCounted(false); }} />
      </View>
    </> : <Action label="Done, count it" icon="check" onPress={add} />}>
    {counted ? <Party item={item} today={today} /> : <Chooser item={item} choose={choose} />}
  </Sheet>;
}

/** A few minutes of exercise between workouts. It adds to the week's minutes and never opens a workout. */
export function SnackSheet({ j, open, onClose }: { j: Journey; open: boolean; onClose(): void }) {
  return open ? <SnackBody j={j} onClose={onClose} /> : null;
}
