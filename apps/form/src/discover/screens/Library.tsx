import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Family, MovementItem, Route } from '../contract';
import { care, mentionsPain } from '../data/care';
import { movementById, movements, searchMovements } from '../data/movements';
import { useHost, useNav } from '../nav';
import { Credit } from '../paper/Credit';
import { Button, TextLink } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { native, Tap } from '../paper/motion';
import { familyName } from '../paper/areas';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { l, size } from './library.tokens';
import { FilterSheet } from './libraryFilter';
import { Areas, Ideas, SearchField, Tool } from './libraryHeader';
import { areas, arrange, gearName, levelName, mix, muscleChip, noFilters, onSun, usesOnly, worksGroup, type Area, type Filters, type Placed } from './libraryLayout';
import { Backing } from './libraryLight';
import { PointToMuscle } from './libraryMuscles';
import { useOwnRoute } from './libraryRoute';
import { Tile } from './libraryTile';
import { leaveFrom, page } from './movementArrive';

const nobody: Record<string, number> = {};
/** What someone hears about an ordinary ache. Anything else from the same place is about stopping now. */
const ache = care('sore');
/** Words about how a place feels, not about which movement. */
const easing = /\b(stiff\w*|tight\w*|stretch\w*|loosen\w*)\b/gi;
type Asked = { area: Area; query: string; filters: Filters };

/** Look through people moving. Everything that narrows the list stays where it was while a movement is open on top. */
export function Library({ favourites, family }: { favourites?: boolean; family?: Family }) {
  const here: Route['screen'] = favourites ? 'favourites' : 'library';
  // Someone can be sent here with a level, or to choose something for one place in a workout.
  const sent = useOwnRoute(route => route.screen === here);
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  const inset = Math.max(useSafeAreaInsets().top, size.top);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const { swap } = sent;
  const oldId = swap && host.workouts.find(w => w.id === swap.workoutId)?.moves.find(move => move.key === swap.key)?.id;
  const old = oldId ? movementById[oldId] : undefined;
  // A swap starts among movements for the same part of the body.
  const [area, setArea] = useState<Area>(family ?? old?.family ?? 'all');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [filters, setFilters] = useState<Filters>({ ...noFilters, level: sent.level ?? null, saved: !!favourites });
  const [panel, setPanel] = useState<'filter' | 'muscles' | null>(null);
  const [still, setStill] = useState(false);
  useEffect(() => { if (family) setArea(family); }, [family]);
  // Sent here again while the page was already open, for example from the note about levels. Coming back
  // from a movement is not being sent, so a level someone took off stays off.
  const active = nav.route.screen === here, { level: asked } = sent;
  const before = useRef({ asked, active });
  useEffect(() => {
    if (asked === before.current.asked && !before.current.active) return;
    if (asked) setFilters(now => ({ ...now, level: asked }));
    setPanel(null);
  }, [sent]);
  useEffect(() => { before.current = { asked, active }; });

  // ---- what to show
  const saved = useMemo(() => host.favourites.map(id => movementById[id]).filter((item): item is MovementItem => !!item), [host.favourites]);
  const find = useCallback(({ area: within, query: text, filters: f }: Asked) => {
    // Someone in pain is never answered with an exercise.
    if (mentionsPain(text)) return [];
    const pool = (f.saved ? saved : movements).filter(item => item !== old && usesOnly(item, f.gear) && (!f.muscles.length || f.muscles.some(group => worksGroup(item, group))));
    // "Stiff hips" is about the hips, gentlest first. "Stretch" on its own shows what is gentle.
    const rest = text.replace(easing, ' ').trim(), eased = rest !== text.trim();
    const hits = searchMovements(pool, { query: rest, level: f.level ?? (eased && !rest ? 1 : null) ?? undefined });
    // Search the whole body, then keep one area, so the areas always add up to All.
    return (eased ? [...hits].sort((a, b) => a.level - b.level) : hits).filter(item => within === 'all' || item.family === within);
  }, [saved, old]);
  const words = query.trim();
  const hurts = mentionsPain(words), urgent = hurts && care(words) !== ache;
  const plain = !words && !filters.gear.length && !filters.level && !filters.muscles.length && !filters.saved;
  const counts = useMemo(() => Object.fromEntries(areas.map(a => [a, find({ area: a, query, filters }).length])) as Record<Area, number>, [find, query, filters]);
  const found = useMemo(() => { const items = find({ area, query, filters }); return area === 'all' && plain ? mix(items) : items; }, [find, area, query, filters, plain]);
  const n = found.length;
  // Everything narrowing the list, each with its own way off.
  const extras = useMemo(() => [
    ...(filters.saved ? [{ key: 'saved', label: 'Favourites', without: { area, query, filters: { ...filters, saved: false } } }] : []),
    ...filters.gear.map(g => ({ key: g as string, label: gearName[g], without: { area, query, filters: { ...filters, gear: filters.gear.filter(x => x !== g) } } })),
    ...(filters.level ? [{ key: 'level', label: levelName[filters.level] as string, without: { area, query, filters: { ...filters, level: null } } }] : []),
    ...filters.muscles.map(m => ({ key: m as string, label: muscleChip[m], without: { area, query, filters: { ...filters, muscles: filters.muscles.filter(x => x !== m) } } })),
  ], [area, query, filters]);
  // With nothing to show, look again with one thing taken off, and offer what is close.
  const relaxed = useMemo(() => n ? [] : [...extras, ...(area === 'all' ? [] : [{ key: 'area', label: familyName[area], without: { area: 'all' as Area, query, filters } }])]
    .map(way => ({ ...way, items: find(way.without) })).filter(way => way.items.length > 0), [n, extras, area, query, filters, find]);
  const near = useMemo(() => {
    if (n || hurts) return [];
    const seen = new Set<string>();
    const close = filters.saved && !saved.length ? [] : [...relaxed.flatMap(way => way.items), ...(words ? find({ area: 'all', query, filters: noFilters }) : [])];
    return (close.length ? close : mix(movements.filter(item => item.level === 1 && item !== old))).filter(item => !seen.has(item.id) && !!seen.add(item.id)).slice(0, 6);
  }, [n, relaxed, filters.saved, saved.length, words, hurts, query, find, old]);
  const [taller, setTaller] = useState<Record<string, number>>(nobody);
  useEffect(() => setTaller(nobody), [scale, skin, box.w]);
  const tall = Math.round(Math.max(size.rowLeast, Math.min(size.rowMost, box.h * size.row)));
  const { placed, height } = useMemo(() => arrange(n ? found : near, box.w, scale, tall, taller), [n, found, near, box.w, scale, tall, taller]);

  // ---- the page: only people near the screen exist
  const scroller = useRef<ScrollView>(null);
  const field = useRef<TextInput>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const offset = useRef(0);
  const [listTop, setListTop] = useState(0);
  const [close, setClose] = useState(0);
  const [heights, setHeights] = useState({ row: 0, header: 0 });
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: native,
    listener: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => { offset.current = nativeEvent.contentOffset.y; setClose(Math.floor(offset.current / size.step)); },
  }), [scrollY]);
  const at = close * size.step - listTop;
  const shown = placed.filter(p => p.y + p.h > at - size.ahead && p.y < at + box.h + size.ahead);
  const ready = box.w > 0 && heights.header > 0 && heights.row > 0;
  const met = useRef(new Set<string>()).current;
  useEffect(() => { if (ready) shown.forEach(p => met.add(p.item.id)); });
  // The areas slip away while reading down the page and return on the way up. The search field stays.
  const tuck = Math.max(1, heights.header - heights.row);
  const tucked = useMemo(() => Animated.diffClamp(scrollY.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' }), 0, tuck), [scrollY, tuck]);
  const goTop = useCallback(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, []);

  // ---- what people do
  const choose = (next: Area) => { setArea(next); goTop(); };
  // A new search looks at the whole body. What someone has and how hard stay on, in sight, each with its own way off.
  const type = (text: string) => { setQuery(text); if (text && !query) { setArea('all'); setFilters(f => f.muscles.length ? { ...f, muscles: [] } : f); } goTop(); };
  const leaveSearch = () => { setQuery(''); setSearching(false); field.current?.blur(); goTop(); };
  const clearAll = () => { setQuery(''); setSearching(false); setFilters(noFilters); setArea('all'); goTop(); };
  const ask = (next: Asked) => { setArea(next.area); setQuery(next.query); setFilters(next.filters); goTop(); };
  const open = useCallback((p: Placed) => {
    leaveFrom({ id: p.item.id, from: { x: p.x, y: p.y + listTop - offset.current, w: p.w, h: p.figure } });
    nav.go({ screen: 'movement', id: p.item.id, swap });
  }, [nav, listTop, swap]);
  const measured = useCallback((id: string, h: number) => {
    const spot = placed.find(p => p.item.id === id);
    if (h > 0 && spot && Math.abs(spot.h - spot.figure - h) > 5) setTaller(now => ({ ...now, [id]: h }));
  }, [placed]);

  // The phone's own back button closes a panel before it leaves the page.
  useEffect(() => {
    if (!active || !panel) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { setPanel(null); return true; });
    return () => listener.remove();
  }, [active, panel]);
  const playing = active && !calm && !still && panel !== 'muscles' && nav.overlay === null;
  const none = filters.saved && !saved.length;
  const title = urgent ? 'If you feel unwell' : hurts ? 'If something hurts' : none ? 'No favourites yet' : words && n && !words.replace(easing, ' ').trim() ? `${n} gentle movements` : words ? n ? `${n} for “${words}”` : `Nothing for “${words}”`
    : !n ? 'Nothing matches' : filters.saved && extras.length === 1 && area === 'all' ? n === 1 ? '1 favourite' : `${n} favourites` : n === 1 ? '1 movement' : `${n} movements`;
  // Larger letters on a narrow phone: the title needs the whole line.
  const crowded = box.w / scale < size.crowded;
  const on = extras.length;
  // The lit heart above already says favourites and turns them off.
  const tags = extras.filter(way => way.key !== 'saved');

  return <View style={l.fill} onLayout={({ nativeEvent: { layout } }) => { if (layout.width) { setBox({ w: layout.width, h: layout.height }); Object.assign(page, { w: layout.width, h: layout.height }); } }}>
    <Animated.ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: heights.header, paddingBottom: size.end }}>
      <View style={l.heading}>
        <View style={l.headingWords}><Words as={old ? 'title' : 'heading'} live={!old}>{old ? `Swap ${old.name}` : title}</Words>{old && <Words soft live>{title}</Words>}</View>
        {!hurts && <Tap label={`Favourites, ${saved.length}`} hint={filters.saved ? 'Shows every movement again' : 'Shows only the ones you kept'} state={{ selected: filters.saved }} testID="pick-favourites"
          onPress={() => { setFilters(f => ({ ...f, saved: !f.saved })); goTop(); }}>
          <View style={[l.toggle, { backgroundColor: filters.saved ? skin.sun : skin.quiet }]}>
            <Icon name="heart" fill={filters.saved} color={filters.saved ? onSun(skin) : skin.ink} size={size.small + 2} /><Words as="label" color={filters.saved ? onSun(skin) : skin.ink}>{saved.length}</Words></View>
        </Tap>}
        {n > 0 && !calm && <Tap label={still ? 'Play all' : 'Pause all'} hint={still ? 'Everyone starts moving again' : 'Everyone holds still'} onPress={() => setStill(s => !s)} testID="pause-all">
          <View style={[l.toggle, { backgroundColor: skin.quiet }]}><Icon name={still ? 'play' : 'pause'} color={skin.ink} size={size.small} />{!crowded && <Words as="label">{still ? 'Play all' : 'Pause all'}</Words>}</View>
        </Tap>}
      </View>
      {(hurts ? old : (tags.length > 0 || old) && !none) && <View style={l.on}>
        {old && <Tap label={`Keep ${old.name}`} hint="Leaves your workout as it was" onPress={nav.back} testID="swap-keep">
          <View style={[l.chip, { backgroundColor: skin.action }]}><Icon name="back" color={skin.onAction} size={size.small} /><Words as="label" color={skin.onAction}>Keep {old.name}</Words></View></Tap>}
        {!hurts && tags.map(way => <Tap key={way.key} label={`Remove ${way.label}`} onPress={() => ask(way.without)}>
          <View style={[l.chip, { backgroundColor: skin.sunPale }]}><Words as="label">{way.label}</Words><Icon name="close" color={skin.ink} size={size.small} /></View></Tap>)}
        {!hurts && tags.length > 1 && <TextLink label="Clear all" onPress={() => { setFilters(noFilters); goTop(); }} />}
      </View>}
      {hurts && <View style={l.none}>
        <Words live>{care(words)}</Words>
        <View style={l.ways}>
          <Button label="Ask the coach" icon="coach" onPress={() => nav.open({ kind: 'coach', about: words })} testID="hurts-coach" />
          {!urgent && <TextLink label="Returning after an injury" icon="learn" onPress={() => nav.go({ screen: 'learn', id: 'quick', note: 'Returning after an injury' })} />}
        </View>
      </View>}
      {!n && !hurts && <View style={l.none}>
        <Words soft>{none ? 'Tap the heart on any movement to keep it here.' : relaxed.length ? 'One change brings some back.' : words ? 'Try a shorter word, a muscle, or something from your day.' : 'Clear the filters to see everything again.'}</Words>
        <View style={l.ways}>
          {!none && relaxed.slice(0, 3).map(way => <Button key={way.key} quiet label={way.key === 'area' ? `Look everywhere, ${way.items.length}` : `Without ${way.label.toLowerCase()}, ${way.items.length}`} onPress={() => ask(way.without)} />)}
          {relaxed.length && !none ? <TextLink label="See all movements" onPress={clearAll} /> : <Button label="See all movements" onPress={clearAll} testID="empty-clear" />}
        </View>
      </View>}
      {!n && near.length > 0 && <View style={l.closeTo}><Words as="heading">{none || (!relaxed.length && !searchMovements(movements, { query }).length) ? 'Good places to start' : 'Close to that'}</Words></View>}
      <View style={{ height: placed.length ? height : 0 }} onLayout={({ nativeEvent: { layout } }) => setListTop(layout.y)}>
        {ready && shown.map(p => <Tile key={p.item.id} spot={p} order={placed.indexOf(p)} playing={playing} fresh={!met.has(p.item.id)} saved={filters.saved} open={open} measured={measured} />)}
      </View>
      {n > 0 && n < 4 && !plain && !filters.saved && <View style={l.onward}><TextLink label={`See all ${movements.length - (old ? 1 : 0)} movements`} icon="library" onPress={clearAll} /></View>}
      {placed.length > 0 && <View style={l.credit}><Credit /></View>}
    </Animated.ScrollView>

    <View style={l.header} pointerEvents="box-none">
      <Animated.View style={{ transform: [{ translateY: Animated.multiply(tucked, -1) }] }} onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setHeights(now => ({ ...now, header: layout.height })); }}>
        <Backing h={box.h} shift={tucked} />
        <Animated.View style={{ paddingTop: heights.row, opacity: tucked.interpolate({ inputRange: [0, tuck * 0.7], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
          {hurts ? null : (searching && !words) || (!!words && !n && !relaxed.length) ? <Ideas choose={text => { type(text); field.current?.blur(); }} /> : <Areas chosen={area} counts={counts} choose={choose} />}
        </Animated.View>
      </Animated.View>
      <View style={l.top} onLayout={({ nativeEvent: { layout } }) => { if (layout.height) setHeights(now => ({ ...now, row: layout.height })); }}>
        <Backing h={box.h} />
        <View style={[l.tools, { paddingTop: inset }]}>
          {nav.depth > 1 && !searching && <Tool label="Back" icon="back" onPress={nav.back} testID="library-back" />}
          <SearchField field={field} prompt={scale > 1.1 || (nav.depth > 1 && !searching) ? 'Search' : 'Search movements'} value={query} busy={searching || !!query} onChangeText={type} onFocus={() => setSearching(true)} onClear={leaveSearch} />
          {!hurts && <><Tool label="Point to a muscle" icon="body" open={panel === 'muscles'} testID="point" onPress={() => { setSearching(false); field.current?.blur(); setPanel('muscles'); }} />
          <Tool label={on ? `Filters, ${on} on` : 'Filters'} icon="sliders" open={panel === 'filter'} lit={tags.length > 0} testID="filter" onPress={() => { setSearching(false); field.current?.blur(); setPanel('filter'); }} /></>}
        </View>
      </View>
    </View>
    {panel === 'filter' && <FilterSheet filters={filters} count={n} saved={saved.length} change={next => { setFilters(next); goTop(); }} done={() => setPanel(null)} />}
    {panel === 'muscles' && <PointToMuscle start={filters.muscles[0] ?? null} close={() => setPanel(null)} see={group => { setQuery(''); setArea('all'); setFilters({ ...noFilters, muscles: [group] }); goTop(); }} />}
  </View>;
}
