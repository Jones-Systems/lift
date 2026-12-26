import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Family, MovementItem } from '../contract';
import { movementById, movements, searchMovements } from '../data/movements';
import { Mover } from '../figure/Mover';
import { useHost, useNav } from '../nav';
import { Button, TextLink } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Pinned, Tap } from '../paper/motion';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { l, size } from './library.tokens';
import { FilterPanel, type Filters } from './libraryFilter';
import { Ideas, Pieces, SearchField, Tool } from './libraryHeader';
import { arrange, gearName, levelName, mix, picks, worksGroup, type Group, type Pick, type Placed } from './libraryLayout';
import { PointToMuscle } from './libraryMuscles';
import { Flood, Strip } from './libraryPaper';
import { Tile } from './libraryTile';
import { leaveFrom, page } from './movementArrive';

const areaWords: Record<Family, string> = { legs: 'legs', hips: 'hips', chest: 'chest', back: 'back', arms: 'shoulders and arms', middle: 'middle' };

/** Look through people moving. Everything that narrows the list stays where it was while a movement is open on top. */
export function Library({ favourites, family }: { favourites?: boolean; family?: Family }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const inset = Math.max(useSafeAreaInsets().top, size.top);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pick, setPick] = useState<Pick>(favourites ? 'favourites' : family ?? 'all');
  const [from, setFrom] = useState(1);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [filters, setFilters] = useState<Filters>({ gear: [], level: null });
  const [muscle, setMuscle] = useState<Group | null>(null);
  const [panel, setPanel] = useState<'filter' | 'muscles' | null>(null);
  const [still, setStill] = useState(false);
  useEffect(() => { if (family) setPick(family); }, [family]);

  // ---- what to show
  const saved = useMemo(() => host.favourites.map(id => movementById[id]).filter((item): item is MovementItem => !!item), [host.favourites]);
  const find = useCallback((area: Pick) => {
    const pool = area === 'favourites' ? saved : muscle ? movements.filter(item => worksGroup(item, muscle)) : movements;
    return searchMovements(pool, { query, gear: filters.gear, level: filters.level, family: area === 'all' || area === 'favourites' ? null : area });
  }, [saved, muscle, query, filters]);
  const counts = useMemo(() => Object.fromEntries(picks.map(area => [area, find(area).length])) as Record<Pick, number>, [find]);
  const words = query.trim();
  const found = useMemo(() => {
    const items = find(pick);
    return pick === 'all' && !words && !muscle && !filters.gear.length ? mix(items) : items;
  }, [find, pick, words, muscle, filters.gear]);
  const [taller, setTaller] = useState<Record<string, number>>({});
  useEffect(() => setTaller({}), [scale, skin, box.w]);
  const { placed, height } = useMemo(() => arrange(found, box.w, scale, taller), [found, box.w, scale, taller]);

  // ---- the page: only pieces near the screen exist
  const scroller = useRef<ScrollView>(null);
  const field = useRef<TextInput>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const offset = useRef(0);
  const [listTop, setListTop] = useState(0);
  const [near, setNear] = useState(0);
  const [heights, setHeights] = useState({ row: 0, header: 0 });
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: native,
    listener: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = nativeEvent.contentOffset.y; setNear(Math.floor(offset.current / size.step)); },
  }), [scrollY]);
  const seen = near * size.step - listTop;
  const shown = placed.filter(p => p.y + p.h > seen - size.ahead && p.y < seen + box.h + size.ahead);
  const ready = box.w > 0 && heights.header > 0 && heights.row > 0;
  const met = useRef(new Set<string>()).current;
  useEffect(() => { if (ready) shown.forEach(p => met.add(p.item.id)); });
  // The pieces to pick from tuck away while reading down the page and return on the way up. The search field stays.
  const tuck = Math.max(1, heights.header - heights.row - size.wave);
  const tucked = useMemo(() => Animated.diffClamp(scrollY.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' }), 0, tuck), [scrollY, tuck]);
  const goTop = useCallback(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, []);

  // ---- what people do
  const choose = (next: Pick) => {
    setFrom(picks.indexOf(next) >= picks.indexOf(pick) ? 1 : -1);
    setPick(next); setMuscle(null); goTop();
  };
  const type = (text: string) => { setQuery(text); if (text) { if (pick !== 'favourites') setPick('all'); setMuscle(null); } goTop(); };
  const leaveSearch = () => { setQuery(''); setSearching(false); field.current?.blur(); goTop(); };
  const clearAll = () => { setQuery(''); setSearching(false); setFilters({ gear: [], level: null }); setMuscle(null); setPick('all'); goTop(); };
  const open = useCallback((p: Placed) => {
    leaveFrom({ id: p.item.id, from: { x: p.x, y: p.y + listTop - offset.current, w: p.w, h: p.figure } });
    nav.go({ screen: 'movement', id: p.item.id });
  }, [nav, listTop]);
  const heart = useCallback((p: Placed, on: boolean) => {
    if (!on && pick === 'favourites') nav.say(`${p.item.name} is out of your favourites`, () => host.favourite(p.item.id));
  }, [nav, host, pick]);
  const measured = useCallback((id: string, h: number) => {
    const spot = placed.find(p => p.item.id === id);
    if (h > 0 && spot && Math.abs(spot.h - spot.figure - h) > 5) setTaller(now => ({ ...now, [id]: h }));
  }, [placed]);
  const point = () => { setSearching(false); field.current?.blur(); setPanel('muscles'); };

  const active = nav.route.screen === 'library' || nav.route.screen === 'favourites';
  const playing = active && !calm && !still && panel !== 'muscles' && nav.overlay === null;
  const area = pick === 'all' || pick === 'favourites' ? null : pick;
  const flood = area ? skin.papers[area].sheet : pick === 'favourites' ? skin.papers.hips.pale : skin.page;
  const paper = pick === 'all' ? skin.quiet : skin.page;
  const n = found.length;
  const title = !n ? words ? `Nothing for “${words}”` : pick === 'favourites' && !saved.length ? 'Your favourites' : 'Nothing here' : words ? `${n} for “${words}”` : muscle ? `${n} for your ${muscle.toLowerCase()}`
    : pick === 'favourites' ? n === 1 ? 'Your one favourite' : `Your ${n} favourites` : area ? `${n} for your ${areaWords[area]}` : `${n} movements`;
  const on = filters.gear.length + (filters.level ? 1 : 0);
  const extras = [...filters.gear.map(g => ({ key: g as string, label: g === 'none' ? 'No equipment' : gearName[g], off: () => setFilters(f => ({ ...f, gear: f.gear.filter(x => x !== g) })) })),
    ...(filters.level ? [{ key: 'level', label: levelName[filters.level] as string, off: () => setFilters(f => ({ ...f, level: null })) }] : []),
    ...(muscle ? [{ key: 'muscle', label: muscle as string, off: () => setMuscle(null) }] : [])];

  return <View style={[l.fill, { backgroundColor: skin.page }]} onLayout={({ nativeEvent: { layout } }) => { if (layout.width) { setBox({ w: layout.width, h: layout.height }); Object.assign(page, { w: layout.width, h: layout.height }); } }}>
    <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: heights.header, paddingBottom: size.end }}>
      <View style={l.heading}>
        <Words as="title" live style={l.headingWords}>{title}</Words>
        {n > 0 && !calm && <Tap label={still ? 'Play all' : 'Pause all'} hint={still ? 'Everyone starts moving again' : 'Everyone holds still'} onPress={() => setStill(s => !s)} testID="pause-all">
          <View style={l.scrap}><Strip color={skin.quiet} flip /><Icon name={still ? 'play' : 'pause'} color={skin.ink} size={17} /><Words as="label">{still ? 'Play all' : 'Pause all'}</Words></View>
        </Tap>}
      </View>
      {extras.length > 0 && <View style={l.on}>{extras.map((x, i) => <Tap key={x.key} label={`Remove ${x.label}`} onPress={x.off}>
        <View style={l.scrap}><Strip color={skin.sunPale} flip={i % 2 === 1} /><Words as="label">{x.label}</Words><Icon name="close" color={skin.soft} size={17} /></View></Tap>)}</View>}
      <View style={{ height: n ? height : 0 }} onLayout={({ nativeEvent: { layout } }) => setListTop(layout.y)}>
        {ready && shown.map(p => <Tile key={p.item.id} spot={p} order={placed.indexOf(p)} playing={playing} fresh={!met.has(p.item.id)} open={open} heart={heart} measured={measured} />)}
      </View>
      {n > 0 && n < 4 && !favourites && <View style={l.onward}><TextLink label={`See all ${movements.length}`} icon="library" onPress={clearAll} /></View>}
      {n === 0 && <Nothing query={words} favourites={pick === 'favourites' && !saved.length} narrowed={on > 0} clear={clearAll} point={point} />}
    </Animated.ScrollView>

    <View style={l.header} pointerEvents="box-none">
      <Animated.View style={{ transform: [{ translateY: Animated.multiply(tucked, -1) }] }}
        onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setHeights(now => ({ ...now, header: layout.height })); }}>
        <View pointerEvents="none" style={l.cover}><Flood color={flood} w={box.w} h={heights.header} from={from} /></View>
        <Animated.View style={{ paddingTop: heights.row, paddingBottom: size.wave, opacity: tucked.interpolate({ inputRange: [0, tuck * 0.7], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
          {searching && !words ? <Ideas choose={text => { type(text); field.current?.blur(); }} point={point} /> : <Pieces chosen={muscle || (words && pick === 'all') ? null : pick} counts={counts} pick={choose} />}
        </Animated.View>
      </Animated.View>
      <View style={[l.row, l.rowTop, { paddingTop: inset }]} onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setHeights(now => ({ ...now, row: layout.height })); }}>
        {nav.depth > 1 && !searching && <Tool label="Back" icon="back" color={paper} onPress={nav.back} testID="library-back" />}
        <SearchField field={field} paper={paper} prompt={scale > 1.1 || (nav.depth > 1 && !searching) ? 'Search' : 'Search movements'} value={query} busy={searching || !!query} onChangeText={type} onFocus={() => setSearching(true)} onClear={leaveSearch} />
        <Tool label="Point to a muscle" icon="body" color={paper} on={panel === 'muscles'} onPress={point} testID="point" />
        <Tool label={on ? `Filters, ${on} on` : 'Filters'} icon="sliders" color={paper} on={panel === 'filter'} count={on} testID="filter"
          onPress={() => { field.current?.blur(); setPanel(p => p === 'filter' ? null : 'filter'); }} />
      </View>
    </View>
    {panel === 'filter' && <FilterPanel top={heights.row + 4} room={box.h - heights.row - size.bar} filters={filters} count={found.length} change={next => { setFilters(next); goTop(); }} done={() => setPanel(null)} />}
    {panel === 'muscles' && <PointToMuscle start={muscle} close={() => setPanel(null)} see={group => { setQuery(''); setPick('all'); setMuscle(group); goTop(); }} />}
  </View>;
}

/** Nobody here. Say so kindly and point somewhere. */
function Nothing({ query, favourites, narrowed, clear, point }: { query: string; favourites: boolean; narrowed: boolean; clear(): void; point(): void }) {
  const skin = useSkin();
  return <View style={l.empty}>
    <Pinned tilt={8}><View style={l.emptyStage}>
      <Cutout shape="leaf" color={skin.papers.middle.sheet} turn={70} style={l.emptyShape} />
      <Mover item={movementById['side-leg-lift']} playing={false} phase={0.5} label="" />
    </View></Pinned>
    {favourites && <Words as="heading" center>Keep the ones you like</Words>}
    <Words soft center>{favourites ? 'Tap a heart on any movement and it will wait for you here.'
      : query ? 'Try a shorter word, or something from your day, like “stairs” or “groceries”.' : narrowed ? 'Take one filter off and more people will turn up.' : 'Have a look through all of them instead.'}</Words>
    <View style={l.emptyWays}>
      <Button label="See everything" onPress={clear} testID="empty-clear" />
      <Button label="Point to a muscle" quiet icon="body" onPress={point} />
    </View>
  </View>;
}
