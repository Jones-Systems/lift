import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { usePace } from './app';
import { Button, Head, p, Txt } from './kit';
import { bodyParts, edit, longMinutes, plural, type PaceMove, type PacePlan } from './model';
import { LapScroll, Stride, useStill } from './motion';
import { g } from './plan.tokens';
import { Ahead, AheadSheet } from './planAhead';
import { Facts, MoveLane } from './planMove';
import { useWeekWords, Week } from './planWeek';
import { SwapSheet } from './Swap';

/** Joins body parts the way a person would say them: "Legs, back and core". */
function spoken(parts: string[]) {
  const words = parts.map((part, i) => i ? part.toLowerCase() : part);
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '';
}

export function Plan() {
  const app = usePace();
  const { plan, profile, now, upcoming } = app;
  const [open, setOpen] = useState('');
  const [swapping, setSwapping] = useState('');
  const [ahead, setAhead] = useState<number>();
  const [swapped, setSwapped] = useState<{ id: string; was: string; before: PacePlan }>();
  const room = useRoom();
  // Once today is saved, the exercises that are finished carry a tick here too.
  const finished = (move: PaceMove) => !app.active && !!app.latest && app.latest.entries.filter(entry => entry.moveId === move.id).length >= move.sets;
  const coming = upcoming.find(item => item.at === ahead);
  const weekWords = useWeekWords();

  const toggle = (id: string) => {
    if (open === id) { setOpen(''); return; }
    room.make(id, !!open);
    setOpen(id);
  };
  const swap = (next: string) => {
    const was = plan.moves.find(move => move.id === swapping);
    app.setPlan(edit.swap(plan, swapping, next, profile.unit));
    if (was) setSwapped({ id: next, was: was.name, before: plan });
    setOpen(next);
    setSwapping('');
    room.make(next, false);
  };

  return (
    <View style={s.page}>
      <View ref={room.frame} collapsable={false} style={s.page}>
        <LapScroll testID="studio-plan" scrollRef={room.scroll} onScroll={event => { room.offset.current = event.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16} contentContainerStyle={s.content}>
          <View>
            <Head title="This week"><Txt role="detail" color={p.theme.muted}>{weekWords}</Txt></Head>
            <Week openDay={setAhead} />
          </View>
          {plan.total ? <>
            <Workout />
            <View style={s.lanes}>
              {plan.moves.map((move, i) => (
                <Stride key={i} index={i} from="right" far={44}>
                  <MoveLane move={move} index={i} unit={profile.unit} done={finished(move)} open={open === move.id && !swapping} toggle={() => toggle(move.id)}
                    swap={() => setSwapping(move.id)} rowRef={room.row(move.id)} onTall={tall => room.tall(move.id, tall)}>
                    {swapped?.id === move.id && (
                      <Button kind="plain" compact label={`Put ${swapped.was} back`} onPress={() => {
                        app.setPlan(swapped.before);
                        setOpen(swapped.before.moves[i]?.id ?? '');
                        setSwapped(undefined);
                      }} />
                    )}
                  </MoveLane>
                </Stride>
              ))}
            </View>
          </> : <Resting />}
          {!!upcoming.length && <Ahead items={upcoming} now={now} open={setAhead} />}
        </LapScroll>
      </View>
      {!!swapping && <SwapSheet plan={plan} id={swapping} profile={profile} pick={swap} onClose={() => setSwapping('')}
        note={app.active ? 'This changes your next workout. The one you have open stays the same.' : undefined} />}
      {coming && <AheadSheet item={coming} now={now} unit={profile.unit} onClose={() => setAhead(undefined)} />}
    </View>
  );
}

/** What today holds, and the one big button that starts it. */
function Workout() {
  const app = usePace();
  const { plan, active, latest, moved, reschedule } = app;
  const done = !active && !!latest;
  const [day, part] = moved?.split(' · ') ?? [];
  const when = active ? 'You have this one open' : done ? latest.entries.length < latest.plan.total ? 'A good start is saved' : 'Done for today, well done' : day && day !== 'Today'
    ? `Moved to ${day.replace('Tomorrow', 'tomorrow')}${part ? `, ${part.toLowerCase()}` : ''}` : part ? `Today, ${part.toLowerCase()}` : 'Today';
  return (
    <View style={s.workout}>
      <View>
        <Txt role="strong" color={p.theme.accent} live>{when}</Txt>
        <Txt role="display">{(active?.plan ?? plan).name}</Txt>
        <Facts role="body" color={p.theme.ink} facts={[longMinutes(plan.minutes), plural(plan.total, 'set'), spoken(bodyParts(plan))]} />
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

/** Keeps the opened row's name on screen while lanes above it close, then shows as much of its details as fits. */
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
      const bottom = y + (heights.current.get(id) ?? g.lane.high) + p.space.m;
      const down = Math.min(bottom - top - view, y - top - p.space.m);
      if (down > 0) scroll.current?.scrollTo({ y: offset.current + down, animated: !still });
    }, still ? 140 : 300);
  };
  return { scroll, frame, offset, row, make, tall: (id: string, high: number) => { heights.current.set(id, high); } };
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: p.theme.paper },
  content: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.xxl, gap: p.space.l },
  workout: { gap: p.space.sm },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.xs, justifyContent: 'space-around' },
  link: { paddingHorizontal: p.space.s },
  // Reaches the edge of the page and ends there, so the page itself never moves sideways.
  lanes: { gap: g.lane.gap, marginRight: -p.space.l, paddingRight: p.space.l, overflow: 'hidden' },
});
