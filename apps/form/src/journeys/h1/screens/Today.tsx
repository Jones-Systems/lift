import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { clock, commas, DAY, dayName, dayNumber, dayShort, GROUP, load, monthDay, MOVES, setCount, TODAY, WORKOUTS, workoutLb } from '../data';
import { Figure } from '../figure/Figure';
import { Arrive, Num, useNow, useRun, useSeen } from '../motion';
import { elapsed, entry, key, resumeAt, tally, useForm } from '../store';
import { cast, useLight, wash } from '../theme';
import { border, round, share, size, space, type } from '../tokens';
import { Button, Plate, Press, Screen, T, useSay } from '../ui';
import { Icon } from '../../shared/Icon';
import { plural } from './record/parts';
import { Digits } from './workout/parts';

const sunday = TODAY - 2 * DAY, days = Array.from({ length: 7 }, (_, n) => sunday + n * DAY);

/** The week, high on the screen. Every day can be asked about. */
function Week({ day, pick }: { day: number; pick: (at: number) => void }) {
  const { sessions, coming } = useForm(), l = useLight(), warm = l.id === 'friendly';
  return <View style={{ flexDirection: 'row', gap: space.tight, marginHorizontal: -space.snug }}>{days.map(at => {
    const done = sessions.some(x => x.at === at), due = coming.some(x => x.at === at) && !done, on = at === day, today = at === TODAY;
    return <Press key={at} role="tab" selected={on} label={`${dayName(at)} ${dayNumber(at)}, ${done ? 'done' : due ? 'planned' : 'open'}`} onPress={() => pick(at)} style={[{ flex: 1, minWidth: 0, paddingVertical: space.snug, borderRadius: warm ? 26 : 16, alignItems: 'center', gap: space.hair, backgroundColor: on ? l.action : today ? l.actionSoft : 'transparent' }]}>
      <T kind="tab" color={on ? l.onAction : l.soft}>{dayShort(at)}</T>
      <T kind="button" color={on ? l.onAction : l.ink}>{dayNumber(at)}</T>
      <View style={{ height: size.track, justifyContent: 'center' }}>{done ? <Icon name="check" size={16} color={on ? l.onAction : l.action} /> : <View style={{ width: due ? 16 : 5, height: size.line, borderRadius: round.line, backgroundColor: due ? on ? l.onAction : l.mark : on ? l.onAction : l.markSoft }} />}</View>
    </Press>; })}</View>;
}

/** Larger marks for exercises, small steps between them for sets. */
function Steps() {
  const { s, workout } = useForm(), l = useLight(), live = s.live!, w = workout(live.workout);
  return <View accessible accessibilityLabel={`${tally(live).sets} of ${setCount(w)} sets done`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight }}>{w.items.map((item, i) => { const here = i === live.at.item, all = item.sets.every((_, n) => live.log[key({ item: i, set: n })]); return <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.tight, flex: item.sets.length + 1 }}>
    <View style={{ width: size.mark, height: size.mark, borderRadius: round.mark, alignItems: 'center', justifyContent: 'center', backgroundColor: all ? l.mark : here ? l.signal : 'transparent' }}>{all ? <Icon name="check" size={16} color={l.night ? l.onAction : '#fff'} /> : <T kind="small" color={here ? l.onSignal : l.soft}>{i + 1}</T>}</View>
    {item.sets.map((_, n) => <View key={n} style={{ flex: 1, height: size.bar, borderRadius: round.bar, backgroundColor: live.log[key({ item: i, set: n })] ? l.mark : here && n === live.at.set ? l.signal : 'transparent', borderWidth: live.log[key({ item: i, set: n })] || here && n === live.at.set ? 0 : border.thin, borderColor: l.soft }} />)}
  </View>; })}</View>;
}

function Group() {
  const l = useLight(), say = useSay(), { advanced, s } = useForm(), [ref, seen] = useSeen(), done = GROUP.done + s.done.length, run = useRun(seen, undefined, 120);
  return <Plate tone={l.id === 'friendly' ? 'tint' : 'plate'} style={{ gap: space.cosy }}><View ref={ref} style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.cosy }}>
    <T kind="label">{GROUP.name}</T><T kind="label" color={l.soft}>{done} of {GROUP.planned} workouts</T></View>
    <View style={{ height: size.track, borderRadius: round.track, backgroundColor: l.id === 'friendly' ? 'rgba(255,255,255,0.75)' : l.track, overflow: 'hidden' }}><View style={{ height: size.track, borderRadius: round.track, width: `${Math.max(0, run) * done / GROUP.planned * 100}%`, backgroundColor: l.mark }} /></View>
    <T kind="note" soft style={{ minHeight: type.note.lineHeight * 2 }}>{s.done.length ? say(`You and ${GROUP.today} others have trained today. That counts for everyone.`, `${GROUP.today + 1} of ${GROUP.people} trained today, you included. ${GROUP.planned - done} workouts left this week.`) : say(`${GROUP.today} people have already trained today. Your workout adds one more.`, `${GROUP.today} of ${GROUP.people} trained today. ${GROUP.planned - done} workouts left this week.`)}{advanced ? ` · ${(done / GROUP.people).toFixed(1)} each this week` : ''}</T></Plate>;
}

export function Today() {
  const { s, act, workout, advanced, sessions, coming } = useForm(), say = useSay(), l = useLight(), win = useWindowDimensions(), width = Math.min(402, win.width) - 32, now = useNow(1000), [day, setDay] = useState(TODAY);
  const live = s.live, past = sessions.filter(x => x.at === day), doneToday = !live && day === TODAY && s.done.length > 0, due = coming.find(x => x.at === day), id = live && day === TODAY ? live.workout : day === TODAY ? s.week[0] : due?.workout, w = id ? workout(id) : null;
  const during = live && day === TODAY, at = live?.at, item = w?.items[during ? at!.item : 0], next = coming.find(x => x.at > TODAY)!, before = w && [...sessions].reverse().find(x => x.workout === w.id && x.at < day), short = win.height < 700;
  const when = day === TODAY ? 'Today' : dayName(day), figure = Math.min(short ? 172 : 214, width * 0.6), tight = win.width < 350, drop = space.huge + type.title.lineHeight * (tight || s.large ? 2 : 1);
  const seePlan = (at: number) => act({ do: 'go', screen: 'plan', day: Math.max(0, coming.findIndex(x => x.at === at)) });
  return <Screen>
    <Week day={day} pick={setDay} />
    {w && item && (!past.length || during) ? <Arrive key={`${day}${during}`}><View style={[{ borderRadius: l.round.plate + 6, overflow: 'hidden', padding: space.roomy, gap: space.medium }, wash(l.stage), cast(l.shadow)]}>
      <View style={{ minHeight: figure + (during ? 0 : drop) }}>
        <View style={{ position: 'absolute', right: -space.roomy, bottom: -space.small }}><Figure move={item.move} width={Math.round(width * 0.62)} height={figure} air="none" turn /></View>
        <View style={{ width: during ? '46%' : say('100%', '52%'), gap: space.tight }} pointerEvents="none">
          {during ? <><T kind="note" soft>{live.pausedAt ? 'Paused at' : say('Going for', 'Elapsed')}</T><Digits kind={tight ? 'number' : 'clock'} text={clock(elapsed(live, now))} label={`${clock(elapsed(live, now))} minutes`} /><T kind="head">{MOVES[item.move].name}</T><T kind="label">Set {at!.set + 1} of {item.sets.length}</T><T soft>{entry(live, w, at).reps} reps, {load(entry(live, w, at))}</T></>
            : say(<><T kind="note" soft>{when}</T><T kind="title">{w.warm}</T><T soft style={{ marginTop: space.snug, width: share.beside }}>{w.name}, about {w.minutes} minutes.</T></>,
              <><T kind="note" soft>{when}</T><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.snug }}><Num kind="big" text={String(w.minutes)} /><T kind="label" soft>min</T></View><T kind="head">{w.name}</T><T soft>{plural(w.items.length, 'exercise')}, {plural(setCount(w), 'set')}</T></>)}
        </View>
      </View>
      {during ? <><Steps /><T kind="note" soft>{say(`${tally(live).sets} of ${setCount(w)} sets done. You are getting there.`, `${tally(live).sets} of ${setCount(w)} sets done · ${commas(tally(live).lb)} lb`)}</T></>
        : <View style={{ flexDirection: 'row', flexWrap: s.large && tight ? 'wrap' : 'nowrap', gap: space.snug }}>{w.items.map((i, n) => <Press key={n} label={`${MOVES[i.move].name}, ${i.sets.length} sets`} onPress={() => act({ do: 'go', screen: 'movement', move: i.move })} style={{ ...(s.large && tight ? { flexGrow: 1, flexBasis: '45%' } : { flex: 1, minWidth: 0 }), minHeight: size.tile, borderRadius: l.round.inner, backgroundColor: l.night ? l.tint : 'rgba(255,255,255,0.66)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.hair }}><T kind="label" numberOfLines={1} style={{ fontSize: tight ? 14 : 15 }}>{MOVES[i.move].short}</T><T kind="small" soft>{plural(i.sets.length, 'set')}</T></Press>)}</View>}
      {advanced && !during && <T kind="note" soft>{commas(workoutLb(w))} lb planned{before ? `, ${commas(before.lb)} lb last time (${monthDay(before.at)})` : ''}</T>}
      <Button testID="today-main" label={during ? live.pausedAt ? 'Carry on' : 'Back to workout' : day === TODAY ? say('See today’s workout', 'Review and start') : 'See it in the plan'} icon={during ? 'play' : undefined} onPress={() => { if (during) { const to = resumeAt(live); if (live.pausedAt) act({ do: 'resume' }); act({ do: 'go', screen: to }); } else if (day === TODAY) act({ do: 'go', screen: 'confirm' }); else seePlan(day); }} />
    </View></Arrive>
    : <Arrive key={day}><Plate tone="stage" style={{ gap: space.cosy }}><T kind="note" soft>{when}</T><T kind="title">{doneToday && past[past.length - 1]?.of ? say(`You did ${past[past.length - 1].sets} of ${past[past.length - 1].of} sets`, `${past[past.length - 1].sets} of ${past[past.length - 1].of} sets done`) : doneToday ? say('That’s today done', 'Today is complete') : past.length ? say('You showed up', 'Done') : say('A day to yourself', 'Nothing planned')}</T>
      {past.map(x => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.cosy }}><T kind="label" style={{ flexShrink: 1 }}>{WORKOUTS[x.workout].name}</T><T soft>{x.minutes} min, {commas(x.lb)} lb</T></View>)}
      {past.length ? <Button tone="soft" label="Open in history" onPress={() => act({ do: 'go', screen: 'history' })} /> : <T soft>{day < TODAY ? say('A quiet day. That is part of it too.', 'No workout logged.') : say('Rest, walk, or enjoy a six minute exercise snack.', 'Next planned workout is below.')}</T>}</Plate></Arrive>}
    <Arrive order={1}><Group /></Arrive>
    <Arrive order={2}><Press label={`Next, ${dayName(next.at)}, ${WORKOUTS[next.workout].name}`} onPress={() => seePlan(next.at)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.large, paddingHorizontal: space.snug }}>
      <View style={{ width: size.tile, height: size.control, borderRadius: l.id === 'friendly' ? 26 : 16, backgroundColor: l.actionSoft, alignItems: 'center', justifyContent: 'center' }}><T kind="tab" color={l.onActionSoft}>{dayShort(next.at)}</T><T kind="button" color={l.onActionSoft}>{dayNumber(next.at)}</T></View>
      <View style={{ flex: 1 }}><T kind="label">{WORKOUTS[next.workout].name}</T><T kind="note" soft>{say(WORKOUTS[next.workout].warm, `${setCount(workout(next.workout))} sets`)}, {workout(next.workout).minutes} min</T></View><Icon name="next" color={l.soft} /></Press></Arrive>
    <Arrive order={3}><Button tone="bare" label={say('Talk to your coach', 'Ask the coach')} onPress={() => act({ do: 'go', screen: 'coach' })} /></Arrive>
  </Screen>;
}
