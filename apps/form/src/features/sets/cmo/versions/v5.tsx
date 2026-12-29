// 5. Borrow a part for seven days. On the last day there is one question, and no answer means it goes back by itself.
// Learned from a public library: borrowing is free of commitment, has a date, and can be renewed.
import { View } from 'react-native';
import { DAY, Gear, keptLine, LIFT_TITLE, Page, StartButton, useApp, type Version } from '../app';
import { are, blocked, EVERYTHING, isOn, NORMAL, NOTHING, onParts, part, PART_IDS, PARTS, start, type PartId } from '../model';
import { About, OwnPage, pieceWords } from '../parts';
import { Invite, Needs } from '../shared';
import { Btn, Changed, Icon, Person, Rise, T, Tap, useLook } from '../ui';

const UNTIL = 'Tuesday 5 January', LATER = 'Tuesday 12 January';
/** Borrowed parts and the day each goes back. A part that is on without a date is yours. */
type Loans = Partial<Record<PartId, string>>;
const useLoans = () => { const { extra, put } = useApp(), loans = (extra.loans as Loans | undefined) ?? {}; return { loans, due: (extra.due ?? null) as PartId | null, set: (id: PartId, until: string | null) => { const next = { ...loans }; if (until) next[id] = until; else delete next[id]; put({ loans: next, due: null }); }, ask: (id: PartId | null) => put({ due: id }) }; };

function Today() {
  const { s, act, open, go, size } = useApp(), { x, roomy } = useLook(), { loans, due, ask } = useLoans(), here = onParts(s), borrowed = here.filter((p) => loans[p.id] && p.id !== due), mine = here.filter((p) => !loans[p.id] && p.place === 'today'), just = s.last;
  return (
    <Page back={false} right={<Gear />} foot={<StartButton />}>
      <View style={x('gap-6 pt-2')}><T k="small" c="soft">{DAY}</T><T k="title" header>{LIFT_TITLE}</T><T c="soft">Five movements, about 35 minutes.</T></View>
      {!roomy && size.height > 740 && mine.length + borrowed.length < 2 && !due ? <View style={x('center')}><Person still="squat" high={borrowed.length || just ? 190 : 260} label="A person at the bottom of a back squat" /></View> : null}
      {due && isOn(s, due) ? <Question id={due} /> : null}
      {just && !due ? <Changed text={just.text} note={just.parts.every((id) => !isOn(s, id)) ? keptLine(just.parts) : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      {borrowed.map((p) => (
        <Rise key={p.id} style={x('bg-quiet r-22 p-20 gap-12')} testID={`cmo-borrowed-${p.id}`}>
          <View style={x('gap-2')}><T k="head">{pieceWords(p.id).title}</T><T>{p.line}</T></View>
          <View style={x('row wrap gap-10')}><Btn kind="line" label={pieceWords(p.id).act} testID={`cmo-piece-${p.id}`} onPress={() => open(p.id)} /><Btn kind="line" label="Decide now" testID={`cmo-decide-${p.id}`} onPress={() => { act({ type: 'settle' }); ask(p.id); }} /></View>
          <T k="small" c="soft">{`Borrowed until ${loans[p.id]}`}</T>
        </Rise>
      ))}
      {mine.map((p) => <Tap key={p.id} testID={`cmo-piece-${p.id}`} label={`${pieceWords(p.id).title}. ${pieceWords(p.id).line}`} onPress={() => open(p.id)} style={x('row between gap-12 minh-56')}><View style={x('fill gap-2')}><T k="head">{pieceWords(p.id).title}</T><T c="soft">{pieceWords(p.id).line}</T></View><Icon name="chevron-right" c="soft" /></Tap>)}
      <Btn kind="word" testID="cmo-shelf" label={here.length ? 'Borrow something else' : 'Borrow a part for a week'} onPress={() => { act({ type: 'settle' }); go('change'); }} />
    </Page>
  );
}

/** One question on the last day. It asks nothing else and does not come back. */
function Question({ id }: { id: PartId }) {
  const { act } = useApp(), { x } = useLook(), { set } = useLoans(), p = part(id);
  return (
    <Rise style={x('bg-quiet r-22 p-20 gap-14')} testID="cmo-question-week">
      <T k="head" header>{`You have had ${p.name} for a week. Keep it?`}</T>
      <View style={x('row wrap gap-10')}>
        <Btn kind="line" label="Keep it" testID="cmo-keep" onPress={() => { set(id, null); act({ type: 'settle' }); }} />
        <Btn kind="line" label="Give it back" testID="cmo-return" onPress={() => { act({ type: 'set', part: id, level: 'off', text: `${p.name} went back.` }); set(id, null); }} />
        <Btn kind="line" label="One more week" testID="cmo-renew" onPress={() => { set(id, LATER); act({ type: 'settle' }); }} />
      </View>
      <T k="small" c="soft">If you leave this, it goes back tonight by itself. What you wrote is kept.</T>
    </Rise>
  );
}

function Shelf() {
  const { s, act, go } = useApp(), { x } = useLook(), { loans } = useLoans(), out = onParts(s), shelf = PARTS.filter((p) => !isOn(s, p.id)), all = (level: typeof NORMAL, text: string) => act({ type: 'all', level, text });
  const row = (id: PartId, line: string) => <Tap key={id} testID={`cmo-row-${id}`} label={`${part(id).name}. ${line}`} onPress={() => { act({ type: 'settle' }); go(`borrow:${id}`); }} style={x('row between gap-12 minh-60')}><View style={x('fill gap-2')}><T k="head">{part(id).name}</T><T k="small" c="soft">{line}</T></View><Icon name="chevron-right" c="soft" /></Tap>;
  return (
    <Page title="Borrow a part" line="Seven days, then one question. Nothing stays unless you say so.">
      {s.last ? <Changed text={s.last.text} note={s.last.parts.every((id) => !isOn(s, id)) ? 'Everything saved is kept.' : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      {out.length ? <View style={x('gap-6')}><T k="note" c="soft">With you</T>{out.map((p) => row(p.id, loans[p.id] ? `Until ${loans[p.id]}` : 'Yours'))}</View> : null}
      {shelf.length ? <View style={x('gap-6')}><T k="note" c="soft">On the shelf</T>{shelf.map((p) => row(p.id, p.id === 'community' ? 'By invitation' : p.id === 'food' ? 'You had this last spring. 14 notes are kept' : p.does))}</View> : null}
      <View style={x('gap-2')}>
        <Btn kind="word" label="Give everything back" testID="cmo-nothing" onPress={() => all(NOTHING, 'Everything went back.')} />
        <Btn kind="word" label="Have everything" testID="cmo-everything" onPress={() => all(EVERYTHING, blocked(s, 'community') ? 'Everything is yours except Community, which needs an invitation.' : 'Everything is yours.')} />
        <Btn kind="word" label="As Form came" testID="cmo-normal" onPress={() => all(NORMAL, 'Form is as it came.')} />
      </View>
    </Page>
  );
}

function Borrow({ id }: { id: PartId }) {
  const { s, act, open } = useApp(), { x } = useLook(), { loans, set } = useLoans(), p = part(id), on = isOn(s, id), shut = blocked(s, id);
  const take = (until: string | null) => { act({ type: 'set', part: id, level: 'on', text: until ? `${p.name} ${are([id])} with you until ${until}.` : `${p.name} ${are([id])} yours.` }); set(id, until); };
  return (
    <Page title={p.name} foot={on || shut ? undefined : <><Btn label="Borrow it for seven days" testID="cmo-borrow" onPress={() => take(UNTIL)} /><Btn kind="word" label="Just keep it" style={x('middle')} testID="cmo-own" onPress={() => take(null)} /></>}>
      <About id={id} />
      {s.last?.parts.includes(id) ? <Changed text={s.last.text} note={on ? undefined : keptLine([id])} onUndo={() => act({ type: 'undo' })} /> : null}
      {shut ? <Invite onJoined={() => take(UNTIL)} /> : on ? (
        <View style={x('gap-14')}>
          {id === 'reminders' || id === 'body' ? <Needs id={id} /> : null}
          <T c="soft">{loans[id] ? `On ${loans[id]} Form asks once whether you want to keep it.` : 'It is yours until you give it back.'}</T>
          <View style={x('row wrap gap-10')}><Btn kind="line" label="Open it" onPress={() => open(id)} /><Btn kind="line" label="Give it back" testID="cmo-return" onPress={() => { act({ type: 'set', part: id, level: 'off', text: `${p.name} went back.` }); set(id, null); }} /></View>
        </View>
      ) : <T c="soft">{`You would have it until ${UNTIL}. It sends nothing after that, and nobody is told that you tried it.`}</T>}
    </Page>
  );
}
const pages = Object.fromEntries(PART_IDS.map((id) => [`borrow:${id}`, () => <Borrow id={id} />])), asked = { notices: 'unasked' } as const;

export const v5: Version = {
  n: 5, title: '5. Refined: borrow a part for seven days', skin: 'refined', Today, screens: { change: Shelf, ...pages },
  setting: { title: 'Borrow a part', line: 'Seven days, then one question' },
  WayOut: ({ id }) => <OwnPage id={id} off="Give it back" on="Have it again" offText={`${part(id).name} went back.`} />,
  states: {
    start: () => ({ s: start(NOTHING, asked) }),
    change: () => ({ s: start({ ...NOTHING, snacks: 'on' }, asked), screen: 'change', extra: { loans: { snacks: UNTIL } } }),
    look: () => ({ s: start(NOTHING, asked), screen: 'borrow:snacks' }),
    week: () => ({ s: start({ ...NOTHING, snacks: 'on' }, asked), extra: { loans: { snacks: UNTIL } } }),
    question: () => ({ s: start({ ...NOTHING, snacks: 'on' }, asked), extra: { loans: { snacks: UNTIL }, due: 'snacks' } }),
    off: () => ({ s: start(NOTHING, asked) }),
    all: () => ({ s: start(EVERYTHING, { invite: 'yes' }) }),
    no: () => ({ s: start(NOTHING, { invite: 'no' }), screen: 'borrow:community' }),
    later: () => ({ s: start(NOTHING, asked), screen: 'change' }),
  },
};
