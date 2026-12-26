// Plan: choose a day, see and shape that day's workout, and leaf through what is coming.
import { Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, dateOf, doneSetsOf, exerciseOf, grouped, monthOf, plural, TODAY, TODAY_ID, totalKg, totalSets, type Day, type Entry, type PlanItem, type Workout } from '../t3t4-core/model';
import { Bouquet, vaseOf } from './flowers';
import { itemsOf, Picture, Sprig } from './HistoryArt';
import { Button, Lay, Paper, Txt } from './kit';
import { AddSheet, SwapSheet } from './PlanPick';
import { PlanRow } from './PlanRow';
import { Page, useSheet } from './stage';
import { dayStory, doneLine, whole } from './TodayDay';
import { NextUp } from './TodayNext';
import { TodayTea } from './TodayTea';
import { WeekStrip } from './TodayWeek';
import { c, sp } from './tokens';

export function Plan() {
  const { state, act } = useDemo();
  const [editFirst] = useState(() => (state.editing ? state.dayId : null));
  const day = DAYS.find((one) => one.id === state.dayId) ?? DAYS[2];
  const { open, made, snacks } = dayStory(state, day);
  const pick = (id: string) => act({ type: 'day', id });
  return (
    <Page id="plan">
      <View style={s.top}>
        <Txt role="heading" accessibilityRole="header">Your plan</Txt>
        <Txt role="aside">{monthOf(DAYS[0].ms)} {dateOf(DAYS[0].ms)}–{dateOf(DAYS[13].ms)}</Txt>
      </View>
      <WeekStrip selected={day.id} onSelect={pick} />
      {open ? <DayWorkout key={open.id} day={day} workout={open} editFirst={editFirst === day.id} /> : null}
      {made.map((entry, i) => <MadeWorkout key={entry.id} day={day} entry={entry} below={i > 0 || !!open} />)}
      {open || made.length ? null : <RestDay key={day.id} day={day} snack={snacks[0]} onNext={pick} />}
      <NextUp after={Math.max(TODAY, day.ms)} title={day.ms > TODAY ? 'After that' : 'Coming up'} onOpen={pick} />
    </Page>
  );
}

const dayLine = (day: Day) => (day.id === TODAY_ID ? `Today, ${monthOf(day.ms)} ${day.date}` : `${day.weekday}, ${monthOf(day.ms).slice(0, 3)} ${day.date}`);
/** The day's words beside its picture. Large text keeps the words and lets the picture go. */
function Title({ kicker, title, facts, picture }: { kicker: string; title: string; facts: string; picture: (width: number) => ReactNode }) {
  const { compact, fontScale, width } = useRoom();
  const big = fontScale > 1.4;
  return (
    <View style={s.title}>
      <View style={[s.words, !big && { maxWidth: width * (compact ? 0.54 : 0.58) }]}>
        <Txt role="aside" color={c.soft}>{kicker}</Txt>
        <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">{title}</Txt>
        <Txt role="note">{facts}</Txt>
      </View>
      {big ? null : <Lay style={s.bunch}>{picture(compact ? 138 : 164)}</Lay>}
    </View>
  );
}

/** A workout still to do: start it, open any exercise, or shape it. */
function DayWorkout({ day, workout, editFirst }: { day: Day; workout: Workout; editFirst: boolean }) {
  const { state, act, go } = useDemo();
  const { compact } = useRoom();
  const sheet = useSheet();
  const [open, setOpen] = useState<number | null>(null);
  const [editing, setEditing] = useState(editFirst);
  const [gone, setGone] = useState<{ item: PlanItem; index: number } | null>(null);
  const live = state.session && state.session.phase !== 'finished' && state.session.workoutId === workout.id ? state.session : null;
  const kg = totalKg(workout);
  const undo = gone ? (
    <Paper color={c.butterPale} seed={77} r={24} lift={false} style={s.gone}>
      <Txt role="note" color={c.ink} style={s.fill} accessibilityLiveRegion="polite">{whole(exerciseOf(gone.item.exerciseId).name)} removed.</Txt>
      <Button small label="Undo" icon="undo-2" tone="paper" seed={9} hint="Puts it back where it was" onPress={() => { act({ type: 'restore-item', workoutId: workout.id, ...gone }); setGone(null); }} />
    </Paper>
  ) : null;
  return (
    <View>
      <Title kicker={dayLine(day)} title={workout.title} facts={`${plural(workout.minutes, 'minute')}, ${plural(totalSets(workout), 'set')}\n${kg > 0 ? `${grouped(kg)} kg to lift` : 'Bodyweight'}`} picture={(width) => (
        <>
          <Paper pebble color={c.butterPale} seed={day.date} lift={false} style={s.halo} />
          <Bouquet items={workout.items} session={live} full={!live} width={width} height={width} vase={vaseOf(workout.title)} />
        </>
      )} />
      <View style={s.ways}>
        {live || day.id === TODAY_ID ? <Button small label={live ? 'Back to workout' : 'Start workout'} icon={compact ? undefined : 'play'} onPress={() => go('workout')} hint={live ? undefined : 'Shows what is in it first. Nothing begins yet.'} /> : null}
        <Button small label={editing ? 'Done editing' : 'Edit workout'} icon={editing ? 'check' : 'pencil'} tone={editing ? 'leaf' : 'paper'} seed={8} onPress={() => { setOpen(null); setGone(null); setEditing(!editing); }} />
      </View>
      <View style={s.rows}>
        {workout.items.map((item, i) => (
          <Fragment key={item.uid}>
            {gone?.index === i ? undo : null}
            <Lay order={i} from={sp[20]} turn={1}>
              <PlanRow workoutId={workout.id} item={item} index={i} last={i === workout.items.length - 1} open={open === i} editing={editing} sets={live ? doneSetsOf(live, item) : null} onToggle={() => setOpen(open === i ? null : i)}
                onRemove={() => { setGone({ item, index: i }); act({ type: 'remove-item', workoutId: workout.id, uid: item.uid }); }}
                onSwap={() => sheet.open('Swap exercise', <SwapSheet workoutId={workout.id} uid={item.uid} exerciseId={item.exerciseId} />)} />
            </Lay>
          </Fragment>
        ))}
        {gone && gone.index >= workout.items.length ? undo : null}
        {editing ? <Button label="Add an exercise" icon="plus" tone="quiet" onPress={() => sheet.open('Add an exercise', <AddSheet workoutId={workout.id} />)} /> : null}
      </View>
    </View>
  );
}

/** A finished workout, drawn and listed from what was saved. */
function MadeWorkout({ day, entry, below }: { day: Day; entry: Entry; below: boolean }) {
  const { go } = useDemo();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={below ? s.below : undefined}>
      <Title kicker={doneLine(entry, day)} title={entry.title} facts={`${plural(entry.minutes, 'minute')}, ${plural(entry.sets, 'set')}\n${entry.kg ? `${grouped(entry.kg)} kg lifted` : 'Bodyweight'}`} picture={(width) => <View style={s.hung}><Picture entry={entry} width={width * 0.88} /></View>} />
      <View style={s.ways}><Button small label="See it in your history" tone="leaf" style={s.fit} onPress={() => go('history', entry.id)} /></View>
      <View style={s.rows}>
        {itemsOf(entry).map((item, i) => <Lay key={item.uid} order={i} from={sp[20]} turn={1}><PlanRow item={item} index={i} open={open === i} onToggle={() => setOpen(open === i ? null : i)} /></Lay>)}
      </View>
    </View>
  );
}

function RestDay({ day, snack, onNext }: { day: Day; snack?: Entry; onNext: (id: string) => void }) {
  const { state, go } = useDemo();
  const { compact, width, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const next = DAYS.find((one) => one.ms > Math.max(day.ms, TODAY - 1) && dayStory(state, one).open);
  const art = compact ? 200 : 240;
  const body = snack ? `An exercise snack, ${plural(snack.minutes, 'minute')}. The rest of the day was for resting.` : day.past ? 'Resting is part of getting stronger.' : 'Resting is part of getting stronger. A gentle walk or a stretch is lovely too.';
  return (
    <View style={s.rest}>
      <Lay style={s.cloth}><Paper color={snack ? c.mint : c.bluePale} seed={17} r={44} wander={7} style={s.fill} /></Lay>
      <View style={[s.restWords, big ? { paddingBottom: art * 1.15 } : { minHeight: art * 1.3 }]}>
        <Lay style={s.cup}>{snack ? <View style={{ height: art * 1.25, justifyContent: 'flex-end' }}><Sprig entry={snack} size={art * 0.86} /></View> : <TodayTea width={art} height={art * 1.25} />}</Lay>
        <Txt role="aside" color={c.soft}>{dayLine(day)}</Txt>
        <Txt role="hero" accessibilityRole="header">{snack ? whole(snack.title) : 'A day to rest'}</Txt>
        <Txt role="body" style={big ? undefined : { maxWidth: width * 0.42 }}>{body}</Txt>
      </View>
      <View style={s.after}>
        {snack ? <Button label="See it in your history" tone="leaf" onPress={() => go('history', snack.id)} /> : null}
        {next ? <Button label={`See ${next.id === TODAY_ID ? 'today' : next.weekday}’s workout`} tone="paper" onPress={() => onNext(next.id)} /> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: sp[12], paddingTop: sp[4] },
  title: { flexDirection: 'row', alignItems: 'flex-start' },
  words: { flex: 1, gap: sp[2], zIndex: 1, paddingTop: sp[6] },
  bunch: { position: 'absolute', right: -sp[14], top: -sp[6] },
  /** A finished picture hangs in line with the page's edge. */
  hung: { marginRight: sp[14], marginTop: sp[6] },
  halo: { position: 'absolute', left: sp[6], right: sp[6], top: sp[20], bottom: sp[14] },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10], marginTop: sp[14], zIndex: 1 },
  fit: { maxWidth: '100%' },
  rows: { marginTop: sp[18], gap: sp[8] },
  below: { marginTop: sp[32] },
  gone: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingLeft: sp[18], paddingRight: sp[8], paddingVertical: sp[8] },
  after: { gap: sp[10] },
  rest: { marginTop: sp[4], paddingBottom: sp[8] },
  cloth: { position: 'absolute', left: -sp[8], right: -sp[8], top: 0, bottom: sp[32] },
  cup: { position: 'absolute', right: -sp[8], bottom: 0 },
  restWords: { paddingHorizontal: sp[16], paddingTop: sp[20], gap: sp[6] },
});
