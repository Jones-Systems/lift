// The top edge of the panel: always where you are, and the way elsewhere. Three things can stand here, in the same strip: the
// places as words, the way back from something opened, or the movements of the workout under way.
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { nameOf } from '../../whole/core/facts';
import type { Live, TabId } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import type { Acts, Level } from './scene';
import { k, sizes } from './tokens';

export const PLACES: readonly { id: TabId; word: string }[] = [{ id: 'today', word: 'Now' }, { id: 'plan', word: 'Week' }, { id: 'progress', word: 'Progress' }, { id: 'people', word: 'People' }, { id: 'more', word: 'More' }];

/** The handle sits over the word you are on, so one mark says both "this place" and "pull me". */
export function Places({ at, onGo }: { at: TabId; onGo: (id: TabId) => void }) {
  const styles = useStyles(), { calm, narrow, width } = useLook(), most = narrow ? k.placesNarrow : Math.max(1, Math.min(k.places, (width - k.placesBeside) / k.placesWide)), [spots, setSpots] = useState<Partial<Record<TabId, { x: number; w: number }>>>({}), [x] = useState(() => new Animated.Value(-1)), scroll = useRef<ScrollView>(null), put = useRef(false), [wide, setWide] = useState(0), [long, setLong] = useState(0), [from, setFrom] = useState(0), here = spots[at], more = wide > 0 && from + wide < long - 8;
  useEffect(() => {
    if (!here) return undefined; const to = here.x + here.w / 2 - sizes.handle.width / 2;
    if (wide) scroll.current?.scrollTo({ x: Math.max(0, here.x + here.w / 2 - wide / 2), animated: !calm });
    if (!put.current) { put.current = true; x.setValue(to); return undefined; }
    const run = Animated.timing(x, { toValue: to, duration: calm ? 1 : 260, useNativeDriver: false }); run.start(); return () => run.stop();
  }, [calm, here, wide, x]);
  return <View style={[styles.grow, styles.rowed]}><ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" onLayout={(e) => setWide(e.nativeEvent.layout.width)} onContentSizeChange={(w) => setLong(w)} scrollEventThrottle={32} onScroll={(e) => setFrom(e.nativeEvent.contentOffset.x)} style={styles.grow} contentContainerStyle={styles.places}>
    {PLACES.map(({ id, word }) => <View key={id} onLayout={(e) => { const { x: left, width: w } = e.nativeEvent.layout; setSpots((was) => (was[id]?.x === left && was[id]?.w === w ? was : { ...was, [id]: { x: left, w } })); }}>
      <Tap role="tab" testID={`place-${id}`} label={word} chosen={id === at} onPress={() => onGo(id)} style={styles.word}><Txt role="bodyStrong" maxFontSizeMultiplier={most} tone={id === at ? 'ink' : 'soft'}>{word}</Txt></Tap></View>)}
    {here ? <Animated.View pointerEvents="none" style={[styles.handle, { transform: [{ translateX: x }] }]} /> : null}
  </ScrollView>{/* The rest of the words are a tap away, and it shows that there are more. */}
    {wide > 0 && long > wide + 8 ? <Tap testID="more-places" label={more ? 'More places' : 'Back to the first places'} onPress={() => scroll.current?.scrollTo({ x: more ? long : 0, animated: !calm })} style={styles.further}><Icon name={more ? 'chevron-right' : 'chevron-left'} tone="soft" box={size.iconSmall} /></Tap> : null}</View>;
}
export function WayBack({ word, onBack, testID }: { word: string; onBack: () => void; testID: string }) {
  const styles = useStyles();
  return <View style={styles.grow}><View pointerEvents="none" style={styles.handleSpot}><View style={styles.handleMid} /></View>
    <Tap testID={testID} label={`Back to ${word}`} onPress={onBack} style={styles.back}><Icon name="chevron-left" tone="action" /><Txt role="bodyStrong" tone="action" numberOfLines={1}>{word}</Txt></Tap></View>;
}
export const Handle = () => { const styles = useStyles(); return <View style={styles.grow}><View pointerEvents="none" style={styles.handleSpot}><View style={styles.handleMid} /></View></View>; };

/** One long mark for each movement. The one you are on opens up into its sets. */
export function Trail({ live, acts }: { live: Live; acts?: Acts['trail'] }) {
  const styles = useStyles(), looking = acts?.at ?? null;
  return <View style={[styles.grow, styles.trail]}><View pointerEvents="none" style={styles.handleSpot}><View style={styles.handleMid} /></View>{live.moves.map((m, i) => {
    const done = live.done[m.key]?.length ?? 0, here = i === live.at, whole = done >= m.sets.length;
    return <Tap key={m.key} testID={`trail-${i}`} label={`${nameOf(m.id)}, ${done} of ${m.sets.length} sets done${here ? ', now' : ''}`} chosen={looking === i || (looking === null && here)} onPress={() => acts?.go(i)} style={[styles.piece, { flex: here ? 1.2 + m.sets.length * 0.5 : 1 }]}>
      {here ? <View style={styles.sets}>{m.sets.map((_, n) => <View key={n} style={[styles.setMark, n < done ? styles.full : n === live.set ? styles.now : null]} />)}</View>
        : <View style={[styles.whole, looking === i && styles.looking]}><View style={[styles.fill, whole && styles.full, { width: `${(Math.min(done, m.sets.length) / Math.max(1, m.sets.length)) * 100}%` }, done > 0 && styles.full]} /></View>}
    </Tap>; })}</View>;
}
/** The same trail once the workout is over, filling in one set at a time. */
export function Marks({ counts, filled }: { counts: number[]; filled: number }) {
  const styles = useStyles(); let n = 0;
  return <View aria-hidden style={[styles.grow, styles.trail, styles.ended]}><View pointerEvents="none" style={styles.handleSpot}><View style={styles.handleMid} /></View>{counts.map((count, i) => <View key={i} style={[styles.sets, { flex: count }]}>{Array.from({ length: count }, () => { const on = n < filled; n += 1; return <View key={n} style={[styles.setMark, on && styles.full]} />; })}</View>)}</View>;
}
/** The plain way to do what a pull does. */
export function Higher({ level, last, onPress }: { level: Level; last: boolean; onPress: () => void }) {
  const styles = useStyles();
  return <Tap testID="panel-height" label={last ? 'Show the person large' : 'Show more'} open={level !== 'low'} onPress={onPress} style={styles.higher}><Icon name={last ? 'chevron-down' : 'chevron-up'} tone="action" /></Tap>;
}

const useStyles = makeStyles(({ c, scale, narrow, width }) => ({
  grow: { flex: 1, minWidth: 0 }, rowed: { flexDirection: 'row' }, further: { ...sizes.further, alignItems: 'center', justifyContent: 'center', paddingTop: space.s8, borderLeftColor: c.line }, places: { paddingLeft: size.gutter - (!narrow && (scale > 1 || width < k.placesRoom) ? space.s4 : space.s8), paddingRight: space.s8 }, word: { ...sizes.word, paddingHorizontal: !narrow && (scale > 1 || width < k.placesRoom) ? space.s4 : space.s8, alignItems: 'center', justifyContent: 'center' },
  handle: { position: 'absolute', left: 0, ...sizes.handle, backgroundColor: c.action }, handleSpot: { position: 'absolute', left: 0, right: 0, top: sizes.handle.top, alignItems: 'center' }, handleMid: { width: sizes.handle.width, height: sizes.handle.height, borderRadius: sizes.handle.borderRadius, backgroundColor: c.line },
  back: { ...sizes.word, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingLeft: space.s12, paddingRight: space.s16, alignSelf: 'flex-start', maxWidth: '100%' },
  trail: { flexDirection: 'row', paddingLeft: size.gutter, ...sizes.trail, height: k.edge }, ended: { alignItems: 'center', paddingTop: space.s8 }, piece: { ...sizes.trailTap, justifyContent: 'center', paddingTop: space.s8 }, sets: { flexDirection: 'row', ...sizes.sets }, setMark: { flex: 1, ...sizes.setMark, backgroundColor: c.line }, now: { backgroundColor: c.panel, borderWidth: size.line * 2, borderColor: c.action },
  whole: { ...sizes.piece, backgroundColor: c.line, overflow: 'hidden' }, looking: { backgroundColor: c.stageDeep }, fill: { height: '100%' }, full: { backgroundColor: c.action },
  higher: { ...sizes.chevron, alignItems: 'center', justifyContent: 'center', paddingTop: space.s8 },
}));
