import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clockText } from '../../journeys/dates';
import { useCuePlayer } from '../../journeys/shared/speech';
import type { Finished, Live, PlannedSet } from '../contract';
import { Ask } from '../ask/Ask';
import { movementById } from '../data/movements';
import { allDone, liveFor, setsDone, spent, sumUp } from '../data/record';
import { inUnit, weigh } from '../data/weight';
import { Mover } from '../figure/Mover';
import { useHost, useLatest, useNav } from '../nav';
import { Credit } from '../paper/Credit';
import { Changed, useChange } from '../paper/Changed';
import { Button, Round, TextLink } from '../paper/controls';
import { Icon, type Glyph } from '../paper/Icon';
import { Roll, Tap } from '../paper/motion';
import { Person } from '../paper/Person';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { nextLoad } from './addWeight';
import { h } from './home.tokens';
import { n } from './session.tokens';
import { Breath, CountUp, Rise, Steps, Tune } from './sessionParts';
import { Sheet } from './Sheet';
import { useStop } from './sessionStop';

function useNow(on: boolean) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    set(Date.now());
    const timer = setInterval(() => set(Date.now()), 500);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}

/** A workout under way. The movement and its cue stay at the top, one set at a time below. */
export function Session({ id }: { id: string }) {
  const nav = useNav();
  const host = useHost();
  const skin = useSkin();
  const calm = useCalm();
  const big = useTextScale() > 1.2;
  const { top, bottom } = useSafeAreaInsets();
  const { unit, rest } = host.prefs;
  const plan = host.workouts.find(w => w.id === id) ?? host.workouts[0];
  const [blank] = useState(() => liveFor(plan));
  const live: Live = host.live?.workoutId === plan.id ? host.live : blank;
  const [until, setUntil] = useState<number | null>(null);
  const [inward, turn] = useState(true);
  const [draft, setDraft] = useState<PlannedSet | null>(null);
  const [ended, end] = useState<{ sum: Finished; sets: number } | null>(null);
  const said = useChange();
  const [cue, setCue] = useState(0);
  const now = useNow(!ended);
  const left = until === null ? 0 : Math.max(0, Math.round((until - now) / 1000));
  useEffect(() => { if (until !== null && now >= until && nav.overlay === null) setUntil(null); }, [now, until, nav.overlay]);

  const spot = Math.min(live.at, plan.moves.length - 1), current = plan.moves[spot];
  const logged = current ? live.done[current.key]?.length ?? 0 : 0;
  // Pausing, asking the coach or leaving stops the clock and the rest. Coming back carries both on.
  const running = nav.route.screen === 'session' && nav.overlay === null && !ended;
  const latest = useLatest(host);
  useEffect(() => {
    if (!running) return;
    const was = latest.current.live;
    if (was?.workoutId !== plan.id) latest.current.setLive({ ...blank, startedAt: Date.now() });
    else if (was.pausedAt) {
      const gap = Date.now() - was.pausedAt;
      latest.current.setLive({ ...was, startedAt: was.startedAt + gap, pausedAt: undefined });
      setUntil(u => u === null ? null : u + gap);
    }
    return () => {
      const { live: open, setLive } = latest.current;
      if (open && open.workoutId === plan.id && !open.pausedAt) setLive({ ...open, pausedAt: Date.now() });
    };
  }, [running, plan.id]);
  // With spoken cues on, each set opens with its number and one reminder. Resting, pausing or leaving is quiet.
  const { play, stop: hush } = useCuePlayer(0.95, nav.say);
  const speaks = host.prefs.spoken && !ended && until === null && nav.overlay === null && nav.route.screen === 'session' && !!current && logged < current.sets.length;
  useEffect(() => {
    if (!speaks) { hush(); return; }
    const { name, cues } = movementById[current.id];
    play([`${name}, set ${logged + 1}.`, cues[logged % cues.length]], 350);
  }, [speaks, current?.key, current?.id, logged]);

  const at = Math.min(live.at, plan.moves.length - 1);
  const move = plan.moves[at];
  const go = (to: number) => { host.setLive({ ...live, at: to }); setDraft(null); setUntil(null); setCue(0); };
  const frame = (children: React.ReactNode, foot: React.ReactNode) => <View style={[n.page, { paddingTop: Math.max(top, 12), paddingBottom: Math.max(bottom, 16) }]}>
    <ScrollView style={n.list} contentContainerStyle={n.scroll} showsVerticalScrollIndicator={false}>{children}</ScrollView><View style={n.foot}>{foot}</View></View>;

  if (ended) return <><Rise />{frame(<View style={n.end}>
    <View style={n.words}><Words as="display">{ended.sum.name} is done</Words><Words soft>Good work. It’s in your history.</Words><Changed {...said} /></View>
    <View style={n.sums}>
      <View><CountUp to={ended.sets} say={String} /><Words soft>{ended.sets === 1 ? 'set' : 'sets'}</Words></View>
      <View><CountUp to={ended.sum.minutes} say={String} /><Words soft>{ended.sum.minutes === 1 ? 'minute' : 'minutes'}</Words></View>
      {ended.sum.weight > 0 && <View><CountUp to={Math.round(inUnit(ended.sum.weight, unit))} say={v => v.toLocaleString('en-US')} /><Words soft>{unit === 'lb' ? 'pounds' : 'kilograms'} lifted</Words></View>}
    </View>
  </View>, <><Button label="See it in History" icon="history" onPress={() => nav.go({ screen: 'history', day: ended.sum.date })} /><Button quiet label="Back to Today" onPress={() => nav.go({ screen: 'today' })} /></>)}</>;

  if (!move) return frame(<View style={n.end}><Words as="title">There’s nothing in this workout yet</Words></View>, <Button label="Find a movement" icon="search" onPress={() => nav.go({ screen: 'library' })} />);

  const item = movementById[move.id];
  const done = live.done[move.key] ?? [];
  const full = done.length >= move.sets.length;
  const set = draft ?? done[done.length - 1] ?? move.sets[0];
  const planned = draft ?? move.sets[Math.min(done.length, move.sets.length - 1)];
  const side = item.perSide ? ' each side' : '';
  const amount = (s: PlannedSet) => (s.seconds ? `${s.seconds} seconds` : `${s.reps} reps`) + side;
  const load = (s: PlannedSet) => s.load === null ? 'bodyweight' : weigh(s.load, unit);
  const finish = (last: Live) => {
    const sets = setsDone(last);
    const sum = sumUp(plan, last);
    host.setLive(last);
    end({ sum, sets });
    const undo = host.finish(sum);
    said.say('Saved', () => { undo(); end(null); });
  };
  const log = () => {
    const before = live;
    const next: Live = { ...live, done: { ...live.done, [move.key]: [...done, planned] } };
    setDraft(null);
    if (allDone(plan, next)) { finish(next); return; }
    if (done.length + 1 >= move.sets.length) {
      const open = plan.moves.findIndex((m, i) => i !== at && (next.done[m.key]?.length ?? 0) < m.sets.length && i > at);
      next.at = open >= 0 ? open : plan.moves.findIndex(m => (next.done[m.key]?.length ?? 0) < m.sets.length);
    }
    host.setLive(next);
    setUntil(Date.now() + rest * 1000);
    said.say(`Set ${done.length + 1} of ${item.name.toLowerCase()} logged`, () => { host.setLive(before); setUntil(null); });
  };
  const head = <><View style={n.head}>
    <Round label="Leave, and carry on later" icon="back" onPress={nav.back} />
    <View style={n.fill}><Words as="label">{plan.name}</Words><Words as="small" soft style={n.clock}>{clockText(Math.floor(spent(live, now) / 1000))} so far</Words></View>
    <Round label="Pause or get help" icon="pause" size={20} onPress={() => nav.open({ kind: 'pause' })} />
  </View><Steps plan={plan} live={live} go={go} /></>;

  if (until !== null) return frame(<>{head}<Changed {...said} />
    <View style={n.middle}><Breath onTurn={turn} />
      <Words soft>{calm ? 'Rest' : inward ? 'Breathe in' : 'Breathe out'}</Words>
      <Words as="display" style={n.count}>{clockText(left)}</Words>
      <TextLink label="30 seconds more" icon="plus" onPress={() => setUntil(u => (u ?? Date.now()) + 30000)} />
    </View>
    <View style={n.next}><Person item={item} playing={!calm} style={n.nextArt} />
      <View style={n.fill}><Words as="small" soft>Next, set {done.length + 1} of {move.sets.length}</Words><Words as="heading">{item.name}</Words><Words as="small" soft>{amount(planned)}, {load(planned)}</Words></View></View>
  </>, <Button label="Ready for the next set" icon="play" onPress={() => setUntil(null)} />);

  return frame(<>{head}
    <View style={n.words}>
      <View style={h.line}><Words as="title">{item.name}</Words><Ask topic="weight" /></View>
      <Tap label={`${item.cues[cue % item.cues.length]} Show another cue`} onPress={() => setCue(c => c + 1)} lift={0.3}>
        <View style={n.cue}><View style={n.fill}><Roll value={cue}><Words>{item.cues[cue % item.cues.length]}</Words></Roll></View>{item.cues.length > 1 && <Icon name="next" color={skin.soft} size={20} />}</View>
      </Tap>
    </View>
    <View style={n.between}>
      <Round label="Previous movement" icon="back" onPress={() => go(at - 1)} disabled={at === 0} />
      {done.length ? <TextLink label={`Take back set ${done.length}`} onPress={() => { host.setLive({ ...live, done: { ...live.done, [move.key]: done.slice(0, -1) } }); setDraft(null); }} /> : <Words soft>Movement {at + 1} of {plan.moves.length}</Words>}
      <Round label="Next movement" icon="next" onPress={() => go(at + 1)} disabled={at === plan.moves.length - 1} />
    </View>
    <View style={[n.person, big && n.personSmall]}><Mover hero item={item} playing={!calm} label={item.name} /></View>
    {full ? <Words center soft style={n.allDone}>All {move.sets.length} sets done. The last was {amount(set)}, {load(set)}.</Words> : <View style={n.tune}>
      {planned.seconds ? <Tune label={item.perSide ? 'Seconds, each side' : 'Seconds'} value={String(planned.seconds)} count={planned.seconds} less={planned.seconds > 5 ? () => setDraft({ ...planned, seconds: planned.seconds! - 5 }) : undefined} more={() => setDraft({ ...planned, seconds: planned.seconds! + 5 })} />
        : <Tune label={item.perSide ? 'Reps, each side' : 'Reps'} value={String(planned.reps)} count={planned.reps ?? 0} less={(planned.reps ?? 0) > 1 ? () => setDraft({ ...planned, reps: planned.reps! - 1 }) : undefined} more={() => setDraft({ ...planned, reps: (planned.reps ?? 0) + 1 })} />}
      <Tune label="Weight" value={load(planned)} count={planned.load ?? 0} less={planned.load !== null ? () => setDraft({ ...planned, load: nextLoad(planned.load, -1, unit) }) : undefined} more={() => setDraft({ ...planned, load: nextLoad(planned.load, 1, unit) })} />
    </View>}
  </>, full ? <Button label="Next movement" icon="next" onPress={() => go(Math.max(0, plan.moves.findIndex(m => (live.done[m.key]?.length ?? 0) < m.sets.length)))} />
    : <Button label={`Set ${done.length + 1} of ${move.sets.length} is done`} icon="check" onPress={log} />);
}

/** Pausing offers help before anything else. */
export function PauseSheet() {
  const nav = useNav();
  const { stop, saves } = useStop();
  const skin = useSkin();
  const way = (icon: Glyph, label: string, note: string, press: () => void) => <Tap label={label} hint={note} onPress={press} lift={0.4}>
    <View style={n.way}><Icon name={icon} color={skin.action} /><View style={n.fill}><Words as="label">{label}</Words><Words soft>{note}</Words></View><Icon name="next" color={skin.soft} size={20} /></View></Tap>;
  return <Sheet title="Paused" foot={<Button label="Keep going" icon="play" onPress={nav.close} />}>
    <Words soft>Take all the time you need. Your sets are kept.</Words>
    <View>
      {way('heart', 'I’m not feeling well', 'Stop here, or take a longer rest', () => nav.open({ kind: 'coach', about: 'I’m not feeling well' }))}
      {way('turn', 'This isn’t working for me', 'Change the movement or the weight', () => nav.open({ kind: 'coach', about: 'This isn’t working for me' }))}
      {way('coach', 'Ask the coach', 'In your own words', () => nav.open({ kind: 'coach' }))}
      {way('check', 'Finish here', saves, stop)}
    </View>
    <Credit />
  </Sheet>;
}
