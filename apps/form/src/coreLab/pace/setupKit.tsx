import { Image, StyleSheet, View } from 'react-native';
import type { Profile } from '../contract';
import { p, Txt, useLarge } from './kit';
import { weightWord } from './model';
import { u } from './setup.tokens';
import { Answers, Fresh, Segments, useShort, type Setup } from './setupParts';
import { pictureOf, shotFor } from './Still';

export const kitNames: Record<Profile['equipment'], string> = { bodyweight: 'Just bodyweight', dumbbells: 'Dumbbells', gym: 'Full gym' };
export const kitDetails: Record<Profile['equipment'], string> = {
  bodyweight: 'A bit of floor and a wall are plenty.', dumbbells: 'A pair at home is all you need.', gym: 'Benches, racks and more weight.',
};
const kits = ['bodyweight', 'dumbbells', 'gym'] as const;
export const kitOptions = kits.map(value => ({ value, title: kitNames[value], detail: kitDetails[value] }));

export const units = [{ value: 'lb', text: 'Pounds', spoken: 'Pounds, lb' }, { value: 'kg', text: 'Kilograms', spoken: 'Kilograms, kg' }] as const;
export const UnitSwitch = ({ unit, change }: { unit: Profile['unit']; change(unit: Profile['unit']): void }) =>
  <Segments label="Weight units" id="unit" options={units} value={unit} choose={change} />;

/** What is to hand, with one exercise from the plan shown the way it would be done with it. */
export function KitAnswers({ profile, plan, update }: Setup) {
  const large = useLarge();
  const short = useShort();
  const shown = plan.moves.find(move => move.kg > 0) ?? plan.moves[0];
  const size = short ? u.show.tiny : large ? u.show.small : u.show.large;
  const picture = shown && shotFor(shown.movement, shown.id === 'goblet' && shown.kg > 0);
  return (
    <>
      {shown && picture && (
        <View style={s.show}>
          <Fresh on={picture} from="right"><Image source={pictureOf(picture)} style={{ width: size, height: size }} accessible={false} /></Fresh>
          <View style={s.words} accessibilityLiveRegion="polite">
            <Txt role="detail" color={p.theme.muted}>In your plan</Txt>
            <Fresh on={`${shown.id}${shown.kg}${profile.unit}`}>
              <Txt role="title">{shown.name}</Txt>
              <Txt>{weightWord(shown.kg, profile.unit)}</Txt>
            </Fresh>
          </View>
        </View>
      )}
      <Answers label="Equipment" id="equipment" value={profile.equipment} choose={equipment => update({ equipment })} options={kitOptions} />
      {profile.equipment !== 'bodyweight' && <UnitSwitch unit={profile.unit} change={unit => update({ unit })} />}
    </>
  );
}

const s = StyleSheet.create({
  show: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  words: { flex: 1, gap: p.space.xxs },
});
