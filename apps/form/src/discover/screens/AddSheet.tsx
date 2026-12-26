import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ask } from '../ask/Ask';
import type { MovementItem, PlannedSet } from '../contract';
import { movementById } from '../data/movements';
import { weigh } from '../data/weight';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Button, Round, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { fold, native, useUnfold } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { a, size } from './add.tokens';
import { useSheetFocus } from '../paper/sheetFocus';
import { Plan, Sets, Stepper } from './addParts';
import { nextLoad } from './addWeight';

type Spot = { x: number; y: number };

export function AddSheet({ id }: { id: string }) {
  const item = movementById[id];
  return item ? <Sheet item={item} /> : null;
}

/** Choose a workout, choose how much, and the piece of paper goes there. */
function Sheet({ item }: { item: MovementItem }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const { bottom } = useSafeAreaInsets();
  const { unit } = host.prefs;
  const [open, setOpen] = useState(true);
  const value = useUnfold(open, nav.close);
  const close = () => setOpen(false);
  const sheet = useRef<View>(null), scroller = useRef<ScrollView>(null), root = useRef<View>(null), art = useRef<View>(null);
  const spots = useRef<Record<string, View | null>>({});
  useSheetFocus(sheet, close);

  const [chosen, choose] = useState(host.workouts[0]?.id);
  const [sets, setSets] = useState<PlannedSet[]>(() => {
    // Start from the last weight planned for this movement, if there is one.
    const known = host.workouts.flatMap(w => w.moves).find(m => m.id === item.id)?.sets[0]?.load;
    const load = item.gear.includes('dumbbells') ? known ?? 10 : null;
    return Array.from({ length: item.start.sets }, () => ({ reps: item.start.reps ?? null, seconds: item.start.seconds ?? null, load }));
  });
  const [different, setDifferent] = useState(false);
  const [at, setAt] = useState(0);
  const [landed, setLanded] = useState(0);
  const [flight, setFlight] = useState<{ from: Spot; to: Spot } | null>(null);
  const go = useRef(new Animated.Value(0)).current;
  const [waiting, setWaiting] = useState(false);
  const done = useRef(false);

  const plan = host.workouts.find(w => w.id === chosen);
  const already = !done.current && !!plan?.moves.some(m => m.id === item.id);
  const shown = sets[different ? at : 0];
  const change = (patch: (set: PlannedSet) => PlannedSet) => setSets(all => all.map((set, i) => !different || i === at ? patch(set) : set));
  const timed = shown.seconds !== null;
  const count = (way: 1 | -1) => change(set => timed ? { ...set, seconds: Math.max(5, Math.min(180, (set.seconds ?? 20) + way * 5)) } : { ...set, reps: Math.max(1, Math.min(50, (set.reps ?? 8) + way)) });
  const more = () => setSets(all => all.length < 8 ? [...all, { ...all[all.length - 1] }] : all);
  const fewer = () => { setSets(all => all.length > 1 ? all.slice(0, -1) : all); setAt(i => Math.min(i, Math.max(0, sets.length - 2))); };

  const add = () => {
    if (!plan || done.current) return;
    done.current = true;
    const undo = host.add(plan.id, { key: `${item.id}-${Date.now()}`, id: item.id, sets });
    const finish = () => { nav.say(`Added to ${plan.name}, ${/^To/.test(plan.day) ? plan.day.toLowerCase() : plan.day}`, undo); close(); };
    const spot = spots.current[plan.id];
    if (calm || !spot || !art.current || !root.current) { finish(); return; }
    // It is already in the workout. The rest is the piece of paper catching up.
    setWaiting(true);
    scroller.current?.scrollTo({ y: 0, animated: false });
    root.current.measureInWindow((rx, ry) => art.current?.measureInWindow((x, y) => spot.measureInWindow((px, py, pw, ph) => {
      go.setValue(0);
      setFlight({ from: { x: x - rx, y: y - ry }, to: { x: px - rx + pw * 0.62 - size.fly / 2, y: py - ry + ph * 0.72 - size.fly / 2 } });
      Animated.timing(go, { toValue: 1, duration: 330, easing: Easing.bezier(0.45, 0, 0.7, 1), useNativeDriver: native, isInteraction: false }).start(() => {
        setFlight(null);
        setWaiting(false);
        setLanded(1);
        setTimeout(finish, 260);
      });
    })));
  };

  const paper = skin.papers[item.family];
  return <View ref={root} collapsable={false} style={a.cover}>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" tabIndex={-1} onPress={close} style={[a.behind, { backgroundColor: skin.veil }]} />
    <View pointerEvents="box-none" style={a.dock}>
      <Animated.View ref={sheet} accessibilityViewIsModal role="dialog" accessibilityLabel={`Add ${item.name} to a workout`} onAccessibilityEscape={close} style={[a.sheet, fold(value, 'bottom')]}>
        <View pointerEvents="none" style={a.crest}><Svg width="100%" height="100%" viewBox="0 0 400 26" preserveAspectRatio="none">
          <Path d="M0 26 V15 C30 4 70 13 118 7 S210 1 262 8 S350 2 400 12 V26Z" fill={skin.page} /></Svg></View>
        <View pointerEvents="none" style={[a.under, { backgroundColor: skin.page }]} />
        <View style={a.head}>
          <View ref={art} collapsable={false} style={a.art}><Cutout shape={familyShape[item.family]} color={paper.sheet} style={a.artPaper} /><Mover item={item} playing={false} label="" /></View>
          <View style={a.fill}><Words as="title">{item.name}</Words><Words soft>Where shall it go?</Words></View>
          <Round label="Close" icon="close" size={21} onPress={close} />
        </View>
        <ScrollView ref={scroller} showsVerticalScrollIndicator={false} contentContainerStyle={a.body} style={a.shrink}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.plans} accessibilityRole="radiogroup" accessibilityLabel="Which workout">
            {host.workouts.map(w => <Plan key={w.id} plan={w} chosen={w.id === chosen} choose={() => choose(w.id)} landed={w.id === chosen ? landed : 0}
              waiting={waiting && w.id === chosen} spot={node => { spots.current[w.id] = node; }} />)}
          </ScrollView>
          {already && <View style={a.already}><Words soft live>It’s already in {plan?.name}. You can have it twice.</Words></View>}
          <View style={a.setsHead}>
            <View style={a.words}><Words as="heading">{sets.length} {sets.length === 1 ? 'set' : 'sets'}</Words><Ask topic="set" /></View>
            <View style={a.counter}>
              <Round label="One set fewer" icon="minus" size={size.icon} disabled={sets.length === 1} onPress={fewer} />
              <Round label="One more set" icon="plus" size={size.icon} disabled={sets.length === 8} onPress={more} />
            </View>
          </View>
          <Sets sets={sets} item={item} unit={unit} different={different} at={at} choose={i => { setDifferent(true); setAt(i); }} />
          <View style={a.steppers}>
            <Stepper testID="count" label={(timed ? 'Seconds' : 'Reps') + (item.perSide ? ' each side' : '')} value={String(timed ? shown.seconds : shown.reps)} color={skin.papers.back.pale}
              atLeast={timed ? (shown.seconds ?? 5) <= 5 : (shown.reps ?? 1) <= 1} less={() => count(-1)} more={() => count(1)} />
            <Stepper testID="weight" label={item.loadLabel.startsWith('Body') ? 'Weight' : item.loadLabel} value={shown.load === null ? 'bodyweight' : weigh(shown.load, unit)} color={skin.papers.middle.pale}
              atLeast={shown.load === null} less={() => change(set => ({ ...set, load: nextLoad(set.load, -1, unit) }))} more={() => change(set => ({ ...set, load: nextLoad(set.load, 1, unit) }))} />
          </View>
          <View style={a.different}>{different ? <Words soft>Changing set {at + 1}. </Words> : null}
            <TextLink label={different ? 'Make them all the same' : 'Make each set different'} onPress={() => { if (different) setSets(all => all.map(() => all[at])); setDifferent(d => !d); }} />
          </View>
        </ScrollView>
        <View style={[a.foot, { paddingBottom: Math.max(bottom, 14) }]}>
          <Button label={plan ? `Add to ${plan.name}` : 'Choose a workout'} icon="plus" disabled={!plan} onPress={add} testID="add-now" />
        </View>
      </Animated.View>
    </View>
    {flight && <Animated.View pointerEvents="none" style={[a.flying, { transform: [
      { translateX: go.interpolate({ inputRange: [0, 1], outputRange: [flight.from.x, flight.to.x] }) },
      { translateY: go.interpolate({ inputRange: [0, 0.35, 1], outputRange: [flight.from.y, Math.min(flight.from.y, flight.to.y) - 34, flight.to.y] }) },
      { rotate: go.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '200deg'] }) },
      { scale: go.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.12, 0.3] }) }] }]}>
      <Cutout shape={familyShape[item.family]} color={paper.sheet} style={a.fit} />
    </Animated.View>}
  </View>;
}
