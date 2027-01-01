import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Movement } from '../athlete/contract';
import { kgFromDisplay } from '../../features/training/model';
import { monday } from '../dates';
import type { Journey } from '../model';
import { count, weightText } from '../progress/records';
import { shownLoad } from './load';
import { OnPaper } from './Ground';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Fields } from './Movement';
import { useScreenName } from './report';
import { Sheet } from './Sheet';
import { k } from './snack.tokens';
import { coverLines, coverOf, moveName, repsOf, snackMove, whole } from './SnackModel';
import { Quiet, Switch, useLanding } from './SnackParts';
import { AtEase, SnackWeek } from './SnackWeek';
import { creditDay, planOf, todayOf, workoutName } from './SnackCredits';
import { snackLifted } from './stats';
import { loadText, useExtras, type Snack, type SnackSet } from './store';
import { mist, s } from './tokens';
import { Action, Page, T } from './ui';

const groupsOf = (snack: Snack) => [...new Set((snack.sets ?? []).map(set => set.movement))]
  .map(movement => ({ movement, sets: (snack.sets ?? []).filter(set => set.movement === movement) }));

function setsText(sets: SnackSet[], unit: 'lb' | 'kg') {
  const reps = sets.map(set => set.reps === null ? `${set.seconds} sec` : `${set.reps}`), all = new Set(reps).size === 1;
  const words = sets.every(set => set.reps !== null) ? ' reps' : '';
  const loads = [...new Map(sets.map(set => [set.kg === null ? '' : loadText(set.kg, unit), set.kg])).values()];
  return `${all ? (sets.length > 1 ? `${sets.length} × ${reps[0]}` : reps[0]) : reps.join(', ')}${words}`
    + (loads.length === 1 ? loads[0] === null ? '' : ` · ${loadText(loads[0], unit)}` : ` · ${loadText(Math.max(...loads.map(kg => kg ?? 0)), unit)} at most`);
}

/** The reps and weight of one movement, set by set. */
function Numbers({ j, snack, movement, close }: { j: Journey; snack: Snack; movement: Movement; close(): void }) {
  const { changeSnack } = useExtras();
  const { unit } = j.data.prefs;
  const mine = (snack.sets ?? []).filter(set => set.movement === movement);
  const [rows, change] = useState(() => mine.map(set => ({ ...set, reps: repsOf(set) })));
  const patch = (n: number, next: Partial<SnackSet>) => change(all => all.map(set => set.number === n ? { ...set, ...next, reps: next.reps ?? set.reps } : set));
  return <Sheet open onClose={close} name="" title={moveName(movement)} footer={<Action label="Save" icon="check" onPress={() => {
    changeSnack(snack.id, { sets: (snack.sets ?? []).map(set => set.movement === movement ? rows.find(row => row.number === set.number) ?? set : set) });
    close();
  }} />}>
    {rows.map((set, i) => <View key={set.number} style={s.top8}>
      <T kind="label">Set {i + 1}{mine.find(row => row.number === set.number)?.reps === null && <T kind="detail" style={s.muted}>{`  ${set.seconds} seconds, about this many`}</T>}</T>
      <Fields move={snackMove(movement, rows.length, set.kg)} unit={unit} weight={set.kg === null ? null : shownLoad(set.kg, unit)} reps={set.reps}
        changeLoad={value => patch(set.number, { kg: kgFromDisplay(value, unit) })} changeReps={reps => patch(set.number, { reps })} />
    </View>)}
  </Sheet>;
}

const weekOf = (snacks: Snack[], today: string) => snacks.filter(row => monday(row.day) === monday(today));

/** What was done, what it counts toward, and an easy way to take it back. */
export function SnackDone({ j, id, brief, close, another, reminders }: { j: Journey; id: string; brief?: boolean; close(): void; another(): void; reminders(): void }) {
  const extras = useExtras();
  const { snacks, credits, reminders: rules, addSnack, removeSnack, credit, remind } = extras;
  useScreenName('snackdone', 1);
  const [now, follow] = useState(id);
  const [taken, take] = useState<{ snack: Snack; day?: string } | null>(null);
  const [editing, edit] = useState<Movement | null>(null);
  // Asked once, and only of people who have never decided. The question stays put until this page closes.
  const [asks] = useState(rules.state === 'unset' && !extras.views.snackAsked);
  const { setView } = extras;
  useEffect(() => { if (asks) setView('snackAsked', true); /* Asked once, whatever the answer. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLanding(!!taken);
  const { unit } = j.data.prefs, today = todayOf(j);
  const snack = snacks.find(row => row.id === now) ?? taken?.snack;
  const target = creditDay(j), plan = planOf(j);
  const given = snack && credits[snack.id];
  const day = given?.day ?? target;
  // Sets other snacks already cover are not offered twice.
  const others = useMemo(() => snacks.filter(row => row.id !== now && credits[row.id]?.day === day && !credits[row.id]?.session), [credits, day, now, snacks]);
  if (!snack) return null;
  const open = j.data.paused ?? j.data.active;
  const rows = plan && day ? coverOf(plan, [...others, snack], day === today ? open?.sets : undefined).filter(row => row.snack === snack.id) : [];
  const lines = coverLines(rows), on = !!given, sets = snack.sets ?? [], lifted = snackLifted(snack, unit);
  const week = weekOf(snacks, today);
  const bySets = !!brief && sets.length > 2;
  const facts = [sets.length > 0 && !bySets && count(sets.length, 'set'), lifted > 0 && `${weightText(lifted)} ${unit} lifted`].filter(Boolean).join(' · ');
  const place = week.length < 2 ? 'first snack this week' : `${week.length} snacks this week, ${count(week.reduce((sum, row) => sum + row.minutes, 0), 'minute')} in all`;
  const guessed = sets.some(set => set.reps === null), guess = [...new Set(rows.map(row => row.reps))];

  if (taken) return <Page key="taken" id="tempo-snack-done" footer={<View style={s.gap8}>
    <Action testID="primary" label="Back to Today" onPress={() => { if (j.route.page !== 'today') j.select('today'); close(); }} />
    <Action kind="secondary" label="Put it back" icon="replay" onPress={() => {
      const { id: _old, ...row } = taken.snack, back = addSnack(row);
      if (taken.day) credit(back, taken.day);
      follow(back);
      take(null);
    }} />
  </View>}>
    <View style={k.top} accessibilityLiveRegion="polite">
      <T kind="label" style={s.soft}>{whole(snack.name)}</T>
      <T kind="page" testID="heading" accessibilityRole="header">Snack removed</T>
      <T style={s.soft}>{`It no longer counts in your week${taken.day ? ' or toward ' + workoutName(taken.day, today) : ''}. If that was a slip, you can put it back just as it was.`}</T>
    </View>
    <SnackWeek j={j} />
    <AtEase />
  </Page>;

  return <Page key="done" id="tempo-snack-done" footer={<View>
    <Action testID="primary" label="Done" onPress={close} />
    <View style={k.quiet}>
      <Quiet label="Undo" icon="replay" hint="Takes this snack out of your day." onPress={() => { take({ snack, day: given && !given.session ? given.day : undefined }); removeSnack(snack.id); }} />
      <Quiet label="Another" icon="plus" onPress={another} />
    </View>
  </View>}>
    <Arrive from="below" style={k.top}>
      <T kind="label" style={s.soft}>{whole(snack.name)}</T>
      <T kind="page" testID="heading" accessibilityRole="header">{bySets ? `Well done. That’s ${sets.length} sets.` : brief ? 'Well done. A short one counts too.' : `Well done. That’s ${count(snack.minutes, 'minute')} of movement.`}</T>
      <T style={s.soft}>{facts ? `${facts} · ${place}` : place[0].toUpperCase() + place.slice(1)}</T>
    </Arrive>
    <Arrive index={1} from="below"><SnackWeek j={j} fresh={snack.minutes} /></Arrive>
    {sets.length > 0 && <View style={k.done}>{groupsOf(snack).map(({ movement, sets: own }, i) => <Arrive key={movement} index={i} from="below">
      <Squeeze accessibilityRole="button" accessibilityLabel={`${moveName(movement)}, ${setsText(own, unit)}. Change reps${own[0].kg === null ? '' : ' or weight'}`} onPress={() => edit(movement)} style={k.doneRow}>
        <View style={k.doneText}><T kind="label">{whole(moveName(movement))}</T></View>
        <T kind="detail" style={s.soft}>{setsText(own, unit)}</T>
        <Icon name="edit" size={18} tint={mist.soft} />
      </Squeeze>
    </Arrive>)}</View>}

    {!!day && (lines.length > 0 || on) && <Arrive index={2} from="below" style={[s.mistCard, k.credit]}>
      {given?.session ? <T kind="label">{`Already in ${workoutName(day, today)}`}</T>
        : <Switch label={`Count toward ${workoutName(day, today)}`} value={on} onChange={next => credit(snack.id, next ? day : null)} />}
      {lines.map(line => <View key={line.id} style={k.creditLine}>
        <View style={k.creditMark}><Icon name={on ? 'check' : 'next'} size={18} tint={on ? mist.accent : mist.soft} /></View>
        <T kind="detail" style={[s.shrink, on ? null : s.soft]}>{`${whole(line.from)} ${on ? 'will' : 'can'} count as ${line.part}${line.to}.`}</T>
      </View>)}
      {on && !given?.session && guessed && <T kind="detail" style={s.soft}>{`${guess.length === 1 ? `We’ll write down about ${guess[0]} reps a set.` : 'We’ll put in a likely number of reps.'} Tap an exercise above to change that.`}</T>}
    </Arrive>}

    <AtEase />

    {asks && <Arrive index={4} from="below" style={k.ask} >
      {rules.state === 'declined' ? <T kind="detail" style={s.soft}>No reminders, then. They are in Settings if you change your mind.</T>
        : rules.state === 'on' ? <Quiet label="Reminders are on. See when" icon="clock" style={s.start} onPress={reminders} /> : <>
        <T kind="label">Would a reminder help on busy days?</T>
        <View style={k.askKeys}>
          <Action kind="chip" label="See how it works" onPress={reminders} />
          <Action kind="chip" label="No thanks" onPress={() => remind({ state: 'declined' })} />
        </View>
      </>}
    </Arrive>}
    {editing && <OnPaper><Numbers j={j} snack={snack} movement={editing} close={() => edit(null)} /></OnPaper>}
  </Page>;
}
