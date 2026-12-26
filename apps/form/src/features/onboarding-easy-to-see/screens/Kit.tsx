// Place and kit. What you have stands on the shelf; choosing a place says what that means for the moves.
import { StyleSheet, View } from 'react-native';
import { Thing, type ThingName } from '../art/Thing';
import { useLook } from '../look';
import { buildPlan, KIT, toggle, type Kit, type Place } from '../model';
import { Settle, Tile } from '../parts';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Chip, Heading, So, Sub } from './bits';
import { page as P } from './screentokens';

const PLACES: readonly { id: Place; title: string; art: ThingName }[] = [
  { id: 'home', title: 'Home', art: 'house' }, { id: 'gym', title: 'Gym', art: 'gym' }, { id: 'both', title: 'Both', art: 'houseAndGym' },
];
const PICTURE: Record<Kit, ThingName> = { chair: 'chair', dumbbells: 'dumbbells', bands: 'band', kettlebell: 'kettlebell', machines: 'machine' };

export function KitStep({ a, set }: StepProps) {
  const look = useLook();
  const { c } = look;
  const kit = KIT.filter((item) => a.kit.includes(item.id));
  const loaded = buildPlan(a).moves.filter((move) => move.tool !== 'none').length;
  const total = buildPlan(a).moves.length;
  const size = Math.min(P.shelfItem, (look.width - M.gutter * 2) / Math.max(3.6, kit.length) + 6);
  return (
    <View>
      <Heading title="Where will it be?" />
      <View accessibilityRole="radiogroup" style={look.roomy ? s.column : s.places}>
        {PLACES.map((place) => (
          <Tile key={place.id} title={place.title} on={a.place === place.id} across={look.roomy} testID={`ets-place-${place.id}`} style={look.roomy ? null : s.place}
            onPress={() => set({ place: place.id })} art={<Thing name={place.art} size={P.placeArt * (look.small ? 0.8 : 1)} />} />
        ))}
      </View>
      <View style={s.gap}><Sub>What’s within reach?</Sub></View>
      <View style={s.shelf} accessible accessibilityLabel={kit.length ? `On your shelf: ${kit.map((item) => item.label).join(', ')}` : 'Your shelf is empty. That’s fine.'}>
        <View style={s.items}>
          {kit.map((item) => <Settle key={item.id} from={1.45} style={s.item}><Thing name={PICTURE[item.id]} size={size} /></Settle>)}
        </View>
        <View style={[s.board, { backgroundColor: c.art.wood, borderColor: c.outline, borderWidth: c.edgeWidth }]} />
      </View>
      <View style={s.chips}>
        {KIT.map((item) => <Chip key={item.id} label={item.label} on={a.kit.includes(item.id)} onPress={() => set({ kit: toggle(a.kit, item.id) })} testID={`ets-kit-${item.id}`} />)}
      </View>
      <So testID="ets-so" text={loaded ? `${loaded} of your ${total} moves use kit.` : 'Every move works with just you. No kit needed.'} />
    </View>
  );
}

const s = StyleSheet.create({
  places: { flexDirection: 'row', gap: M.tight + 2 },
  place: { flex: 1 },
  column: { gap: M.gap - 4 },
  gap: { paddingTop: M.gap },
  shelf: { minHeight: P.shelfHeight, justifyContent: 'flex-end', marginBottom: M.gap },
  items: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' },
  item: { marginBottom: P.shelfOverlap },
  board: { height: P.shelfBoard, borderRadius: P.shelfBoard / 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: P.chipGap },
});
