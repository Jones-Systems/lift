// Where someone trains, in any combination, and what each place has. Under the list stands what that equipment puts in
// the first workout, so every tap shows what it is for.
import { StyleSheet, View } from 'react-native';
import { GEAR, GEAR_BY_PLACE, PLACES, USUAL_GYM, type Place } from '../gear';
import { Say, useLook } from '../look';
import { buildPlan, listed, toggle } from '../model';
import { Chip, Chips, Choice, Panel, Question, Wonder } from '../parts';
import { Credit, Person } from '../Person';
import { NO_KIT, questionOf } from '../questions';
import { M, person as P } from '../tokens';
import type { StepProps } from '../types';
import { MoveLine } from './When';

export function PlaceStep({ a, set }: StepProps) {
  const look = useLook();
  const pick = (place: Place) => {
    const places = toggle(a.places, place);
    // A gym starts from what most gyms have; the next page lets someone take things off.
    set({ places: PLACES.map((item) => item.id).filter((id) => places.includes(id)), ...(place === 'gym' && !a.gear.gym.length ? { gear: { ...a.gear, gym: USUAL_GYM } } : null) });
  };
  return (
    <View style={s.page}>
      <Question title={questionOf('place', a)}>Choose one, two or all three. You’ll get a version of your workout for each.</Question>
      <View style={s.list}>
        {PLACES.map((place) => <Choice key={place.id} role="checkbox" title={place.title} detail={place.detail} on={a.places.includes(place.id)} onPress={() => pick(place.id)} testID={`ets-place-${place.id}`} art={look.roomy && look.small ? null : <Person pose={place.pose} size={P.level} play={a.places.includes(place.id)} />} />)}
      </View>
      <Credit />
    </View>
  );
}

const WHY: Readonly<Record<Place, string>> = {
  home: 'Tap everything you have. We only choose moves you can do with it, or with nothing at all.',
  gym: 'These are in most gyms. Take off anything yours doesn’t have.',
  outdoors: 'Tap what’s there and what you’d bring. We only choose moves you can do with it, or with nothing at all.',
};

function Kit({ place, a, set, ask }: StepProps & { place: Place }) {
  const mine = a.gear[place], plan = buildPlan(a, place);
  const put = (next: typeof mine) => set({ gear: { ...a.gear, [place]: next } });
  const names = plan.moves.filter((move) => move.tool !== 'none').map((move) => move.name.toLowerCase());
  const warm = mine.map((id) => GEAR[id].warm).filter((word): word is string => !!word);
  const later = mine.filter((id) => GEAR[id].later).map((id) => GEAR[id].word);
  return (
    <View style={s.page}>
      <Question title={questionOf(`kit-${place}`, a)}>{WHY[place]}</Question>
      <Chips><Chip label="Nothing, just me" on={!mine.length} onPress={() => put([])} testID="ets-kit-none" /></Chips>
      {GEAR_BY_PLACE[place].map((group) => (
        <View key={group.title} style={s.group}>
          <Say role="strong">{group.title}</Say>
          <Chips>{group.items.map((id) => <Chip key={id} label={GEAR[id].label} on={mine.includes(id)} onPress={() => put(toggle(mine, id))} testID={`ets-kit-${id}`} />)}</Chips>
        </View>
      ))}
      <Panel testID="ets-kit-so">
        <Say role="strong">{names.length ? `So you’ll start with ${listed(names.slice(0, 3))}.` : 'So you’ll start with moves that need nothing.'}</Say>
        <MoveLine moves={plan.moves} />
        {warm.length ? <Say>{`Warm up on your ${listed(warm.slice(0, 2))}.`}</Say> : null}
        {later.length ? <Say>{`Your ${listed(later)} can come in once the first workouts show your strength.`}</Say> : null}
      </Panel>
      {place === 'gym' ? null : <Wonder label="Can I do it without equipment?" onPress={() => ask(NO_KIT)} testID="ets-ask-kit" />}
      <Credit />
    </View>
  );
}
export const HomeStep = (props: StepProps) => <Kit {...props} place="home" />;
export const GymStep = (props: StepProps) => <Kit {...props} place="gym" />;
export const OutdoorsStep = (props: StepProps) => <Kit {...props} place="outdoors" />;

const s = StyleSheet.create({ page: { gap: M.gap }, list: { gap: M.gap - M.hair }, group: { gap: M.tight } });
