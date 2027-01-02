// The plan, joined to the body: every change starts at the place it came from. Nothing changes until someone says so, and any one can stay as it was.
import { useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { chart, wash } from '../../daylight/shared/tokens';
import { lifeFor } from '../../daylight/shared/training/life';
import { useForm } from '../../whole/core/store';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { sayPlanned, type Change } from '../results';
import { putBack } from '../useCheck';
import { spotsAt } from './body';
import { Sky, Top } from './parts';
import { Standing, useAngle, useTurn } from './Standing';
import { k } from './tokens';
import { takeUp, useMap } from './useMap';
import { downward, placeName } from './words';

/** The check's own movements, named by the everyday one they are closest to. */
const likeOf: Record<string, string> = { 'check-pushup': 'incline-push-up', 'check-side-left': 'knee-plank', 'check-side-right': 'knee-plank', 'check-lean-left': 'knee-plank', 'check-lean-right': 'knee-plank' }, lowered = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
export function ChangePage() {
  const { s, go, back, set, home } = useForm(), map = useMap(), styles = useStyles(), { c, roomy, narrow } = useLook(), { bottom } = useSpot(), { width } = useWindowDimensions(), hand = useTurn(k.besideTurn), angle = useAngle(hand.turn), [ys, setYs] = useState<Record<string, number>>({}), [foot, setFoot] = useState(130), [room, setRoom] = useState(0), [y, setY] = useState(0), tall = Math.min(k.besideHigh, room - foot + space.s16);
  const keep = map.more.keep ?? [], joined = useMemo(() => map.changes.filter((x) => x.check).sort((a, b) => downward.indexOf(a.check!) - downward.indexOf(b.check!)), [map.changes]), rest = map.changes.filter((x) => !x.check);
  const beside = narrow ? k.besideNarrow : k.beside, left = beside / 2 + k.besideShift - k.besideBox / 2, at = spotsAt(k.besideBox, Math.max(1, tall), angle), nearest = (x: Change): [number, number] => { const s = at[x.check!], [px, py] = s.left[0] > s.right[0] ? s.left : s.right; return [px + left, py]; };
  const agree = () => { set((f) => takeUp(f, map.changes, keep)); go('check-agreed'); }, undo = () => { set(putBack); };
  const row = (x: Change) => {
    const was = sayPlanned(x.from), now = sayPlanned(x.to), kept = keep.includes(x.from.key), same = was === now;
    return <View key={x.from.key} testID={`change-${x.check}`} onLayout={(e) => { const top = e.nativeEvent.layout.y; setYs((o) => (o[x.from.key] === top ? o : { ...o, [x.from.key]: top })); }} style={styles.row}>
      <Txt role="bodyStrong" tone="action">{placeName[x.check!]}</Txt>
      {same ? <Txt role="bodyStrong">{now}</Txt> : <><Txt role="meta" tone="soft">{`Before: ${was}`}</Txt><Txt role="bodyStrong">{kept ? 'Stays as it was' : `Now: ${now}`}</Txt></>}
      {kept ? null : <><Txt role="meta">{x.why}</Txt><Txt role="meta" tone="soft">{`In your life: ${lowered(lifeFor(s, likeOf[x.to.id] ?? x.to.id).words)}`}</Txt></>}
      {map.applied || same ? null : <Button kind="plain" small testID={`keep-${x.check}`} label={kept ? 'Use the change' : 'Keep the old one'} spoken={`${kept ? 'Use the change' : 'Keep the old one'}, ${placeName[x.check!]}`} onPress={() => map.remember({ keep: kept ? keep.filter((y) => y !== x.from.key) : [...keep, x.from.key] })} style={styles.keep} />}
    </View>;
  };
  return <Sky testID="check-change" tone="plan"><Top onBack={back} coach title={<Txt role={narrow ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{map.applied ? 'What changed' : 'What changes'}</Txt>} />
    <Txt tone="soft" style={styles.line}>{map.applied ? 'Your plan starts where you are.' : map.open.length ? 'Places still open start easy. Nothing changes until you say so.' : 'Nothing changes until you say so.'}</Txt>
    <View style={styles.room} onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}>
      {roomy || !room ? null : <View style={[styles.column, { width: beside + space.s8, height: tall }]}><View style={[styles.person, { left, width: k.besideBox, height: tall }]}><Standing w={k.besideBox} h={tall} hand={hand} marks={[]} words={false} /></View></View>}
      <ScrollView scrollEventThrottle={16} onScroll={(e) => setY(e.nativeEvent.contentOffset.y)} contentContainerStyle={{ paddingBottom: foot + space.s24 }}>
        <View style={[styles.rows, { paddingLeft: roomy ? size.gutter : beside + space.s16 }]}>{joined.map(row)}{rest.map((x) => <View key={x.from.key}><Txt role="bodyStrong">{sayPlanned(x.to)}</Txt><Txt role="meta" tone="soft">{x.why}</Txt></View>)}</View>
      </ScrollView>
      {/* The lines move with the words while the person stays. One that has scrolled away lets go. */}
      {roomy || !room ? null : <Svg pointerEvents="none" width={beside + space.s16} height={room} style={styles.lines}>{joined.filter((x) => ys[x.from.key] !== undefined).map((x) => { const [px, py] = nearest(x), to = ys[x.from.key] + space.s12 - y, end = beside + space.s8, seen = to > -4 && to < room - foot; return [seen ? <Path key={`${x.check}l`} d={`M${px} ${py}C${px + k.bend} ${py} ${end - k.bend} ${to} ${end} ${to}`} stroke={c.action} strokeOpacity={0.6} strokeWidth={k.line} fill="none" strokeLinecap="round" /> : null, <Circle key={`${x.check}h`} cx={px} cy={py} r={k.ring} fill={wash.white} fillOpacity={seen ? 1 : 0.7} />, <Circle key={`${x.check}d`} cx={px} cy={py} r={k.dot} fill={seen ? c.action : chart.rail} />]; })}</Svg>}
    </View>
    <View onLayout={(e) => setFoot(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, { paddingBottom: bottom }]}>{map.applied
      ? <><Button testID="change-done" label="Done" onPress={back} /><Button kind="plain" small testID="change-undo" icon="undo-2" label="Undo" spoken="Undo. Put the old plan back" onPress={undo} /></>
      : <><Button testID="agree" label="Use this plan" onPress={agree} /><Button kind="plain" small testID="not-now" label="Leave my plan as it is" onPress={() => home('today')} /></>}</View>
  </Sky>;
}
const useStyles = makeStyles(({ c }) => ({
  line: { paddingHorizontal: space.s24, paddingBottom: space.s12 }, room: { flex: 1, minHeight: 0, overflow: 'hidden' }, column: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' }, person: { position: 'absolute', top: 0 }, lines: { position: 'absolute', top: 0, left: 0 }, rows: { gap: k.rowGap, paddingRight: size.gutter }, row: { gap: space.s4 }, keep: { alignSelf: 'flex-start', marginLeft: -space.s8 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4, backgroundColor: c.panel, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius },
}));
