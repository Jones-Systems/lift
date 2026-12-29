// 2. Ask in your own words, from Today or the Coach tab. Coach finds it, shows the real page with the place ringed, and does only what you press.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, Field, ONLY_PAGE, useApp } from './frame';
import { Btn, Changed, Chip, Link, reveal, Rise, Row, st, T, useKit } from './kit';
import { apart, at, cap, count, dayName, differences, has, list, lostIn, MATCHED, meet, NORMAL, pageOn, rank, readAsk, restorePiece, same, STORY, storyFor, until, when, type Arrangement, type Ask, type Pages } from './model';
import { pieceKey, Pieces } from './pieces';
import { Mini } from './preview';
import { useStore } from './store';
import { gaps, radii, shares } from './tokens';
import type { VersionProps } from './versions';

type Turn = { said: string; ask: Ask | null };
const START: readonly string[] = ['Where did my chart go?', 'Why is my tablet different?', 'Make it like last Monday', 'What changed?'];

export function V2({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store, { tab: state === 'asked' || state === 'devices' || state === 'new-phone' ? 'coach' : 'today' }), { arr } = app, { skin, gutter, empty, scale, short, width } = useKit();
  const [turns, setTurns] = useState<readonly Turn[]>(state === 'asked' ? [{ said: START[0], ask: readAsk(START[0]) }] : state === 'devices' ? [{ said: START[1], ask: readAsk(START[1]) }] : []);
  const [text, setText] = useState(''), [done, setDone] = useState<{ text: string; id: PieceId | null; at: number } | null>(null), [normal, setNormal] = useState(state === 'normal'), turnRef = useRef(turns.length);
  const send = (said: string) => { if (!said.trim()) return; setTurns([...turns, { said: said.trim(), ask: readAsk(said) }]); setText(''); setDone(null); if (app.tab !== 'coach') app.go('coach'); };
  useEffect(() => { if (turns.length > turnRef.current) reveal(`cbk-turn-${turns.length - 1}`, 80); turnRef.current = turns.length; }, [turns.length]);
  const act = (pages: Partial<Pages>, words: string, id: PieceId | null = null) => { store.change(pages, words); setDone({ text: words, id, at: turns.length - 1 }); setNormal(false); };
  const show = (id: PieceId) => { app.go('today'); reveal(pieceKey('today', id), 200); };
  const undo = () => { store.undo(); setDone(null); };
  const size = scale > 1.3 ? 0.5 : short ? 0.56 : 0.62, picture = (page: Arrangement, label: string, ring?: readonly PieceId[], h = short ? 138 : scale > 1.3 ? 164 : 250) => <Mini plain arr={page} scale={size} height={h} skip={ring?.length ? (h < 200 ? 196 : 150) : 0} label={label} ring={ring} />;

  const answer = (ask: Ask | null, live: boolean): ReactNode => {
    if (empty) return <T s={18}>Your pages are as they came, so there is nothing to find yet. When you change something, ask me here and I’ll put it back.</T>;
    if (!ask) return <><T s={18}>I can find a piece, go back to a day, or explain the tablet. Which is closest?</T><Row wrap gap={8}>{START.slice(0, 3).map((x) => <Chip key={x} label={x} onPress={() => send(x)} />)}</Row></>;
    if (ask.t === 'find') {
      const { id } = ask, entry = lostIn(store.log, arr, id), name = pieces[id].name;
      if (!entry) return has(arr, 'today', id) ? <><T s={18}>{`${name} is on Today, ${rank(at(arr, 'today', id))} from the top.`}</T><Link label="Show me" after="chevron-right" onPress={() => show(id)} /></> : <T s={18}>{`${name} hasn’t been on Today on this phone.`}</T>;
      return <>
        <T s={18}>{`It was ${rank(at(entry.before, 'today', id))} on Today until ${until(entry.day)}. You put it away at ${entry.time}, on this phone.`}</T>
        {picture(entry.before, `Today before ${until(entry.day)}, with ${pieces[id].inline} ringed`, [id])}
        {live ? <Row wrap gap={8}><Btn soft small label="Bring it back" onPress={() => { act({ phone: restorePiece(arr, entry.before, 'today', id) }, `${name} is back, ${rank(at(entry.before, 'today', id))} on Today. Nothing else moved.`, id); show(id); }} testID="cbk-bring" /><Btn quiet small label="Leave it away" onPress={() => setDone({ text: 'It stays away. Ask me any time.', id: null, at: -9 })} /></Row> : null}
        {has(arr, 'progress', id) ? <T s={16} c="soft">It never left Progress, and every weight you logged is there.</T> : null}
      </>;
    }
    if (ask.t === 'day') {
      const page = pageOn(STORY.log, ask.day), diff = differences(arr, page); if (!diff.length) return <T s={18}>{`This page is already how it was on ${dayName(ask.day)}.`}</T>;
      const back = diff.filter((d) => d.kind === 'added'), name = when(ask.day);
      return <>
        <T s={18}>{`This is Today ${name === 'today' ? 'now' : name}. ${cap(count(diff.length))} ${diff.length === 1 ? 'thing is' : 'things are'} different from now.`}</T>
        {picture(page, `Today on ${dayName(ask.day)}`, diff.filter((d) => has(page, 'today', d.id)).map((d) => d.id))}
        {live ? <><Row wrap gap={8}><Btn soft small label="Make it like this" onPress={() => { act({ phone: page }, `Today looks like ${dayName(ask.day)} again, on this phone.`); show('workout'); }} />{back.map((d) => <Btn key={d.key} quiet small label={`Only ${pieces[d.id].name.toLowerCase()}`} onPress={() => { act({ phone: restorePiece(arr, page, 'today', d.id) }, `Only ${pieces[d.id].inline} came back.`, d.id); show(d.id); }} />)}</Row><T s={16} c="soft">{ONLY_PAGE}</T></> : null}
      </>;
    }
    if (ask.t === 'changes') {
      const mine = store.log.filter((e) => e.device === 'phone' && e.day > 21);
      return <><T s={18}>{mine.length ? 'On this phone, since last Monday:' : 'Nothing has changed here since last Monday.'}</T>{mine.map((e) => <View key={e.id} style={s.fact}><T k="strong" s={17}>{cap(e.text ?? list(differences(e.before, e.after).map((d) => d.text)))}</T><T s={16} c="soft">{`${cap(when(e.day))}, ${e.time}`}</T></View>)}{live ? <Row wrap gap={8}><Chip label="Where did my chart go?" onPress={() => send('Where did my chart go?')} /><Chip label="Make it like last Monday" onPress={() => send('Make it like last Monday')} /></Row> : null}</>;
    }
    if (ask.t === 'tablet') {
      const base = pageOn(STORY.log, MATCHED), { phone, tablet } = store.now, apartNow = apart(base, phone, tablet); if (same(phone, tablet)) return <T s={18}>They’re the same now.</T>;
      const facts = [...new Set([...phone.today, ...tablet.today].map((x) => x.id))].filter((id) => has(phone, 'today', id) !== has(tablet, 'today', id));
      return <>
        <T s={18}>Both are right. Each shows what you did on it, and they last matched on Sunday 20 December.</T>
        <View style={s.sides}><View style={st.fill}><T k="strong" s={17}>Only here</T>{facts.filter((id) => has(phone, 'today', id)).map((id) => <T key={id} s={17}>{pieces[id].name}</T>)}</View><View style={st.fill}><T k="strong" s={17}>Only on the tablet</T>{facts.filter((id) => has(tablet, 'today', id)).map((id) => <T key={id} s={17}>{pieces[id].name}</T>)}</View></View>
        {live && apartNow.length ? <View style={s.choices}>
          <Btn soft small label="Give both everything" onPress={() => act({ phone: meet(base, facts.filter((id) => has(tablet, 'today', id)).reduce((a, id) => restorePiece(a, tablet, 'today', id), phone), tablet), tablet: facts.filter((id) => has(phone, 'today', id)).reduce((a, id) => restorePiece(a, phone, 'today', id), tablet) }, 'Phone and tablet now both have everything. Nothing was dropped.')} />
          <Btn quiet small label="Make the tablet like this phone" onPress={() => act({ tablet: phone }, 'The tablet now looks like this phone. Only the tablet changed.')} />
          <Btn quiet small label="Make this phone like the tablet" onPress={() => act({ phone: tablet }, 'This phone now looks like the tablet. Only this phone changed.')} />
        </View> : null}
      </>;
    }
    if (ask.t === 'normal') return <><T s={18}>Which should go back to how it came? Your own page is kept, so you can change your mind.</T>{live ? <Row wrap gap={8}><Btn soft small label="This phone" onPress={() => act({ phone: NORMAL }, 'This phone is back to normal. The tablet didn’t change.')} /><Btn quiet small label="Phone and tablet" onPress={() => act({ phone: NORMAL, tablet: NORMAL }, 'Phone and tablet are back to normal.')} /></Row> : null}<T s={16} c="soft">{ONLY_PAGE}</T></>;
    return store.canUndo ? <><T s={18}>I can take back the last thing I did.</T>{live ? <Btn soft small label="Take it back" onPress={undo} /> : null}</> : <T s={18}>I haven’t changed anything today.</T>;
  };

  const thread = (
    <View style={[s.thread, { paddingHorizontal: gutter }]}>
      {turns.length === 0 ? state === 'new-phone' && same(arr, NORMAL) ? <>
        <T k="title" s={28}>Welcome to your new phone.</T><T s={18}>Your workouts and plan are already here. Shall I arrange your pages the way you had them?</T>
        {picture(STORY.now.phone, 'Today as it was on your old phone')}
        <Row wrap gap={8}><Btn soft small label="Like my old phone" onPress={() => { act({ phone: STORY.now.phone }, 'Arranged like your old phone.'); show('workout'); }} /><Btn quiet small label="Like the tablet" onPress={() => { act({ phone: store.now.tablet }, 'Arranged like your tablet.'); show('workout'); }} /><Btn quiet small label="Leave it as it came" onPress={() => app.go('today')} /></Row>
      </> : <><T k="title" s={28}>What are you looking for?</T><T s={18}>I can find a piece, go back to a day, or say why two devices differ.</T><View style={s.choices}>{START.map((x) => <Chip key={x} label={x} onPress={() => send(x)} style={s.left} />)}</View></> : null}
      {turns.map((turn, i) => { const last = i === turns.length - 1; return (
        <View key={i} nativeID={`cbk-turn-${i}`} style={s.turn}>
          <View style={[s.mine, { backgroundColor: skin.mark }]}><T>{turn.said}</T></View>
          <Rise style={s.answer}>{answer(turn.ask, last && !done)}</Rise>
          {done && last ? <Changed text={done.text} onUndo={done.at === i ? undo : undefined} /> : null}
        </View>
      ); })}
    </View>
  );
  const home = <Pieces screen="today" arr={arr} ring={done?.id ? [done.id] : undefined} under={({ id }, i) => (normal && i === 0 ? <Changed text="This phone is back to normal. Yours is kept." undo="Put mine back" onUndo={() => { const e = store.log[store.log.length - 1]; act({ phone: e.before }, 'Your own page is back.'); }} style={s.under} /> : done && (done.id === id || (!done.id && i === 0)) ? <Changed text={done.text} onUndo={done.at >= 0 || store.canUndo ? undo : undefined} onClose={() => setDone(null)} style={s.under} /> : null)} />;
  const dock = app.tab === 'today' || app.tab === 'coach' ? <View style={[s.dock, { paddingHorizontal: gutter }]}><Field value={text} onChange={setText} onSend={() => send(text)} placeholder={app.tab === 'today' && width > 380 ? 'Can’t find something? Ask Coach' : 'Ask Coach'} label="Ask Coach" /></View> : null;
  return <AppFrame app={app} today={home} coach={thread} dock={dock} settings={<View style={s.choices}><T k="strong" s={19}>Your pages</T><Link label="Ask Coach what changed" after="chevron-right" onPress={() => send('What changed?')} /></View>} />;
}
const s = StyleSheet.create({
  thread: { gap: gaps.s22, paddingBottom: gaps.s8 }, turn: { gap: gaps.s14 }, answer: { gap: gaps.s12, alignItems: 'flex-start' }, mine: { alignSelf: 'flex-end', borderRadius: radii.s20, paddingHorizontal: gaps.s16, paddingVertical: gaps.s10, maxWidth: shares.most },
  choices: { gap: gaps.s8, alignSelf: 'stretch' }, sides: { flexDirection: 'row', alignSelf: 'stretch', alignItems: 'flex-start', gap: gaps.s16 }, left: { alignSelf: 'flex-start' }, fact: { gap: gaps.s1 }, dock: { paddingTop: gaps.s6 }, under: { marginTop: gaps.s8 },
});
