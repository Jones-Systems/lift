// 2. Say it in a sentence. The page changes at once, each change is numbered where it happened, and nothing is kept until you say so.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, Field, useApp } from './frame';
import { Aside, Btn, Changed, Chip, Link, Pair, Panel, reveal, Rise, Row, st, T, useKit } from './kit';
import { applyAll, at, FULL, leads, NORMAL, readSentence, say, type Arrangement, type Op, type Reading } from './model';
import { NumberMark, pieceKey, Pieces } from './pieces';
import type { VersionProps } from './versions';
import { gaps } from './tokens';

type Asked = Readonly<{ text: string; when: string; ops: readonly Op[] }>;
const FIRST = 'Put my shoulder work first and put walking away', EXAMPLES = ['Put my shoulder work first', 'Less on this page'];
const earlier: readonly Asked[] = [
  { text: 'Add my back squat', when: '2 December', ops: [{ t: 'add', screen: 'today', id: 'squat', size: 'm', to: 2 }] },
  { text: 'Put my shoulder work first', when: '11 December', ops: [{ t: 'move', screen: 'today', id: 'shoulder', to: 0 }] },
  { text: 'I don’t need walking', when: '20 December', ops: [{ t: 'away', screen: 'today', id: 'walking' }] },
];
const subject = (op: Op): PieceId | null => ('id' in op ? op.id : null);

export function V2({ state }: VersionProps) {
  const { skin, gutter, empty } = useKit(), [base, setBase] = useState<Arrangement>(state === 'full' ? FULL : NORMAL);
  const [asked, setAsked] = useState<readonly Asked[]>(state === 'later' ? earlier : state === 'kept' ? [{ text: FIRST, when: 'Today', ops: readSentence(FIRST, base).ops }] : []), app = useApp(applyAll(base, asked.flatMap((a) => a.ops)));
  const read = (text: string): (Reading & { text: string }) => ({ ...readSentence(text, app.arr), text });
  const [draft, setDraft] = useState<(Reading & { text: string }) | null>(() => (state === 'marked' || state === 'start' ? read(FIRST) : state === 'unclear' ? read('Make it nicer') : state === 'refused' ? read('Hide the start button') : null));
  const [text, setText] = useState(''), [kept, setKept] = useState<string | null>(state === 'kept' ? '2 changes kept.' : null), [open, setOpen] = useState(false);
  const arr = draft ? applyAll(app.arr, draft.ops) : app.arr, live = draft && draft.ops.length > 0;

  const ask = (value: string) => {
    const words = value.trim(); if (!words) return; setText('');
    if (/^(undo|put it back|go back)/i.test(words) && asked.length) { takeBack(asked.length - 1); return; }
    const next = read(words); setKept(null); setDraft(next); const first = next.ops.map(subject).find((id) => id && at(applyAll(app.arr, next.ops), 'today', id) >= 0); if (first) reveal(pieceKey('today', first), 120);
  };
  const keep = () => { if (!draft) return; const next = [...asked, { text: draft.text, when: 'Today', ops: draft.ops }]; setAsked(next); app.set(applyAll(app.arr, draft.ops)); setKept(draft.ops.length === 1 ? 'Kept.' : `${draft.ops.length} changes kept.`); setDraft(null); };
  const drop = (i: number) => { if (!draft) return; const ops = draft.ops.filter((_, n) => n !== i); setDraft(ops.length ? { ...draft, ops } : null); };
  /** Takes one sentence back and leaves the others standing. */
  const takeBack = (i: number) => { const next = asked.filter((_, n) => n !== i); setAsked(next); app.set(applyAll(base, next.flatMap((a) => a.ops))); setKept(`Took back “${asked[i].text}”.`); setDraft(null); };

  const marks = draft?.ops ?? [], onPage = (op: Op) => { const id = subject(op); return id !== null && at(arr, 'today', id) >= 0; }, offPage = marks.map((op, i) => ({ op, i })).filter(({ op }) => !onPage(op));
  const head = (
    <View style={[s.head, { paddingHorizontal: gutter, backgroundColor: leads(arr) ? skin.calm : skin.bg }]}>
      {live ? <View><T s={16} c="soft">You asked</T><T k="title" s={27} most={1.2}>{`“${draft.text}”`}</T></View> : <Field value={text} onChange={setText} onSend={() => ask(text)} placeholder="What would you like to see?" label="Say what you would like to see on Today" />}
      {draft?.ask ? <Rise style={s.ask}><T>{draft.ask}</T><Row wrap gap={8}>{(draft.choices ?? []).map((c) => <Chip key={c} pale={leads(arr)} label={c} onPress={() => ask(c)} />)}</Row></Rise>
        : kept ? <Changed text={kept} onUndo={asked.length ? () => takeBack(asked.length - 1) : undefined} onClose={() => setKept(null)} />
        : !live && !asked.length ? <Aside>{(empty ? ['Just the basics', 'Make the text bigger'] : EXAMPLES).map((c) => <Chip key={c} pale label={c} onPress={() => ask(c === 'Just the basics' ? 'Less on this page' : c)} />)}</Aside> : null}
    </View>
  );
  const page = (
    <View style={s.page}>
      <Pieces screen="today" arr={arr}
        around={({ id }, body) => { const n = marks.findIndex((op) => subject(op) === id && onPage(op)); return n < 0 ? body : <View>{body}<View style={s.number} pointerEvents="none"><NumberMark n={n + 1} /></View></View>; }}
        under={({ id }) => { const mine = marks.map((op, i) => ({ op, i })).filter(({ op }) => subject(op) === id); return mine.length ? <View style={s.under}>{mine.map(({ op, i }) => <Changed key={i} text={say(op)} onUndo={() => drop(i)} />)}</View> : null; }} />
      {asked.length && !live ? (
        <View style={[s.list, { paddingHorizontal: gutter }]}>
          <Link label={`What you’ve asked for (${asked.length})`} c="ink" after={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} />
          {open ? <Rise style={s.asked}>{asked.map((a, i) => <Row key={a.text + a.when} gap={8}><View style={st.fill}><T k="strong">{`“${a.text}”`}</T><T s={16} c="soft">{a.when}</T></View><Btn small quiet label="Take back" onPress={() => takeBack(i)} /></Row>)}</Rise> : null}
        </View>
      ) : null}
    </View>
  );
  const panel = live ? (
    <Panel testID="cap-draft">
      {draft.say ? <T>{draft.say}</T> : null}
      {offPage.map(({ op, i }) => <Row key={i} gap={10}><NumberMark n={i + 1} /><T style={st.fill}>{subject(op) ? `${pieces[subject(op) as PieceId].name}: put away` : say(op)}</T><Link label="Undo" icon="undo-2" c="ink" onPress={() => drop(i)} /></Row>)}
      <Pair>{[<Btn key="k" label={marks.length === 1 ? 'Keep it' : `Keep all ${marks.length}`} onPress={keep} testID="cap-keep" />, <Btn key="b" quiet label="Put it back" onPress={() => setDraft(null)} testID="cap-back-out" />]}</Pair>
    </Panel>
  ) : null;
  // A change made in Settings starts the list of sentences afresh from there.
  const set = (next: Arrangement) => { setBase(next); setAsked([]); setKept(null); app.set(next); };
  return <AppFrame app={{ ...app, arr, set }} head={app.tab === 'today' ? head : undefined} today={page} panel={app.tab === 'today' ? panel : null} start={!live} tabs={!live || marks.some((op) => op.t === 'tabs')} />;
}
const s = StyleSheet.create({ head: { gap: gaps.s10, paddingTop: gaps.s4, paddingBottom: gaps.s12, zIndex: 2 }, ask: { gap: gaps.s10 }, page: { gap: gaps.s12 }, number: { position: 'absolute', right: -gaps.s8, top: -gaps.s12, zIndex: 3 }, under: { gap: gaps.s6, marginTop: gaps.s6 }, list: { paddingTop: gaps.s8 }, asked: { gap: gaps.s12 } });
