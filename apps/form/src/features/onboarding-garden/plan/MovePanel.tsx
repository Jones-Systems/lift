// What opens when you tap a movement: the figure moving with its cues beside it, every set, why it is here, and a way
// to swap it.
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

export function MovePanel({ move, answers, playing, width, onSwap }: { move: Move; answers: Answers; playing: boolean; width: number; onSwap?: (index: number) => void }) {
  const { clear, reduceMotion, large, color } = useGardenUi();
  const figure = figureFor(move, answers);
  const chosen = move.options.indexOf(move.name);
  const beside = !large && !reduceMotion && !clear;
  const size = beside ? Math.min(P.panel.figure, width * 0.54) : Math.min(P.panel.figureWide, width * 0.8);
  return (
    <View style={s.stack} testID={`garden-panel-${move.id}`}>
      <View style={beside ? s.beside : s.above}>
        {reduceMotion ? <StartFinish figure={figure} size={width * 0.46} label={move.name} />
          : <MoveFigure key={figure.clip.id + figure.held} figure={figure} size={size} playing={playing} label={`${move.name}, shown moving`} />}
        <View style={[s.cues, beside ? s.fill : s.full]}>
          {move.cues.map((cue, i) => (
            <View key={cue} style={s.cue}>
              <View style={[s.dot, { backgroundColor: i % 2 ? color.leafLight : color.leaf }]} />
              <Txt role={beside ? 'small' : 'body'} style={s.fill}>{cue}</Txt>
            </View>
          ))}
        </View>
      </View>
      <SetSteps key={move.name} sets={move.sets} />
      {isLoaded(move) ? <Txt role="small" tone="soft">{`Weights are a light starting guess${figure.held === 'both' ? ', one in each hand' : figure.held === 'shared' ? ', one weight held in both hands' : ''}. You can change them before every set.`}</Txt> : null}
      <View style={s.why}>
        <PartMark part={move.eased ? 'cane' : 'sprout'} size={P.mark.mid} clear={clear} />
        <View style={s.fill}>
          {move.eased ? <Txt role="strong">{`${move.eased}.`}</Txt> : null}
          <Txt role={move.eased ? 'small' : 'body'} tone="soft">{move.why}</Txt>
        </View>
      </View>
      {onSwap && move.options.length > 1 ? (
        <View style={s.swap}>
          <Txt role="label" accessibilityRole="header">Swap it for something that suits you</Txt>
          <View style={s.options} accessibilityRole="radiogroup">
            {move.options.map((name, i) => <Seed key={name} compact style={s.fits} index={i + 1} title={name} chosen={i === chosen} onPress={() => onSwap(i)} testID={`garden-swap-${move.id}-${i}`} />)}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  /** Long names wrap inside the seed instead of running off the edge. */
  fits: { flexShrink: 1 },
  full: { alignSelf: 'stretch' },
  stack: { gap: P.panel.gap },
  beside: { flexDirection: 'row', alignItems: 'center', gap: space.s10 },
  above: { alignItems: 'center', gap: space.s12 },
  cues: { gap: space.s10 },
  cue: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8 },
  dot: { width: P.cue.dot, height: P.cue.dot, borderRadius: P.cue.dot, borderTopLeftRadius: space.s2, marginTop: P.cue.drop },
  why: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s10 },
  swap: { gap: space.s8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
});
