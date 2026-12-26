import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ask } from '../ask/Ask';
import type { MovementItem } from '../contract';
import { articles } from '../data/articles.generated';
import { movementById } from '../data/movements';
import { stillPhase } from '../figure/clips';
import { Mover } from '../figure/Mover';
import { useNav } from '../nav';
import { Button, Round, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Pinned, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { Torn } from '../paper/Torn';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { Heart } from './libraryHeart';
import { isLow, levelName, needIcon, needs, whole } from './libraryLayout';
import { Strip } from './libraryPaper';
import { m, size } from './movement.tokens';
import { arriveAt, leaveFrom, page, type Rect } from './movementArrive';
import { Hero } from './movementHero';
import { CueNote } from './movementNote';
import { useTurn } from './movementTurn';
import { Neighbour, pathOf, Staircase, WhatChanges, type Step } from './movementPath';

const usual = (item: MovementItem) => {
  const { sets, reps, seconds } = item.start, { perSide } = item;
  return `${sets} ${sets === 1 ? 'set' : 'sets'} · ${seconds ? `${seconds} seconds` : perSide ? reps : `${reps} reps`}${perSide ? ' each side' : ''}`;
};
/** A question someone starting out might have, and one about fitting it into a week. */
const reading = ['before-your-first-strength-plan', 'a-movement-week-that-fits'].flatMap(slug => articles.find(a => a.slug === slug) ?? []);

/** Remembered while the app is open: once someone has seen that a figure turns, they know. */
let knowsTurning = false;

export function MovementScreen({ id }: { id: string }) {
  const nav = useNav();
  const item = movementById[id];
  if (item) return <Page item={item} />;
  return <View style={m.lost}>
    <Words as="title" center>We can’t find that movement</Words>
    <Button label="See all movements" onPress={() => nav.go({ screen: 'library' })} />
  </View>;
}

function Page({ item }: { item: MovementItem }) {
  const nav = useNav();
  const skin = useSkin();
  const calm = useCalm();
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, size.top);
  const paper = skin.papers[item.family];
  const [box, setBox] = useState({ ...page });
  const [moving, setMoving] = useState(true);
  const [warm, setWarm] = useState(false);
  const [phase, setPhase] = useState(0.5);
  const root = useRef<View>(null);
  const scroller = useRef<ScrollView>(null);
  const active = nav.route.screen === 'movement' && nav.route.id === item.id;

  const [hint, setHint] = useState(!knowsTurning);
  const learnt = useCallback(() => { knowsTurning = true; setHint(false); }, []);
  const turning = useTurn(0, learnt);
  // Shown for a few seconds on the first movement someone opens, then never again.
  useEffect(() => { if (!hint) return; const wait = setTimeout(learnt, 7000); return () => { knowsTurning = true; clearTimeout(wait); }; }, [hint, learnt]);

  // Someone tapped a piece to get here, from the library or from a step: grow out of that piece.
  const [arrival, setArrival] = useState(() => { const from = arriveAt(item.id); return from ? { ...from, n: 1 } : null; });
  useLayoutEffect(() => {
    const from = active && arriveAt(item.id);
    if (!from) return;
    scroller.current?.scrollTo({ y: 0, animated: false });
    setArrival(now => ({ ...from, n: (now?.n ?? 0) + 1 }));
  }, [active, item.id]);
  const arrive = useMemo(() => arrival && { from: arrival.from, n: arrival.n }, [arrival]);

  const short = box.h < size.short;
  const heroH = Math.round(Math.max(size.least, Math.min(size.most, box.h * (isLow(item) ? size.low : size.stand) - (short ? size.trim : 0))));
  // Once the person has scrolled away, a strip of paper slides down behind the way back and carries the name.
  const scrollY = useRef(new Animated.Value(0)).current;
  const [past, setPast] = useState(false);
  const [barH, setBarH] = useState<number>(size.bar);
  const edge = Math.max(1, heroH - barH - size.tuck);
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: native,
    listener: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => setPast(nativeEvent.contentOffset.y > edge),
  }), [scrollY, edge]);
  const go: Step = useCallback((next, from) => {
    const leave = (rect: Rect) => {
      leaveFrom({ id: next.id, from: rect, left: item.id });
      nav.go({ screen: 'movement', id: next.id });
    };
    const home = { x: next.id === item.harder?.id ? box.w * 0.6 : 0, y: heroH, w: box.w * 0.2, h: size.person };
    if (!from || !root.current) { leave(home); return; }
    root.current.measureInWindow((rx, ry) => from.measureInWindow((x, y, w, h) => leave(w ? { x: x - rx, y: y - ry, w, h } : home)));
  }, [nav, item, box.w, heroH]);

  const easier = item.easier && movementById[item.easier.id], harder = item.harder && movementById[item.harder.id];
  const path = useMemo(() => pathOf(item), [item]);
  const live = active && !calm && nav.overlay === null;
  // Beside the way back when it fits. Larger letters need the room below.
  const large = useTextScale() > 1.1;
  const level = <View style={m.level}><View style={m.levelTag}><Strip color={large ? paper.pale : skin.page} /><Words as="label" color={paper.deep}>{levelName[item.level]}</Words></View><Ask topic="level" /></View>;
  // Three pictures for three steps: ready, at the far end, and on the way back.
  const pictures = [0, stillPhase[item.id] ?? 0.5, 0.75];
  return <View ref={root} collapsable={false} style={[m.fill, { backgroundColor: skin.page }]} onLayout={({ nativeEvent: { layout } }) => { if (layout.width && (layout.width !== box.w || layout.height !== box.h)) { Object.assign(page, { w: layout.width, h: layout.height }); setBox({ ...page }); } }}>
    {box.w > 0 && <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={m.scroll}>
      <Hero item={item} w={box.w} h={heroH} top={top} turning={turning} hint={hint} arrive={arrive} playing={live && moving} setPlaying={setMoving} warm={warm} setWarm={setWarm} phase={phase} setPhase={setPhase} />
      <CueNote item={item} muscles={warm} />
      <View style={m.about}>
        <Words as={short ? 'title' : 'display'}>{item.name}</Words>
        <Words soft>{item.everyday}</Words>
        <View style={m.facts}>
          <View style={m.fact}><Icon name={needIcon(item)} color={skin.action} size={size.small + 2} /><Words as="label">{needs(item)}</Words></View>
          <View style={m.fact}><Words as="label">{usual(item)}</Words><Ask topic="set" /></View>
          {large && level}
        </View>
      </View>
      <View style={m.neighbours}>
        {easier && <Neighbour item={easier} way="easier" how={harder ? undefined : item.easier?.how} landed={arrival?.left === easier.id ? arrival.n : 0} playing={live} go={go} />}
        {harder && <Neighbour item={harder} way="harder" how={easier ? undefined : item.harder?.how} landed={arrival?.left === harder.id ? arrival.n : 0} playing={live} go={go} />}
      </View>

      <View style={m.block}>
        <Words as="title">How to do it</Words>
        {item.steps.map((step, i) => <Pinned key={i} tilt={i % 2 ? 5 : -5}><View style={[m.how, i % 2 === 1 && m.howRight]}>
          <View style={m.howArt}>
            <Cutout shape={familyShape[item.family]} color={paper.pale} turn={i * 25} style={m.fit} />
            <Mover item={item} playing={false} phase={pictures[i % 3]} label="" />
            <View style={[m.howNumber, i % 2 === 1 && m.howNumberRight]}><Cutout flat shape="tab" color={paper.sheet} style={m.fit} /><Words as="label" bold color={paper.deep}>{i + 1}</Words></View>
          </View>
          <Words style={m.fill}>{step}</Words>
        </View></Pinned>)}
      </View>

      {path.length > 1 && <View>
        <View style={m.block}><Words as="title">Step up, step down</Words><Words soft>Either way, any day. Tap a step to go there.</Words></View>
        <Staircase path={path} here={item} playing={live} go={go} />
        <View style={m.block}><WhatChanges item={item} /></View>
      </View>}

      <View style={m.block}>
        <Pinned><View style={m.care}><Strip color={skin.papers.middle.pale} />
          <View style={m.careMark}><Cutout flat shape="leaf" color={skin.papers.middle.sheet} turn={24} style={m.fit} /></View>
          <View style={m.fill}><Words as="label">Go easy on yourself</Words><Words>{item.care}</Words></View></View></Pinned>
      </View>
      <View style={m.block}>
        <Words as="heading">Something to read</Words>
        <View style={m.reads}>{reading.map((a, i) => <Pinned key={a.slug} tilt={i % 2 ? 4 : -4}><Tap role="link" label={`Read: ${a.title}`} onPress={() => nav.go({ screen: 'article', id: a.slug })}>
          <View style={m.read}><Strip shadow flip={i % 2 === 1} color={i % 2 ? skin.papers.hips.pale : skin.papers.back.pale} /><Icon name="learn" color={skin.ink} size={size.icon} />
            <View style={m.fill}><Words as="label">{a.title}</Words><Words as="small" soft>{a.minutes} minute read</Words></View><Icon name="next" color={skin.ink} size={size.small} /></View>
        </Tap></Pinned>)}</View>
        <TextLink label="See all movements" icon="library" onPress={() => nav.go({ screen: 'library' })} />
      </View>
    </Animated.ScrollView>}
    <View pointerEvents={past ? 'auto' : 'box-none'} style={[m.bar, { paddingTop: top }]} onLayout={({ nativeEvent: { layout } }) => setBarH(layout.height)}>
      <Animated.View pointerEvents="none" style={[m.barPaper, { transform: [{ translateY: scrollY.interpolate({ inputRange: [edge - size.slide, edge], outputRange: [-barH - size.slide, 0], extrapolate: 'clamp' }) }] }]}>
        <Torn edge="crest" color={skin.shade} style={m.barShade} />
        <Torn edge="crest" color={skin.page} style={m.barSheet} />
      </Animated.View>
      <Round label="Back" icon="back" color={past ? skin.quiet : skin.page} onPress={nav.back} />
      {past ? <Words as="label" bold center style={m.fill}>{whole(item.name)}</Words> : <>
        <View pointerEvents="box-none" style={m.fill}>{!large && level}</View>
        <Round label="Turn" hint="Shows the movement from another side" icon="turn" size={size.icon} color={skin.page} onPress={() => { learnt(); turning.nudge(); }} />
      </>}
      <Heart item={item} />
    </View>
    <View pointerEvents="box-none" style={[m.foot, { paddingBottom: Math.max(insets.bottom, 14) }]}>
      <Torn edge="crest" color={skin.page} style={m.footPaper} />
      <Button label="Add to a workout" icon="plus" onPress={() => nav.open({ kind: 'add', id: item.id })} testID="add" />
    </View>
  </View>;
}
