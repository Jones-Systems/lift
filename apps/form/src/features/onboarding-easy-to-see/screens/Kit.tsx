// Place and kit. What you have stands on the shelf; choosing a place says what that means for the moves.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Thing, type ThingName } from '../art/Thing';
import { Say, useLook } from '../look';
import { buildPlan, KIT, toggle, type Answers, type Kit, type Place } from '../model';
import { Hop, Settle, Tick, Tile } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Heading, So, Sub } from './bits';
import { page as P } from './screentokens';

const PLACES: readonly { id: Place; title: string; art: ThingName }[] = [
  { id: 'home', title: 'Home', art: 'house' }, { id: 'gym', title: 'Gym', art: 'gym' }, { id: 'both', title: 'Both', art: 'houseAndGym' },
];
const PICTURE: Record<Kit, ThingName> = { chair: 'chair', dumbbells: 'dumbbells', bands: 'band', kettlebell: 'kettlebell', machines: 'machine' };

const GYM: readonly Kit[] = KIT.map((item) => item.id);

/** What the last change to the shelf did to the plan, by name. */
function shelfWords(a: Answers, last: Kit | null): string {
  const { moves } = buildPlan(a);
  const label = KIT.find((item) => item.id === last)?.label.toLowerCase();
  if (last && label) {
    if (!a.kit.includes(last)) return `No ${label}? Your plan works without.`;
    const move = moves.find((item) => (last === 'chair' ? item.chair : item.tool === last));
    return move ? `Your ${label} ${last === 'dumbbells' || last === 'machines' ? 'join' : 'joins'} in: ${move.name.toLowerCase()}.` : `Your ${label} can wait. Swap brings ${last === 'dumbbells' || last === 'machines' ? 'them' : 'it'} in.`;
  }
  const using = moves.filter((move) => move.tool !== 'none').length;
  return using ? `${using} of your ${moves.length} moves use what’s here.` : 'Every move works with just you.';
}

export function KitStep({ a, set }: StepProps) {
  const look = useLook();
  const [last, setLast] = useState<Kit | null>(null);
  /** What stood on the shelf before a gym filled it, for anyone who changes their mind. */
  const home = useRef<readonly Kit[]>(a.place === 'gym' || a.place === 'both' ? ['chair'] : a.kit);
  const pick = (id: Kit) => { set({ kit: toggle(a.kit, id) }); setLast(id); };
  const choose = (place: Place) => {
    const had = a.place === 'gym' || a.place === 'both';
    const has = place !== 'home';
    if (has && !had) home.current = a.kit;
    set({ place, kit: has && !had ? GYM : !has && had ? home.current : a.kit });
    setLast(null);
  };
  return (
    <View>
      <Heading title="Where will you train?" />
      <View accessibilityRole="radiogroup" style={look.roomy ? s.column : s.places}>
        {PLACES.map((place) => (
          <Tile key={place.id} title={place.title} on={a.place === place.id} across={look.roomy} testID={`ets-place-${place.id}`} style={look.roomy ? null : s.place}
            onPress={() => choose(place.id)} art={<Thing name={place.art} size={P.placeArt * (look.small ? 0.8 : 1)} />} />
        ))}
      </View>
      <View style={s.gap}><Sub>What’s within reach?</Sub></View>
      {look.roomy ? (
        <View style={s.column}>
          {KIT.map((item) => (
            <Tile key={item.id} title={item.label} on={a.kit.includes(item.id)} role="checkbox" across testID={`ets-kit-${item.id}`} onPress={() => pick(item.id)}
              art={<Thing name={PICTURE[item.id]} size={P.placeArt * (look.small ? 0.5 : 1)} />} />
          ))}
        </View>
      ) : [KIT.slice(0, 3), KIT.slice(3)].map((row, i) => (
        <View key={i} style={s.shelf}>
          <View style={s.items}>
            {row.map((item) => <OnShelf key={item.id} label={item.label} picture={PICTURE[item.id]} on={a.kit.includes(item.id)} width={(look.width - M.gutter * 2) / row.length} onPress={() => pick(item.id)} testID={`ets-kit-${item.id}`} />)}
          </View>
        </View>
      ))}
      <So testID="ets-so" text={shelfWords(a, last)} />
    </View>
  );
}

/** One thing on the shelf. It stands in full colour when it is within reach, and as a pale shape while it is not. */
function OnShelf({ label, picture, on, width, onPress, testID }: { label: string; picture: ThingName; on: boolean; width: number; onPress: () => void; testID: string }) {
  const { c, small } = useLook();
  const size = Math.min(width - M.tight, small ? P.shelfItem * 0.8 : P.shelfItem);
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.item, { width, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <View>
        <Hop on={on} lift={on ? 16 : 0}><View style={on ? null : s.away}><Thing name={picture} size={size} /></View></Hop>
        <View style={s.mark}>{on ? <Settle from={1.12}><Tick size={P.shelfTick} color={c.onAction} back={c.action} /></Settle> : <View style={[s.ring, { borderColor: c.ink }]} />}</View>
      </View>
      <View style={[s.board, { backgroundColor: c.art.wood, borderColor: c.outline, borderTopWidth: c.edgeWidth, borderBottomWidth: c.edgeWidth }]} />
      <Say role="strong" color={c.ink} align="center" style={s.label}>{label}</Say>
    </Pressable>
  );
}

const s = StyleSheet.create({
  places: { flexDirection: 'row', gap: M.tight + 2 },
  place: { flex: 1 },
  column: { gap: M.gap - 4 },
  gap: { paddingTop: M.gap },
  shelf: { marginBottom: M.tight },
  items: { flexDirection: 'row' },
  item: { alignItems: 'center', justifyContent: 'flex-end' },
  away: { opacity: P.shelfAway, transform: [{ scale: P.shelfShy }], transformOrigin: 'bottom' },
  board: { height: P.shelfBoard, alignSelf: 'stretch', marginTop: P.shelfOverlap },
  label: { minHeight: P.shelfLabel, paddingTop: M.tight / 2 },
  mark: { position: 'absolute', top: 0, right: -P.shelfTick / 2 },
  ring: { width: P.shelfTick, height: P.shelfTick, borderRadius: P.shelfTick / 2, borderWidth: M.ring },
});
