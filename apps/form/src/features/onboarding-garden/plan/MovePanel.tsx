// What opens when you tap a movement: the figure moving, how to do it, every set, why it is here, and a way to swap it.
import { StyleSheet, View } from 'react-native';
import { PartMark } from '../garden/FlowerMark';
import type { Answers, Move } from '../model';
import { space } from '../tokens';
import { Seed, Txt, useGardenUi } from '../ui';
import { figureFor } from './figures';
import { MoveFigure, StartFinish } from './MoveFigure';
import { SetSteps } from './parts';
import { plan as P } from './plantokens';
import { isLoaded } from './words';

export function MovePanel({ move, answers, playing, small, onSwap }: { move: Move; answers: Answers; playing: boolean; small: boolean; onSwap?: (index: number) => void }) {
  const { clear, reduceMotion, large, color } = useGardenUi();
  const figure = figureFor(move, answers);
  const size = small ? P.panel.figureSmall : P.panel.figure;
  const chosen = move.options.indexOf(move.name);
  const beside = !large && !reduceMotion;
  return (
    <View style={s.stack} testID={`garden-panel-${move.id}`}>
      <View style={beside ? s.beside : s.stack}>
        <View style={s.stage}>
          {reduceMotion ? <StartFinish figure={figure} size={size * 0.78} label={move.name} />
            : <MoveFigure key={figure.clip.id + figure.held} figure={figure} size={size} playing={playing} label={`${move.name}, shown moving`} />}
        </View>
      </View>
      <View style={s.cues}>
        {move.cues.map((cue, i) => (
          <View key={cue} style={s.cue}>
            <View style={[s.dot, { backgroundColor: i % 2 ? color.leafLight : color.leaf }]} />
            <Txt style={s.fill}>{cue}</Txt>
          </View>
        ))}
      </View>
      <SetSteps key={move.name} sets={move.sets} />
      {isLoaded(move) ? <Txt role="small" tone="soft">These weights are a light starting guess{figure.held === 'both' ? ', one in each hand' : ''}. You can change them before every set.</Txt> : null}
      <View style={s.why}>
        <PartMark part={move.eased ? 'cane' : 'sprout'} size={P.mark.mid} clear={clear} />
        <View style={s.fill}>
          {move.eased ? <Txt role="strong">{`${move.eased}.`}</Txt> : null}
          <Txt role={move.eased ? 'small' : 'body'} tone="soft">{move.why}</Txt>
        </View>
      </View>
      {onSwap && move.options.length > 1 ? (
        <View style={s.swap}>
          <Txt role="label" accessibilityRole="header">Would another suit you better?</Txt>
          <View style={s.options} accessibilityRole="radiogroup">
            {move.options.map((name, i) => <Seed key={name} compact index={i + 1} title={name} chosen={i === chosen} onPress={() => onSwap(i)} testID={`garden-swap-${move.id}-${i}`} />)}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: P.panel.gap },
  beside: { alignItems: 'center' },
  stage: { alignItems: 'center' },
  cues: { gap: space.s8 },
  cue: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s10 },
  dot: { width: P.cue.dot, height: P.cue.dot, borderRadius: P.cue.dot, borderTopLeftRadius: 1, marginTop: P.cue.dot },
  why: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s10 },
  swap: { gap: space.s8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
});
