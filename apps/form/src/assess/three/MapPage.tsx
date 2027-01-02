// The page of this version: the whole person, with seven places that are open or filled in. A tap goes closer.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, View, useWindowDimensions } from 'react-native';
import { useForm } from '../../whole/core/store';
import { shortDate } from '../../whole/core/dates';
import type { Params } from '../../whole/core/types';
import { Button, Row, Rows, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { CheckId } from '../checks';
import { ClockFade } from '../ClockFade';
import { field } from '../tokens';
import { ONE_TRY } from '../results';
import { useMarks } from './marks';
import { Sky, Top } from './parts';
import { PlacePanel } from './PlacePanel';
import { Standing, TurnButton, useTurn } from './Standing';
import { turnedAway } from './body';
import { k } from './tokens';
import { useMap } from './useMap';
import { placeName } from './words';

export function MapPage({ p }: { p: Params }) {
  const { go, back } = useForm(), map = useMap(), marks = useMarks(map), styles = useStyles(), spot = useSpot(), { width, height } = useWindowDimensions(), { roomy, short, calm, narrow } = useLook(), hand = useTurn();
  const asked = p.place as CheckId | undefined, [near, setNear] = useState<CheckId | null>(asked ?? null), [open, setOpen] = useState<CheckId | null>(asked ?? null), [zoom] = useState(() => new Animated.Value(asked ? 1 : 0)), [high, setHigh] = useState(asked ? Math.round(height * k.panelTall) : 0), [head, setHead] = useState(150), [foot, setFoot] = useState(150), [fresh, setFresh] = useState<CheckId | null>((p.fresh as CheckId) ?? null);
  const results = p.view === 'results' || (map.full && !map.unwell && p.view !== 'map'), tall = roomy ? k.mapRoomy : Math.max(short ? k.mapLeastShort : k.mapLeast, height - head - foot);
  const fly = (to: number, then?: () => void) => { if (calm) { zoom.setValue(to); then?.(); return; } Animated.timing(zoom, { toValue: to, duration: to ? k.zoom : k.zoomOut, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(({ finished }) => { if (finished) then?.(); }); };
  // Back on the map: the whole person again, and what was just filled in lights up once.
  const seen = zoom.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' });
  const before = useRef(map.said), showing = spot.showing, was = useRef(showing);
  useEffect(() => { if (showing && !was.current) { const now = (Object.keys(map.said) as CheckId[]).find((id) => map.said[id] !== before.current[id]); before.current = map.said; setFresh(now ?? null); if (!open) fly(0, () => setNear(null)); } else if (!showing) { /* away */ } else before.current = map.said; was.current = showing; }, [showing]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (id: CheckId, more: Record<string, string> = {}) => { setOpen(null); setNear(id); fly(1, () => go('check-do', { id, ...more })); };
  const pick = (id: CheckId) => { if (map.said[id] || map.out[id] || map.unwell || map.more.earlier?.[id]) { setNear(id); setHigh(Math.round(height * k.panelTall)); setOpen(id); fly(1); } else start(id); };
  const close = () => { setOpen(null); fly(0, () => setNear(null)); };
  const finish = () => { map.finish(); go('check-change'); }, next = map.next, half = next && map.more.drafts?.[next.id];
  const title = map.unwell ? 'That’s enough for today' : results && !map.filled ? 'You start easy' : results ? 'Where you start' : map.more.earlier ? 'Then and now' : map.doneCount ? 'A map of you' : 'Pick a place';
  const line = map.unwell ? 'What you filled in is kept. Come back when you feel well.' : results && !map.filled ? 'You can still try any place. Tap one on any day.' : results ? ONE_TRY : map.more.earlier ? `${map.more.earlierOn ? `Your answers from ${shortDate(map.more.earlierOn)} are kept. ` : ''}Tap a place to see them.` : map.doneCount ? 'Tap a place. One a day is fine.' : 'Start anywhere. One a day is fine.';
  const solid = roomy || short, second = map.unwell ? null : results ? <Button kind="plain" small testID="see-list" label="Read it as a list" onPress={() => go('check-list')} /> : map.doneCount ? <Button kind="plain" small testID="map-enough" label="Use what’s here for my plan" onPress={finish} /> : null;
  const actions = map.unwell ? <Button testID="map-leave" label="Back to Today" onPress={back} />
    : results ? <Button testID="see-change" label={map.applied ? 'See what changed' : 'See what it changes'} onPress={finish} />
    : <Button testID="map-next" label={`${half ? 'Go on with' : map.doneCount ? 'Next, try' : 'Start with'} ${placeName[next!.id].toLowerCase()}`} spoken={`${next!.name}, about ${next!.minutes} ${next!.minutes === 1 ? 'minute' : 'minutes'}`} onPress={() => start(next!.id)} />;
  return <Sky testID="check-map" tone={results ? 'found' : 'move'}>
    <ScrollView scrollEnabled={!open} contentContainerStyle={styles.all}>
      <View style={styles.over} onLayout={(e) => setHead(Math.round(e.nativeEvent.layout.height))}>{open && open !== 'shoulders' ? <ClockFade color={field[results ? 'found' : 'move']} /> : null}<Top coach={!open} onClose={open ? close : back} closeLabel={open ? 'Back to the whole map' : 'Leave the map for now'} title={<Animated.View style={{ opacity: seen }}><Txt role={narrow ? 'sectionTitle' : results ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">{title}</Txt></Animated.View>} />
        <Animated.View style={[styles.head, { opacity: seen }]}><Txt tone="soft">{line}</Txt></Animated.View></View>
      <View><Standing w={width} h={tall} hand={hand} marks={marks} zoom={zoom} near={near} aim={open ? (k.closeTop + height - high) / 2 - head : undefined} fresh={fresh} words={!roomy} heads={!roomy} onPick={pick} />{near ? null : <TurnButton hand={hand} style={roomy ? styles.turnSide : styles.turn} />}</View>
      {roomy ? <View style={styles.list}><Rows label="Places">{marks.map((m) => <Row key={m.id} testID={`place-${m.id}`} title={placeName[m.id]} sub={m.one ?? (m.left === undefined ? 'Open' : `Left: ${m.left}\nRight: ${m.right}`)} onPress={() => pick(m.id)} spoken={m.spoken} />)}</Rows></View> : null}
      {solid && !near ? second : null}<View style={{ height: foot }} />
    </ScrollView>
    <Animated.View pointerEvents={near ? 'none' : 'auto'} onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setFoot(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, solid && styles.footSolid, { paddingBottom: spot.bottom, opacity: seen }]}>{actions}{solid ? null : second}</Animated.View>
    {open ? <PlacePanel key={open} id={open} map={map} away={turnedAway(hand.turn.value)} onClose={close} onHigh={setHigh} onDo={(more) => start(open, more)} /> : null}
  </Sky>;
}
const useStyles = makeStyles(({ c }) => ({
  all: { flexGrow: 1 }, head: { paddingHorizontal: space.s24, gap: space.s4, paddingBottom: space.s12 }, over: { zIndex: 1 }, turnSide: { position: 'absolute', right: space.s12, top: 0 }, turn: { position: 'absolute', top: -space.s12, left: 0, right: 0, alignItems: 'center' }, list: { paddingHorizontal: size.gutter }, foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s4 }, footSolid: { backgroundColor: c.panel, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingTop: space.s12 },
}));
