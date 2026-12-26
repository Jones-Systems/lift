import { useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { usePace } from './app';
import { Button, p, Round, Sheet, Txt, useTextScale } from './kit';
import { edit, plural, type PacePlan, type Target } from './model';
import { Counter, Hop, LapScroll, useStill } from './motion';
import { e } from './edit.tokens';
import { EditLane, Mover } from './editMove';
import { g } from './plan.tokens';
import { SwapSheet } from './Swap';

const adding = 'add';

/** Changes this workout and nothing else. Everything happens on a copy until "Save changes". */
export function EditWorkout() {
  const app = usePace();
  const { profile, active, focus } = app;
  const still = useStill();
  const [original] = useState(app.plan);
  const [draft, setDraft] = useState<PacePlan>(app.plan);
  const [open, setOpen] = useState(focus && app.plan.moves.some(move => move.id === focus) ? focus : app.plan.moves[0]?.id ?? '');
  const [chosen, setChosen] = useState(0);
  const [choosing, setChoosing] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [note, setNote] = useState<{ text: string; back?: PacePlan }>();
  const [jump, setJump] = useState<{ beat: number; by: Record<string, number> }>({ beat: 0, by: {} });
  const heights = useRef(new Map<string, number>());
  const scroll = useRef<ScrollView>(null);
  const dirty = JSON.stringify(draft.moves) !== JSON.stringify(original.moves);
  const unit = profile.unit;

  const apply = (next: PacePlan, say?: { text: string; back?: PacePlan }) => { setDraft(next); setNote(say); };
  const show = (id: string) => { setOpen(id); setChosen(0); };
  const shift = (id: string, by: -1 | 1) => {
    const from = draft.moves.findIndex(move => move.id === id);
    const other = draft.moves[from + by];
    if (!other) return;
    // Both lanes start where they were and jog to their new places.
    const mine = heights.current.get(id) ?? 0; const theirs = heights.current.get(other.id) ?? 0;
    setJump(old => ({ beat: old.beat + 1, by: { [id]: -by * (theirs + g.lane.gap), [other.id]: by * (mine + g.lane.gap) } }));
    apply(edit.move(draft, id, by));
    haptic('selection');
  };
  const everySet = (id: string, target: Target) => apply(draft.moves.find(move => move.id === id)!.targets.reduce((plan, _set, i) => edit.set(plan, id, i, target), draft));
  const pick = (next: string) => {
    if (choosing === adding) {
      apply(edit.add(draft, next, unit));
      // The new lane is at the end.
      setTimeout(() => scroll.current?.scrollToEnd({ animated: !still }), 320);
    } else apply(edit.swap(draft, choosing, next, unit));
    show(next);
    setChoosing('');
  };
  const remove = (id: string) => {
    const at = draft.moves.findIndex(move => move.id === id);
    apply(edit.remove(draft, id), { text: `${draft.moves[at].name} is out.`, back: draft });
    setOpen('');
  };
  const save = () => { if (dirty) { app.setPlan(draft); haptic('success'); } app.back(); };
  const leave = () => { if (dirty) setLeaving(true); else app.back(); };

  return (
    <View style={s.page} testID="edit-workout">
      <View style={s.head}>
        <View style={s.lead}>
          <Round icon="chevron-left" label="Back" onPress={leave} testID="edit-back" />
          <Txt role="title">Edit workout</Txt>
        </View>
        <View style={s.score}>
          <Score value={draft.minutes} word="min" say={`About ${draft.minutes} minutes`} fill={p.color.sun} />
          <Score value={draft.total} word={draft.total === 1 ? 'set' : 'sets'} say={plural(draft.total, 'set')} fill={p.color.sky} second />
        </View>
      </View>
      <LapScroll scrollRef={scroll} contentContainerStyle={s.content}>
        <Txt role="detail" color={p.theme.muted}>
          {active ? 'You have a workout open, so these changes are for the next one.' : `${draft.name}. Tap one to change it.`}
        </Txt>
        <View style={s.lanes}>
          {draft.moves.map((move, i) => (
            <View key={move.id} onLayout={event => { heights.current.set(move.id, event.nativeEvent.layout.height); }}>
              <Mover beat={jump.beat} by={jump.by[move.id] ?? 0}>
                <EditLane move={move} index={i} last={i === draft.moves.length - 1} only={draft.moves.length === 1} unit={unit}
                  open={open === move.id} toggle={() => { if (open === move.id) setOpen(''); else show(move.id); }}
                  chosen={chosen} choose={setChosen}
                  change={change => apply(edit.set(draft, move.id, Math.min(chosen, move.targets.length - 1), change))}
                  everySet={() => everySet(move.id, move.targets[Math.min(chosen, move.targets.length - 1)])}
                  addSet={() => { apply(edit.addSet(draft, move.id)); setChosen(move.targets.length); }}
                  dropSet={() => { apply(edit.removeSet(draft, move.id)); setChosen(old => Math.min(old, move.targets.length - 2)); }}
                  shift={by => shift(move.id, by)} swap={() => setChoosing(move.id)} remove={() => remove(move.id)} />
              </Mover>
            </View>
          ))}
        </View>
        {draft.moves.length < 6
          ? <Button kind="soft" compact icon="plus" label="Add an exercise" onPress={() => setChoosing(adding)} testID="edit-add" />
          : <Txt role="detail" color={p.theme.muted} center>Six is plenty for one day.</Txt>}
      </LapScroll>
      <View style={s.foot}>
        {note && (
          <View style={s.note}>
            <Txt live style={s.fill}>{note.text}</Txt>
            {note.back && <Button kind="plain" compact label="Put it back" onPress={() => { if (note.back) apply(note.back); }} />}
          </View>
        )}
        <View style={s.actions}>
          {dirty && <Button kind="plain" compact label="Undo my changes" testID="edit-undo" style={s.undo}
            onPress={() => { apply(original); show(original.moves[0]?.id ?? ''); }} />}
          <Button testID="edit-save" kind={dirty ? 'primary' : 'soft'} label={dirty ? 'Save changes' : 'All set'} onPress={save} style={s.save} />
        </View>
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

/** Minutes and sets as two overlapping discs that hop when they change. */
function Score({ value, word, say, fill, second }: { value: number; word: string; say: string; fill: string; second?: boolean }) {
  const size = e.score.size * Math.min(e.score.most, Math.max(1, useTextScale()));
  return (
    <Hop beat={value} height={7} style={second && s.second}>
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={say}
        style={[s.disc, { minWidth: size, minHeight: size, borderRadius: size, backgroundColor: fill }]}>
        <Counter value={String(value)} size={p.type.title[0]} align="center" />
        <Txt role="small" style={s.word}>{word}</Txt>
      </View>
    </Hop>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: p.theme.paper },
  fill: { flex: 1 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: p.space.s, paddingHorizontal: p.space.l, paddingVertical: p.space.s },
  lead: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, flexShrink: 1 },
  score: { flexDirection: 'row' },
  second: { marginLeft: -e.score.lap },
  disc: { alignItems: 'center', justifyContent: 'center' },
  word: { marginTop: -p.space.xs },
  content: { paddingHorizontal: p.space.l, paddingBottom: p.space.xl, gap: p.space.ml },
  lanes: { gap: g.lane.gap },
  foot: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m, gap: p.space.xs },
  note: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.s },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  undo: { paddingHorizontal: p.space.xs, flexGrow: 1 },
  save: { flexGrow: 2, paddingHorizontal: p.space.m },
});
