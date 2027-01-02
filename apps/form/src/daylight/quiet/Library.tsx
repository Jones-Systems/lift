// Every movement. The parts of the body stand down the left side like the thumb index of a book, and the page beside them carries the name of
// the part that is open. Searching is one large line over both.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Family, Gear, MovementItem } from '../../movements/contract';
import { aboutPain, movements, searchMovements } from '../../movements/data/movements';
import { levelName } from '../../movements/data/levels';
import { families, familyName, gearChoices, gearLine, gearName } from '../../movements/find';
import { answerFor } from '../../whole/core/care';
import { plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Aside, BigField } from './big';
import { BackWord, Ground, Link, Links, partsOf, Serif, Steady, useGutter, Words } from './parts';
import { hair, k, line, rail } from './tokens';

type Of = Family | 'favorites';
const list: readonly { id: Of; label: string }[] = [...families.map((id) => ({ id, label: familyName[id] })), { id: 'favorites', label: 'Saved' }], gears: readonly { id: Gear | 'none' | 'any'; label: string }[] = [{ id: 'any', label: 'Anything' }, ...gearChoices.map((id) => ({ id, label: gearName[id] }))];
export function Library({ p }: { p: Params }) {
  const { s, go, back, mine } = useForm(), styles = useStyles(), edge = useGutter(), spot = useSpot(), { roomy, narrow, short } = useLook(), [kept, keep] = mine<{ of: Of; gear: Gear | 'none' | 'any' }>('quietLibrary', { of: 'legs', gear: 'any' }), [query, setQuery] = useState(p.q ?? ''), asked = query.trim(), hurts = aboutPain(asked), flat = roomy || narrow, name = kept.of === 'favorites' ? 'Saved' : familyName[kept.of];
  const found = useMemo(() => searchMovements(movements.filter((m) => asked || kept.of !== 'favorites' || s.favorites.includes(m.id)), { query: asked, family: asked || kept.of === 'favorites' ? null : kept.of, gear: asked || kept.gear === 'any' ? null : kept.gear, muscle: null, level: null }), [asked, kept.gear, kept.of, s.favorites]);
  // What someone can't do is left out and said so. They can still look it up by name.
  const items = found.filter((m) => asked || answerFor(s, m.id).is !== 'never' || s.profile.onHold).sort((a, b) => (asked ? 0 : a.level - b.level)), out = found.length - items.length;
  return <View testID="library" style={styles.page}><Ground /><View style={{ paddingTop: spot.top, paddingHorizontal: edge }}>{spot.canBack ? <BackWord onPress={back} /> : null}
      <View style={styles.find}><View style={styles.grow}><BigField as={short ? 'cueShort' : 'cue'} label="Search movements" placeholder={narrow || roomy ? 'Find a movement' : `Find one of ${movements.length} movements`} value={query} onChangeText={setQuery} testID="find" /></View>{asked ? <Link testID="find-clear" label="Clear" spoken="Clear the search" onPress={() => setQuery('')} /> : null}</View>
      {flat && !asked ? <Words label="Part of the body" testID="family" options={list} value={kept.of} onChange={(of) => keep({ of })} /> : null}</View>
    <View style={styles.both}>{flat || asked ? null : <ScrollView style={styles.rail} contentContainerStyle={[styles.railRoom, { paddingLeft: edge }]} accessibilityRole="tablist" accessibilityLabel="Part of the body">{list.map((x) => { const on = x.id === kept.of; return <Tap key={x.id} role="tab" chosen={on} testID={`family-${x.id}`} label={x.label} onPress={() => keep({ of: x.id })} style={[styles.railWord, on && styles.railOn]}><Steady to={1.15}><Txt role="bodyStrong" tone={on ? 'action' : 'soft'}>{x.label}</Txt></Steady></Tap>; })}</ScrollView>}
      <ScrollView key={asked ? 'asked' : kept.of} testID="library-scroll" keyboardShouldPersistTaps="handled" style={styles.grow} contentContainerStyle={{ paddingLeft: flat || asked ? edge : space.s16, paddingRight: edge, paddingTop: space.s12, paddingBottom: spot.bottom + space.s24 }}>
        {hurts ? <Aside tone="care"><Txt role="bodyStrong" tone="care">Something hurts?</Txt><Txt>Show us where, and we’ll work around it. We can’t pick a movement to treat pain.</Txt><Links><Link testID="find-sore" label="Show where" onPress={() => go('sore')} /></Links></Aside> : <>
          <View style={styles.name}><Serif as={short ? 'title' : 'count'} cap={1.05} accessibilityRole="header">{asked ? `${items.length}` : name}</Serif><Txt tone="soft">{asked ? items.length === 1 ? 'match' : 'matches' : plural(items.length, 'movement')}</Txt></View>
          {asked ? null : <Words label="With" testID="gear" options={gears} value={kept.gear} onChange={(gear) => keep({ gear })} />}
          {items.length ? items.map((m) => <One key={m.id} m={m} />) : <Txt style={styles.none}>{asked ? `Nothing for “${asked}”. Try a part of the body, like legs or back.` : kept.of === 'favorites' ? 'Make a movement a favorite, and it waits here.' : 'Nothing here with that. Try “Anything”.'}</Txt>}
          {out && !asked ? <Links style={styles.none}><Link tone="care" testID="left-out" label={`${plural(out, 'movement')} left out for you`} onPress={() => go('limits')} /></Links> : null}</>}</ScrollView></View></View>;
}
function One({ m }: { m: MovementItem }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), a = answerFor(s, m.id), care = a.is === 'help' ? a.help : a.is === 'yes' ? null : a.why, star = s.favorites.includes(m.id);
  return <Tap testID={`move-${m.id}`} label={`${m.name}. ${partsOf(m.id)}. ${gearLine(m.gear)}. ${levelName[m.level]}${care ? `. ${care}` : ''}${star ? '. A favorite' : ''}`} onPress={() => go('movement', { id: m.id })} style={styles.one}>{roomy ? null : <Pic id={m.id} box={k.picMid} playing={false} plain />}<View style={styles.grow}><Serif as="name" cap={1.3}>{m.name}</Serif><Txt role="meta" tone={care ? 'care' : 'soft'}>{care ?? partsOf(m.id)}</Txt></View>{star ? <Icon name="star" tone="action" box={k.tick} /> : null}</Tap>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, find: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s12 }, both: { flex: 1, flexDirection: 'row' }, rail: { flexGrow: 0 }, railRoom: { paddingTop: space.s20 },
  railWord: { minHeight: k.tap, minWidth: k.goal, justifyContent: 'center', borderRightWidth: line.thin, borderRightColor: rail, paddingRight: space.s12 + line.heavy - line.thin }, railOn: { borderRightWidth: line.heavy, borderRightColor: c.action, paddingRight: space.s12 },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s12 }, one: { minHeight: k.dayRow, flexDirection: 'row', alignItems: 'center', gap: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s4 }, none: { paddingTop: space.s16 },
}));
