// One exercise of the plan. Closed it is a name, a dose and its reason. Open it shows the movement, the cues, every set,
// what an ordinary plan has in the same place, and the way to swap it.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../shared/icons';
import { FIGURE_CREDIT } from './body';
import { CARE, figureOf, FIXED_PLAN, gentler, loadOf, setsFor, startOf, toolOf, variant, type Answers, type PatternId, type PlanItem, type PlanSet, type VariantId } from './model';
import { cautionFor, choicesFor, differenceOf, doseLine, eachSide, loadUnit, reasonOf, sideOf, unitOf, whyOf, type Edit } from './plan-logic';
import { LateFigure } from './plan-figure';
import { Grow, Stepper } from './plan-parts';
import { P } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { Button, Changed, checkable, Info, OnPaper, Source, T, useUi } from './ui';

type RowProps = {
  item: PlanItem; answers: Answers; lead: boolean; open: boolean; /** Some row is open: the small figure of the first one rests. */ anyOpen: boolean; swapped: boolean; hint: boolean; /** The screen has arrived and rests, so the live body may start. */ live: boolean; /** Every part of the body is in this workout. */ whole: boolean;
  onToggle: (pattern: PatternId) => void; /** The row has finished opening. */ onSettled: () => void; onEdit: (pattern: PatternId, edit: Edit, say: string, run?: string) => void; changed: string | null; onUndo: () => void; /** What the last workout changed here, and the way back. */ note: string | null; onNoteUndo: () => void;
};

export function ExerciseRow({ item, answers, lead, open, anyOpen, swapped, hint, live, whole, onToggle, onSettled, onEdit, changed, onUndo, note, onNoteUndo }: RowProps) {
  const { c, calm, scale } = useUi(), narrow = useWindowDimensions().width < 380, v = variant(item.variant), figure = figureOf(item.variant), dose = doseLine(item), reason = reasonOf(item, answers, swapped, whole);
  const [settled, setSettled] = useState(open);
  useEffect(() => { if (!open) setSettled(false); }, [open]);
  const small = lead && !open && figure && scale < 1.3;
  return (
    <View style={[s.row, open && { backgroundColor: c.fieldDeep }]}>
      <Pressable testID={`why-row-${item.pattern}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${v.name}, ${dose}. ${reason}`} accessibilityHint={open ? 'Closes the details' : 'Shows the movement, every set and the way to swap it'}
        onPress={() => onToggle(item.pattern)} style={({ pressed }) => [s.head, small ? s.leadHead : null, pressed && !open && { backgroundColor: c.fieldRaised }]}>
        {lead ? (
          <View style={[s.fill, s.leadWords]}>
            <T role="title">{v.name}</T>
            <T role="strong" tone="light">{dose}</T>
            <T role={small ? 'body' : 'small'} tone="soft">{reason}</T>
          </View>
        ) : (
          <View style={s.fill}>
            <View style={s.nameLine}><T role="heading">{v.name}</T><T role="small" tone="light">{dose}</T></View>
            <T role="small" tone="soft">{reason}</T>
          </View>
        )}
        {small ? null : <Icon name={open ? 'chevron-up' : 'chevron-down'} size="notice" color={c.onFieldSoft} />}
        {small ? <View pointerEvents="none" style={[s.leadFigure, narrow && s.leadNarrow]}><LateFigure live={live && !anyOpen} move={figure} mode={anyOpen ? 'still' : 'play'} calm={calm} label="" /></View> : null}
      </Pressable>
      {(changed ?? note) && !open ? <View style={s.pad}><Changed text={changed ?? note} onUndo={changed ? onUndo : onNoteUndo} /></View> : null}
      <Grow open={open} onSettled={() => { setSettled(true); onSettled(); }}><Detail live={settled && live} item={item} answers={answers} swapped={swapped} whole={whole} hint={hint} onEdit={onEdit} changed={changed} onUndo={onUndo} note={note} onNoteUndo={onNoteUndo} /></Grow>
    </View>
  );
}

function Detail({ live, item, answers, swapped, whole, hint, onEdit, changed, onUndo, note, onNoteUndo }: Pick<RowProps, 'item' | 'answers' | 'swapped' | 'whole' | 'hint' | 'onEdit' | 'changed' | 'onUndo' | 'note' | 'onNoteUndo' | 'live'>) {
  const { c, calm } = useUi(), short = useWindowDimensions().height < 720, v = variant(item.variant), figure = figureOf(item.variant), [choosing, setChoosing] = useState(false), [last, setLast] = useState<'swap' | 'sets'>('swap');
  const choices = choicesFor(item.pattern, answers);
  const swap = (id: VariantId) => { if (id === item.variant) return; setLast('swap'); onEdit(item.pattern, { variant: id, sets: setsFor(id, item.sets.length, startOf(answers)) }, `${variant(id).name} instead of ${v.name.toLowerCase()}.`); };
  return (
    <View style={s.detail}>
      {figure ? (
        <View style={[s.stage, { height: short ? P.stageSmall : P.stage }]}>
          <LateFigure live={live} move={figure} mode="play" calm={calm} label={`A person doing the ${v.name.toLowerCase()}. ${v.cues.join('. ')}.`} testID="why-plan-figure" />
          <View style={s.credit}>{hint ? <T role="small" tone="soft">Drag to turn</T> : null}<Info title="The figure" testID="why-figure-info"><T>The person is drawn in 3D and does exactly the movement it is named for. Drag sideways to see it from another side.</T><T role="small" tone="soft">{FIGURE_CREDIT}</T></Info></View>
        </View>
      ) : null}
      {figure ? <View style={[s.pad, s.cues]}>{v.cues.map((x, i) => <T key={x} role={i === 0 ? 'strong' : 'body'}>{`${x}.`}</T>)}{sideOf(item.variant) ? <T>{`Finish one ${sideOf(item.variant)}, then change.`}</T> : null}</View> : (
        <View style={[s.pad, s.noFigure, { minHeight: (short ? P.stageSmall : P.stage) + P.noFigure }]}>{v.cues.map((x) => <T key={x} role="title" tone="light">{`${x}.`}</T>)}<T tone="soft">No moving figure for this one yet, so go by these three.</T></View>
      )}
      <View style={[s.pad, s.actions]}>
        <Button kind="second" label={choosing ? 'Close' : 'Swap'} icon={choosing ? 'chevron-up' : 'repeat'} onPress={() => setChoosing(!choosing)} testID={`why-swap-${item.pattern}`} style={s.fill} />
        <Button kind="second" label="Leave out" onPress={() => onEdit(item.pattern, { out: true }, `${v.name} is left out.`)} testID={`why-out-${item.pattern}`} style={s.fill} />
      </View>
      <Grow open={choosing}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Exercises that train the same muscles" style={s.choices}>
          <View style={[s.pad, s.note]}>{changed && last === 'swap' ? <Changed text={changed} onUndo={onUndo} /> : <T role="small" tone="soft">{choices.length > 1 ? (choices.includes('biceps-curl') ? 'These fit your answers and what you have.' : 'These train the same muscles with what you have.') : 'The only version that fits your answers for now.'}</T>}</View>
          {choices.map((id) => {
            const on = id === item.variant, x = variant(id), caution = cautionFor(id, answers);
            return (
              <Pressable key={id} testID={`why-choice-${id}`} accessibilityRole="radio" {...checkable(on, () => swap(id))} accessibilityLabel={`${x.name}, ${toolOf(id, answers.place)}${caution ? `. ${caution}` : ''}`} onPress={() => swap(id)} style={({ pressed }) => [s.choice, { backgroundColor: on ? c.light : pressed ? c.fieldRaised : 'transparent' }]}>
                <View style={s.fill}>
                  <T role="strong" color={on ? c.onLight : c.onField}>{x.name}</T>
                  <T role="small" color={on ? c.onLight : c.onFieldSoft}>{toolOf(id, answers.place).replace(/^./, (ch) => ch.toUpperCase())}{caution ? `. ${caution}` : ''}</T>
                </View>
                {on ? <Icon name="check" size="notice" color={c.onLight} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Grow>
      <Sets item={item} onEdit={(...x) => { setLast('sets'); onEdit(...x); }} changed={last === 'sets' && changed ? changed : note} onUndo={last === 'sets' && changed ? onUndo : onNoteUndo} />
      <Beside item={item} answers={answers} />
      <View style={[s.pad, s.why]}>
        <T role="heading">Why it’s here</T>
        <T>{swapped ? `You chose this one. It trains ${v.trains.toLowerCase()}.${cautionFor(item.variant, answers) ? ` ${cautionFor(item.variant, answers)}, so start light and swap back if it doesn’t feel right.` : ''}` : item.eased ? `You said to be careful with your ${CARE.find((x) => x.id === item.eased)!.noun}. ${gentler(item.variant, item.eased)} It trains ${v.trains.toLowerCase()}.` : `${whyOf(item, whole)} It trains ${v.trains.toLowerCase()}.`}</T>
        <Source id={swapped ? 'twoDays' : item.fact} />
      </View>
    </View>
  );
}

function Sets({ item, onEdit, changed, onUndo }: Pick<RowProps, 'item' | 'onEdit' | 'changed' | 'onUndo'>) {
  const { scale } = useUi(), { sets, pattern } = item, unit = unitOf(item.variant), wrap = scale >= 1.3;
  const put = (next: PlanSet[], say: string, run?: string) => onEdit(pattern, { sets: next }, say, run);
  const say = (i: number, x: PlanSet) => `Set ${i + 1} is now ${x.reps} ${unit}${x.load ? ` with ${loadOf(x)}` : ''}.`;
  const change = (i: number, patch: Partial<PlanSet>) => { const next = sets.map((x, n) => (n === i ? { ...x, ...patch } : x)); put(next, say(i, next[i]), `${pattern}-${i}`); };
  const word = sets[0].load === null ? 'band' : 'bodyweight';
  return (
    <View style={[s.pad, s.sets]}>
      <View style={s.setsHead}><T role="heading" style={s.fill}>{`${sets.length === 1 ? 'One set' : `${sets.length} sets`}${eachSide(item.variant) ? `,${eachSide(item.variant)}` : ''}`}</T><T role="small" tone="soft">Each can differ</T></View>
      {sets.map((x, i) => (
        <View key={i} style={[s.set, wrap && s.setWrap]} testID={`why-set-${pattern}-${i}`}>
          <T role="heading" tone="light" style={wrap ? null : s.setNo} accessibilityLabel={`Set ${i + 1}`}>{wrap ? `Set ${i + 1}` : i + 1}</T>
          <Stepper value={x.reps} onChange={(reps) => change(i, { reps })} step={unit === 'seconds' ? 5 : 1} min={unit === 'seconds' ? 5 : 1} max={unit === 'seconds' ? 90 : 30} unit={unit === 'seconds' ? 'sec' : 'reps'} label={`Set ${i + 1} ${unit}`} testID={`why-reps-${pattern}-${i}`} />
          {x.load ? <Stepper value={x.load} onChange={(load) => change(i, { load })} step={5} min={5} max={400} unit="lb" label={`Set ${i + 1} weight, ${loadUnit(item.variant)}`} testID={`why-load-${pattern}-${i}`} />
            : <T tone="soft" style={wrap ? null : s.word}>{word}</T>}
        </View>
      ))}
      {changed ? <Changed text={changed} onUndo={onUndo} /> : null}
      <View style={s.setActions}>
        <Button kind="plain" label="Add a set" disabled={sets.length >= 5} onPress={() => put([...sets, sets[sets.length - 1]], `${sets.length + 1} sets now. About 2 minutes longer.`)} testID={`why-add-set-${pattern}`} style={s.flush} />
        {sets.length > 1 ? <Button kind="plain" label="Remove a set" onPress={() => put(sets.slice(0, -1), `${sets.length - 1 === 1 ? 'One set' : `${sets.length - 1} sets`} now. About 2 minutes shorter.`)} testID={`why-less-set-${pattern}`} style={s.flush} /> : null}
      </View>
    </View>
  );
}

/** The same place in the ordinary plan, on its own paper. */
function Beside({ item, answers }: Pick<RowProps, 'item' | 'answers'>) {
  const { c, stacked } = useUi(), fixed = FIXED_PLAN.items.find((x) => x.pattern === item.pattern), v = variant(item.variant);
  return (
    <View style={s.beside}>
      <View style={stacked ? null : s.sides}>
        <OnPaper>
          <View style={[s.side, stacked ? s.stacked : s.left, { backgroundColor: c.paper }]}>
            <T role="small" tone="soft">A fixed plan</T>
            <T role="strong">{fixed ? fixed.name : 'Nothing here'}</T>
            <T role="small">{fixed ? `${FIXED_PLAN.sets} × ${FIXED_PLAN.reps} at the printed weight${fixed.needs ? `. Needs ${fixed.needs}` : ''}.` : 'It has six exercises, whatever your time.'}</T>
          </View>
        </OnPaper>
        <View style={[s.side, s.right]}>
          <T role="small" tone="light">Yours</T>
          <T role="strong">{v.name}</T>
          <T role="small">{`${doseLine(item)}.`}</T>
        </View>
      </View>
      <T style={s.pad}>{differenceOf(item, answers)}</T>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pad: { paddingHorizontal: Z.gutter },
  row: { borderRadius: Z.turn, overflow: 'hidden' }, head: { flexDirection: 'row', alignItems: 'center', gap: S.m, paddingHorizontal: Z.gutter, paddingVertical: S.s + S.hair, minHeight: Z.target }, leadHead: { minHeight: P.leadHeight, paddingVertical: 0 },
  leadWords: { gap: S.xs }, nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.s + S.hair }, leadFigure: { width: P.leadFigure, height: P.leadHeight, marginRight: -S.l }, leadNarrow: { width: P.leadFigureSmall },
  detail: { gap: S.xl, paddingBottom: S.xl }, stage: { marginBottom: -S.s }, credit: { position: 'absolute', right: Z.gutter, bottom: S.xs, flexDirection: 'row', alignItems: 'center', gap: S.s }, cues: { gap: S.xs }, noFigure: { gap: S.m, justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: S.s }, choices: { gap: S.xs }, note: { minHeight: S.xxl, justifyContent: 'center' }, choice: { minHeight: Z.button, marginHorizontal: S.m, paddingHorizontal: Z.gutter - S.m, paddingVertical: S.s, borderRadius: Z.radius, flexDirection: 'row', alignItems: 'center', gap: S.m },
  sets: { gap: S.s }, setsHead: { flexDirection: 'row', alignItems: 'baseline' }, set: { flexDirection: 'row', alignItems: 'center', gap: S.s }, setWrap: { flexWrap: 'wrap' }, setNo: { width: Z.mark - S.s }, word: { flex: 1, textAlign: 'center' }, setActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.xl }, flush: { paddingHorizontal: 0 },
  beside: { gap: S.m }, sides: { flexDirection: 'row' }, side: { gap: S.hair, paddingVertical: S.l }, left: { width: `${Z.fixedShare * 100}%`, borderTopRightRadius: Z.turn, borderBottomRightRadius: Z.turn, paddingLeft: Z.gutter, paddingRight: S.m }, right: { flex: 1, paddingLeft: S.l, paddingRight: Z.gutter }, stacked: { paddingHorizontal: Z.gutter }, why: { gap: S.s },
});
