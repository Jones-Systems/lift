// The same page, turned into an editor. Tap an exercise to change its sets, use the arrows to move it, and save from the
// bar that grows out of the tab bar.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { countSets, exercise, kgText, plural, setsText, type PlannedMove, type SetTarget, type Workout } from '../session/catalog';
import { useStage } from '../session/stage';
import type { ScreenProps } from './index';
import { Pop, Rise, Shove } from './motion';
import { Band, moveLine, OpenField, Sets } from './plan-band';
import { MakesRoom, steadyKeys } from './plan-scroll';
import { blockFor, C, R, S, SIZE } from './tokens';
import { PLAN as P } from './plan.tokens';
import { BigButton, RoundButton, Squash, Txt } from './ui';

export function Editor({ plan, open, act }: { plan: Workout; open: number | null } & Pick<ScreenProps, 'act'>) {
  const { width } = useStage();
  const total = countSets(plan.moves);
  const keys = steadyKeys(plan.moves.map((move) => move.exercise));
  return (
    <View>
      <View style={e.head}>
        <Txt as="title" accessibilityRole="header">Edit workout</Txt>
        <Pop key={`${total}-${plan.minutes}`} style={e.start}><Txt as="lead" color={C.quiet} accessibilityLiveRegion="polite">{plural(total, 'set')}, about {plan.minutes} minutes</Txt></Pop>
      </View>
      <View style={e.bands}>
        {plan.moves.map((move, index) => {
          const name = exercise(move.exercise).name;
          return (
            <MakesRoom key={keys[index]} open={open === index}>
              {open === index ? <EditMove move={move} index={index} count={plan.moves.length} act={act} /> : (
                <View style={e.row}>
                  <Band move={move} index={index} width={width - P.edit.tile * 2 - S.x4 - S.x8 - S.x12} line={setsText(move.sets)} icon="pencil" hint="Change its sets, reps and weight" testID={`t05-edit-move-${index}`} onPress={() => act({ type: 'open-move', move: index })} />
                  <View style={e.arrows}>
                    <RoundButton icon="chevron-up" label={`Move ${name} up`} disabled={index === 0} onPress={() => act({ type: 'edit-move', move: index, by: -1 })} />
                    <RoundButton icon="chevron-down" label={`Move ${name} down`} disabled={index === plan.moves.length - 1} onPress={() => act({ type: 'edit-move', move: index, by: 1 })} />
                  </View>
                </View>
              )}
            </MakesRoom>
          );
        })}
      </View>
      <MakesRoom><BigButton testID="t05-edit-add" label="Add an exercise" icon="plus" fill={C.dune} color={C.ink} onPress={() => act({ type: 'ask-add' })} style={e.add} /></MakesRoom>
    </View>
  );
}

function EditMove({ move, index, count, act }: { move: PlannedMove; index: number; count: number } & Pick<ScreenProps, 'act'>) {
  const block = blockFor(index);
  const item = exercise(move.exercise);
  return (
    <OpenField move={move} index={index} line={moveLine(move)} tight onClose={() => act({ type: 'open-move', move: null })}>
      <Sets>
        {move.sets.map((set, at) => (
          <Shove key={at} from={70}>
            <SetEditor set={set} at={at} each={item.each} last={at === move.sets.length - 1 && move.sets.length > 1}
              onChange={(field, by) => act({ type: 'edit-set', move: index, set: at, field, by })} onRemove={() => act({ type: 'edit-sets', move: index, by: -1 })} />
          </Shove>
        ))}
        {move.sets.length < 6 ? (
          <Squash testID={`t05-edit-add-set-${index}`} accessibilityLabel={`Add a set to ${item.name}`} onPress={() => act({ type: 'edit-sets', move: index, by: 1 })} hold={e.addSetHold} style={[e.addSet, { backgroundColor: block.deep }]}>
            <View style={[e.addSetDisc, { backgroundColor: block.on }]}><Icon name="plus" size={SIZE.icon} color={block.fill} /></View>
            <Txt as="strong" color={block.on} center>Add set</Txt>
          </Squash>
        ) : null}
      </Sets>
      <View style={e.tools}>
        <RoundButton icon="chevron-up" size={SIZE.buttonSmall} label={`Move ${item.name} up`} disabled={index === 0} fill={C.page} onPress={() => { act({ type: 'edit-move', move: index, by: -1 }); act({ type: 'open-move', move: index - 1 }); }} />
        <RoundButton icon="chevron-down" size={SIZE.buttonSmall} label={`Move ${item.name} down`} disabled={index === count - 1} fill={C.page} onPress={() => { act({ type: 'edit-move', move: index, by: 1 }); act({ type: 'open-move', move: index + 1 }); }} />
        <Tool label="Swap" icon="repeat" spoken={`Swap ${item.name}`} onPress={() => act({ type: 'ask-swap', move: index })} />
        <Tool label="Remove" icon="trash-2" spoken={`Remove ${item.name}`} onPress={() => act({ type: 'edit-remove', move: index })} />
      </View>
    </OpenField>
  );
}

function Tool({ label, icon, spoken, onPress }: { label: string; icon: 'repeat' | 'trash-2'; spoken: string; onPress: () => void }) {
  return (
    <Squash accessibilityLabel={spoken} onPress={onPress} hold={e.grow} style={e.tool}>
      <Icon name={icon} size={SIZE.iconSmall} color={C.ink} />
      <Txt as="strong">{label}</Txt>
    </Squash>
  );
}

function SetEditor({ set, at, each, last, onChange, onRemove }: { set: SetTarget; at: number; each: boolean; last: boolean; onChange: (field: 'reps' | 'kg', by: 1 | -1) => void; onRemove: () => void }) {
  const { fontScale } = useStage();
  return (
    <View style={[e.card, { width: P.edit.cardWidth * Math.min(1.4, fontScale) }]}>
      <View style={e.cardHead}>
        <Txt as="strong" color={C.quiet}>Set {at + 1}</Txt>
        {last ? <RoundButton icon="x" label={`Remove set ${at + 1}`} fill={C.clear} onPress={onRemove} /> : <View style={e.cardHeadRoom} />}
      </View>
      <Stepper field="reps" value={set.reps} text={`${set.reps} reps`} at={at} onChange={onChange} />
      <Stepper field="kg" value={set.kg} text={kgText(set.kg, each)} at={at} onChange={onChange} />
    </View>
  );
}

function Stepper({ field, value, text, at, onChange }: { field: 'reps' | 'kg'; value: number; text: string; at: number; onChange: (field: 'reps' | 'kg', by: 1 | -1) => void }) {
  const word = field === 'reps' ? 'reps' : 'weight';
  return (
    <View style={e.stepper}>
      <Pop key={value}><Txt as="lead" center tabular accessibilityLiveRegion="polite">{text}</Txt></Pop>
      <View style={e.stepperRow}>
        <Squash accessibilityLabel={`Less ${word}, set ${at + 1}`} disabled={field === 'reps' ? value <= 1 : value <= 0} onPress={() => onChange(field, -1)} hold={e.grow} style={[e.stepButton, (field === 'reps' ? value <= 1 : value <= 0) && e.off]}><Icon name="minus" size={SIZE.icon} color={C.ink} /></Squash>
        <Squash accessibilityLabel={`More ${word}, set ${at + 1}`} onPress={() => onChange(field, 1)} hold={e.grow} style={e.stepButton}><Icon name="plus" size={SIZE.icon} color={C.ink} /></Squash>
      </View>
    </View>
  );
}

/** Save and Cancel, always in reach: the tab bar swells to hold them. */
export function SaveBar({ act }: Pick<ScreenProps, 'act'>) {
  const { large } = useStage();
  return (
    <View pointerEvents="box-none" style={e.barWrap}>
      <Rise style={[e.bar, large && e.barLarge]}>
        <Squash testID="t05-edit-cancel" accessibilityLabel="Cancel" accessibilityHint="Keeps your workout as it was" onPress={() => act({ type: 'edit-cancel' })} hold={large ? undefined : e.grow} style={e.cancel}><Txt as="lead" color={C.cream} center>Cancel</Txt></Squash>
        <View style={large ? undefined : e.save}><BigButton testID="t05-edit-save" label="Save" icon="check" fill={C.sun} color={C.ink} onPress={() => act({ type: 'edit-save' })} /></View>
      </Rise>
    </View>
  );
}

const e = StyleSheet.create({
  head: { paddingHorizontal: S.gutter, paddingTop: P.week.titleTop, paddingBottom: S.x16 },
  start: { alignSelf: 'flex-start' },
  grow: { flex: 1 },
  off: { opacity: SIZE.offOpacity },
  bands: { gap: P.band.gap },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.x8 },
  arrows: { flexDirection: 'row', gap: S.x4 },
  add: { marginHorizontal: S.gutter, marginTop: S.x20 },
  addSetHold: { justifyContent: 'center' },
  addSet: { flex: 1, borderRadius: R.tile, paddingHorizontal: S.x20, alignItems: 'center', justifyContent: 'center', gap: S.x8 },
  addSetDisc: { width: SIZE.play, height: SIZE.play, borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: S.x8, paddingHorizontal: S.gutter, paddingTop: S.x16, alignItems: 'center' },
  tool: { minHeight: SIZE.buttonSmall, borderRadius: R.full, backgroundColor: C.page, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.x6, paddingHorizontal: S.x12 },
  card: { borderRadius: R.tile, backgroundColor: C.page, paddingHorizontal: P.edit.padX, paddingBottom: P.edit.padY },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: S.x6 },
  cardHeadRoom: { height: SIZE.target },
  stepper: { paddingBottom: S.x10, gap: S.x4 },
  stepperRow: { flexDirection: 'row', gap: S.x6 },
  stepButton: { height: SIZE.target, borderRadius: R.full, backgroundColor: C.dune, alignItems: 'center', justifyContent: 'center' },
  barWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  bar: { backgroundColor: C.ink, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, flexDirection: 'row', alignItems: 'center', gap: S.x10, paddingHorizontal: S.x12, paddingTop: S.x12, paddingBottom: P.save.lift },
  barLarge: { flexDirection: 'column', alignItems: 'stretch' },
  cancel: { minHeight: SIZE.button, borderRadius: R.full, backgroundColor: C.inkSoft, justifyContent: 'center', paddingHorizontal: S.x16 },
  save: { flex: P.save.grow },
});
