import { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type ScrollView } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { usePace } from './app';
import { e } from './edit.tokens';
import { EditRow, Mover } from './editMove';
import { Button, p, Round, Sheet, Txt, useLarge } from './kit';
import { edit, plural, type PaceMove, type PacePlan, type Target } from './model';
import { Counter, PaceScroll, useStill } from './motion';
import { dropSet, keepEdit, putBack, restore, setTargets } from './planChange';
import { Changed } from './planMove';
import { SwapSheet } from './Swap';
import { FigureCredit } from './TurnFigure';
import { useBackStep } from './web';

const adding = 'add';
/** Everything removed or swapped since the page opened, so each can be undone where it happened. */
type Changes = {
  gone: { move: PaceMove; at: number }[]; swapped: Record<string, PaceMove>;
  /** The last change to the sets of one exercise. */ sets?: { id: string; text: string; before: Target[]; chosen: number };
};
const nothing: Changes = { gone: [], swapped: {} };

/** Changes this workout and nothing else. Everything happens on a copy until "Save changes". */
export function EditWorkout() {
  const app = usePace();
  const { profile, active, focus } = app;
  const still = useStill();
  const large = useLarge();
  const { width } = useWindowDimensions();
  const [original] = useState(app.plan);
  const [draft, setDraft] = useState<PacePlan>(app.plan);
  const [open, setOpen] = useState(focus && app.plan.moves.some(move => move.id === focus) ? focus : app.plan.moves[0]?.id ?? '');
  const [chosen, setChosen] = useState(0);
  const [choosing, setChoosing] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [changes, setChanges] = useState<Changes>(nothing);
  const [jump, setJump] = useState<{ beat: number; by: Record<string, number> }>({ beat: 0, by: {} });
  const heights = useRef(new Map<string, number>());
  const scroll = useRef<ScrollView>(null);
  const dirty = JSON.stringify(draft.moves) !== JSON.stringify(original.moves);
  const unit = profile.unit;
  const has = (id: string) => draft.moves.some(move => move.id === id);

  const show = (id: string) => { setOpen(id); setChosen(0); };
  /** Any other change to the same sets makes the last offer to undo them out of date. */
  const settled = () => setChanges(old => old.sets ? { ...old, sets: undefined } : old);
  const shift = (id: string, by: -1 | 1) => {
    const from = draft.moves.findIndex(move => move.id === id);
    const other = draft.moves[from + by];
    if (!other) return;
    // Both rows start where they were and glide to their new places.
    const mine = heights.current.get(id) ?? 0; const theirs = heights.current.get(other.id) ?? 0;
    setJump(old => ({ beat: old.beat + 1, by: { [id]: -by * (theirs + e.row.gap), [other.id]: by * (mine + e.row.gap) } }));
    setDraft(edit.move(draft, id, by));
    haptic('selection');
  };
  /** Every row from `first` on, and the rest of the page, starts `by` away from its new place and settles into it. */
  const glide = (first: number, by: number) => setJump(old => ({ beat: old.beat + 1, by: { rest: by, ...Object.fromEntries(draft.moves.slice(first).map(move => [move.id, by])) } }));
  const pick = (next: string) => {
    const was = draft.moves.find(move => move.id === choosing);
    if (choosing === adding) {
      setDraft(edit.add(draft, next, unit));
      // The new exercise is at the end.
      setTimeout(() => scroll.current?.scrollToEnd({ animated: !still }), 340);
    } else setDraft(edit.swap(draft, choosing, next, unit));
    setChanges(old => {
      const { [choosing]: first, ...swapped } = old.swapped;
      // An exercise that is back in the workout by another way has nothing left to undo.
      return { gone: old.gone.filter(item => item.move.id !== next), swapped: was ? { ...swapped, [next]: first ?? was } : swapped };
    });
    show(next);
    setChoosing('');
  };
  const remove = (id: string) => {
    const at = draft.moves.findIndex(move => move.id === id);
    const move = draft.moves[at];
    // What is below glides up to the line that says what was removed.
    glide(at + 1, (heights.current.get(id) ?? 0) + e.row.gap - p.size.touch);
    setDraft(edit.remove(draft, id));
    setChanges(old => ({ ...old, sets: undefined, gone: [...old.gone.filter(item => item.move.id !== id), { move, at }] }));
    setOpen('');
  };
  const back = (item: Changes['gone'][number]) => {
    glide(item.at, p.size.touch - e.row.high - e.row.gap);
    setDraft(restore(draft, item.move, Math.min(item.at, draft.moves.length)));
    setChanges(old => ({ ...old, gone: old.gone.filter(other => other !== item) }));
  };
  const save = () => { if (dirty) { keepEdit(app.plan, draft); app.setPlan(draft); haptic('success'); } app.back(); };
  const leave = () => { if (dirty) setLeaving(true); else app.back(); };
  useBackStep(dirty ? 1 : 0, leave);
  const undoSwap = (id: string) => {
    const old = changes.swapped[id];
    setDraft(putBack(draft, id, old));
    setChanges(({ swapped: { [id]: _gone, ...swapped }, ...rest }) => ({ ...rest, swapped }));
    if (open === id) show(old.id);
  };
  const sets = (move: PaceMove, next: PacePlan, text: string, to: number) => {
    setDraft(next);
    setChanges(old => ({ ...old, sets: { id: move.id, text, before: move.targets, chosen } }));
    setChosen(to);
  };
  // Under the name where there is room, so the words and Undo stay on one line.
  const inset = width < e.row.narrow ? p.space.xs : e.row.thumb + p.space.m;
  const removed = (at: number) => changes.gone.filter(item => Math.min(item.at, draft.moves.length) === at && !has(item.move.id))
    .map(item => <Changed key={item.move.id} inset={inset} testID={`edit-gone-${item.move.id}`} text={`${item.move.name} removed`} undo={() => back(item)} />);

  return (
    <View style={s.page} testID="edit-workout">
      <View style={s.head}>
        <Round icon="chevron-left" label="Back" onPress={leave} testID="edit-back" />
        <View style={s.fill}>
          <Txt role={large ? 'lead' : 'title'} header>Edit workout</Txt>
          <Length minutes={draft.minutes} sets={draft.total} />
        </View>
      </View>
      <PaceScroll scrollRef={scroll} contentContainerStyle={s.content}>
        {active && <Txt role="detail" color={p.theme.muted}>You have a workout open, so these changes are for the next one.</Txt>}
        <View style={s.rows}>
          {draft.moves.map((move, i) => {
            const at = Math.min(chosen, move.targets.length - 1);
            const was = changes.swapped[move.id];
            const mine = changes.sets?.id === move.id ? changes.sets : undefined;
            return (
              <View key={move.id}>
                {removed(i)}
                <View onLayout={event => { heights.current.set(move.id, event.nativeEvent.layout.height); }}>
                  <Mover beat={jump.beat} by={jump.by[move.id] ?? 0}>
                    <EditRow move={move} index={i} last={i === draft.moves.length - 1} only={draft.moves.length === 1} unit={unit}
                      open={open === move.id} toggle={() => { if (open === move.id) setOpen(''); else show(move.id); }}
                      chosen={chosen} choose={setChosen}
                      change={change => { setDraft(edit.set(draft, move.id, at, change)); settled(); }}
                      everySet={() => sets(move, setTargets(draft, move.id, move.targets.map(() => move.targets[at])), `Every set is now like set ${at + 1}`, at)}
                      addSet={() => sets(move, edit.addSet(draft, move.id), `Set ${move.targets.length + 1} added`, move.targets.length)}
                      dropSet={() => sets(move, dropSet(draft, move.id, at), `Set ${at + 1} removed`, Math.max(0, Math.min(at, move.targets.length - 2)))}
                      shift={by => shift(move.id, by)} swap={() => setChoosing(move.id)} remove={() => remove(move.id)}
                      note={was && !has(was.id) ? <Changed inset={inset} testID="edit-swapped" text={`Instead of ${was.name.toLowerCase()}`} undo={() => undoSwap(move.id)} /> : undefined}
                      setNote={mine && <Changed inset={p.space.xs} testID="edit-sets-changed" text={mine.text} undo={() => {
                        setDraft(setTargets(draft, move.id, mine.before));
                        setChosen(mine.chosen);
                        settled();
                      }} />} />
                  </Mover>
                </View>
              </View>
            );
          })}
          {removed(draft.moves.length)}
        </View>
        <Mover beat={jump.beat} by={jump.by.rest ?? 0}>
          <View style={s.rest}>
            {draft.moves.length < 6
              ? <Button kind="soft" compact icon="plus" label="Add an exercise" onPress={() => setChoosing(adding)} testID="edit-add" />
              : <Txt role="detail" color={p.theme.muted} center>Six exercises is the most for one workout.</Txt>}
            <FigureCredit />
          </View>
        </Mover>
      </PaceScroll>
      <View style={s.foot}>
        {dirty && <Button kind="plain" compact label="Undo all" testID="edit-undo" style={s.undo}
          onPress={() => { setDraft(original); setChanges(nothing); show(original.moves[0]?.id ?? ''); }} />}
        <Button testID="edit-save" kind={dirty ? 'primary' : 'soft'} label={dirty ? 'Save changes' : 'Done'} onPress={save} style={s.save} />
      </View>
      {!!choosing && <SwapSheet plan={draft} id={choosing === adding ? undefined : choosing} profile={profile} pick={pick} onClose={() => setChoosing('')} />}
      {leaving && (
        <Sheet testID="edit-leave" title="Keep your changes?" detail={`Now ${draft.minutes} min, ${plural(draft.total, 'set')}`} onClose={() => setLeaving(false)}
          footer={<>
            <Button label="Save changes" onPress={save} testID="edit-leave-save" />
            <Button kind="plain" label="Leave without them" onPress={app.back} testID="edit-leave-drop" />
          </>}>
          <Txt>Your workout only changes if you save.</Txt>
        </Sheet>
      )}
    </View>
  );
}

/** How long the workout is now. The figures turn over as it changes. */
function Length({ minutes, sets }: { minutes: number; sets: number }) {
  const size = p.type.body[0];
  return (
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`About ${minutes} minutes, ${plural(sets, 'set')}`} style={s.length}>
      <View style={s.figure}><Counter value={String(minutes)} size={size} maxScale={3} color={p.theme.muted} /><Txt color={p.theme.muted}>min ·</Txt></View>
      <View style={s.figure}><Counter value={String(sets)} size={size} maxScale={3} color={p.theme.muted} /><Txt color={p.theme.muted}>{sets === 1 ? 'set' : 'sets'}</Txt></View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingHorizontal: p.space.l, paddingVertical: p.space.s },
  length: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.xs },
  figure: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  content: { paddingHorizontal: p.space.l + p.space.s, paddingTop: p.space.s, paddingBottom: p.space.xl, gap: p.space.l },
  rows: { gap: e.row.gap },
  rest: { gap: p.space.l },
  foot: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s, paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  undo: { flexGrow: 1 },
  save: { flexGrow: 3, paddingHorizontal: p.space.m },
});
