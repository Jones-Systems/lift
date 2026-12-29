// 7. A tidy-up. The app goes to each piece you rarely open, one at a time, on the page itself; you say keep or put away. They wait at the foot.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, useApp } from './frame';
import { Btn, Changed, Link, Pair, Panel, reveal, Rise, Row, st, T, useKit, useReveal } from './kit';
import { apply, applyAll, at, count, FULL, NORMAL, type Arrangement, type Op } from './model';
import { pieceKey, Pieces } from './pieces';
import { opening, type VersionProps } from './versions';
import { fades, gaps, radii } from './tokens';

type Verdict = 'keep' | 'smaller' | 'away';
const RARE = 3;
const rarely = (arr: Arrangement) => arr.today.filter((x) => x.id !== 'workout' && pieces[x.id].opened <= RARE).sort((a, b) => pieces[a.id].opened - pieces[b.id].opened).map((x) => x.id);
const opsFor = (said: Partial<Record<PieceId, Verdict>>): Op[] => (Object.entries(said) as [PieceId, Verdict][]).flatMap(([id, v]): Op[] => (v === 'away' ? [{ t: 'away', screen: 'today', id }] : v === 'smaller' ? [{ t: 'size', screen: 'today', id, size: 's' }] : []));
const often = (n: number) => (n === 0 ? 'Not opened this month' : n === 1 ? 'Opened once this month' : `Opened ${n} times this month`);

export function V7({ state }: VersionProps) {
  const { gutter, skin, empty, roomy } = useKit(), long = state !== 'empty', tidied: Partial<Record<PieceId, Verdict>> = { sleep: 'away', balance: 'keep', notes: 'away', walking: 'smaller', goal: 'away', next: 'keep' };
  const later = state === 'later' || state === 'drawer', app = useApp(later ? applyAll(FULL, opsFor(tidied)) : long ? FULL : NORMAL), { arr } = app;
  const [put, setAway] = useState<readonly { id: PieceId; at: number }[]>(later ? [{ id: 'goal', at: 8 }, { id: 'notes', at: 11 }, { id: 'sleep', at: 2 }] : []), [said, setSaid] = useState<Partial<Record<PieceId, Verdict>>>(state === 'result' ? tidied : state === 'sorting' ? { sleep: 'away' } : {}), [step, setStep] = useState(state === 'sorting' ? 1 : 0);
  const [stage, setStage] = useState<'page' | 'sort' | 'result'>(opening(state) || state === 'sorting' ? 'sort' : state === 'result' ? 'result' : 'page'), [open, setOpen] = useState(state === 'drawer'), [asked, setAsked] = useState(!later), [note, setNote] = useState<{ text: string; before: Arrangement; away: typeof put; id?: PieceId } | null>(null);
  // A piece that came back another way, from Settings for one, is no longer waiting.
  const away = put.filter((x) => arr.today.every((y) => y.id !== x.id));
  const queue = rarely(arr), draft = applyAll(arr, opsFor(said)), goneIds = (Object.keys(said) as PieceId[]).filter((id) => said[id] === 'away');
  useReveal(state === 'drawer' ? 'cap-drawer' : null);
  const say = (v: Verdict) => { setSaid({ ...said, [queue[step]]: v }); if (step + 1 >= queue.length) setStage('result'); else setStep(step + 1); };
  const begin = () => { setSaid({}); setStep(0); setStage('sort'); };
  const keep = () => { setNote({ text: goneIds.length ? `${goneIds.length === 1 ? 'One piece is' : `${goneIds.length} pieces are`} at the foot of this page.` : 'Nothing was put away.', before: arr, away }); setAway([...goneIds.map((id) => ({ id, at: at(arr, 'today', id) })), ...away]); app.set(draft, 'Tidied'); setStage('page'); setAsked(false); };
  const back = (id: PieceId) => { const from = away.find((x) => x.id === id); setNote({ text: `${pieces[id].name} is back.`, before: arr, away, id }); app.set(apply(arr, { t: 'add', screen: 'today', id, size: 'm', to: 99 })); setAway(away.filter((x) => x !== from)); reveal(pieceKey('today', id), 120); };
  const undo = () => { if (!note) return; app.set(note.before); setAway(note.away); setNote(null); };

  const now = stage === 'sort' ? queue[step] : undefined, shown = stage === 'page' ? arr : draft;
  useEffect(() => { if (now) reveal(pieceKey('today', now), 80); }, [now]);
  const panel = now ? (
    <Panel testID="cap-sort">
      <Row style={s.bar}><T c="soft">{`${step + 1} of ${queue.length}`}</T><T s={16} c="soft">{often(pieces[now].opened)}</T></Row>
      <Rise key={now}><T k="title" s={25}>{`Do you still want ${pieces[now].inline} here?`}</T><T s={16} c="soft" style={s.last}>{`Last opened ${pieces[now].lastOpened}.`}</T></Rise>
      <Pair>{[<Btn key="k" label="Keep it" onPress={() => say('keep')} testID="cap-keep" />, <Btn key="p" label="Put it away" onPress={() => say('away')} testID="cap-away" />]}</Pair>
      <Row style={s.bar}><Link label={step ? 'Previous' : 'Stop here'} icon={step ? 'chevron-left' : undefined} c="ink" onPress={() => { if (step) { const { [queue[step - 1]]: _, ...others } = said; setSaid(others); setStep(step - 1); } else setStage('page'); }} testID="cap-prev" /><Link label="Keep, but smaller" c="ink" onPress={() => say('smaller')} /></Row>
    </Panel>
  ) : stage === 'result' ? (
    <Panel>
      <T k="title" s={24}>{`${arr.today.length} pieces are now ${draft.today.length}.`}</T>
      <T c="soft">{goneIds.length ? `Put away: ${goneIds.map((id) => pieces[id].name).join(', ')}. They wait at the foot of Today.` : 'You kept everything.'}</T>
      <Pair>{[<Btn key="k" label="Keep it tidy" onPress={keep} testID="cap-keep" />, <Btn key="b" quiet label="Put all back" onPress={() => { setSaid({}); setStage('page'); }} />]}</Pair>
      <Link label="Go through them again" c="ink" onPress={begin} style={s.center} />
    </Panel>
  ) : null;
  const under = (id: PieceId, i: number) => (note?.id === id ? <Changed text={note.text} onUndo={undo} style={s.note} /> : i !== 0 || stage !== 'page' ? null : note && !note.id ? <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} style={s.note} />
    : asked && queue.length > 2 && !empty ? <Row wrap={roomy} style={s.note} gap={14}><T style={st.fill} c="soft">{`You rarely open ${count(queue.length)} of these ${arr.today.length} pieces.`}</T><Btn small quiet label="Tidy up" onPress={begin} testID="cap-tidy" /></Row> : null);
  const page = (
    <View style={s.page}>
      <Pieces screen="today" arr={shown} under={({ id }, i) => under(id, i)} around={now ? ({ id }, body) => <View style={id === now ? [s.sheet, { backgroundColor: skin.panel, boxShadow: `0 0 0 2px ${skin.accent}` }] : s.dim}>{body}</View> : undefined} />
      {stage === 'page' ? <View nativeID="cap-drawer" style={[s.drawer, { marginHorizontal: gutter, backgroundColor: away.length ? skin.sand : undefined }]}>
        {away.length ? <Link label={`Put away: ${away.length}`} c="ink" after={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(!open)} testID="cap-drawer" /> : <T c="soft">{empty ? 'Nothing to tidy. After a month, Form can show you the pieces you don’t open.' : 'Pieces you put away wait here.'}</T>}
        {open ? <Rise style={s.rows}>{away.map(({ id }) => <Row key={id} gap={12}><View style={st.fill}><T k="num" s={19}>{pieces[id].sentence}</T></View><Btn small quiet label="Put back" onPress={() => back(id)} /></Row>)}</Rise> : null}
      </View> : null}
    </View>
  );
  return <AppFrame app={{ ...app, arr: shown }} today={page} panel={app.tab === 'today' ? panel : null} start={stage === 'page'} screenKey={stage === 'result' ? 'result' : ''} />;
}
const s = StyleSheet.create({ page: { gap: gaps.s22 }, bar: { justifyContent: 'space-between' }, last: { marginTop: gaps.s4 }, sheet: { borderRadius: radii.s22, padding: gaps.s12, margin: -gaps.s12 }, dim: { opacity: fades.p35 }, center: { alignSelf: 'center' }, note: { marginTop: gaps.s10 }, drawer: { borderRadius: radii.s22, paddingHorizontal: gaps.s18, paddingVertical: gaps.s8 }, rows: { gap: gaps.s16, paddingBottom: gaps.s10, paddingTop: gaps.s4 } });
