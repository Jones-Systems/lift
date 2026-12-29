import React, { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View, type ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText, shift } from '../dates';
import type { Journey } from '../model';
import type { Entry, Routine } from '../port';
import { count } from '../progress/records';
import { aims, routineFor } from '../sample/routine';
import { Credit } from './Credit';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Squeeze } from './motion';
import { planMotion, planStyle as p, step } from './plan.tokens';
import { alternatives, useChanges } from './PlanChanges';
import { PlanDays, planDays, type PlanDay } from './PlanDays';
import { EditList, Lengths } from './PlanEdit';
import { Glide, Rise, Unroll } from './PlanMotion';
import { closed, PlanRow, type Panel } from './PlanRow';
import { useScreenName } from './report';
import { useStage } from './stage';
import { fresh, JustChanged } from './WeekStrip';
import { targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { Action, CircleButton, Page, pending, T, useLayout } from './ui';

const sets = (plan: Routine) => plan.moves.reduce((n, move) => n + move.sets, 0);

function Facts({ plan }: { plan: Routine }) {
  return <View style={p.facts} accessible accessibilityLabel={`${plan.minutes} minutes, ${count(plan.moves.length, 'exercise')}, ${count(sets(plan), 'set')}`}>
    <T kind="label">{`${plan.minutes} min · ${count(plan.moves.length, 'exercise')} · ${count(sets(plan), 'set')}`}</T>
  </View>;
}

function Go({ icon, label, onPress, reason, open }: { icon: SymbolName; label: string; onPress(): void; reason?: string; open?: boolean }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason} accessibilityState={{ disabled: !!reason, expanded: open }}
    aria-disabled={!!reason} aria-expanded={open} onPress={() => { if (!reason) onPress(); }} style={p.go}>
    <Icon name={icon} size={20} tint={reason ? color.plan : color.action} />
    <View style={s.fill}><T kind="label" style={reason && s.muted}>{label}</T>{reason && <T kind="small" style={s.muted}>{reason}</T>}</View>
    {!reason && <Icon name={open === undefined ? 'next' : open ? 'up' : 'down'} size={18} tint={color.muted} />}
  </Squeeze>;
}

function when(day: PlanDay, logged: number | null) {
  const date = dayText(day.date, { weekday: 'long', month: 'short', day: 'numeric' }) + (day.time ? ' · ' + day.time : '');
  if (!day.today) return date + (day.from ? ' · moved from ' + dayText(day.from, { weekday: 'short' }) : '');
  if (logged !== null) return `In progress · ${count(logged, 'set')} logged`;
  return date;
}

export function Plan({ j }: { j: Journey }) {
  const plan = j.data.paused?.routine ?? j.data.plan;
  if (!plan || !j.data.sample) return <Page id="tempo-plan" tab>
    <T kind="page" accessibilityRole="header">Plan</T>
    <T style={[s.muted, s.top8]}>Choose how much time you have, and your workouts show up here.</T>
    <Action label="Set up my week" onPress={() => j.go('setup')} style={s.top16} />
  </Page>;
  return <PlanBoard j={j} plan={plan} />;
}

function PlanBoard({ j, plan }: { j: Journey; plan: Routine }) {
  const { data } = j;
  const sample = data.sample!, { paused, prefs } = data;
  const stage = useStage();
  const extras = useExtras();
  const quiet = useReduceMotion();
  const { large } = useLayout();
  const [rested, setRested] = useState<string | null>(null);
  const days = planDays(j, rested);
  const [date, setDate] = useState(() => fresh(j)?.day ?? days[0].date);
  const day = days.find(item => item.date === date) ?? days[0];
  const editing = stage.editing && !paused;
  const changes = useChanges(j, plan);
  const { last } = changes;
  // Later days follow the weekly plan. Changes made for today stay with today.
  const shown = day.today ? plan : routineFor(sample.setup, prefs.restSeconds, data.history, day.date);
  // Nothing is planned today: the day leads, and the workout is an offer.
  const off = day.today && !day.planned && !day.done && !paused;
  const again = day.today && day.done && !paused, logs = j.week.days.find(item => item.today)?.sessions ?? [];
  const next = days.find(item => !item.today && !item.rest);
  const ahead = next && { name: next.name, when: next.date === shift(days[0].date, 1) ? 'tomorrow' : dayText(next.date, { weekday: 'long' }) };
  const [open, setOpen] = useState<string | null>(stage.opening === 'exercise' ? plan.moves[0]?.key ?? null : null);
  const [panel, setPanel] = useState<Panel>(closed);
  const [why, setWhy] = useState(false);
  useScreenName(open && !editing ? 'exercise' : null, 1);

  const scroll = useRef<ScrollView>(null);
  const page = useRef<View>(null);
  const rows = useRef<Record<string, View | null>>({});
  const reveal = (key: string) => {
    const row = rows.current[key];
    if (row && page.current) row.measureLayout(page.current, (_x, y) => scroll.current?.scrollTo({ y, animated: !quiet }));
  };
  useEffect(() => {
    if (!open || editing) return;
    const settle = setTimeout(() => reveal(open), planMotion.beat);
    return () => clearTimeout(settle);
  }, [open, editing]);
  // After a swap the row comes back into view, with the new exercise, the news and Undo at its top.
  const swapped = last?.swap && !editing ? last : null;
  useEffect(() => {
    if (!swapped?.at) return;
    const key = swapped.at, settle = setTimeout(() => reveal(key), planMotion.beat);
    return () => clearTimeout(settle);
  }, [swapped]);
  useEffect(() => {
    if (!stage.editing) return;
    setOpen(null);
    setDate(days[0].date);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [stage.editing]);

  // Something that opens under the thumb scrolls just far enough to be seen whole.
  const drawer = useRef<View>(null);
  const { height } = useWindowDimensions(), { top } = useSafeAreaInsets();
  const { set, swap } = panel;
  const bring = (node: View | null) => {
    if (node && page.current) node.measureLayout(page.current, (_x, y, _w, tall) => node.measureInWindow((_wx, wy) => {
      const below = wy + tall - height + planMotion.dock + (last ? planMotion.strip : 0) + (editing ? planMotion.done : 0);
      if (below > 0) scroll.current?.scrollTo({ y: y - wy + top + below, animated: !quiet });
    }));
  };
  useEffect(() => {
    if (set === null && !swap) return;
    const settle = setTimeout(() => bring(drawer.current), planMotion.beat);
    return () => clearTimeout(settle);
  }, [set, swap, !last]);

  const toggle = (key: string) => { changes.clear(); setPanel(closed); setOpen(open === key ? null : key); };
  const logged = (key: string): Entry[] => day.today ? paused?.sets.filter(entry => entry.key === key) ?? [] : [];
  const options = (key?: string) => alternatives(data.catalog, plan, sample.setup, plan.moves.find(move => move.key === key));
  const fixed = !day.today ? 'You can fine-tune these on the day' : paused ? 'Resume to log your next set' : undefined;
  const reason = pending(data);
  // Undo stands beside the change: inside the open exercise when it is about that one, else in a strip above the tabs.
  const { before } = stage;
  const loose = last && (editing || last.at !== open) ? last
    : before && !last && !editing ? { text: 'Weekly plan saved', undo() { sample.configure(before); stage.clearBefore(); } } : null;
  const calendar = data.schedule;
  const rest = () => { if (calendar && !calendar.busy) { setRested(day.date); calendar.change({ kind: 'skip', fromDate: day.date }); } };

  return <Page id="tempo-plan" tab={!editing} scrollRef={scroll} footer={editing || loose ? <>
    {loose && <Rise mark={loose.text}><View style={!editing && p.footSpace}><View style={p.undo}>
      <View style={p.undoBack} />
      <T kind="label" accessibilityLiveRegion="polite" style={s.shrink}>{'full' in loose && loose.full || loose.text}</T>
      <Action kind="link" icon="replay" label="Undo" onPress={last ? changes.undo : loose.undo} style={p.undoKey} />
    </View></View></Rise>}
    {editing && <Action label="Done" icon="check" onPress={() => { changes.clear(); stage.doneEditing(); }} style={p.foot} />}
  </> : undefined}>
    <View ref={page} collapsable={false}>
      <View style={p.head}>
        <T kind="page" accessibilityRole="header" testID="heading">{editing ? 'Edit workout' : 'Plan'}</T>
        {!editing && <CircleButton icon="gear" label="Settings" onPress={() => j.go('settings')} />}
      </View>

      {editing ? <Unroll>
        <T style={s.muted}>For today only. Tap an exercise to change it, or hold it to move it.</T>
        <Lengths now={plan.minutes} choose={changes.length} />
      </Unroll> : <>
        <PlanDays days={days} chosen={day.date} choose={next => { changes.clear(); setPanel(closed); setOpen(null); setDate(next); if (rested !== next) setRested(null); }} />
        <JustChanged j={j} except={iso => iso === rested} />
        <Arrive key={day.date} style={p.hero}>
          <View style={p.eyebrow}>
            <T kind="small" style={[s.muted, s.shrink]}>{when(day, day.today && paused ? paused.sets.length : null)}</T>
            {day.today && sample.undoToday && !paused && !last && <Action kind="link" icon="replay" label="Back to usual"
              hint="Takes back every change made for today." reason={reason} onPress={sample.undoToday} />}
          </View>
          <T kind="display" accessibilityRole="header">{day.rest || off ? 'Rest day' : again ? 'Done for today' : shown.name}</T>
          {again && !!day.spent && <T kind="label">{[`${count(logs.reduce((n, session) => n + session.sets.length, 0), 'set')} logged`, day.spent].join(' · ')}</T>}
          {(off || again) && <T style={s.muted}>{ahead ? `Next: ${ahead.name}, ${ahead.when}. ` : ''}{again ? 'If you’d like more, the workout is here.' : 'Today’s workout is here if you’d like it.'}</T>}
          {day.rest ? <View style={p.rested}>
            <T style={s.muted} accessibilityLiveRegion="polite">Your other days stay as they are.</T>
            {!!calendar?.undo && <Action kind="chip" icon="replay" label="Undo" reason={calendar.busy ? 'Saving…' : undefined} style={s.start}
              onPress={() => { calendar.undo?.(); setRested(null); }} />}
          </View> : <Facts plan={shown} />}
          {!day.rest && <View style={[p.buttons, large && p.buttonsLarge]}>
            {day.today ? <>
              <Action testID="primary" icon="play" kind={(again || off) && !paused ? 'secondary' : 'primary'} label={paused ? 'Resume workout' : off ? `Do ${shown.name} today` : again ? `Do ${shown.name} again` : 'Start workout'} reason={reason}
                onPress={paused ? j.begin : stage.start} style={[p.main, large && p.mainLarge]} />
              {!paused && <Squeeze accessibilityRole="button" accessibilityLabel="Edit workout" onPress={stage.edit} style={[s.button, s.secondary, p.edit]}>
                <Icon name="edit" size={18} tint={color.action} /><T kind="label" style={s.accent}>Edit</T>
              </Squeeze>}
            </> : <>
              <Action kind="secondary" icon="plan" label="Move" hint="Pick another day for this workout."
                onPress={() => j.go('reschedule', { date: day.date })} style={[p.main, large && p.mainLarge]} />
              <Action kind="secondary" label="Rest day" hint="Takes this workout off the day." reason={calendar?.busy ? 'Saving…' : undefined} onPress={rest} style={[p.main, large && p.mainLarge]} />
            </>}
          </View>}
          {day.today && paused && <T kind="detail" style={[s.muted, s.top8]}>Exercises stay put until you finish this one. After that, change anything you like.</T>}
        </Arrive>
      </>}

      {editing ? <EditList moves={plan.moves} swap={changes.swap} choices={options}
        tune={move => { changes.clear(); setPanel({ ...closed, set: 0 }); setOpen(move.key); stage.doneEditing(); }} order={changes.order} remove={changes.remove} sets={changes.sets} add={changes.add} bring={bring}
        options={options()} full={plan.moves.length >= step.moveMax} />
        : day.rest ? null : <View style={p.list} key={day.date}>
          {shown.moves.map((move, index) => <Glide key={move.key} style={p.slot} still={open === null}>
            <Arrive index={index}>
              <View ref={node => { rows.current[move.key] = node; }} collapsable={false}>
                <PlanRow move={move} index={index} unit={prefs.unit} logged={logged(move.key)} fixed={fixed}
                  targets={targetsFor(move, day.today ? extras : { targets: {} })}
                  open={open === move.key} toggle={() => toggle(move.key)} panel={panel} drawer={drawer} show={patch => setPanel({ ...panel, ...patch })}
                  options={open === move.key ? options(move.key) : []} change={targets => changes.tune(move, targets)}
                  news={last?.at === move.key ? last : null} undo={changes.undo}
                  sets={(n, without) => changes.sets(move, n, without)}
                  swap={guide => { setPanel(closed); changes.swap(move, guide); }} guide={() => j.go('guide', { guide: move })} />
              </View>
            </Arrive>
          </Glide>)}
        </View>}

      {!editing && <Glide style={[p.slot, p.week]} still={open === null}>
        <T kind="sub" accessibilityRole="header">Your week</T>
        <T style={s.muted}>{aims[sample.setup.aim]} · {j.week.days.filter((_, i) => sample.setup.days.includes(i + 1)).map(item => item.name).join(', ')}</T>
        <View style={[p.list, p.more]}>
          <Go icon="edit" label="Weekly plan" onPress={() => j.go('setup')} reason={paused ? 'Finish this workout first' : undefined} />
          {day.today && !paused && plan.minutes > 5 && <Go icon="short" label="Shorten today to 5 min" onPress={() => j.go('shorten')} />}
          <Go icon="list" label="All exercises" onPress={() => j.go('library')} />
          <Go icon="info" label="Why this plan?" open={why} onPress={() => setWhy(value => !value)} />
        </View>
        {why && <Unroll style={p.why}>
          <T>{shown.note ?? routineFor(sample.setup).note}</T>
          <Action kind="link" icon="next" label="Read the research" onPress={() => j.go('evidence')} style={s.start} />
        </Unroll>}
      </Glide>}
      <Credit />
    </View>
  </Page>;
}
