// 8. Which days: a part belongs to the days you give it, and one switch leaves lifting days to the workout alone.
// Learned from a weekly timetable. New here: a part can be there on some days and gone on others, and any day of the week
// can be looked at as it will be before it comes.
import { useState } from 'react';
import { View } from 'react-native';
import { Gear, keptLine, LIFT_LINE, LIFT_TITLE, MOVES, Page, StartButton, useApp, type Extra, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, listed, NORMAL, NOTHING, part, PARTS, start, type Levels, type PartId, type State } from '../model';
import { About, OwnPage, pieceWords } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Pill, Rise, Switch, T, Tap, useLook, useOpen } from '../ui';

type Days = readonly number[];
const WEEK = [
  { letter: 'M', name: 'Monday', date: '28 December' }, { letter: 'T', name: 'Tuesday', date: '29 December' }, { letter: 'W', name: 'Wednesday', date: '30 December' }, { letter: 'T', name: 'Thursday', date: '31 December' },
  { letter: 'F', name: 'Friday', date: '1 January' }, { letter: 'S', name: 'Saturday', date: '2 January' }, { letter: 'S', name: 'Sunday', date: '3 January' },
] as const;
const ALL: Days = [0, 1, 2, 3, 4, 5, 6], LIFT: Days = [1, 4], REST: Days = [0, 2, 3, 5, 6], TODAY = 1;
/** The days each part keeps until they are changed. */
const USUAL: Readonly<Record<PartId, Days>> = { coach: ALL, community: ALL, snacks: REST, body: [0, 3], food: ALL, reminders: LIFT, reports: [6] };
const same = (a: Days, b: Days) => a.length === b.length && a.every((d) => b.includes(d));

type Table = Readonly<{ days: Readonly<Partial<Record<PartId, Days>>>; /** Lifting days hold only the workout. */ clear: boolean }>;
const tableOf = (extra: Extra): Table => (extra.table as Table | undefined) ?? { days: {}, clear: false };
/** The days a part is there. Reminders are about lifting, so they stay on lifting days. */
const daysOf = (s: State, t: Table, id: PartId): Days => { const own = t.days[id] ?? USUAL[id]; return !isOn(s, id) ? [] : t.clear && id !== 'reminders' ? own.filter((d) => !LIFT.includes(d)) : own; };
function inWords(id: PartId, days: Days): string {
  if (id === 'reminders') return days.length ? 'Lifting days' : 'Never';
  if (!days.length) return 'Never';
  return same(days, ALL) ? 'Every day' : same(days, REST) ? 'Days between workouts' : same(days, LIFT) ? 'Lifting days' : days.length < 3 ? listed(days.map((d) => WEEK[d].name)) : `${days.length} days a week`;
}

function useTable() {
  const { s, act, extra, put } = useApp(), t = tableOf(extra), was = extra.was as { table: Table; s: State; text: string; part: PartId | null } | null | undefined;
  /** One change to the timetable, with the timetable before it kept for Undo. */
  const change = (text: string, table: Table, level: Levels, one: PartId | null = null) => { put({ table, was: { table: t, s, text, part: one } }); act({ type: 'all', level, text }); act({ type: 'settle' }); };
  const undo = () => { if (was) { act({ type: 'load', state: { ...s, level: was.s.level, last: null } }); put({ table: was.table, was: null }); } };
  const setDays = (id: PartId, next: Days) => {
    const p = part(id), days = [...next].sort((a, b) => a - b);
    // Its days are remembered when it goes, so it comes back to them.
    if (!days.length) change(`${p.name} ${are([id])} off.`, t, { ...s.level, [id]: 'off' }, id);
    else change(`${p.name}: ${inWords(id, days).replace(/^[EDL]/, (c) => c.toLowerCase())}.`, { ...t, days: { ...t.days, [id]: days } }, { ...s.level, [id]: 'on' }, id);
  };
  return { t, was, change, undo, setDays };
}

/** The seven days across the top. Lifting days carry a small bar; the one being looked at is filled. */
function Strip({ day, onDay }: { day: number; onDay: (d: number) => void }) {
  const { x } = useLook();
  return (
    <View style={x('row between')} accessibilityRole="tablist" accessibilityLabel="Days of this week">
      {WEEK.map((d, i) => (
        <Tap key={d.name} role="tab" on={i === day} testID={`cmo-day-${i}`} label={`${d.name}${LIFT.includes(i) ? ', a lifting day' : ''}${i === TODAY ? ', today' : ''}`} onPress={() => onDay(i)} style={x(`fill center mid gap-4 minh-52 r-16 ${i === day ? 'bg-deep' : ''}`)}>
          <T k="note" c={i === day ? 'ink' : 'soft'}>{d.letter}</T><View style={x(`round w-18 h-4 ${LIFT.includes(i) ? 'bg-accent' : i === day ? 'bg-deep' : 'bg-paper'}`)} />
        </Tap>
      ))}
    </View>
  );
}

function Today() {
  const { s, act, open, go, extra, put } = useApp(), { x } = useLook(), { t, was, undo } = useTable(), day = typeof extra.day === 'number' ? extra.day : TODAY, lifting = LIFT.includes(day), now = day === TODAY;
  const here = (id: PartId) => daysOf(s, t, id).includes(day), pieces = PARTS.filter((p) => here(p.id) && (p.place === 'today' || (p.id === 'reminders' && s.access.notices === 'no')));
  const elsewhere = PARTS.filter((p) => isOn(s, p.id) && p.id !== 'reminders' && !here(p.id)), others = PARTS.filter((p) => here(p.id) && (p.place === 'tab' || p.place === 'history'));
  return (
    <Page back={false} tight foot={<StartButton />}>
      <View style={x('row between gap-8')}>
        <Tap testID="cmo-days" label="Choose which days" onPress={() => { put({ was: null }); act({ type: 'settle' }); go('change'); }} style={x('row gap-8 minh-44 shrink')}><Icon name="calendar-days" c="accent" /><T k="note" c="accent" style={x('shrink')}>Choose which days</T></Tap><Gear />
      </View>
      <Strip day={day} onDay={(d) => put({ day: d })} />
      <Rise key={day} style={x('gap-12')}>
        <View style={x('gap-2')}><T k="small" c="soft">{`${WEEK[day].name} ${WEEK[day].date}${now ? ', today' : ''}`}</T><T k="title" header>{lifting ? LIFT_TITLE : 'Nothing to lift'}</T><T c="soft">{lifting ? LIFT_LINE : day === 0 ? 'Your next workout is Tuesday.' : day < 4 ? 'Your next workout is Friday.' : 'Your next workout is Tuesday 5 January.'}</T></View>
        {lifting ? <View style={x('gap-6 pt-4')}>{MOVES.map((m) => <View key={m.name} style={x('row between gap-12 wrap')}><T>{m.name}</T><T c="soft">{`${m.sets} × ${m.reps}`}</T></View>)}</View> : null}
        {pieces.length ? <View style={x('gap-2 pt-4')}>{pieces.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row gap-14 minh-52')}><Icon name={p.icon} c="accent" /><View style={x('fill')}><T k="strong">{pieceWords(p.id).title}</T><T k="small" c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}</View> : null}
        {!now && others.length ? <T k="small" c="soft">{`Also there that day: ${listed(others.map((p) => p.inline))}.`}</T> : null}
        {elsewhere.length ? <T k="small" c="soft">{`${now ? 'Not today' : 'Not that day'}: ${listed(elsewhere.map((p) => p.inline))}.`}</T> : null}
      </Rise>
      {was ? <Changed text={was.text} onUndo={undo} /> : null}
    </Page>
  );
}

function Timetable() {
  const { s, extra } = useApp(), { x, roomy } = useLook(), { t, was, change, undo, setDays } = useTable(), { open, toggle, set } = useOpen(typeof extra.row === 'string' ? extra.row : null);
  const [jump, setJump] = useState(0), all = (level: Levels, text: string) => { set(null); change(text, { days: {}, clear: false }, level); setJump((n) => n + 1); };
  const marks = (days: Days) => <View style={x('row gap-4')}>{ALL.map((d) => <View key={d} style={x(`w-26 h-26 r-8 ${days.includes(d) ? 'bg-accent' : 'bg-quiet'}`)} />)}</View>;
  return (
    <Page title="Which days" tight scrollKey={String(jump)}>
      <View style={x('row between gap-12 bg-quiet r-18 pl-16 pr-12 py-8')}><View style={x('fill py-4')}><T k="strong">Lifting days: only the workout</T><T k="small" c="soft">Tuesday and Friday hold nothing else</T></View>
        <Switch on={t.clear} label="Lifting days: only the workout" testID="cmo-clear" onChange={(clear) => { set(null); change(clear ? 'Lifting days hold only the workout.' : 'Lifting days are as they were.', { ...t, clear }, s.level); }} /></View>
      {was && !was.part ? <Changed text={was.text} note={was.s.level !== s.level && !PARTS.some((p) => isOn(s, p.id)) ? 'Everything saved is kept.' : undefined} onUndo={undo} /> : null}
      <View>
        {roomy ? null : <View style={x('row end gap-4 pb-6')} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{WEEK.map((d, i) => <View key={d.name} style={x('w-26 center')}><T k="note" c={LIFT.includes(i) ? 'ink' : 'soft'}>{d.letter}</T></View>)}</View>}
        <View style={x(roomy ? 'gap-4 py-6' : 'row between gap-8 minh-48')} accessible accessibilityLabel="Workout, Tuesday and Friday. Always here">
          <T k="strong">Workout</T>{roomy ? <T k="small" c="soft">Tuesday and Friday</T> : <View style={x('row gap-4')}>{ALL.map((d) => <View key={d} style={x('w-26 h-26 center mid')}>{LIFT.includes(d) ? <Icon name="dumbbell" s={18} /> : null}</View>)}</View>}
        </View>
        {PARTS.map((p) => {
          const days = daysOf(s, t, p.id), own = isOn(s, p.id) ? t.days[p.id] ?? USUAL[p.id] : [], here = open === p.id, shut = blocked(s, p.id), held = t.clear && p.id !== 'reminders';
          return (
            <View key={p.id}>
              <Tap expanded={here} testID={`cmo-row-${p.id}`} label={`${p.name}. ${shut ? 'By invitation' : inWords(p.id, days)}`} onPress={() => toggle(p.id)} style={x(roomy ? 'gap-4 py-8' : 'row between gap-8 minh-48')}>
                <T k="strong" style={x(roomy ? '' : 'fill')}>{p.id === 'body' ? 'Body, alignment' : p.id === 'snacks' ? 'Snacks' : p.name}</T>{roomy ? <T k="small" c="soft">{shut ? 'By invitation' : inWords(p.id, days)}</T> : marks(days)}
              </Tap>
              {here ? (
                <Rise style={x('gap-12 bg-quiet r-20 p-14 mt-4 mb-10')} testID="cmo-row-open">
                  {was?.part === p.id ? <Changed text={was.text} note={isOn(s, p.id) ? undefined : keptLine([p.id])} onUndo={undo} style={x('pl-0 pr-0 py-0')} /> : <About id={p.id} small />}
                  {shut ? <Invite bare onJoined={() => setDays(p.id, USUAL[p.id])} /> : (
                    <>
                      {p.id === 'reminders' ? null : <View style={x('row between')} accessibilityLabel={`Days for ${p.name}`}>{WEEK.map((d, i) => {
                        const on = own.includes(i), kept = held && LIFT.includes(i);
                        return <Tap key={d.name} role="checkbox" on={on && !kept} disabled={kept} testID={`cmo-on-${i}`} label={`${p.name} on ${d.name}`} onPress={() => setDays(p.id, on ? own.filter((v) => v !== i) : [...own, i])} style={x(`round w-42 h-44 center mid ${on && !kept ? 'bg-accent' : 'bg-panel'}`)}><T k="note" c={on && !kept ? 'on' : 'ink'}>{d.letter}</T></Tap>;
                      })}</View>}
                      <View style={x('row wrap gap-8')}>
                        {isOn(s, p.id) ? <Btn kind="line" label="Never" testID="cmo-never" onPress={() => setDays(p.id, [])} /> : null}
                        {p.id === 'reminders' ? (isOn(s, p.id) ? null : <Btn kind="line" label="On lifting days" testID="cmo-usual" onPress={() => setDays(p.id, LIFT)} />) : (
                          <>
                            {same(own, REST) ? null : <Btn kind="line" label="Between workouts" testID="cmo-rest-days" onPress={() => setDays(p.id, REST)} />}
                            {same(own, ALL) ? null : <Btn kind="line" label="Every day" testID="cmo-every" onPress={() => setDays(p.id, ALL)} />}
                          </>
                        )}
                      </View>
                    </>
                  )}
                  {p.id === 'reminders' && isOn(s, p.id) ? <Needs id="reminders" bare /> : null}
                </Rise>
              ) : null}
              {was?.part === p.id && !here ? <Changed text={was.text} note={isOn(s, p.id) ? undefined : keptLine([p.id])} onUndo={undo} style={x('mb-8')} /> : null}
            </View>
          );
        })}
      </View>
      <T k="small" c="soft">A part shows, and sends notices, only on its own days.</T>
      <View style={x('row wrap gap-8')}><Pill role="button" testID="cmo-nothing" label="Only the workout" onPress={() => all(NOTHING, 'Only the workout, every day.')} /><Pill role="button" testID="cmo-everything" label="Everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'Everything, except Community. It needs an invitation.' : 'Everything is in.')} /><Pill role="button" testID="cmo-normal" label="As Form came" onPress={() => all(NORMAL, 'As Form came.')} /></View>
    </Page>
  );
}

const busy: Levels = { ...NORMAL, reminders: 'on' };
export const v8: Version = {
  n: 8, title: '8. Clinical: which days, a weekly timetable', skin: 'clinical', Today, screens: { change: Timetable },
  setting: { title: 'Which days', line: 'The days each part is there, or never' },
  // On a day that holds only the workout, the tabs of other parts are gone too.
  seen: ({ s, extra }) => Object.fromEntries(PARTS.map((p) => [p.id, daysOf(s, tableOf(extra), p.id).includes(TODAY) ? s.level[p.id] : 'off'])) as Levels,
  WayOut: ({ id }) => <OwnPage id={id} off="Never show this" offText={`${part(id).name} ${are([id])} off.`} on="Put it back on its days" />,
  states: {
    start: () => ({ s: start(busy) }),
    change: () => ({ s: start(busy), screen: 'change' }),
    look: () => ({ s: start(busy), screen: 'change', extra: { row: 'food' } }),
    clear: () => ({ s: start(busy), extra: { table: { days: {}, clear: true } } }),
    off: () => ({ s: start(NOTHING) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start({ ...NOTHING, reminders: 'on' }, { notices: 'no' }), screen: 'change', extra: { row: 'reminders' } }),
    later: () => ({ s: start(NOTHING), screen: 'change', extra: { row: 'food' } }),
  },
};
