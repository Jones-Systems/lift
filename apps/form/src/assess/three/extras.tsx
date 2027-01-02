// The map in the rest of the app: a quiet way in on Today while there is something to do, the next check on Plan, and the map itself on Progress.
import { View } from 'react-native';
import { wash } from '../../daylight/shared/tokens';
import { plural } from '../../whole/core/facts';
import { sayDay, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { STANDS, still } from './body';
import { Link } from './parts';
import { sizes, k } from './tokens';
import { again, useMap } from './useMap';
import { placeName } from './words';

function Band({ title, sub, onPress, testID }: { title: string; sub: string; onPress: () => void; testID: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <Tap testID={testID} label={`${title}. ${sub}`} onPress={onPress} down={styles.down} style={styles.band}>{roomy ? null : <View style={styles.person}><View style={styles.fill}><Person id={STANDS} playing={false} phase={still} label="A person standing" /></View></View>}<View style={styles.words}><Txt role="sectionTitle">{title}</Txt><Txt tone="soft">{sub}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}
export function OnToday() {
  const { s, go, set } = useForm(), map = useMap(), open = () => go(map.ready ? 'check-map' : 'check-before'); if (s.profile.onHold) return null;
  if (map.applied && map.again && map.again <= TODAY) return <Band testID="today-check" title="See what’s new in you" sub="Five weeks on. The same places, one at a time." onPress={() => { set(again); go('check-before'); }} />;
  if (map.applied || (map.finished && map.full)) return map.applied ? null : <Band testID="today-check" title="Your map is filled in" sub="See what it changes in your plan." onPress={() => go('check-map')} />;
  if (map.unwell) return <Band testID="today-check" title="A map of you" sub="It’s kept for when you feel well." onPress={() => go('check-map')} />;
  const half = map.next && map.more.drafts?.[map.next.id];
  if (!map.doneCount && !half) return <Band testID="today-check" title="Find your starting point" sub="One place a day is fine." onPress={open} />;
  return <Band testID="today-check" title="A map of you" sub={map.next ? `${half ? 'Go on with' : 'Next, if you like:'} ${placeName[map.next.id].toLowerCase()}, about ${plural(map.next.minutes, 'minute')}.` : 'See what it says.'} onPress={open} />;
}
export function OnPlan() {
  const { go } = useForm(), map = useMap(); if (!map.applied) return null;
  const n = map.changes.filter((c) => c.check && !(map.more.keep ?? []).includes(c.from.key)).length;
  return <View style={{ gap: space.s8 }}><Link icon="calendar-days" testID="plan-again" title={`Next check, ${sayDay(map.again!)}`} sub="The same places, then and now side by side" onPress={() => go('check-again')} color="aqua" /><Link icon="person-standing" testID="plan-map" title={`${plural(n, 'movement')} follow${n === 1 ? 's' : ''} your map`} sub="See each one, or put the old plan back" onPress={() => go('check-change')} color="leafDeep" /></View>;
}
export function OnProgress() {
  const { go } = useForm(), map = useMap(); if (!map.doneCount && !map.more.earlier) return null;
  return <Band testID="progress-map" title="A map of you" sub={map.more.earlier ? 'Then and now, place by place.' : `${plural(map.filled, 'place')} filled in. Tap to read it.`} onPress={() => go('check-map')} />;
}
const useStyles = makeStyles(({ narrow }) => ({ band: { ...sizes.band, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: wash.leafDeep, paddingRight: space.s16, paddingLeft: space.s8, minHeight: k.todayHigh, overflow: 'hidden' }, down: { backgroundColor: wash.aquaDeep }, person: { width: narrow ? space.s64 : k.today, height: k.todayHigh }, fill: { position: 'absolute', top: 0, left: -space.s16, right: -space.s16, bottom: 0 }, words: { flex: 1, minWidth: 0, gap: space.s4, paddingVertical: space.s16, paddingLeft: space.s8 } }));
