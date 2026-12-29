// 3. What Form did this week, line by line. Every notice and every place a part took up is written down, and any of it can
// be stopped from its own line. Learned from a bank statement, where a standing payment is cancelled from the line it left.
// New here: a stopped part is struck through the week that was, so the week to come can be seen before it happens.
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, listed, many, NORMAL, NOTHING, offParts, part, PARTS, start, type Levels, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces, useAll } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Rise, Seg, T, Tap, useLook, useOpen } from '../ui';

type Line = Readonly<{ /** Days from Monday. */ on: number; at: string; part: PartId; text: string }>;
/** What each part sends in one week. The number of lines is the most it sends. */
const SENT: readonly Line[] = [
  { on: 0, at: '3:00 pm', part: 'snacks', text: 'A spare minute' }, { on: 2, at: '3:00 pm', part: 'snacks', text: 'A spare minute' }, { on: 3, at: '3:00 pm', part: 'snacks', text: 'A spare minute' },
  { on: 5, at: '11:00 am', part: 'snacks', text: 'A spare minute' }, { on: 6, at: '11:00 am', part: 'snacks', text: 'A spare minute' },
  { on: 1, at: '7:30 am', part: 'reminders', text: 'Today is a lifting day' }, { on: 4, at: '7:30 am', part: 'reminders', text: 'Today is a lifting day' },
  { on: 2, at: '6:10 pm', part: 'coach', text: 'How did the squats feel?' }, { on: 6, at: '6:00 pm', part: 'reports', text: 'Your week is ready to read' },
  { on: 0, at: '8:00 pm', part: 'body', text: 'Four slow minutes' }, { on: 3, at: '8:00 pm', part: 'body', text: 'Four slow minutes' },
  { on: 1, at: '8:15 am', part: 'community', text: 'One person lifted already' }, { on: 4, at: '6:40 pm', part: 'community', text: 'Three people lifted today' }, { on: 5, at: '10:15 am', part: 'community', text: 'One person lifted today' },
];
type Day = Readonly<{ on: number; name: string }>;
const PAST: readonly Day[] = [{ on: 1, name: 'Today' }, { on: 0, name: 'Monday' }, { on: 6, name: 'Sunday' }, { on: 5, name: 'Saturday' }, { on: 4, name: 'Friday' }, { on: 3, name: 'Thursday' }, { on: 2, name: 'Wednesday' }];
const NEXT: readonly Day[] = [{ on: 2, name: 'Tomorrow' }, { on: 3, name: 'Thursday' }, { on: 4, name: 'Friday' }, { on: 5, name: 'Saturday' }, { on: 6, name: 'Sunday' }, { on: 0, name: 'Monday' }, { on: 1, name: 'Tuesday' }];
const linesOf = (level: Levels, allowed: boolean) => (allowed ? SENT.filter((l) => level[l.part] === 'on') : []);
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** The week that was, from the parts that were on then, and the week to come, from the parts that are on now. */
function useWeek() {
  const { s, extra } = useApp(), lived = (extra.lived as Levels | undefined) ?? s.level, allowed = s.access.notices === 'yes';
  return { lived, allowed, was: linesOf(lived, allowed), will: linesOf(s.level, allowed) };
}
/** What a part would add to a week, before it is in it. */
function adds(id: PartId): string {
  const p = part(id), place = { today: 'a line on Today', tab: 'a tab', history: 'a page in History', unseen: '' }[p.place], notes = p.notices ? `${p.notices} ${p.notices === 1 ? 'notice' : 'notices'} at most` : '';
  return `Adds ${listed([place, notes].filter(Boolean))}`;
}

function Today() {
  const { s, act, open, go } = useApp(), { x } = useLook(), pieces = todayPieces(s), { was } = useWeek();
  return (
    <Page back={false} right={<Gear />} tight>
      <View style={x('gap-4 pt-10')}><T k="small" c="soft">{DAY}</T><T k="big" header>{'Today is\nfor lifting.'}</T><T c="soft">{`${LIFT_TITLE}, ${LIFT_LINE.replace(' · ', ', ')}`}</T></View>
      <View style={x('pt-8')}><StartButton /></View>
      {s.last ? <Changed text={s.last.text} note={s.last.parts.some((id) => isOn(s, id)) ? undefined : keptLine(s.last.parts)} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('gap-4 pt-4')}>
        {pieces.map((p) => { const w = pieceWords(p.id); return (
          <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${w.title}. ${w.line}`} onPress={() => open(p.id)} style={x('row between gap-12 minh-60')}><View style={x('fill gap-2')}><T k="strong">{w.title}</T><T k="small" c="soft">{w.line}</T></View><Icon name="chevron-right" c="soft" /></Tap>
        ); })}
        <Tap testID="cmo-week" label="What Form did this week" onPress={() => { act({ type: 'settle' }); go('change'); }} style={x('row between gap-12 minh-60')}>
          <View style={x('fill gap-2')}><T k="note" c="accent">What Form did this week</T><T k="small" c="soft">{was.length ? `It came to you ${times(was.length)}` : 'It sent you nothing'}</T></View><Icon name="chevron-right" c="accent" />
        </Tap>
      </View>
    </Page>
  );
}

function Week() {
  const { s, act, extra, go } = useApp(), { x, roomy } = useLook(), { lived, allowed, was, will } = useWeek(), { open, toggle, set } = useOpen(typeof extra.row === 'string' ? extra.row : null);
  const [when, setWhen] = useState<'was' | 'will'>(extra.when === 'will' ? 'will' : 'was'), past = when === 'was', lines = past ? was : will;
  const last = s.last, one = last?.parts.length === 1 ? last.parts[0] : null, off = offParts(s);
  // What a part takes up all week, whether it sends anything or not.
  const there = PARTS.filter((p) => (past ? lived : s.level)[p.id] !== 'off' && p.place !== 'unseen');
  const undo = () => act({ type: 'undo' }), { all: change, jump, top } = useAll(), all = (level: Levels, text: string) => { set(null); change(level, text); };
  const tap = (key: string) => { if (last) act({ type: 'settle' }); toggle(key); };
  const head = (key: string, title: string, line: string, struck = false) => (
    <Tap expanded={open === key} testID={`cmo-line-${key}`} label={`${title}. ${line}${struck ? '. Stopped' : ''}`} onPress={() => tap(key)} style={x('row between gap-12 minh-52')}>
      <View style={x('fill py-4')}><T k="strong" c={struck ? 'soft' : 'ink'} struck={struck}>{title}</T><T k="small" c="soft">{line}</T></View><Icon name={open === key ? 'chevron-up' : 'chevron-down'} c="soft" />
    </Tap>
  );
  const row = (key: string, id: PartId, title: string, line: string, struck: boolean) => {
    const p = part(id), on = isOn(s, id), just = last && one === id ? last : null;
    return (
      <View key={key}>
        {head(key, title, line, struck)}
        {open === key ? (
          <Rise style={x('gap-12 bg-quiet r-20 p-16 mb-6')} testID="cmo-line-open">
            {just ? <Changed text={just.text} note={on ? undefined : keptLine([id])} onUndo={undo} style={x('pl-0 pr-0 py-0')} /> : <About id={id} small />}
            {on ? <View style={x('row wrap gap-10')}><Btn kind="line" label={`Stop ${p.inline}`} testID="cmo-stop" onPress={() => act({ type: 'set', part: id, level: 'off', text: `${p.name} ${are([id])} stopped.` })} />
              {p.notices && p.place !== 'unseen' && s.level[id] === 'on' && allowed ? <Btn kind="line" label="Only the notices" testID="cmo-hush" onPress={() => act({ type: 'set', part: id, level: 'quiet', text: `${p.name} ${many([id]) ? 'stay' : 'stays'}, without notices.` })} /> : null}</View>
              : just ? null : <Btn kind="line" style={x('start')} label={`Start ${p.inline} again`} testID="cmo-again" onPress={() => act({ type: 'set', part: id, level: 'on' })} />}
          </Rise>
        ) : null}
      </View>
    );
  };
  return (
    <Page title={past ? (was.length ? `Form came to you ${times(was.length)} this week.` : 'Form sent you nothing this week.') : will.length ? `Next week, ${times(will.length)} at most.` : 'Next week, nothing.'} tight scrollKey={`${when}${jump}`}>
      <T c="soft" live testID="cmo-next">{!allowed ? 'Your phone sends no notices from Form.' : !past ? 'This is all it will send.' : !was.length && !will.length ? 'Your workout is here when you open it.' : was.length === will.length ? 'Stop any of it from its own line.' : `Next week: ${will.length ? `${times(will.length)} at most` : 'nothing'}.`}</T>
      <Seg label="Which week" testID="cmo-when" value={when} options={[{ value: 'was', label: 'This week' }, { value: 'will', label: 'Next week' }]} onChange={(v) => { set(null); setWhen(v); }} />
      {last && !(one && open?.startsWith(one)) ? <Changed text={last.text} note={last.parts.some((id) => isOn(s, id)) ? undefined : keptLine(last.parts)} onUndo={undo} /> : null}
      {isOn(s, 'reminders') && !allowed ? <Needs id="reminders" /> : null}
      {lines.length ? <View style={x('gap-2')}>{(past ? PAST : NEXT).map((d) => {
        const sent = lines.filter((l) => l.on === d.on); if (!sent.length) return null;
        return (
          <View key={d.name} style={x(roomy ? 'pt-6' : 'row top gap-12')}>
            <View style={x(roomy ? '' : 'w-96 pt-4')}><T k="note" c="soft">{d.name}</T></View>
            <View style={x(roomy ? '' : 'fill')}>{sent.map((l) => row(`${l.part}-${when}-${l.on}`, l.part, l.text, l.part === 'reminders' ? `Reminder, ${l.at}` : `${part(l.part).name}, ${l.at}`, past && s.level[l.part] !== 'on'))}</View>
          </View>
        );
      })}</View> : null}
      {there.length ? <View style={x('gap-2 pt-6')}><T k="note" c="soft">There all week</T>{there.map((p) => row(`${p.id}-${when}-there`, p.id, p.name, p.shows, past && !isOn(s, p.id)))}</View> : null}
      {off.length ? <View style={x('gap-2 pt-6')}><T k="note" c="soft">Not in your week</T>{off.map((p) => (
        <View key={p.id}>
          {head(`add-${p.id}`, p.name, blocked(s, p.id) ? 'By invitation' : adds(p.id))}
          {open === `add-${p.id}` ? <Rise style={x('gap-12 bg-quiet r-20 p-16 mb-6')}><About id={p.id} small />{blocked(s, p.id) ? <Invite bare onJoined={() => { act({ type: 'set', part: p.id, level: 'on' }); set(null); top(); }} />
            : <Btn kind="line" style={x('start')} label="Add it to next week" testID="cmo-put" onPress={() => { act({ type: 'set', part: p.id, level: 'on', text: `${p.name} ${are([p.id])} in next week.` }); set(null); setWhen('will'); top(); }} />}</Rise> : null}
        </View>
      ))}</View> : null}
      <View style={x('row wrap gap-20 pt-4')}><Btn kind="word" label="Only the workout" testID="cmo-nothing" onPress={() => all(NOTHING, 'Only the workout is left.')} /><Btn kind="word" label="Everything" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'Everything is in, except Community. It needs an invitation.' : 'Everything is in.')} /><Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} /><Btn kind="word" label="What is saved" onPress={() => go('saved')} /></View>
    </Page>
  );
}

const busy: Levels = { ...NORMAL, reminders: 'on' };
export const v3: Version = {
  n: 3, title: '3. Standard: what Form did this week', skin: 'standard', Today, screens: { change: Week },
  setting: { title: 'What Form did this week', line: 'Everything it sent or showed you, and how to stop it' },
  WayOut: ({ id }) => <OwnPage id={id} off={`Stop ${part(id).inline}`} offText={`${part(id).name} ${are([id])} stopped.`} on={`Start ${part(id).inline} again`} />,
  states: {
    start: () => ({ s: start(busy), extra: { lived: busy } }),
    change: () => ({ s: start(busy), screen: 'change', extra: { lived: busy } }),
    look: () => ({ s: start(busy), screen: 'change', extra: { lived: busy, row: 'snacks-was-0' } }),
    off: () => ({ s: start(NOTHING), extra: { lived: NOTHING } }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }), extra: { lived: EVERYTHING } }),
    no: () => ({ s: start({ ...NOTHING, reminders: 'on' }, { notices: 'no' }), screen: 'change', extra: { lived: NOTHING } }),
    later: () => ({ s: start(NOTHING), screen: 'change', extra: { lived: NOTHING, row: 'add-food' } }),
  },
};
