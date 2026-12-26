// Stand-ins for one move, best first, each shown moving with a few plain words on why it suits.
import { View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { EXERCISE_LIST, EXERCISES } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { Figure, Halo, Icon, Press, Txt, useLight, useScale10 } from './kit';
import { areaLight, g, k, size10 } from './kit.tokens';
import { sw, swap } from './Swap.tokens';

/** A move's name inside a sentence. */
const inWords = (name: string) => name.toLowerCase().replace('romanian', 'Romanian');
/** What each move is good for when it stands in for another. */
const WHY: Record<string, string> = {
  'goblet-squat': 'One dumbbell held close keeps you tall and steady.',
  'floor-press': 'The floor catches your elbows, so your shoulders can relax.',
  'supported-row': 'One hand on your knee takes the strain off your back.',
  'romanian-deadlift': 'A long, easy bend at the hips, with weights you choose.',
  'calf-raise': 'Small and simple, right beside a wall.',
  'overhead-press': 'You stand up for this one, and light weights are plenty.',
  'push-up': 'No weights at all. The floor is enough.',
  'wall-push-up': 'The gentlest push there is. Just you and a wall.',
  squat: 'No weights, the same smooth sit and stand.',
  'split-squat': 'One leg at a time, and good for your balance.',
  'glute-bridge': 'You lie down for this one. It is kind to knees.',
  'dead-bug': 'Lying down, slow, and easy on your grip.',
  'forearm-plank': 'Stay still, breathe, and let your middle work.',
  'bicep-curl': 'Simple and steady, and your arms still pull.',
};

function Option({ id, from, index, onPick }: { id: string; from: string; index: number; onPick: () => void }) {
  const { narrow } = useStage();
  const { large } = useScale10();
  const exercise = EXERCISES[id];
  const color = areaLight[exercise.area];
  const best = index === 0;
  const closest = best && EXERCISES[from].swaps.includes(id);
  const right = index % 2 === 1 && !large;
  const size = (best ? swap.first : swap.other) * (narrow ? swap.narrow : 1);
  const same = exercise.feel === EXERCISES[from].feel;
  const why = WHY[id] ?? exercise.cue;
  const place = same ? `Works the same place: ${exercise.feel.toLowerCase()}.` : `You’ll feel it here: ${exercise.feel.toLowerCase()}.`;
  // The light under each one comes up in turn, best first.
  const near = useLight(true, 700, 160 + index * 170);
  const glow = useAnimatedStyle(() => ({ opacity: 0.25 + near.value * 0.75, transform: [{ scale: 0.5 + near.value * 0.5 }] }));
  const align = right ? 'right' : 'left';
  return (
    <Press onPress={onPick} label={`Swap in ${exercise.name}. ${closest ? 'Closest match. ' : ''}${why} ${place}`} radius={40} ring={color} testID={`t10-pick-${id}`}
      style={[sw.option, right && sw.back, large && sw.tall]}>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[sw.art, { height: size }]}>
        <Reanimated.View style={[k.absolute, glow]}><Halo size={size * swap.halo} color={color} opacity={0.5} /></Reanimated.View>
        <Figure exerciseId={id} size={size} turnable={false} start={right ? -0.4 : 0.35} />
      </View>
      <View style={large ? sw.tallWords : sw.words}>
        {closest ? <Txt role="label" color={g.mint} align={align}>Closest match</Txt> : null}
        <Txt role="heading" align={align}>{exercise.name}</Txt>
        <Txt color={g.soft} align={align}>{why}</Txt>
        <Txt role="label" color={color} align={align}>{place}</Txt>
        <View style={[sw.pick, best && sw.pickFirst, { alignSelf: right ? 'flex-end' : 'flex-start' }]}>
          {narrow ? null : <Icon name="repeat" size={size10.iconSmall} color={best ? g.dark : g.ink} />}
          <Txt role="strong" color={best ? g.dark : g.ink}>Swap it in</Txt>
        </View>
      </View>
    </Press>
  );
}
/** The best stand-ins that are not in the workout yet. When those run out, others of the same kind take their place. */
function choices(exerciseId: string, inside: readonly string[]): string[] {
  const free = (id: string) => id !== exerciseId && !inside.includes(id);
  const best = EXERCISES[exerciseId].swaps.filter(free);
  const alike = EXERCISE_LIST.filter((one) => one.area === EXERCISES[exerciseId].area && free(one.id) && !best.includes(one.id)).map((one) => one.id);
  return best.length >= swap.least ? best : [...best, ...alike].slice(0, swap.least);
}
/** Good stand-ins for one move, shown moving, best first. `inside` lists the moves the workout already has. */
export function SwapList({ exerciseId, inside = [], onPick }: { exerciseId: string; inside?: readonly string[]; onPick: (id: string) => void }) {
  const list = choices(exerciseId, inside);
  return (
    <View style={sw.list}>
      <Txt color={g.soft}>{list.length ? `In place of ${inWords(EXERCISES[exerciseId].name)}. Your set count stays the same.` : 'Every move like this one is already in your workout.'}</Txt>
      {list.map((id, index) => <Option key={id} id={id} from={exerciseId} index={index} onPick={() => onPick(id)} />)}
    </View>
  );
}
