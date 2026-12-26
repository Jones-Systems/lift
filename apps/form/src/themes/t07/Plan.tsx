// Plan: the week high on a field of the day's first colour, the day's movements as thick bands that open in place, and
// what is coming up. A day that is done shows its sets; a rest day stays light.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateOf, entryVolume, FEELING_LABEL, longDate, metricText, type HistoryEntry } from '../core/history';
import { doneOn, plannedOn, upcoming, type PlannedWorkout } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Pill, Swing, Txt, useShell } from './kit';
import { AddSheet } from './PlanAdd';
import { Bands } from './PlanBand';
import { DoneBands, REST, RestSnack, RestSun } from './PlanDays';
import { ComingUp, dayWords, sizeWords } from './PlanNext';
import { PlanField, PlanScroll, usePlanPage } from './PlanPage';
import { hueOf, share, sp } from './tokens';

const LAST_BEAD = 4;

export function Plan({ app }: { app: FormApp }) {
  const { state } = app;
  const day = state.selectedDay;
  const done = doneOn(state, day);
  const finished = done.find((entry) => entry.kind === 'workout');
  const workout = finished ? null : plannedOn(state, day);
  const [editing, setEditing] = useState(state.launch === 'edit');
  const [open, setOpen] = useState<string | null>(() => (state.launch === 'open' ? workout?.items[0].key ?? null : null));
  const [adding, setAdding] = useState(false);
  /** Whether the last change of day was made on the field itself. */
  const [touched, setTouched] = useState(false);
  const pick = (to: number, onField: boolean) => { setTouched(onField); app.act({ type: 'select-day', day: to }); };
  const [shown, setShown] = useState(day);
  if (shown !== day) { setShown(day); setOpen(null); setEditing(false); }
  const tone = finished ? hueOf(finished.items[0].exerciseId) : workout ? hueOf(workout.items[0].exerciseId) : REST;
  return (
    <View style={s.fill}>
      <PlanScroll field={tone} quiet={adding}
        head={(
          <PlanField app={app} tone={tone} touched={touched} onDay={(to) => pick(to, true)} action={workout ? <Action app={app} workout={workout} editing={editing} onDone={() => setEditing(false)} /> : undefined}>
            {finished || workout ? null : <RestSun key={day} />}
            <Swing key={`${day}-${finished?.id ?? ''}`} from="right" style={s.day}>
              {finished ? <DoneWords app={app} entry={finished} /> : workout ? <PlannedWords onToday={() => pick(0, true)} workout={workout} editing={editing} onEdit={() => { setOpen(null); setEditing(true); }} onAdd={() => setAdding(true)} />
                : <RestWords app={app} snack={done[0]} />}
            </Swing>
          </PlanField>
        )}>
        {workout ? <Bands key={workout.id} app={app} workout={workout} editing={editing} open={open} onOpen={setOpen} end={<Below app={app} onPick={(to) => pick(to, false)} before={editing ? <EditEnd onAdd={() => setAdding(true)} onDone={() => setEditing(false)} /> : null} />} />
          : finished ? <DoneBands key={finished.id} entry={finished} end={<Below app={app} onPick={(to) => pick(to, false)} />} />
            : <Below app={app} onPick={(to) => pick(to, false)} before={<RestSnack app={app} day={day} />} />}
      </PlanScroll>
      {adding && workout ? <AddSheet app={app} workout={workout} onClose={() => setAdding(false)} /> : null}
    </View>
  );
}

/** What the big button across the field's edge does. It never starts anything: the next page asks first. */
function Action({ app, workout, editing, onDone }: { app: FormApp; workout: PlannedWorkout; editing: boolean; onDone: () => void }) {
  const { session } = app.state;
  if (editing) return <Pill wide icon="check" label="Done" hint="Finishes changing the workout" onPress={onDone} />;
  if (session && session.phase !== 'finished') return <Pill wide icon="play" label="Back to my workout" onPress={() => app.act({ type: 'tab', to: 'workout' })} />;
  return <Pill wide icon="play" label={workout.day === 0 ? 'Get ready' : 'Do this one today'} hint="Shows what is in it first" onPress={() => app.act({ type: 'ready', id: workout.id })} />;
}

function PlannedWords({ workout, editing, onToday, onEdit, onAdd }: { workout: PlannedWorkout; editing: boolean; onToday: () => void; onEdit: () => void; onAdd: () => void }) {
  const { large } = useThemeText();
  const { items, day } = workout;
  const ink = hueOf(items[0].exerciseId).on;
  return (
    <View style={s.words}>
      {day > 0 ? <DayName day={day} ink={ink} onToday={onToday} /> : null}
      <Txt role="title" color={ink} header>{workout.title}</Txt>
      <Txt role="body" color={ink}>{editing ? 'Changes save as you go.' : workout.note}</Txt>
      <View style={[s.line, large && s.lineLarge]}>
        <Txt role="strong" color={ink} style={large ? undefined : s.grow}>{sizeWords(items)}</Txt>
        {editing ? <Pill small tone="white" icon="plus" label="Add movement" onPress={onAdd} />
          : <Pill small tone="white" icon="edit" label="Edit workout" hint="Change the order, add or remove movements" onPress={onEdit} />}
      </View>
    </View>
  );
}

/** The day in full. Next week is not on the arc, so from there it also offers the way back. */
function DayName({ day, ink, onToday }: { day: number; ink: string; onToday: () => void }) {
  const beyond = day > LAST_BEAD;
  const { large } = useThemeText();
  return (
    <View style={[s.dayName, large && s.lineLarge]}>
      {beyond ? (
        <View style={large ? undefined : s.grow}>
          <Txt role="lead" color={ink}>{dayWords(day)}</Txt>
          <Txt role="body" color={ink}>{`${dateOf(day).month} ${dateOf(day).date}`}</Txt>
        </View>
      ) : <Txt role="lead" color={ink} style={s.shrink}>{longDate(day)}</Txt>}
      {beyond ? <Pill small tone="white" label="Back to today" onPress={onToday} /> : null}
    </View>
  );
}

function DoneWords({ app, entry }: { app: FormApp; entry: HistoryEntry }) {
  const ink = hueOf(entry.items[0].exerciseId).on;
  const { large } = useThemeText();
  const lifted = entryVolume(entry);
  const { act } = app;
  return (
    <View style={s.words}>
      <Txt role="lead" color={ink}>{`${entry.day === 0 ? 'Today, done' : `${dayWords(entry.day)}, done`}`}</Txt>
      <Txt role="title" color={ink} header>{entry.title}</Txt>
      <View style={[s.line, large && s.lineLarge]}>
        <Txt role="body" color={ink} style={large ? undefined : s.grow}>
          {`${entry.minutes} minutes${lifted ? ` and ${metricText('weight', lifted)} lifted` : ''}. ${entry.feeling ? `${FEELING_LABEL[entry.feeling]}, too.` : 'Lovely work.'}`}
        </Txt>
        <Pill small tone="white" icon="history" label="My history" onPress={() => { act({ type: 'tab', to: 'progress' }); act({ type: 'view', launch: 'history' }); }} />
      </View>
    </View>
  );
}

function RestWords({ app, snack }: { app: FormApp; snack?: HistoryEntry }) {
  const { large } = useThemeText();
  const day = app.state.selectedDay;
  const next = upcoming(app.state).find((workout) => workout.day > day);
  const line = day < 0
    ? (snack ? `You rested, and still did your ${snack.title.toLowerCase()}. That counts.` : 'You rested. That’s part of getting stronger.')
    : `Nothing to do but recover.${next ? ` Next up: ${next.title.toLowerCase()}, ${dayWords(next.day)}.` : ''}`;
  return (
    <View style={[s.words, s.rest]}>
      <Txt role="lead" color={REST.on}>{longDate(day)}</Txt>
      <Txt role="title" color={REST.on} header>{day < 0 ? 'A rest day' : 'A day to rest'}</Txt>
      <Txt role="body" color={REST.on} style={large ? undefined : s.restLine}>{line}</Txt>
    </View>
  );
}

/** The foot of a workout being edited, so nobody has to scroll back up to finish. */
function EditEnd({ onAdd, onDone }: { onAdd: () => void; onDone: () => void }) {
  return (
    <View style={s.editEnd}>
      <Pill small tone="soft" icon="plus" label="Add a movement" onPress={onAdd} />
      <Pill small icon="check" label="Done" onPress={onDone} />
    </View>
  );
}

/** What follows the day on white: `before`, then the workouts to come. */
function Below({ app, onPick, before }: { app: FormApp; onPick: (day: number) => void; before?: ReactNode }) {
  const { bottom } = useShell();
  const page = usePlanPage();
  return (
    <View style={[s.below, { paddingBottom: bottom + sp[24] }]}>
      {before}
      <ComingUp app={app} onPick={(day) => { onPick(day); page.top(); }} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  day: { paddingHorizontal: sp[24], paddingTop: sp[8] },
  words: { gap: sp[2] },
  line: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingTop: sp[6] },
  lineLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  dayName: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[8] },
  rest: { minHeight: sp[180] },
  restLine: { maxWidth: share.words },
  below: { paddingTop: sp[20], gap: sp[26] },
  editEnd: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: sp[10], paddingHorizontal: sp[16] },
});
