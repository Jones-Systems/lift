// 3. Start with only the lift and grow slowly: one part is offered a week, in one place, and never a second one.
// Learned from a course that opens one lesson at a time. The pace, the order and the offers themselves can all be changed.
import { View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_LINE, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, NORMAL, NOTHING, part, PARTS, start, type PartId } from '../model';
import { About, OwnPage, pieceWords, todayPieces } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Rise, Seg, T, Tap, useLook, useOpen } from '../ui';

type Pace = 'week' | 'month' | 'never';
type Past = { when: string; part: PartId; took: boolean };
type Growth = { pace: Pace; order: readonly PartId[]; past: readonly Past[]; answered: null | 'took' | 'passed' };
/** Community and Body are not in the order. They wait to be asked for. */
const FIRST: Growth = { pace: 'week', order: ['reminders', 'snacks', 'reports', 'food', 'coach'], past: [], answered: null };
const useGrowth = () => { const { extra, put } = useApp(), g = (extra.growth as Growth | undefined) ?? FIRST; return { g, set: (patch: Partial<Growth>) => put({ growth: { ...g, ...patch } }) }; };

function Today() {
  const { s, act, open, go } = useApp(), { x, roomy } = useLook(), pieces = todayPieces(s), { g } = useGrowth(), gone = s.last && s.last.parts.length > 1 ? s.last : null;
  return (
    <Page back={false} right={<Gear />} tight foot={roomy || g.answered ? undefined : <Offer />}>
      <View style={x('gap-4 pt-10')}><T k="small" c="soft">{DAY}</T><T k="big" header>{'Today is\nfor lifting.'}</T><T c="soft">{`${LIFT_TITLE}, ${LIFT_LINE.replace(' · ', ', ')}`}</T></View>
      <View style={x('pt-8')}><StartButton /></View>
      {gone ? <Changed text={gone.text} onUndo={() => act({ type: 'undo' })} /> : null}
      {pieces.filter((p) => g.answered !== 'took' || p.id !== g.past[0]?.part).map((p) => { const w = pieceWords(p.id); return (
        <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${w.title}. ${w.line}`} onPress={() => open(p.id)} style={x('row between gap-12 minh-60')}><View style={x('fill gap-2')}><T k="strong">{w.title}</T><T k="small" c="soft">{w.line}</T></View><Icon name="chevron-right" c="soft" /></Tap>
      ); })}
      {roomy || g.answered ? <Offer /> : null}
      <Btn kind="word" testID="cmo-weeks" label="Week by week" onPress={() => go('change')} />
    </Page>
  );
}

/** The one open place in Form. It holds one offer, or nothing. */
function Offer() {
  const { s, act, open } = useApp(), { x } = useLook(), { g, set } = useGrowth(), { open: looking, toggle } = useOpen(), next = g.order.find((id) => !isOn(s, id));
  const last = g.past[0];
  if (g.answered && last) {
    const p = part(last.part);
    return (
      <Rise style={x('gap-10')} testID="cmo-answered">
        {last.took && isOn(s, last.part) ? <Tap label={`Open ${p.name}`} onPress={() => open(last.part)} style={x('row between gap-12 bg-quiet r-22 px-18 py-14 minh-60')}><View style={x('fill gap-2')}><T k="strong">{pieceWords(p.id).title}</T><T k="small" c="soft">{p.place === 'unseen' ? p.line : p.place === 'today' ? pieceWords(p.id).line : `You will find it ${p.place === 'tab' ? 'in the tabs' : 'in History'}`}</T></View><Icon name="chevron-right" c="soft" /></Tap> : null}
        <Changed text={last.took ? `${p.name} ${are([p.id])} in.` : `Not ${p.inline}, then.`} note={g.pace === 'never' ? 'Form will not offer anything else.' : `Nothing more is offered this ${g.pace}.`}
          onUndo={() => { if (last.took) act({ type: 'set', part: last.part, level: 'off' }); act({ type: 'settle' }); set({ answered: null, past: g.past.slice(1), order: last.took ? g.order : [last.part, ...g.order.filter((id) => id !== last.part)] }); }} />
        {last.took && last.part === 'reminders' ? <Needs id="reminders" /> : null}
      </Rise>
    );
  }
  if (g.pace === 'never' || !next) return null;
  const answer = (took: boolean) => {
    if (took) act({ type: 'set', part: next, level: 'on' }); act({ type: 'settle' });
    set({ answered: took ? 'took' : 'passed', past: [{ when: 'This week', part: next, took }, ...g.past], order: took ? g.order : [...g.order.filter((id) => id !== next), next] });
  };
  return (
    <View style={x('bg-quiet r-24 p-18 gap-12')} testID="cmo-offer">
      <Tap testID="cmo-look" expanded={looking === next} label={`One thing you could add this ${g.pace}: ${part(next).name}`} onPress={() => toggle(next)} style={x('row between gap-12')}>
        <View style={x('fill gap-2')}><T k="small" c="soft">{`One thing you could add this ${g.pace}`}</T><T k="head">{part(next).name}</T></View><Icon name={looking === next ? 'chevron-up' : 'chevron-down'} c="soft" />
      </Tap>
      {looking === next ? <Rise style={x('gap-14')}><About id={next} small /><View style={x('row wrap gap-10')}><Btn kind="line" label="Add it" testID="cmo-add" onPress={() => answer(true)} /><Btn kind="line" label="Not this one" testID="cmo-pass" onPress={() => answer(false)} /></View><Btn kind="word" label="Stop offering things" testID="cmo-stop" onPress={() => set({ pace: 'never' })} /></Rise> : null}
    </View>
  );
}

function Weeks() {
  const { s, act } = useApp(), { x } = useLook(), { g, set } = useGrowth(), { open, toggle } = useOpen(), ahead = g.order.filter((id) => !isOn(s, id)), apart = PARTS.filter((p) => p.private), now = PARTS.filter((p) => isOn(s, p.id));
  const all = (level: typeof NORMAL, text: string) => act({ type: 'all', level, text }), sooner = (id: PartId) => { const i = ahead.indexOf(id), next = [...ahead]; next.splice(i, 1); next.splice(i - 1, 0, id); set({ order: [...next, ...g.order.filter((v) => !ahead.includes(v))] }); };
  const row = (id: PartId, left: string, right?: React.ReactNode) => (
    <View key={`${left}${id}`} style={x('gap-8')}>
      <View style={x('row between gap-12 minh-52')}><Tap expanded={open === id} testID={`cmo-row-${id}`} label={part(id).name} onPress={() => toggle(id)} style={x('fill minh-44 mid')}><T k="strong">{part(id).name}</T><T k="small" c="soft">{left}</T></Tap>{right}</View>
      {open === id ? <Rise style={x('gap-12 bg-quiet r-20 p-16')}><About id={id} small />{isOn(s, id) ? null : blocked(s, id) ? <Invite bare onJoined={() => act({ type: 'set', part: id, level: 'on' })} /> : <Btn kind="line" style={x('start')} label="Add it now" testID={`cmo-now-${id}`} onPress={() => act({ type: 'set', part: id, level: 'on' })} />}</Rise> : null}
      {s.last?.parts.length === 1 && s.last.parts[0] === id ? <Changed text={s.last.text} note={isOn(s, id) ? undefined : keptLine([id])} onUndo={() => act({ type: 'undo' })} /> : null}
    </View>
  );
  return (
    <Page title="Week by week" line="Form began with your workout. The rest comes one at a time, if you want it.">
      <Seg label="How often Form offers something" testID="cmo-pace" value={g.pace} options={[{ value: 'week', label: 'Each week' }, { value: 'month', label: 'Each month' }, { value: 'never', label: 'Never' }]} onChange={(pace) => set({ pace })} />
      <View style={x('gap-4')}><T k="note" c="soft">In Form now</T><View style={x('minh-52 mid')}><T k="strong">Today, Workout, History</T><T k="small" c="soft">Always here</T></View>{now.map((p) => row(p.id, p.shows, <Btn kind="quiet" label="Take out" testID={`cmo-off-${p.id}`} onPress={() => act({ type: 'set', part: p.id, level: 'off' })} />))}</View>
      {ahead.length ? <View style={x('gap-4')}><T k="note" c="soft">{g.pace === 'never' ? 'Here if you want them' : 'Still to come'}</T>{ahead.map((id, i) => row(id, g.pace === 'never' ? ({ today: 'A line on Today', tab: 'A tab', history: 'A page in History', unseen: 'A notice on lifting days' })[part(id).place] : i === 0 ? `Offered ${g.answered ? 'next' : 'this'} ${g.pace}` : `Then this one`, i && g.pace !== 'never' ? <Btn kind="quiet" icon="chevron-up" label="Sooner" onPress={() => sooner(id)} /> : null))}</View> : null}
      {apart.some((p) => !isOn(s, p.id)) ? <View style={x('gap-4')}><T k="note" c="soft">Never offered</T><T k="small" c="soft">These two are private or involve other people, so Form waits for you to ask.</T>{apart.filter((p) => !isOn(s, p.id)).map((p) => row(p.id, p.id === 'community' ? 'By invitation' : 'Works with or without the camera'))}</View> : null}
      {s.last && s.last.parts.length > 1 ? <Changed text={s.last.text} onUndo={() => act({ type: 'undo' })} /> : null}
      <View style={x('row wrap gap-20')}><Btn kind="word" label="Only the workout" testID="cmo-nothing" onPress={() => all(NOTHING, 'Only the workout is left.')} /><Btn kind="word" label="Add everything now" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'All added, except Community. It needs an invitation.' : 'Everything is added.')} /><Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} /></View>
    </Page>
  );
}

const asked = { notices: 'unasked' } as const;
export const v3: Version = {
  n: 3, title: '3. Standard: only the lift, then one part a week', skin: 'standard', Today, screens: { change: Weeks },
  setting: { title: 'Week by week', line: 'What is in Form, and what comes next' },
  WayOut: ({ id }) => <OwnPage id={id} off={`Take ${part(id).name} out`} on="Add it again" />,
  states: {
    start: () => ({ s: start(NOTHING, asked) }),
    change: () => ({ s: start({ ...NOTHING, snacks: 'on' }, asked), screen: 'change' }),
    off: () => ({ s: start(NOTHING), extra: { growth: { ...FIRST, pace: 'never' } } }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start({ ...NOTHING, reminders: 'on' }, { notices: 'no' }), extra: { growth: { ...FIRST, answered: 'took', past: [{ when: 'This week', part: 'reminders', took: true }] } } }),
    later: () => ({ s: start({ ...NOTHING, reminders: 'on' }), screen: 'change', extra: { growth: { ...FIRST, pace: 'never' } } }),
  },
};
