// The chosen day, under the week: what is planned and what can be done about it, or where a workout could go instead.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../shared/icons';
import type { MoveId } from '../../../variants/d/moves';
import { cuesOf, moveInfo } from '../../../variants/d/moves';
import { itemOf, setsIn } from './model';
import { Button, Foot, T, TextButton, useFlow } from './parts';
import { Credit } from './Credit';
import { Person } from './Person';
import { bestDay, capital, consequence, DAY_NAMES, dayWord, doneDetail, isMissed, lineDetail, movedFrom, moveTo, onDay, optionsFor, TODAY, workoutOf, type Item, type MoveLine } from './plan';
import { C, S, s } from './tokens';

export function DayPanel() {
  const { state } = useFlow(), { week, selected, focus, moving } = state;
  if (moving) return <MovingPanel item={itemOf(state, moving)} />;
  const here = onDay(week, selected), item = here.find((i) => i.id === focus) ?? here[0];
  return item ? <WorkoutDay key={`${selected}:${item.id}`} item={item} others={here} /> : <FreeDay key={selected} day={selected} />;
}

/** "Today, about 40 minutes", and where it came from if it moved. */
function subtitle(item: Item, sets: number | undefined): string {
  const { minutes, light } = workoutOf(item), day = capital(dayWord(item.day!)), from = item.home !== item.day ? ` Moved from ${item.home === TODAY ? 'today' : DAY_NAMES[item.home]}.` : '';
  if (item.done) return `${day}. Done${sets ? `, ${sets} sets logged` : light ? `, ${minutes} minutes` : ''}.`;
  if (isMissed(item)) return `${day}. It didn't happen, and that's fine.`;
  return `${day}, about ${minutes} minutes.${from}`;
}

function WorkoutDay({ item, others }: { item: Item; others: readonly Item[] }) {
  const { state, act, reduceMotion } = useFlow(), { session, week, openMove } = state, workout = workoutOf(item), missed = isMissed(item), going = session?.id === item.id;
  const scroll = useRef<ScrollView | null>(null), listTop = useRef(0), room = useRef(0), best = missed ? bestDay(week, item.id) : null;
  /** Moves the page just enough to show an opened movement whole, and never past its name. */
  const showWhole = (y: number, high: number) => { const top = listTop.current + y; scroll.current?.scrollTo({ y: Math.max(0, Math.min(top, top + high - room.current)), animated: !reduceMotion }); };
  const next = going ? workout.moves[session.line] : null, sameDay = best !== null ? consequence(week, best, moveTo(week, item.id, best)) : null;
  return (
    <View style={s.panel}>
      <ScrollView ref={scroll} testID="to2-day-scroll" style={s.fill} contentContainerStyle={s.panelBody} showsVerticalScrollIndicator={false} onLayout={(e) => { room.current = e.nativeEvent.layout.height; }}>
        {others.length > 1 ? (
          <View style={s.pair}>
            {others.map((o) => (
              <Pressable key={o.id} testID={`to2-focus-${o.id}`} accessibilityRole="button" accessibilityState={{ selected: o.id === item.id }} onPress={() => act({ type: 'focus', id: o.id })} style={[s.pick, o.id === item.id && s.pickOn]}>
                <T role="strong" color={o.id === item.id ? C.onDark : C.ink}>{workoutOf(o).name}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
        <T testID="to2-title" role="title" accessibilityRole="header">{workout.name}</T>
        <T color={C.soft} style={s.sub}>{next ? `Under way. Next is ${next.name.toLowerCase()}, set ${Math.min(session!.set, next.sets)} of ${next.sets}.` : subtitle(item, item.log?.length)}</T>
        {missed ? (
          <T style={s.para}>
            {best === null ? 'There is nothing to catch up on. Every day left this week is kept free, so it stays out.'
              : `There is nothing to catch up on. If you would like it back, ${DAY_NAMES[best]} has room${sameDay!.quiet ? ' and nothing else has to change' : ''}.`}
          </T>
        ) : null}
        {workout.about && !missed && !item.done ? <T style={s.para}>{workout.about}</T> : null}
        {workout.moves.length && !missed ? (
          <View style={s.moves} onLayout={(e) => { listTop.current = e.nativeEvent.layout.y; }}>
            {workout.moves.map((line, i) => <MoveRow key={line.move} line={line} detail={going ? `${setsIn(session, i).length} of ${line.sets} sets done` : item.log ? doneDetail(i, item.log) : lineDetail(line)} open={openMove === line.move} onOpened={showWhole} />)}
          </View>
        ) : null}
      </ScrollView>
      <DayFoot item={item} going={going} best={best} />
    </View>
  );
}

function DayFoot({ item, going, best }: { item: Item; going: boolean; best: number | null }) {
  const { act } = useFlow(), workout = workoutOf(item), { id } = item;
  if (item.done) return <Foot><Button testID="to2-not-done" label="Mark as not done" onPress={() => act({ type: 'mark-not-done', id })} style={s.wide} /></Foot>;
  if (isMissed(item)) return (
    <Foot>
      {best !== null ? <Button testID="to2-fit-in" label={`Add to ${DAY_NAMES[best]}`} onPress={() => act({ type: 'fit-in', id })} style={s.wide} /> : null}
      <Button testID="to2-did-it" label="I did it" onPress={() => act({ type: 'mark-done', id })} style={best === null ? s.wide : s.side} />
    </Foot>
  );
  if (going) return <Foot><Button testID="to2-continue" tone="main" label={`Continue ${workout.name.toLowerCase()}`} onPress={() => act({ type: 'begin', id })} style={s.wide} /></Foot>;
  const today = item.day === TODAY;
  return (
    <Foot>
      {!today ? <Button testID="to2-do-today" label="Do it today" onPress={() => act({ type: 'move', id, to: TODAY })} style={s.wide} />
        : workout.moves.length ? <Button testID="to2-start" tone="main" label={`Start ${workout.name.toLowerCase()}`} onPress={() => act({ type: 'begin', id })} style={s.wide} />
          : <Button testID="to2-did-it" tone="main" label="I did it" onPress={() => act({ type: 'mark-done', id })} style={s.wide} />}
      <Button testID="to2-move" label="Move" hint="Shows the days it could go to" onPress={() => act({ type: 'start-moving', id })} style={s.side} />
    </Foot>
  );
}

function MoveRow({ line, detail, open, onOpened }: { line: MoveLine; /** What is planned, or what was done. */ detail: string; open: boolean; onOpened: (y: number, high: number) => void }) {
  const { act } = useFlow(), box = useRef({ y: 0, height: 0 }), opened = useRef(onOpened); opened.current = onOpened;
  // Waits until this row has grown and any other has closed.
  useEffect(() => { if (!open) return undefined; const id = setTimeout(() => opened.current(box.current.y, box.current.height), 60); return () => clearTimeout(id); }, [open]);
  return (
    <View onLayout={(e) => { box.current = e.nativeEvent.layout; }}>
      <Pressable testID={`to2-open-${line.move}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${line.name}, ${detail}`} onPress={() => act({ type: 'open-move', move: line.move })} style={({ pressed }) => [s.move, pressed && s.pressed]}>
        <View style={s.moveWords}><T role="lead">{line.name}</T><T role="small" color={C.soft}>{detail}</T></View>
        <View style={open && s.turned}><Icon name="chevron-down" size={S.icon} color={C.soft} /></View>
      </Pressable>
      {open ? <MoveDetail move={line.move} name={line.name} /> : null}
    </View>
  );
}

function MoveDetail({ move, name }: { move: MoveId; name: string }) {
  const { reduceMotion } = useFlow(), [asked, setAsked] = useState(0), [live, setLive] = useState(true);
  return (
    <View style={s.openMove}>
      {live ? <View style={s.person}><Person move={move} tone="paper" turnsAsked={asked} reduceMotion={reduceMotion} onLive={setLive} label={`A person doing a ${name.toLowerCase()}`} /></View> : null}
      <T role="strong" style={s.cue}>{moveInfo(move).cue}</T>
      {cuesOf(move).slice(0, 2).map((cue) => <T key={cue} color={C.soft} style={s.sub}>{`${cue}.`}</T>)}
      {live ? <><TextButton testID="to2-again" label="Show it again" onPress={() => setAsked((n) => n + 1)} /><Credit /></> : null}
    </View>
  );
}

/** Every day it could go to, and what that would do to the rest of the week, before anything is chosen. */
function MovingPanel({ item }: { item: Item }) {
  const { state, act } = useFlow(), { week } = state, best = bestDay(week, item.id), { name } = workoutOf(item);
  return (
    <View style={s.panel}>
      <ScrollView testID="to2-moving-scroll" style={s.fill} contentContainerStyle={s.panelBody} showsVerticalScrollIndicator={false}>
        <T testID="to2-title" role="title" accessibilityRole="header">{`Move ${name.toLowerCase()}`}</T>
        <T color={C.soft} style={s.sub}>Pick a day, or slide it along the week above.</T>
        <View style={s.choices}>
          {/* The day that disturbs the least comes first, so it is on screen on the smallest phone. */}
          {optionsFor(week, item.id).sort((a, b) => Number(b.day === best) - Number(a.day === best) || a.day - b.day).map(({ day, outcome }) => {
            const { text } = consequence(week, day, outcome), kept = week.free.includes(day);
            return (
              <Pressable key={day} testID={`to2-to-${day}`} accessibilityRole="button" onPress={() => act({ type: 'move', id: item.id, to: day })} style={({ pressed }) => [s.choice, day === best && s.choiceBest, pressed && s.held]}>
                <T role="lead">{capital(dayWord(day))}</T>
                <T role="small" color={C.soft}>{kept ? `You kept this day free. ${text}` : text}</T>
              </Pressable>
            );
          })}
          <TextButton testID="to2-leave-out" label="Leave it out this week" onPress={() => act({ type: 'leave-out', id: item.id })} />
        </View>
      </ScrollView>
      <Foot><Button testID="to2-stop-moving" label={`Keep it ${item.day === TODAY ? 'today' : `on ${DAY_NAMES[item.day!]}`}`} onPress={() => act({ type: 'stop-moving' })} style={s.wide} /></Foot>
    </View>
  );
}

function FreeDay({ day }: { day: number }) {
  const { state, act } = useFlow(), { week, session } = state, past = day < TODAY, kept = week.free.includes(day), gone = movedFrom(week, day);
  const others = past ? [] : week.items.filter((i) => !i.done && i.day !== day && session?.id !== i.id && i.id !== gone?.id && !workoutOf(i).light && (i.day === null || i.day >= TODAY));
  const goneTo = gone ? (gone.day === null ? 'is out of this week' : `is ${gone.day === TODAY ? 'today' : `on ${DAY_NAMES[gone.day]}`} now`) : '';
  const words = kept ? 'You are keeping this day free. Nothing will move here by itself.'
    : gone ? `${workoutOf(gone).name} was here. It ${goneTo}.` : past ? 'Nothing was planned.' : 'Nothing is planned. Leave it like this, or add something.';
  return (
    <View style={s.panel}>
      <ScrollView testID="to2-day-scroll" style={s.fill} contentContainerStyle={s.panelBody} showsVerticalScrollIndicator={false}>
        <T testID="to2-title" role="title" accessibilityRole="header">Free day</T>
        <T color={C.soft} style={s.sub}>{`${capital(dayWord(day))}.`}</T>
        <T style={s.para}>{words}</T>
        <View style={s.choices}>
          {gone && !past ? <Choice id="put-back" title={`Put ${workoutOf(gone).inline} back`} detail={backDetail(week, gone, day)} onPress={() => act({ type: 'move', id: gone.id, to: day })} best /> : null}
          <Choice id="add-walk" title={past ? 'I went for a walk' : 'Add a walk'} detail="25 minutes" onPress={() => act({ type: 'add', workout: 'walk', day })} />
          <Choice id="add-stretch" title={past ? 'I did a stretch' : 'Add a stretch'} detail="10 minutes" onPress={() => act({ type: 'add', workout: 'stretch', day })} />
          {others.map((i) => <Choice key={i.id} id={`bring-${i.id}`} title={`Bring ${workoutOf(i).inline} here`} detail={i.day === null ? 'Left out earlier' : `From ${dayWord(i.day)}. ${consequence(week, day, moveTo(week, i.id, day)).text}`} onPress={() => act({ type: 'move', id: i.id, to: day })} />)}
        </View>
      </ScrollView>
      {past ? null : (
        <Foot>
          <Button testID="to2-keep-free" label={kept ? `Open ${dayWord(day)} up again` : `Keep ${dayWord(day)} free`} onPress={() => act({ type: kept ? 'open-day' : 'keep-free', day })} style={s.wide} />
        </Foot>
      )}
    </View>
  );
}
const backDetail = (week: Parameters<typeof moveTo>[0], item: Item, day: number) => consequence(week, day, moveTo(week, item.id, day)).text;

function Choice({ id, title, detail, onPress, best }: { id: string; title: string; detail: string; onPress: () => void; best?: boolean }) {
  return (
    <Pressable testID={`to2-${id}`} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.choice, best && s.choiceBest, pressed && s.held, pressed && s.pressed]}>
      <T role="lead">{title}</T><T role="small" color={C.soft}>{detail}</T>
    </Pressable>
  );
}
