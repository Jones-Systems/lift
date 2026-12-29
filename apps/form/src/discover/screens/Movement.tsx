import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';
import Svg, { Defs, LinearGradient, Rect as Fill, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ask } from '../ask/Ask';
import type { MovementItem, Route } from '../contract';
import { articles } from '../data/articles.generated';
import { movementById } from '../data/movements';
import { swapMove } from '../data/swap';
import { stillPhase } from '../figure/clips';
import { makeTurn } from '../figure/figure';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Credit } from '../paper/Credit';
import { Button, Round, TextLink } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { native, Pinned, Tap } from '../paper/motion';
import { familyName } from '../paper/areas';
import { type as faces } from '../theme.tokens';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { Heart } from './libraryHeart';
import { groupNames, groups, isLow, levelName, lines, needs, whole } from './libraryLayout';
import { Backing } from './libraryLight';
import { useOwnRoute } from './libraryRoute';
import { m, size } from './movement.tokens';
import { arriveAt, leaveFrom, page, type Rect } from './movementArrive';
import { Cue, Working } from './movementCue';
import { Hero } from './movementHero';
import { Neighbour, type Step } from './movementNear';
import { useTurn } from './movementTurn';

const usual = (item: MovementItem) => {
  const { sets, reps, seconds } = item.start;
  return `${sets} ${sets === 1 ? 'set' : 'sets'}, ${seconds ? `${seconds} seconds` : item.perSide ? reps : `${reps} reps`}${item.perSide ? ' each side' : ''}`;
};
const aboutHeight = (item: MovementItem, w: number, scale: number, short: boolean) => {
  const wide = w - size.edge * 2, header = 1 + (scale - 1) * 0.6, name = short ? faces.title : faces.display;
  const facts = [needs(item), usual(item), 'Level??'].map(text => Math.max(size.factLeast, text.length * size.letter) * scale);
  let rows = 1, used = 0;
  for (const fact of facts) { if (used && used + size.factGap + fact > wide) { rows++; used = fact; } else used += fact + (used ? size.factGap : 0); }
  return size.aboutPad + (short ? 0 : 10) + name.line * header + lines(item.everyday, wide, scale, size.letter) * faces.body.line * scale + rows * (size.factName + faces.label.line * scale + 6);
};
/** A question someone starting out might have, and one about fitting it into a week. */
const reading = ['before-your-first-strength-plan', 'a-movement-week-that-fits'].flatMap(slug => articles.find(a => a.slug === slug) ?? []);

export function MovementScreen({ id }: { id: string }) {
  const nav = useNav();
  const item = movementById[id];
  const { swap } = useOwnRoute(route => route.screen === 'movement' && route.id === id);
  if (item) return <Page item={item} swap={swap} />;
  return <View style={m.lost}>
    <Words as="title" center>We can’t find that movement</Words>
    <Button label="See all movements" onPress={() => nav.go({ screen: 'library' })} />
  </View>;
}

function Page({ item, swap }: { item: MovementItem; /** The place in a workout this is being chosen for. */ swap: Route['swap'] }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, size.top);
  const panel = { backgroundColor: skin.papers[item.family].sheet };
  const [box, setBox] = useState({ ...page });
  const [moving, setMoving] = useState(true);
  const [warm, setWarm] = useState(false);
  const [phase, setPhase] = useState(0.5);
  const root = useRef<View>(null);
  const scroller = useRef<ScrollView>(null);
  const active = nav.route.screen === 'movement' && nav.route.id === item.id;
  const turning = useTurn(0);

  // Someone tapped a picture to get here, in the library or on another movement: come out of that picture.
  const [arrival, setArrival] = useState(() => { const from = arriveAt(item.id); return from ? { ...from, n: 1 } : null; });
  useLayoutEffect(() => {
    const from = active && arriveAt(item.id);
    if (!from) return;
    scroller.current?.scrollTo({ y: 0, animated: false });
    setArrival(now => ({ ...from, n: (now?.n ?? 0) + 1 }));
  }, [active, item.id]);
  const arrive = useMemo(() => arrival && { from: arrival.from, n: arrival.n }, [arrival]);

  // The person gets whatever the words and the button leave of the first screen.
  const short = box.h < size.short, low = isLow(item);
  const down = top + (low ? size.downLow : size.down);
  // Planned from the length of the words, so the first frame is already right, and corrected if that was off.
  const planned = useMemo(() => aboutHeight(item, box.w, scale, short), [item, box.w, scale, short]);
  const [about, setAbout] = useState(0);
  const words = (about || planned) + (short ? size.cueShort : size.cue + size.tools) + 2 * faces.heading.line * scale;
  const heroH = Math.round(Math.max(size.least, Math.min(size.most, box.h - down - words - size.foot, low ? box.h * size.low : size.most)));
  // As soon as the page moves, the ground closes behind Back and the heart, so nothing slides underneath them. The name
  // joins them there once it has scrolled away itself.
  const scrollY = useRef(new Animated.Value(0)).current;
  const [past, setPast] = useState(false);
  const [told, setTold] = useState(false);
  const edge = down + heroH + (short ? 0 : size.tools) - size.bar + size.gone;
  // The light behind the person goes out as they leave, so it is never cut off in a line.
  const glow = useMemo(() => scrollY.interpolate({ inputRange: [0, size.dim], outputRange: [1, 0], extrapolate: 'clamp' }), [scrollY]);
  const [covered, setCovered] = useState(false);
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: native,
    listener: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => { const { y } = nativeEvent.contentOffset; setPast(y > edge); setCovered(y > size.slide); },
  }), [scrollY, edge]);
  const go: Step = useCallback((next, from) => {
    const leave = (rect: Rect) => { leaveFrom({ id: next.id, from: rect, left: item.id }); nav.go({ screen: 'movement', id: next.id, swap }); };
    const middle = { x: box.w * 0.25, y: box.h * 0.4, w: box.w * 0.5, h: size.pair };
    if (!from || !root.current) { leave(middle); return; }
    root.current.measureInWindow((rx, ry) => from.measureInWindow((x, y, w, h) => leave(w ? { x: x - rx, y: y - ry, w, h } : middle)));
  }, [nav, item, box.w, box.h, swap]);

  // What lies below the first screen waits until the person has arrived, so nothing holds up their way in.
  const [rest, setRest] = useState(calm || !arrival);
  useEffect(() => { if (rest) return; const wait = setTimeout(() => setRest(true), size.settle); return () => clearTimeout(wait); }, [rest]);

  const easier = item.easier && movementById[item.easier.id], harder = item.harder && movementById[item.harder.id];
  // With large text each of the two gets the whole width, so its sentence stays easy to read.
  const large = scale > 1.1, stacked = !!easier && !!harder && large;
  const live = active && !calm && nav.overlay === null;
  // Choosing something for a place in a workout: the one big action puts it there.
  const plan = swap && host.workouts.find(w => w.id === swap.workoutId), old = plan?.moves.find(move => move.key === swap?.key);
  const swapIn = () => {
    if (!swap || !old) return;
    if (old.id !== item.id) {
      const undo = swapMove(host, swap.workoutId, swap.key, item.id);
      nav.say(`Swapped in ${item.name.toLowerCase()}`, undo);
    }
    // In the middle of that workout, go straight back to it.
    nav.go(host.live?.workoutId === swap.workoutId ? { screen: 'session', id: swap.workoutId } : { screen: 'workout' });
  };
  // Three pictures for three steps: ready, at the far end, and on the way back.
  const pictures = [0, stillPhase[item.id] ?? 0.5, 0.75];
  // Seen from the side the hardest working muscle is on.
  const best = useMemo(() => makeTurn(groups[groupNames.find(name => (groups[name].muscles as readonly string[]).includes(item.main[0])) ?? 'Legs'].face), [item]);
  return <View ref={root} collapsable={false} style={m.fill} onLayout={({ nativeEvent: { layout } }) => { if (layout.width && (layout.width !== box.w || layout.height !== box.h)) { Object.assign(page, { w: layout.width, h: layout.height }); setBox({ ...page }); } }}>
    {box.w > 0 && <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={m.scroll}>
      <Hero item={item} w={box.w} h={heroH} down={down} rail={short} crowded={box.w / scale < 350} turning={turning} arrive={arrive} glow={glow} playing={live && moving} setPlaying={setMoving} warm={warm} setWarm={setWarm} phase={phase} setPhase={setPhase} />
      <View style={[m.about, short && m.aboutShort]} onLayout={({ nativeEvent: { layout } }) => { const off = layout.height - (about || planned); if (off > 4 || off < -16) setAbout(layout.height); }}>
        <Words as={short ? 'title' : 'display'}>{item.name}</Words>
        <Words soft>{item.everyday}</Words>
        <View style={m.facts}>
          <Fact name="You need" value={needs(item)} />
          <Fact name="Usually" value={usual(item)}><Ask topic="set" /></Fact>
          <Fact name="Level" value={levelName[item.level]}><Ask topic="level" /></Fact>
        </View>
      </View>
      <Cue item={item} muscles={warm} short={short} />

      {rest && <>
      <View style={m.block}>
        <Words as="title">How to do it</Words>
        {item.steps.map((step, i) => <Pinned key={i}><View style={m.how}>
          <View style={[m.howArt, panel, low && m.howArtLow, scale > 1.2 && m.howArtLarge]}><Mover item={item} playing={false} phase={pictures[i % 3]} label="" /></View>
          <View style={m.howWords}><Words as="small" bold color={skin.sun}>{['First', 'Then', 'To finish'][i] ?? `Step ${i + 1}`}</Words><Words>{step}</Words></View>
        </View></Pinned>)}
      </View>

      <View style={m.block}>
        <Words as="title">What it works</Words>
        <View style={[m.muscles, large && m.musclesLarge]}>
          <View style={[m.muscleArt, large && m.muscleArtLarge, panel, low && { height: size.stepWide + size.tools }]}><Mover item={item} playing={false} turn={low ? undefined : best} warm={1} label={`${item.name}, with the working muscles marked`} /></View>
          <View style={[m.muscleWords, large && m.muscleWordsLarge]}><Working item={item} />
            <TextLink label={`More for ${familyName[item.family].toLowerCase()}`} onPress={() => nav.go({ screen: 'library', family: item.family })} /></View>
        </View>
      </View>

      <View style={m.block}>
        <Words as="title">{!easier === !harder ? 'Easier and harder' : easier ? 'An easier version' : 'A harder version'}</Words>
        {easier || harder ? <View style={stacked ? m.pairLarge : m.pair}>
          {easier && <Neighbour item={easier} way="easier" how={item.easier?.how} row={!harder || stacked} fill={!stacked} named={!harder} playing={live} go={go} />}
          {harder && <Neighbour item={harder} way="harder" how={item.harder?.how} row={!easier || stacked} fill={!stacked} named={!easier} playing={live} go={go} />}
        </View> : <Words>{item.gear.includes('dumbbells') ? 'Lighter dumbbells make this one easier. Lowering them more slowly makes it harder.' : 'Fewer repeats make this one easier. Going more slowly makes it harder.'}</Words>}
      </View>

      <View style={[m.block, m.tight]}><Words as="heading">Look after yourself</Words><Words>{item.care}</Words></View>
      <View style={m.block}>
        <Words as="heading">Worth reading</Words>
        <View style={m.reads}>{reading.map(a => <Tap key={a.slug} role="link" label={`Read: ${a.title}`} onPress={() => nav.go({ screen: 'article', id: a.slug })}>
          <View style={m.read}><Icon name="learn" color={skin.sun} size={size.icon} />
            <View style={m.fill}><Words as="label">{a.title}</Words><Words as="small" soft>{a.minutes} minute read</Words></View><Icon name="next" color={skin.soft} size={size.small} /></View>
        </Tap>)}</View>
        <TextLink label="See all movements" icon="library" onPress={() => nav.go({ screen: 'library', swap })} />
        <Credit />
      </View>
      </>}
    </Animated.ScrollView>}
    <View pointerEvents={covered ? 'auto' : 'box-none'} style={[m.bar, { paddingTop: top }]}>
      <Animated.View pointerEvents="none" style={[m.cover, { opacity: scrollY.interpolate({ inputRange: [0, size.slide], outputRange: [0, 1], extrapolate: 'clamp' }) }]}><Backing h={box.h} /></Animated.View>
      <Round label="Back" icon="back" onPress={nav.back} />
      <View pointerEvents="none" style={m.barName}>{past && !told && <Pinned from={12}><Words as="label" bold center lines={2}>{whole(item.name)}</Words></Pinned>}</View>
      <View style={m.heart}><Heart item={item} style={m.heartHang} words={m.beside} told={setTold} /></View>
    </View>
    <View pointerEvents="box-none" style={[m.foot, short && m.footShort, { paddingBottom: Math.max(insets.bottom, 14) }]}>
      <Fade />
      {old ? <>
        {!short && old.id !== item.id && <Words as="small" soft center>In place of {movementById[old.id]?.name}, {plan?.day.replace(/^To/, 'to')}</Words>}
        <Button label={old.id === item.id ? 'Keep this one' : 'Swap it in'} icon={old.id === item.id ? 'check' : 'turn'} onPress={swapIn} testID="swap-in" />
      </> : <Button label="Add to a workout" icon="plus" onPress={() => nav.open({ kind: 'add', id: item.id })} testID="add" />}
    </View>
  </View>;
}

/** What it is called above, what it is below. A question mark sits with the name it explains. */
function Fact({ name, value, children }: { name: string; value: string; children?: React.ReactNode }) {
  return <View style={m.fact}><View style={m.factName}><Words as="small" soft>{name}</Words>{children}</View><Words as="label">{value}</Words></View>;
}

/** The page dims into the ground behind the button, so words never end in a hard line. */
function Fade() {
  const { page: ground, name } = useSkin();
  return <View pointerEvents="none" style={m.cover}><Svg width="100%" height="100%" preserveAspectRatio="none">
    <Defs><LinearGradient id={'foot-' + name} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={ground} stopOpacity={0} /><Stop offset="0.3" stopColor={ground} stopOpacity={0.96} /><Stop offset="1" stopColor={ground} /></LinearGradient></Defs>
    <Fill width="100%" height="100%" fill={`url(#foot-${name})`} />
  </Svg></View>;
}
