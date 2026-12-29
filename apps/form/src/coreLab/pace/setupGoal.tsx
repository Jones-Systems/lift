import { StyleSheet, View } from 'react-native';
import type { FigureMovement } from '../../features/shared/illustration';
import type { Profile } from '../contract';
import { experience, goals } from '../intake/model';
import { p, Txt, useLarge } from './kit';
import { moveWords } from './model';
import { u } from './setup.tokens';
import { Answers, Fresh, useShort, type Setup } from './setupParts';
import { MoveThumb } from './Still';

/** Something that belongs to each aim: picking things up, lifting overhead, turning up again, and a steady stance. */
const does: Record<Profile['goal'], { movement: FigureMovement; detail: string }> = {
  everyday: { movement: 'hinge', detail: 'Lifting, carrying, stairs and getting up.' },
  strength: { movement: 'overhead', detail: 'More weight, a little at a time.' },
  consistency: { movement: 'squat', detail: 'Workouts that are easy to keep up.' },
  balance: { movement: 'split', detail: 'Steadier on your feet.' },
};

export function GoalAnswers({ profile, update }: Setup) {
  const large = useLarge();
  const short = useShort();
  return (
    <Answers label="Focus" id="goal" value={profile.goal} choose={goal => update({ goal })}
      options={goals.map(({ value, title }) => ({ value, title, detail: does[value].detail, art: large ? undefined : <MoveThumb movement={does[value].movement} size={short ? u.answer.art : u.answer.artTall} /> }))} />
  );
}

export const startDetails: Record<Profile['experience'], string> = {
  new: 'I’m learning the exercises.', returning: 'I’ve taken some time away.', regular: 'I already have a routine.',
};

/** Where someone is starting, and the first exercise that makes for them. */
export function StartAnswers({ profile, plan, update }: Setup) {
  const first = plan.moves[0];
  const short = useShort();
  return (
    <>
      <Answers label="Experience" id="experience" value={profile.experience} choose={value => update({ experience: value })}
        options={experience.map(({ value, title }) => ({ value, title, detail: startDetails[value], spoken: `${title}, ${startDetails[value]}` }))} />
      {first && (
        <View style={s.first}>
          <Fresh on={`${first.id}-${first.kg}`} from="right"><MoveThumb movement={first.movement} goblet={first.id === 'goblet'} size={short ? u.show.small : u.show.large * 0.8} /></Fresh>
          <View style={s.words} accessibilityLiveRegion="polite">
            <Txt role="detail" color={p.theme.muted}>You’d open with</Txt>
            <Fresh on={`${first.name} ${moveWords(first, profile.unit)}`}>
              <Txt role="title">{first.name}</Txt>
              {moveWords(first, profile.unit).split(' · ').map(fact => <Txt key={fact}>{fact}</Txt>)}
            </Fresh>
          </View>
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  first: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  words: { flex: 1, gap: p.space.xxs },
});
