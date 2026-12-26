// Swap and add. Both show the movement itself, so choosing is by looking, not by reading. The pause sheet belongs to
// the workout and is drawn there.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EXERCISE_LIST, exercise, setText, type Area, type Exercise } from '../session/catalog';
import { activePlan } from '../session/model';
import { useStage } from '../session/stage';
import { Mover } from './figure';
import { paintOn } from './figure.tokens';
import type { ScreenProps } from './index';
import { Drop, Shove } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, R, S } from './tokens';
import { PLAN as P } from './plan.tokens';
import { BigButton, Chip, Sheet, Squash, Txt } from './ui';

export function ExerciseOverlay({ state, act }: ScreenProps) {
  if (state.overlay?.kind === 'swap') return <SwapSheet state={state} act={act} move={state.overlay.move} />;
  if (state.overlay?.kind === 'add') return <AddSheet state={state} act={act} />;
  return null;
}

/** Why this one: what it asks of you, in plain words. */
function reason(item: Exercise, first: boolean): string {
  const kit = item.held === 'none' ? 'No weights needed' : item.held === 'pair' ? 'Two dumbbells' : 'One dumbbell';
  return first ? `The gentlest. ${kit}.` : `${kit}.`;
}

function SwapSheet({ state, act, move }: ScreenProps & { move: number }) {
  const { large } = useStage();
  const plan = activePlan(state);
  const from = exercise(plan.moves[move].exercise);
  const block = blockFor(move);
  const logged = state.session && !state.editing ? state.session.logged.filter((set) => set.move === move).length : 0;
  const close = () => act({ type: 'close-overlay' });
  return (
    <Sheet testID="t05-swap" title={`Swap ${from.name.toLowerCase()}`} onClose={close} fill={block.fill} on={block.on} closeLabel={`Keep ${from.name.toLowerCase()}`}>
      <Txt as="body" color={block.on} style={o.intro}>These do the same job. The gentlest comes first.{logged ? ` The ${logged === 1 ? 'set' : `${logged} sets`} you already did with ${from.name.toLowerCase()} would be taken out.` : ''}</Txt>
      <View style={o.choices}>
        {from.swaps.map((id, index) => {
          const item = exercise(id);
          const there = plan.moves.some((other) => other.exercise === id);
          return (
            <Shove key={id} from={index % 2 ? 160 : -160} delay={(index + 1) * M.dropStep}>
              <Squash testID={`t05-swap-${id}`} accessibilityLabel={`${item.name}. ${reason(item, index === 0)} ${setText(id, item.start)}${there ? '. Already in this workout' : ''}`} accessibilityHint={`Puts it in place of ${from.name}`}
                onPress={() => act({ type: 'swap', move, to: id })} style={[o.choice, large && o.choiceLarge, { backgroundColor: block.deep }]}>
                <Mover exerciseId={id} width={P.sheet.choiceFigureW} height={P.sheet.choiceFigureH} paint={paintOn(block.fill)} floor={false} />
                <View style={o.choiceWords}>
                  <Txt as="lead" color={block.on}>{item.name}</Txt>
                  <Txt as="body" color={block.on}>{reason(item, index === 0)}</Txt>
                  {there ? <Txt as="smallStrong" color={block.on}>Already in this workout</Txt> : null}
                </View>
              </Squash>
            </Shove>
          );
        })}
      </View>
      <BigButton small label={`Keep ${from.short.toLowerCase()}`} icon="x" fill={block.on} color={block.fill} onPress={close} style={o.keep} />
    </Sheet>
  );
}

const AREAS: readonly { id: Area; label: string }[] = [{ id: 'legs', label: 'Legs' }, { id: 'push', label: 'Push' }, { id: 'pull', label: 'Pull' }, { id: 'core', label: 'Core' }];

function AddSheet({ state, act }: ScreenProps) {
  const { width, large } = useStage();
  const [area, setArea] = useState<Area>('legs');
  const plan = activePlan(state);
  const block = blockFor(plan.moves.length);
  const tile = large ? width - S.gutter * 2 : (width - S.gutter * 2 - P.sheet.gap) / 2;
  return (
    <Sheet testID="t05-add" title="Add an exercise" onClose={() => act({ type: 'close-overlay' })}>
      <View accessibilityRole="tablist" style={o.areas}>{AREAS.map((item) => <Chip key={item.id} role="tab" label={item.label} selected={item.id === area} onPress={() => setArea(item.id)} on={block.fill} onColor={block.on} />)}</View>
      <View style={o.grid}>
        {EXERCISE_LIST.filter((item) => item.area === area).map((item, index) => {
          const there = plan.moves.some((move) => move.exercise === item.id);
          return (
            <Drop key={item.id} from={90} tilt={index % 2 ? 5 : -5} delay={index * M.dropStep} style={{ width: tile }}>
              <Squash testID={`t05-add-${item.id}`} accessibilityLabel={`Add ${item.name}, ${setText(item.id, item.start)}${there ? ', already in this workout' : ''}`} onPress={() => act({ type: 'edit-add', exercise: item.id })} style={o.tile}>
                <View style={o.tilePicture}>
                  <Shape name={block.shape === 'arch' ? 'hill' : block.shape} size={P.sheet.tileShape} fill={block.fill} style={o.tileShape} />
                  <Mover exerciseId={item.id} width={tile} height={P.sheet.tileFigureH} paint={paintOn(block.fill)} floor={false} />
                </View>
                <Txt as="strong" center>{item.name}</Txt>
                {there ? <Txt as="small" color={C.quiet} center>Already in</Txt> : null}
              </Squash>
            </Drop>
          );
        })}
      </View>
    </Sheet>
  );
}

const o = StyleSheet.create({
  intro: { paddingBottom: S.x12 },
  choices: { gap: P.sheet.gap },
  choice: { minHeight: P.sheet.choice, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', paddingLeft: S.x16, paddingRight: S.x24, gap: S.x8, overflow: 'hidden' },
  choiceLarge: { flexDirection: 'column', borderRadius: R.sheet, paddingVertical: S.x16 },
  choiceWords: { flex: 1 },
  keep: { alignSelf: 'flex-start', marginTop: S.x16 },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x8, paddingBottom: S.x16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: P.sheet.gap, rowGap: S.x20 },
  tile: { alignItems: 'center', gap: S.x6 },
  tilePicture: { width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  tileShape: { position: 'absolute', bottom: 0 },
});
