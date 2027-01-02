import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Txt } from '../features/shared/ui';
import { useInputType } from '../variants/a/theme';
import type { Filters, LibraryChoiceName, LibraryHost } from './contract';
import { levelMeans, levelName } from './data/levels';
import { aboutPain } from './data/movements';
import { muscles } from './data/muscles';
import { bodyCredit, figureCredit } from './figure/body/credits';
import { activeFilters, families, familyName, find, gearChoices, gearName, grouped, noFilters, saidLine, summary, waysOut } from './find';
import { Icon } from './icons';
import { k, noRing, space } from './library.tokens';
import { useLook, useRoomy } from './look';
import { LibraryChoice, sortName } from './choices';
import { AreaShape, AreaTag, Button, IconButton, LevelTag, Pill, Tap, TextButton } from './parts';
import { change, clearPlace, depth, onlyFavorites, usePlace } from './place';
import { Row, Tile } from './results';

export function LibraryScreen({ host }: { host: LibraryHost }) {
  const { keep, setKeep, insets, calm } = host, look = useLook(), roomy = useRoomy(), window = useWindowDimensions(), input = useInputType('body');
  const { filters, favorites } = usePlace(), [sheet, setSheet] = useState<LibraryChoiceName | null>(null), open = (what: LibraryChoiceName) => host.choose ? host.choose(what) : setSheet(what);
  const [wide, setWide] = useState(Math.min(window.width, 402)), [still, setStill] = useState(false), [typing, setTyping] = useState(false);
  const scroll = useRef<ScrollView>(null), content = useRef<View>(null), y = useRef(depth.y), items = useRef(new Map<string, View>()), at = useRef({ results: 0, bar: 0 }), goal = useRef<{ id: string; off: number } | null>(null);
  const playing = !calm && !still && host.showing !== false, pictures = keep.view === 'pictures';
  const found = useMemo(() => find(filters, favorites, keep), [filters, favorites, keep]);
  const groups = useMemo(() => grouped(found, keep.sort, !!filters.query.trim()), [found, keep.sort, filters.query]);
  const active = activeFilters(filters, favorites);

  // Comes back to where it was, once.
  useLayoutEffect(() => { const from = y.current; if (from) { const id = requestAnimationFrame(() => scroll.current?.scrollTo({ y: from, animated: false })); return () => cancelAnimationFrame(id); } return undefined; }, []);

  /** How far down the results a movement is. */
  const placeOf = (id: string) => new Promise<number | null>(done => {
    const node = items.current.get(id), ground = content.current;
    if (!node || !ground) { done(null); return; }
    // The view must still switch when a place cannot be measured.
    setTimeout(() => done(null), k.patience);
    node.measureLayout(ground, (_x, top) => done(top), () => done(null));
  });
  /** Pictures or a list: the movement at the top of the screen stays at the top of the screen. */
  const show = async (view: 'pictures' | 'list') => {
    if (view === keep.view) return;
    const order = groups.flatMap(group => group.items.map(item => item.id)), tops = await Promise.all(order.map(placeOf)), edge = y.current + at.current.bar;
    const first = y.current < k.control ? -1 : tops.findIndex(top => top !== null && top + at.current.results + k.control >= edge);
    goal.current = first < 0 ? null : { id: order[first], off: (tops[first] ?? 0) - y.current };
    setKeep({ view });
  };
  useEffect(() => {
    const to = goal.current; goal.current = null;
    if (to) void placeOf(to.id).then(top => { if (top !== null) scroll.current?.scrollTo({ y: Math.max(0, top - to.off), animated: false }); });
  }, [keep.view]);

  const drop = (key: keyof Filters | 'favorites') => key === 'favorites' ? onlyFavorites(false) : change({ [key]: noFilters[key] });
  const heart = (id: string) => setKeep({ favorites: keep.favorites.includes(id) ? keep.favorites.filter(x => x !== id) : [...keep.favorites, id] });
  const closeSheet = useCallback(() => setSheet(null), []);
  const put = (id: string) => (node: View | null) => { if (node) items.current.set(id, node); else items.current.delete(id); };
  /** Large words on a small phone: the title goes under the two buttons. */
  const tight = roomy && wide < k.narrow;
  const columns = roomy ? 1 : 2, tile = (wide - k.gutter * 2 - k.gap * (columns - 1)) / columns, count = (n: number) => `${n} ${n === 1 ? 'movement' : 'movements'}`;

  const pause = calm ? null : <TextButton label={still ? 'Play' : 'Pause'} spoken={still ? 'Play the pictures' : 'Pause the pictures'} onPress={() => setStill(!still)} testID="still" />;

  return <View style={[s.screen, { backgroundColor: look.page, paddingTop: insets.top }]} onLayout={event => { const { width } = event.nativeEvent.layout; /* Hidden under another screen, it has no width. */ if (width) setWide(width); }} testID="library">
    <ScrollView ref={scroll} style={s.fill} stickyHeaderIndices={[1]} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} showsVerticalScrollIndicator={false}
      onScroll={event => { y.current = event.nativeEvent.contentOffset.y; depth.y = y.current; }} contentContainerStyle={{ paddingBottom: insets.bottom + space.s24 }}>
      <View style={s.head}>
        <View style={[s.title, tight && s.titleTall]}>
          <IconButton icon="back" label="Back" onPress={host.back} testID="library-back" />
          {tight ? null : <Txt role="exerciseTitle" accessibilityRole="header" style={[s.fill, { color: look.ink }]}>Movements</Txt>}
          <IconButton icon="heart" filled={favorites} label={favorites ? 'Show all movements' : 'Show only favorites'} on={favorites} bare={favorites} onPress={() => onlyFavorites(!favorites)} testID="only-favorites" />
        </View>
        {tight ? <Txt role="exerciseTitle" accessibilityRole="header" style={{ color: look.ink }}>Movements</Txt> : null}
        <View style={[s.search, { backgroundColor: look.quiet, borderColor: typing ? look.ink : look.quiet }]}>
          <Icon name="search" color={look.soft} />
          <TextInput value={filters.query} onChangeText={query => change({ query })} placeholder={tight ? 'Search' : roomy || wide < k.narrow ? 'Search movements' : 'Search, or say what you want to do'} placeholderTextColor={look.soft} accessibilityLabel="Search movements"
            returnKeyType="search" autoCorrect={false} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} {...input.scaling} style={[input.style, s.input, noRing, { color: look.ink }]} testID="search" />
          {filters.query ? <IconButton icon="close" label="Clear the search" bare onPress={() => change({ query: '' })} /> : null}
        </View>

        <View style={[s.areas, roomy && s.areasRoomy]} accessibilityRole="radiogroup" accessibilityLabel="Body part">
          {families.map(family => { const on = filters.family === family; return (
            <Tap key={family} role="radio" checked={on} label={familyName[family]} onPress={() => change({ family: on ? null : family })} testID={`area-${family}`}
              style={[s.area, roomy && s.areaRoomy, { borderColor: on ? look.ink : look.page, backgroundColor: look.page }]}>
              <AreaShape area={family} size={k.areaMark} /><Txt role="caption" style={[s.center, { color: look.ink }]}>{familyName[family]}</Txt>
            </Tap>); })}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.pills} accessibilityRole="radiogroup" accessibilityLabel="What you have">
          <Pill label="All" on={!filters.gear} onPress={() => change({ gear: null })} testID="gear-all" />
          {gearChoices.map(gear => <Pill key={gear} label={gearName[gear]} on={filters.gear === gear} onPress={() => change({ gear: filters.gear === gear ? null : gear })} testID={`gear-${gear}`} />)}
        </ScrollView>
        <View style={s.more}>
          <Pill role="button" menu label={filters.muscle ? muscles[filters.muscle].short : 'Muscle'} spoken={filters.muscle ? `Muscle: ${muscles[filters.muscle].name}. Change` : 'Choose by muscle'} on={!!filters.muscle} onPress={() => open('muscle')} testID="open-muscle" />
          <Pill role="button" menu label={filters.level ? levelName[filters.level] : 'How hard'} spoken={filters.level ? `How hard: ${levelName[filters.level]}. Change` : 'Choose how hard'} on={!!filters.level} onPress={() => open('level')} testID="open-level" />
          {filters.query.trim() ? null : <Pill role="button" menu label="Sort" spoken={`Sorted by ${sortName[keep.sort].toLowerCase()}. Change`} on={false} onPress={() => open('sort')} testID="open-sort" />}
        </View>
      </View>

      <View onLayout={event => { at.current.bar = event.nativeEvent.layout.height || at.current.bar; }} style={[s.bar, { backgroundColor: look.page, borderBottomColor: look.line }]}>
        <View style={s.barLine}>
          <View style={s.fill} accessibilityLiveRegion="polite"><Txt role="bodyStrong" style={{ color: look.ink }} testID="summary">{active.length ? summary(found.length, filters, favorites) : count(found.length)}</Txt></View>
          {roomy ? null : pause}
          <View style={[s.toggle, { backgroundColor: look.quiet }]} accessibilityRole="radiogroup" accessibilityLabel="Show as">
            {(['pictures', 'list'] as const).map(view => { const on = keep.view === view; return (
              <Tap key={view} role="radio" checked={on} label={view === 'pictures' ? 'Pictures' : 'List'} onPress={() => void show(view)} testID={`view-${view}`} style={[s.half, on && { backgroundColor: look.ink }]}>
                <Icon name={view} color={on ? look.page : look.ink} /></Tap>); })}
          </View>
        </View>
        {active.length || roomy ? <View style={s.barLinks}>
          {active.length ? <TextButton label="Clear all" onPress={clearPlace} testID="clear" /> : null}
          {roomy ? <View style={s.end}>{pause}</View> : null}
        </View> : null}
      </View>

      <View ref={content} onLayout={event => { at.current.results = event.nativeEvent.layout.y || at.current.results; }} collapsable={false} style={s.results}>
        {groups.map(group => <View key={group.key} style={s.group}>
          {group.family ? <View style={s.groupHead} accessibilityRole="header"><AreaTag area={group.family} /></View> : null}
          {group.level ? <View style={s.groupHead} accessibilityRole="header"><LevelTag level={group.level} strong /><Txt role="meta" style={{ color: look.soft }}>{levelMeans[group.level]}</Txt></View> : null}
          <View style={pictures ? s.tiles : null}>
            {group.items.map(item => { const Item = pictures ? Tile : Row; return (
              <View key={item.id} ref={put(item.id)} collapsable={false} style={pictures ? { width: tile } : null}>
                <Item item={item} size={tile} playing={playing} favorite={keep.favorites.includes(item.id)} planned={host.today.includes(item.id)} said={saidLine(host.said?.(item.id))} sort={keep.sort} open={host.openMovement} heart={heart} />
              </View>); })}
          </View>
        </View>)}
        {!found.length ? <Nothing filters={filters} favorites={favorites} host={host} drop={drop} clear={clearPlace} gentle={() => { clearPlace(); change({ level: 1 }); }} /> : null}
      </View>
      <Txt role="caption" style={[s.credit, { color: look.soft }]}>{`How hard each movement is and which muscles it works have not been checked by a trainer or a clinician yet. ${bodyCredit}. ${figureCredit}.`}</Txt>
    </ScrollView>

    {sheet ? <LibraryChoice host={host} what={sheet} done={closeSheet} /> : null}
  </View>;
}

/** Nothing matches. Says so plainly and offers the smallest change that brings movements back. */
function Nothing({ filters, favorites, host, drop, clear, gentle }: { filters: Filters; favorites: boolean; host: LibraryHost; drop(key: keyof Filters | 'favorites'): void; clear(): void; gentle(): void }) {
  const look = useLook(), ways = waysOut(filters, favorites, host.keep), plainFavorites = favorites && !host.keep.favorites.length;
  if (aboutPain(filters.query)) return <View style={s.nothing} testID="about-pain">
    <Txt role="sectionTitle" style={{ color: look.ink }}>If something hurts</Txt>
    <Txt role="body" style={{ color: look.soft }}>This library can’t tell which movements are safe for something that hurts. Ask a doctor or a physical therapist first.</Txt>
    <Button quiet label="Look at the gentle movements" onPress={gentle} testID="see-gentle" />
    <Button label="Show all movements" onPress={clear} testID="show-all" />
  </View>;
  const hardest = filters.level === 4 && !host.keep.limits ? find({ ...filters, level: null }, favorites, host.keep).filter(m => !host.said?.(m.id)?.never).sort((a, b) => b.level - a.level)[0] : undefined;
  return <View style={s.nothing} testID="nothing">
    <Txt role="sectionTitle" style={{ color: look.ink }}>{plainFavorites ? 'No favorites yet' : 'Nothing matches all of that'}</Txt>
    <Txt role="body" style={{ color: look.soft }}>{plainFavorites ? 'Tap the heart on any movement to keep it here.'
      : host.keep.limits && filters.level === 4 ? 'You asked to leave Extreme movements out. You can change that under How hard.'
        : hardest ? `There is no Extreme movement here for that. The hardest one is ${hardest.name}, ${levelName[hardest.level].toLowerCase()}.`
          : ways.length ? 'Take one of these away to see more:' : 'Try fewer or different words.'}</Txt>
    {plainFavorites ? null : ways.slice(0, 3).map(way => <Button key={way.key} quiet icon="close" label={`${way.label}: show ${way.count} without it`} onPress={() => drop(way.key)} testID={`without-${way.key}`} />)}
    <Button label="Show all movements" onPress={clear} testID="show-all" />
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1 }, fill: { flex: 1 }, center: { textAlign: 'center' },
  head: { paddingHorizontal: k.gutter }, title: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s4 }, titleTall: { justifyContent: 'space-between' },
  search: { minHeight: k.control, borderRadius: k.radius, borderWidth: k.stroke, flexDirection: 'row', alignItems: 'center', paddingLeft: space.s16, gap: space.s8 }, input: { flex: 1, minWidth: 0, paddingVertical: space.s8 },
  areas: { flexDirection: 'row', marginHorizontal: -space.s4, marginTop: space.s8 }, areasRoomy: { flexWrap: 'wrap' }, area: { flex: 1, minWidth: 0, alignItems: 'center', gap: space.s4, paddingVertical: space.s8, borderRadius: k.field, borderWidth: k.stroke }, areaRoomy: { flexBasis: '33%', flexGrow: 0 },
  bleed: { marginHorizontal: -k.gutter, marginTop: space.s8 }, pills: { paddingHorizontal: k.gutter, gap: space.s8 }, more: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, marginTop: space.s8 },
  bar: { paddingHorizontal: k.gutter, paddingVertical: space.s8, borderBottomWidth: k.hair }, barLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, barLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, end: { marginLeft: 'auto' },
  toggle: { flexDirection: 'row', borderRadius: k.radius, width: k.toggle, height: k.target }, half: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: k.radius },
  results: { paddingHorizontal: k.gutter }, group: { paddingTop: space.s12 }, groupHead: { gap: space.s4, paddingBottom: space.s8 }, tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: k.gap },
  nothing: { gap: space.s12, paddingVertical: space.s24 }, credit: { paddingHorizontal: k.gutter, paddingTop: space.s24 },
});
