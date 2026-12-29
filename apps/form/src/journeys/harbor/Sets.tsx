import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Journey, Training } from '../model';
import type { Entry } from '../port';
import { SourceFields } from '../shared/SourceFields';
import { entryText } from '../shared/Workout';
import { samePerformance } from '../training/progress';
import { Button, Copy, Footer, Round, Scroll, Symbol, Top, useSettled, waitReason } from './controls';
import { Fields, target } from './Fields';
import { useTone } from './tone';
import { s, size } from './tokens';
import { s as w } from './workout.tokens';

type Change = { kind: 'changed' | 'removed'; before: Entry; label: string } | { kind: 'skipped'; index: number };

/** What just happened, where it happened, with the way back beside it. */
function Changed({ text, undo, reason }: { text: string; undo(): void; reason?: string }) {
  const tone = useTone();
  return <View style={[w.changed, { backgroundColor: tone.surface }]}>
    <Copy face="small" accessibilityLiveRegion="polite" style={s.fill}>{text}</Copy>
    <Button kind="link" icon="undo" label="Undo" hint={text} onPress={undo} reason={reason} />
  </View>;
}

/** The logged set opens where it stands, with the same controls that logged it. */
function Correct({ j, run, label }: { j: Journey; run: Training; label: string }) {
  const tone = useTone();
  const reason = waitReason(j);
  const { move } = run;
  return <View style={[w.card, w.correct, { backgroundColor: tone.surface }]}>
    <Copy face="label">{label}</Copy>
    {move.kind.startsWith('source-') ? <SourceFields j={j} /> : <Fields move={move} unit={j.data.prefs.unit} load={run.load} reps={run.reps}
      reason={useSettled(reason)} changeLoad={run.changeLoad} changeReps={run.changeReps} />}
    <View style={[s.line, s.wrap, s.after]}>
      <Button kind="secondary" style={s.choice} label="Cancel" onPress={run.cancelEdit} reason={reason} />
      <Button style={s.choice} label="Save" hint={'Save changes to ' + label} onPress={run.save}
        reason={reason ?? (run.canSave ? undefined : 'Check the set details.')} />
    </View>
  </View>;
}

export function Sets({ j }: { j: Journey }) {
  const tone = useTone();
  const [change, setChange] = useState<Change>();
  const { run, data } = j;
  if (!run) return null;
  const { routine, sets } = run.session;
  const { unit } = data.prefs;
  const reason = waitReason(j);
  const total = routine.moves.reduce((sum, move) => sum + move.sets, 0);
  const discard = !sets.length ? data.sample?.discardEmpty : undefined;
  const close = () => { if (run.editing) run.cancelEdit(); j.back(); };
  const restore = (entry: Entry) => { run.restore(entry); setChange(undefined); };

  return <>
    <Scroll testID="harbor-sets">
      <Top />
      <View style={[s.inset, s.group]}>
        <View style={s.topBar}>
          <Round icon="back" label="Back" onPress={close} />
          <Copy face="detail" quiet numberOfLines={1} style={s.fill}>{routine.name}</Copy>
        </View>
        <View style={s.compactStack}>
          <Copy face="title" accessibilityRole="header">Your sets</Copy>
          <Copy quiet>{sets.length} of {total} logged. {sets.length ? 'Tap a set to correct it.' : 'Choose where to begin.'}</Copy>
        </View>
        {routine.moves.map((move, index) => {
          const rows = sets.filter(entry => entry.key === move.key).sort((a, b) => a.number - b.number);
          const open = rows.length < move.sets;
          const here = open && run.needsSet && run.move.key === move.key && !run.editing;
          const removed = change?.kind === 'removed' && change.before.key === move.key && !sets.some(entry => entry.id === change.before.id) ? change : undefined;
          const skipped = change?.kind === 'skipped' && change.index === index && open && !here;
          const gone = removed && <Changed text={removed.label + ' removed'} undo={() => restore(removed.before)} reason={reason} />;
          return <View key={move.key} style={[w.moveSets, { borderTopColor: tone.line }]}>
            <View style={w.moveHead}>
              <View style={s.fill}>
                <Copy face="large">{move.name}</Copy>
                <Copy face="small" quiet>{move.sets} × {target(move, unit)}</Copy>
              </View>
              {open ? <Button kind="link" label={here ? 'Continue' : 'Log a set'} hint={move.name} reason={reason}
                onPress={() => { run.choose(index); j.back(); }} />
                : <Symbol name="check" width={size.small} tint={tone.action} />}
            </View>
            {rows.map((entry, n) => {
              const label = 'Set ' + (n + 1);
              if (run.editing?.id === entry.id) return <Correct key={entry.id} j={j} run={run} label={label} />;
              const changed = change?.kind === 'changed' && change.before.id === entry.id && !samePerformance(change.before, entry) ? change : undefined;
              return <React.Fragment key={entry.id}>
                {removed && removed.before.number < entry.number && (n === 0 || rows[n - 1].number < removed.before.number) && gone}
                <View style={s.line}>
                  <Pressable accessibilityRole="button" accessibilityLabel={label + ', ' + entryText(entry, unit, true)} accessibilityHint="Correct this set."
                    accessibilityState={{ disabled: !!reason }} disabled={!!reason}
                    onPress={() => { setChange({ kind: 'changed', before: entry, label }); run.edit(entry); }}
                    style={({ pressed }) => [w.setRow, pressed && s.press]}>
                    <Copy face="detail" quiet>{label}</Copy>
                    <Copy face="label" style={s.fill}>{entryText(entry, unit, true)}</Copy>
                    <Copy face="detail" accent>Edit</Copy>
                  </Pressable>
                  <Round icon="close" label={'Remove ' + move.name + ' set ' + (n + 1)} reason={reason}
                    onPress={() => { setChange({ kind: 'removed', before: entry, label }); run.remove(entry); }} />
                </View>
                {changed && <Changed text={label + ' changed · was ' + entryText(changed.before, unit, true)} undo={() => restore(changed.before)} reason={reason} />}
              </React.Fragment>;
            })}
            {removed && !rows.some(entry => entry.number > removed.before.number) && gone}
            {skipped && <Changed text={move.name + ' skipped'} undo={() => { run.choose(index); setChange(undefined); }} reason={reason} />}
            {here && <Button kind="link" label={'Skip ' + move.name} style={w.skip} reason={reason}
              onPress={() => { setChange({ kind: 'skipped', index }); run.skipMove(); }} />}
          </View>;
        })}
      </View>
    </Scroll>
    {!run.editing && <Footer>
      {discard && <Button kind="link" label="Discard this workout" hint="Nothing is logged yet. Today goes back to how it was." onPress={discard} reason={reason} />}
      {sets.length > 0 && run.needsSet && <Button kind="link" label="Review & finish" onPress={() => j.go('finish')} reason={reason} />}
      <Button label="Back to workout" onPress={close} reason={reason} />
    </Footer>}
  </>;
}
