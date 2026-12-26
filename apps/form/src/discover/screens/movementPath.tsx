import React, { useLayoutEffect, useRef } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import type { MovementItem } from '../contract';
import { movementById } from '../data/movements';
import { Mover } from '../figure/Mover';
import { Icon } from '../paper/Icon';
import { native, Pinned, Tap } from '../paper/motion';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { isLow, whole } from './libraryLayout';
import { Strip } from './libraryPaper';
import { m, size } from './movement.tokens';

export type Way = 'easier' | 'harder';
/** Go to a neighbour, starting from the small figure that was tapped. */
export type Step = (item: MovementItem, from: View | null) => void;

/** Every step of the path this movement is on, gentlest first. */
export function pathOf(item: MovementItem) {
  const path = [item];
  const follow = (way: Way) => {
    for (;;) {
      const end = way === 'easier' ? path[0] : path[path.length - 1];
      const next = movementById[end[way]?.id ?? ''];
      if (!next || path.includes(next)) return;
      if (way === 'easier') path.unshift(next); else path.push(next);
    }
  };
  follow('easier');
  follow('harder');
  return path;
}

/** One neighbour on its own step: the easier one a little lower, the harder one a little higher. */
export function Neighbour({ item, way, how, landed, playing, go }: { item: MovementItem; way: Way; /** What changes, when there is room to say it. */ how?: string;
  /** Rises when this is the movement someone just stepped away from. */ landed: number; playing: boolean; go: Step }) {
  const skin = useSkin();
  const large = useTextScale() > 1.1;
  const art = useRef<View>(null);
  // The person who was big a moment ago shrinks down onto this step.
  const calm = useCalm();
  const drop = useRef(new Animated.Value(landed && !calm ? 1 : 0)).current;
  useLayoutEffect(() => {
    if (!landed || calm) { drop.setValue(0); return; }
    drop.setValue(1);
    const settle = Animated.spring(drop, { toValue: 0, stiffness: 170, damping: 21, mass: 0.9, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [landed, calm, drop]);
  const from = (value: number) => drop.interpolate({ inputRange: [0, 1], outputRange: [0, value] });
  const label = way === 'easier' ? 'Easier' : 'Harder';
  // On its own it has the whole width, still a step to the left or to the right.
  const lean = how ? way === 'easier' ? m.aloneDown : m.aloneUp : way === 'easier' ? m.lower : m.upper;
  const paper = skin.papers[item.family];
  return <View style={[m.neighbour, lean, !!landed && m.above]}>
    <Tap label={`${label}: ${item.name}`} hint={`Goes to the ${way} movement`} onPress={() => go(item, art.current)} testID={way}>
      <View style={[m.step, !!how && m.roomy, large && m.stepTall]}>
        <Strip shadow color={way === 'easier' ? paper.pale : paper.sheet} flip={way === 'harder'} />
        <Animated.View ref={art} collapsable={false} style={[isLow(item) ? m.stepPersonLow : m.stepPerson, { transform: [
          { translateX: from(way === 'easier' ? size.across : -size.across) }, { translateY: from(-size.fall) }, { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }]}>
          <Mover item={item} playing={playing} label="" /></Animated.View>
        <View style={!large && m.stepWords}>
          <View style={m.way}><Icon name={way === 'easier' ? 'down' : 'up'} color={paper.deep} size={16} weight={3} /><Words as="small" bold color={paper.deep}>{label}</Words></View>
          <Words as={how ? 'label' : 'small'} bold>{whole(item.name)}</Words>
          {how && <Words as="small">{how}</Words>}
        </View>
      </View>
    </Tap>
  </View>;
}

/** The whole path as a paper staircase, with what changes written under the steps on either side. */
export function Staircase({ path, here, w, playing, go }: { path: MovementItem[]; here: MovementItem; w: number; playing: boolean; go: Step }) {
  const skin = useSkin();
  const scale = useTextScale();
  // A short path fits the page whole. A longer one goes on to the side.
  const share = (w - size.edge) / path.length, wide = share >= size.stairLeast * scale ? share : size.stair * scale;
  const at = path.indexOf(here);
  const spots = useRef<Record<string, View | null>>({});
  // Open on the step someone is standing on, with the one below it in view.
  const row = useRef<ScrollView>(null);
  const show = () => row.current?.scrollTo({ x: Math.max(0, at - 1) * wide, animated: false });
  return <ScrollView ref={row} onContentSizeChange={show} horizontal showsHorizontalScrollIndicator={false}><View>
    <View style={m.stairs}>{path.map((item, i) => {
    const paper = skin.papers[item.family], now = i === at;
    const step = <>
      <View ref={node => { spots.current[item.id] = node; }} collapsable={false} style={m.stairPerson}><Mover item={item} playing={playing} label="" /></View>
      <View style={[m.stairPaper, { minHeight: size.first + i * size.rise }]}>
        <Strip shadow color={now ? paper.sheet : paper.pale} flip={i % 2 === 1} />
        <Words as="small" bold center color={paper.deep}>{now ? 'You’re here' : i < at ? 'Easier' : 'Harder'}</Words>
        <Words as="label" center>{whole(item.name)}</Words>
      </View>
    </>;
    return <Pinned key={item.id} delay={i * 70} tilt={i % 2 ? 2 : -2} style={{ width: wide }}>
      {now ? <View accessible accessibilityLabel={`You’re here: ${item.name}`}>{step}</View>
        : <Tap label={`${i < at ? 'Easier' : 'Harder'}: ${item.name}`} onPress={() => go(item, spots.current[item.id])} testID={'stair-' + item.id}>{step}</Tap>}
    </Pinned>;
  })}</View>
    <View style={m.says}>{path.map((item, i) => {
      const how = i === at - 1 ? here.easier?.how : i === at + 1 ? here.harder?.how : undefined;
      return <View key={item.id} style={[m.say, { width: wide }]}>{!!how && <Words as="small" center>{how}</Words>}</View>;
    })}</View>
  </View></ScrollView>;
}
