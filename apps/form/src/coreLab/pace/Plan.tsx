import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { usePace } from './app';
import { SetsDone } from './historySets';
import { Button, p, Txt } from './kit';
import { bodyParts, dayName, dayStart, edit, longMinutes, minutesOf, plural, shortDate, whenWord, type PaceMove, type PacePlan, type PaceSession } from './model';
import { PaceScroll, Stride, useStill } from './motion';
import { g } from './plan.tokens';
import { Ahead, MoveList } from './planAhead';
import { changeLine, changeWords, editBefore, forgetEdit, putBack, sameMoves } from './planChange';
import { Changed, Facts, Group, MoveRow } from './planMove';
import { movedPart, useDays, useMoved, Week, weekWords, type Day } from './planWeek';
import { SwapSheet } from './Swap';
import { FigureCredit } from './TurnFigure';

/** Joins body parts the way a person would say them: "Legs, back and core". */
function spoken(parts: string[]) {
  const words = parts.map((part, i) => i ? part.toLowerCase() : part);
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '';
}
const factsOf = (plan: PacePlan) => [longMinutes(plan.minutes), plural(plan.total, 'set'), spoken(bodyParts(plan))];

export function Plan() {
  const app = usePace();
  const { plan, profile, now, upcoming } = app;
  const today = dayStart(now);
  const days = useDays();
  const [chosen, choose] = useState(today);
  const [open, setOpen] = useState('');
  const [swapping, setSwapping] = useState('');
  /** Exercises swapped on this visit, each with the one it replaced. */
  const [swapped, setSwapped] = useState<Record<string, PaceMove>>({});
  const room = useRoom();
  // Coming back from editing, the plan says what changed and can take it all back until something else changes it.
  const [edited] = useState(() => { const before = editBefore(plan); return before && { before, after: plan }; });
  useEffect(() => { if (edited) forgetEdit(edited.after); }, [edited]);
  const changes = edited && sameMoves(plan, edited.after) ? changeWords(edited.before, plan, profile.unit) : [];
  // Once today is saved, the exercises that are finished carry a tick here too.
  const finished = (move: PaceMove) => !app.active && !!app.latest && app.latest.entries.filter(entry => entry.moveId === move.id).length >= move.sets;
  const day = days.find(one => one.at === chosen) ?? days[0];
  const away = useMoved();
  // A moved workout takes its place among the ones to come.
  const ahead = away ? [...upcoming.map(item => ({ ...item, moved: false })), { at: away.at, plan, moved: true, part: away.part }].sort((a, b) => a.at - b.at) : upcoming;

  const toggle = (id: string) => {
    if (open === id) { setOpen(''); return; }
    room.make(id, !!open);
    setOpen(id);
  };
  const swap = (next: string) => {
    const was = plan.moves.find(move => move.id === swapping);
    app.setPlan(edit.swap(plan, swapping, next, profile.unit));
    // Swapping twice still goes back to the exercise that was there first.
    if (was) setSwapped(({ [was.id]: first, ...rest }) => ({ ...rest, [next]: first ?? was }));
    if (open) { setOpen(next); room.make(next, true); }
    setSwapping('');
  };
  const undo = (id: string) => {
    app.setPlan(putBack(plan, id, swapped[id]));
    if (open === id) setOpen(swapped[id].id);
    setSwapped(({ [id]: _gone, ...rest }) => rest);
  };

  return (
    <View style={s.page}>
      <View ref={room.frame} collapsable={false} style={s.page}>
        <PaceScroll testID="studio-plan" scrollRef={room.scroll} onScroll={event => { room.offset.current = event.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16} contentContainerStyle={s.content}>
          <View style={s.week}>
            <View style={s.top}><Txt role="title">This week</Txt><Txt role="detail" color={p.theme.muted}>{weekWords(days)}</Txt></View>
            <Week days={days} chosen={chosen} choose={at => { choose(at); setOpen(''); }} />
          </View>
          {!plan.total ? <Resting /> : day.today ? away && !app.active ? <Stride key="away" from="below" far={10}><Free {...away} /></Stride> : <>
            <Workout note={edited && changes.length > 0 && <Changed testID="plan-edited" text={changeLine(changes)} undo={() => app.setPlan(edited.before)} />} />
            <Group>
              {plan.moves.map((move, i) => (
                <MoveRow key={i} move={move} unit={profile.unit} done={finished(move)} open={open === move.id && !swapping} toggle={() => toggle(move.id)}
                  swap={() => setSwapping(move.id)} rowRef={room.row(move.id)} onTall={tall => room.tall(move.id, tall)}
                  note={swapped[move.id] && !plan.moves.some(other => other.id === swapped[move.id].id)
                    ? <Changed inset={open === move.id ? 0 : g.row.thumb + p.space.s} testID="plan-swapped" text={`Instead of ${swapped[move.id].name.toLowerCase()}`} undo={() => undo(move.id)} /> : undefined} />
              ))}
            </Group>
          </> : <Stride key={day.at} from="below" far={10}><Other day={day} /></Stride>}
          {!!ahead.length && plan.total > 0 && <Ahead items={ahead} now={now} unit={profile.unit} room={room} />}
          {plan.total > 0 && <FigureCredit />}
        </PaceScroll>
      </View>
      {!!swapping && <SwapSheet plan={plan} id={swapping} profile={profile} pick={swap} onClose={() => setSwapping('')}
        note={app.active ? 'This changes your next workout. The one you have open stays the same.' : undefined} />}
    </View>
  );
}

/** What today holds, and the one big button that starts it. */
function Workout({ note }: { note?: ReactNode }) {
  const app = usePace();
  const { plan, active, latest, moved, reschedule } = app;
  const done = !active && !!latest;
  const away = useMoved();
  const part = movedPart(moved);
  const when = active ? away ? `Open now, set for ${dayName(away.at, 'long')}` : 'You have this one open'
    : done ? latest.entries.length < latest.plan.total ? 'A good start is saved' : 'Done for today' : part ? `Today, ${part}` : 'Today';
  return (
    <View style={s.workout}>
      <View>
        <Txt role="strong" color={p.theme.accent} live>{when}</Txt>
        <Txt role="display">{(active?.plan ?? plan).name}</Txt>
        <Facts role="detail" color={p.theme.ink} facts={factsOf((active?.plan as PacePlan | undefined) ?? plan)} />
        {note}
      </View>
      {done && !app.resumeSaved
        ? <Button label="See how it went" trail="arrow-right" onPress={() => app.openRecap(latest.id)} />
        : <Button testID="plan-start" trail="arrow-right" onPress={app.resumeSaved && !active ? app.resumeSaved : app.start}
          label={active ? 'Pick up where you left off' : app.resumeSaved ? 'Finish the rest of it' : 'Start workout'} />}
      <View style={s.quiet}>
        <Button kind="plain" compact style={s.link} icon="pencil" label="Edit workout" testID="plan-edit" onPress={() => app.go('edit')} />
        {reschedule && <Button kind="plain" compact style={s.link} icon="calendar-clock" label="Move it" hint="Pick another day or time" onPress={reschedule} />}
        {done && !app.resumeSaved && <Button kind="plain" compact style={s.link} icon="play" label="Do it again" onPress={app.start} />}
      </View>
      {active && <Txt role="detail" color={p.theme.muted}>Changes you make here are for next time. The workout you have open stays as it is.</Txt>}
    </View>
  );
}

/** Today, once its workout waits on another day. */
function Free({ at, part }: { at: number; part?: string }) {
  const { now, plan, start, reschedule } = usePace();
  const day = whenWord(at, now) === 'Tomorrow' ? 'tomorrow' : `${dayName(at, 'long')}, ${shortDate(at)}`;
  return (
    <View style={s.workout} testID="plan-free">
      <View>
        <Txt role="strong" color={p.theme.accent}>Today</Txt>
        <Txt role="display">Nothing planned today</Txt>
        <Txt>{`${plan.name} is now set for ${day}${part ? `, ${part}` : ''}.`}</Txt>
      </View>
      <View style={[s.quiet, s.close]}>
        {reschedule && <Button kind="plain" compact style={s.link} icon="calendar-clock" label="Change the day" onPress={reschedule} />}
        <Button kind="plain" compact style={s.link} icon="play" label="Do it today" testID="plan-start" onPress={start} />
      </View>
    </View>
  );
}

/** A day of this week other than today: what was done on it, or what is planned. */
function Other({ day }: { day: Day }) {
  const { profile: { unit }, reschedule, openRecap, go } = usePace();
  const date = `${dayName(day.at, 'long')}, ${shortDate(day.at)}`;
  const calm = !day.saved.length && !day.planned.length;
  const short = day.snacks.length;
  return (
    <View style={s.day} testID="plan-day">
      {day.saved.map(item => <Saved key={item.id} item={item} date={date} open={() => openRecap(item.id)} history={() => go('history', item.id)} />)}
      {day.planned.map(({ plan, moved, part }) => (
        <View key={plan.name} style={s.workout}>
          <View>
            <Txt role="strong" color={p.theme.accent}>{moved ? `${date}${part ? `, ${part}` : ''}` : `${date}, planned`}</Txt>
            <Txt role="display">{plan.name}</Txt>
            <Facts role="detail" color={p.theme.ink} facts={factsOf(plan)} />
          </View>
          {moved && <View style={s.quiet}>
            <Txt role="detail" color={p.theme.muted}>Moved from today</Txt>
            {reschedule && <Button kind="plain" compact style={s.link} icon="calendar-clock" label="Change the day" onPress={reschedule} />}
          </View>}
          <Group><View style={s.inside}><MoveList plan={plan} unit={unit} /></View></Group>
          {moved ? <Button kind="soft" compact icon="pencil" label="Edit workout" onPress={() => go('edit')} />
            : <Txt role="detail" color={p.theme.muted}>You can change it on the day.</Txt>}
        </View>
      ))}
      {calm && (
        <View>
          <Txt role="strong" color={p.theme.accent}>{date}</Txt>
          <Txt role="display">{short > 1 ? `${short} short sessions` : short ? 'A short session' : day.past ? 'No workout' : 'Rest day'}</Txt>
          {!short && <Txt color={p.theme.muted}>{day.past ? 'Nothing was saved on this day. The week carries on from here.' : 'Nothing planned. Rest is part of getting stronger.'}</Txt>}
          {day.snacks.map(item => <Txt key={item.id}>{`${item.plan.name}, ${minutesOf(item.seconds)} min`}</Txt>)}
        </View>
      )}
      {!calm && day.snacks.map(item => <Txt key={item.id} role="detail">{`${item.plan.name}, a short session of ${minutesOf(item.seconds)} min`}</Txt>)}
      {calm && !day.past && reschedule && <Button kind="soft" compact icon="calendar-clock" label="Move today’s workout" onPress={reschedule} />}
    </View>
  );
}

function Saved({ item, date, open, history }: { item: PaceSession; date: string; open(): void; history(): void }) {
  const { profile: { unit } } = usePace();
  const { plan } = item;
  return (
    <View style={s.workout}>
      <View>
        <Txt role="strong" color={p.theme.accent}>{`${date}, done`}</Txt>
        <Txt role="display">{plan.name}</Txt>
        <Facts role="detail" color={p.theme.ink} facts={[longMinutes(minutesOf(item.seconds)), `${item.entries.length} of ${plural(plan.total, 'set')}`]} />
      </View>
      <Group><View style={s.inside}><SetsDone item={item} unit={unit} /></View></Group>
      <View style={s.quiet}>
        <Button kind="soft" compact label="See how it went" trail="arrow-right" onPress={open} />
        <Button kind="plain" compact label="Open in History" onPress={history} />
      </View>
    </View>
  );
}

function Resting() {
  const { go } = usePace();
  return (
    <View style={s.workout}>
      <Txt role="display">Taking a break</Txt>
      <Txt>Your workouts are on hold while you rest. They will be here when you feel ready.</Txt>
      <View style={s.quiet}>
        <Button kind="soft" label="Change my plan" onPress={() => go('intake')} />
        <Button kind="plain" label="Talk to the coach" onPress={() => go('coach')} />
      </View>
    </View>
  );
}

/** Keeps the opened row's name on screen while rows above it close, then shows as much of its details as fits. */
function useRoom() {
  const still = useStill();
  const scroll = useRef<ScrollView | null>(null);
  const frame = useRef<View>(null);
  const offset = useRef(0);
  const rows = useRef(new Map<string, { current: View | null }>());
  const heights = useRef(new Map<string, number>());
  const loop = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => { cancelAnimationFrame(loop.current); clearTimeout(timer.current); }, []);
  const row = (id: string) => {
    if (!rows.current.has(id)) rows.current.set(id, { current: null });
    return rows.current.get(id)!;
  };
  const measure = (view: View | null | undefined) => new Promise<[number, number]>(done => {
    if (!view) done([0, 0]); else view.measureInWindow((_x, y, _w, high) => done([y, high]));
  });
  const make = (id: string, closing: boolean) => {
    cancelAnimationFrame(loop.current);
    clearTimeout(timer.current);
    if (closing) {
      const until = Date.now() + 320;
      const hold = async () => {
        const [[top], [y, high]] = await Promise.all([measure(frame.current), measure(row(id).current)]);
        const over = top + p.space.m - y;
        if (high && over > 1) scroll.current?.scrollTo({ y: Math.max(0, offset.current - over), animated: false });
        if (Date.now() < until) loop.current = requestAnimationFrame(() => { void hold(); });
      };
      void hold();
    }
    timer.current = setTimeout(async () => {
      const [[top, view], [y]] = await Promise.all([measure(frame.current), measure(row(id).current)]);
      const bottom = y + (heights.current.get(id) ?? g.row.high) + p.space.m;
      const down = Math.min(bottom - top - view, y - top - p.space.m);
      if (down > 0) scroll.current?.scrollTo({ y: offset.current + down, animated: !still });
    }, still ? 140 : 320);
  };
  return { scroll, frame, offset, row, make, tall: (id: string, high: number) => { heights.current.set(id, high); } };
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: p.space.l, paddingTop: p.space.m, paddingBottom: p.space.xxl, gap: p.space.l },
  week: { gap: p.space.s },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: p.space.s },
  workout: { gap: p.space.sm },
  day: { gap: p.space.l },
  inside: { paddingHorizontal: p.space.xs },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.s },
  close: { columnGap: 0 },
  link: { paddingHorizontal: p.space.s, marginLeft: -p.space.s, marginRight: p.space.s },
});
