// The hand-over. First launch has just ended; here is the person, and two ways to begin that weigh the same.
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { lift } from '../../daylight/shared/tokens';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { DOORS } from '../before';
import { Sky } from './parts';
import { Standing, TurnButton, useTurn } from './Standing';
import { k, sizes } from './tokens';
import { useMap } from './useMap';
import { useMarks } from './marks';

export function Start() {
  const { s, go, home } = useForm(), hold = s.profile.onHold, map = useMap(), styles = useStyles(), { top, bottom } = useSpot(), { width, height } = useWindowDimensions(), { roomy, short } = useLook(), hand = useTurn(k.front - 14), marks = useMarks(map), [foot, setFoot] = useState(300), [head, setHead] = useState(120);
  const tall = Math.max(roomy ? k.startRoomy : short ? k.startRoomy : 260, height - foot - head);
  return <Sky testID="check-start"><ScrollView contentContainerStyle={styles.all}>
    <View onLayout={(e) => setHead(Math.round(e.nativeEvent.layout.height))} style={[styles.head, { paddingTop: top + space.s8 }]}><Arrive><Txt role="pageTitle" accessibilityRole="header">{hold ? 'See someone first' : DOORS.title}</Txt></Arrive></View>
    <View><Standing w={width} h={tall} hand={hand} marks={marks.map((m) => ({ ...m, is: 'open' as const }))} words={false} /><TurnButton hand={hand} style={styles.turn} /></View>
    <View onLayout={(e) => setFoot(Math.round(e.nativeEvent.layout.height))} style={[styles.doors, { paddingBottom: bottom }]}>
      {hold ? <><Txt style={styles.center}>One of your answers means it’s safest to ask a doctor before you start. Your plan and these checks will wait for you.</Txt><Button testID="hold-today" label="Go to Today" onPress={() => home('today')} /><Button kind="quiet" testID="hold-help" label="When to get help" onPress={() => go('get-help')} /></> : <>{([['check', DOORS.check, () => go(map.ready ? 'check-map' : 'check-before')], ['easy', DOORS.easy, () => { map.patch({ later: true }); home('today'); }]] as const).map(([id, door, act]) => <Tap key={id} testID={`door-${id}`} label={`${door.name}. ${door.sub}`} onPress={act} down={styles.down} style={[styles.door, lift.low]}><Txt role="sectionTitle">{door.name}</Txt><Txt role={short ? 'meta' : 'body'} tone="soft">{door.sub}</Txt></Tap>)}
      <Txt role="meta" tone="soft" style={styles.center}>{DOORS.same}</Txt></>}
    </View>
  </ScrollView></Sky>;
}
const useStyles = makeStyles(({ c }) => ({
  all: { flexGrow: 1 }, head: { paddingHorizontal: space.s24 }, turn: { position: 'absolute', right: space.s12, top: space.s12 }, center: { textAlign: 'center' }, doors: { paddingHorizontal: space.s20, gap: space.s12 },
  door: { ...sizes.door, backgroundColor: c.panel, paddingHorizontal: space.s20, paddingVertical: space.s16, gap: space.s4, justifyContent: 'center' }, down: { backgroundColor: c.chosen },
}));
