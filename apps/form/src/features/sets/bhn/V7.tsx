// 7. Refined: ask, and it answers. There is no page of numbers. In Coach you tap a question or type one, and get one plain
// answer with what it rests on. A question you care about can stay on Today, where its answer keeps itself current.
// Wobble is shown as whether the answer has moved, not as a line going up and down.
// Pattern: a library's reference desk. It answers from sources it can show, and says so when it can't.
// Useful extra: a question Form can't answer goes on the list for your doctor instead of getting a guess.
import { useEffect, useState } from 'react';
import { ALL, DAY, KINDS, NOW, OTHERS, SIGNS, addPoint, addSit, at, average, beside, capital, count, day3, emptyDb, gaps, keep, livedInDb, longDate, monthDay, needsLine, readLine, say, show, usual, usualShort, usualWords, type Kind, type OtherKind, type Point, type Reading, type Sit } from './data';
import { Categories, EnterPoint, EnterSitting, Handout, Later, Manage, RestOfApp, lastOf, otherLine, type VersionProps } from './shared';
import { look } from './tokens';
import { Box, Btn, Chip, Ease, Field, Glyph, Link, RoundBtn, Screen, Sideways, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

type Ask = 'usual' | 'last' | 'break' | 'training' | 'good' | 'bring' | 'unknown' | 'signs' | OtherKind;
type Answer = { q: string; a: string; why?: string; rows?: Sit[]; doctor?: boolean };
const SPRING = at(3, 2, 7, 40, 2027);
/** Which question a typed one comes closest to. Signs of an emergency are looked for before anything else. */
function hear(text: string): Ask {
  const t = text.toLowerCase(), said = (words: RegExp) => words.test(t);
  if (said(/chest|breath|numb|weakness|vision|speak|back pain/)) return 'signs';
  if (said(/balanc|one leg/)) return 'balance';
  if (said(/grip/)) return 'grip';
  if (said(/waist/)) return 'waist';
  if (said(/weigh/)) return 'weight';
  if (said(/cholest|ldl|blood test/)) return 'lab';
  if (said(/heart rate|pulse/)) return 'rhr';
  if (said(/doctor|bring|visit|print|appointment/)) return 'bring';
  if (said(/train|workout|exercise|lift/)) return 'training';
  if (said(/break|gap|before|autumn/)) return 'break';
  if (said(/good|bad|okay|healthy|normal\b|high|worry/)) return 'good';
  if (said(/usual|average|normally/)) return 'usual';
  if (said(/last|today|different|this morning/)) return 'last';
  return 'unknown';
}
const isOther = (id: Ask | null): id is OtherKind => OTHERS.includes(id as OtherKind);

export function V7({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), under = !!state, store = useStore(() => (under ? livedInDb(['bp', 'balance']) : emptyDb())), { db } = store;
  const [tab, setTab] = useState<TabId>(state === 'pinned' || state === 'later' ? 'today' : 'coach'), [now, setNow] = useState(state === 'later' ? SPRING : NOW), [asked, setAsked] = useState<Ask | null>(state === 'answer' ? 'usual' : state === 'cannot' ? 'training' : null), [words, setWords] = useState(''), [text, setText] = useState('');
  const [pinned, setPinned] = useState<Ask[]>(state === 'pinned' || state === 'later' ? ['usual'] : []), [open, setOpen] = useState(false), [called, setCalled] = useState(false), [bring, setBring] = useState(false);
  const [page, setPage] = useState<'none' | 'enter' | 'print' | 'lock'>(state === 'high' ? 'enter' : 'none'), [start, setStart] = useState<Reading | undefined>(state === 'high' ? { up: 188, low: 124 } : undefined);
  useEffect(onScreen, [onScreen, tab, asked, page]);

  const bp = db.kept.includes('bp'), sits = db.sits.slice().sort((a, b) => a.at - b.at), u = usual(sits), last = lastOf(db), gap = gaps(sits).at(-1), old = !!last && now - last.at > 21 * DAY;
  const since = gap ? sits.filter((s) => s.at >= gap.to) : sits, weekAgo = usual(sits.filter((s) => s.at < now - 7 * DAY));
  const moved = u && weekAgo ? Math.max(Math.abs(u.up[0] - weekAgo.up[0]), Math.abs(u.up[1] - weekAgo.up[1]), Math.abs(u.low[0] - weekAgo.low[0]), Math.abs(u.low[1] - weekAgo.low[1])) : 0;
  const rests = (rows: Sit[]) => { const typed = rows.filter((s) => s.how === 'hand').length, copied = rows.filter((s) => s.how === 'camera').length, health = rows.length - typed - copied; return [health ? `${health} from Apple Health` : '', copied ? `${copied} copied from the cuff` : '', typed ? `${typed} typed by hand` : ''].filter(Boolean).join(', '); };

  const usualAnswer = (): Answer => {
    const q = 'What’s my blood pressure usually?';
    if (!last) return { q, a: 'Nothing is entered yet.', why: 'After five sittings, Form can say.' };
    if (old) return { q, a: u ? `In ${monthDay(last.at).startsWith('Dec') ? 'December' : 'the last ones'}, ${usualShort(u)}.` : show(average(last.r)), why: `Nothing since ${monthDay(last.at)}, so this may be out of date. Five new sittings would say.`, rows: sits.slice(-12) };
    if (gap && since.length < 5) return { q, a: 'Too soon to say again.', why: `${count(since.length, 'sitting')} since the break. After five, Form can say whether the answer has moved.${u ? ` Before the break it was ${usualWords(usual(sits.filter((s) => s.at <= gap.from))!)}.` : ''}`, rows: since };
    if (!u) return { q, a: 'Five sittings, and Form can say.', why: `So far: ${count(sits.length, 'sitting')}.`, rows: sits };
    return { q, a: `Usually ${usualShort(u)}.`, why: !weekAgo ? `From ${count(u.from, 'sitting')}.` : moved <= 3 ? 'A week ago the answer was the same, give or take a few points.' : `A week ago it was ${usualWords(weekAgo)}.`, rows: sits.slice(-12) };
  };
  const answer = (id: Ask): Answer => {
    if (id === 'usual') return usualAnswer();
    if (id === 'last') return { q: 'Was the last one different?', a: !last ? 'There isn’t one yet.' : gap && since.length < 5 ? `${show(average(last.r))}. Too soon after the break to compare.` : u ? `${show(average(last.r))}. ${beside(average(last.r), u).split('. ')[0].replace(/\.$/, '')}.` : `${show(average(last.r))}. After five sittings, Form can compare.`, why: last ? `${longDate(last.at)}, ${last.arm} arm, ${last.r.length > 1 ? `the average of ${last.r.map(show).join(' and ')}` : 'one reading'}.${needsLine(last.r) ? '' : ' One sitting says little by itself.'}` : undefined, rows: last ? [last] : [] };
    if (id === 'break') {
      const b = gap ? sits.filter((s) => s.at <= gap.from) : [], before = usual(b, 60), after = usual(since, 60);
      return { q: 'And before the break?', a: before ? `Before it, ${usualShort(before)}.` : 'There hasn’t been a long break.', why: gap ? `Nothing between ${monthDay(gap.from)} and ${monthDay(gap.to)}, and Form doesn’t guess what happened there. ${after ? `Since then: ${usualWords(after)}.` : 'Too few since then to compare.'}` : undefined, rows: b };
    }
    if (id === 'training') return { q: 'Is training changing it?', a: 'Form can’t tell you that.', why: 'Sleep, stress, the time of day and the cuff itself can all move a reading. Form keeps your training and your blood pressure side by side and doesn’t join them up.', doctor: true };
    if (id === 'good') return { q: 'Is that a good number?', a: 'That’s one for your doctor.', why: 'Form keeps your numbers and doesn’t grade them. Your doctor knows the rest of the picture.', doctor: true };
    if (id === 'bring') return { q: 'What do I bring to my doctor?', a: 'One page, already filled in.', why: `Your usual range, the last sittings, where each came from, and ${db.questions.length ? `your ${count(db.questions.length, 'question')}` : 'any questions you add'}.` };
    if (id === 'signs') return { q: words, a: 'If it’s happening now, call 911.', why: `With a very high reading and ${SIGNS}, don’t wait to see if it passes.` };
    if (id === 'unknown') return { q: words, a: 'Form can’t answer that from your numbers.', why: 'It only answers from what you’ve kept. Your doctor can answer the rest.', doctor: true };
    const name = id === 'lab' ? KINDS[id].name : KINDS[id].name.toLowerCase(), line = db.kept.includes(id) ? otherLine(db, id) : null;
    return { q: `What about my ${name}?`, a: line ? `${line.split('. ')[0]}.` : db.kept.includes(id) ? 'Nothing is entered yet.' : 'You don’t keep that one.', why: line ? line.split('. ').slice(1).join('. ') : db.kept.includes(id) ? undefined : 'Form only knows the numbers you choose.' };
  };
  const offer: Ask[] = [...(bp ? (['usual', 'last', ...(gap ? ['break'] : []), 'good', 'training', 'bring'] as Ask[]) : []), ...OTHERS.filter((n) => db.kept.includes(n)), ...(bp ? [] : (['bring'] as Ask[]))];
  const ask = (id: Ask, own = '') => { store.settle(); setAsked(id); setWords(own); setOpen(false); setText(''); setCalled(false); };
  const put = (n: OtherKind, p: Omit<Point, 'id'>) => { store.change('kept', `${p.value} ${KINDS[n].unit}${p.side ? `, ${p.side}` : ''} is kept.`, (d) => addPoint(d, n, p)); setTab('coach'); setAsked(n); setWords(''); setOpen(false); };
  const send = () => {
    const t = text.trim(), got = readLine(t); if (!t) return;
    if (got?.kind === 'bp') { setStart({ up: got.up!, low: got.low! }); setText(''); setPage('enter'); return; }
    if (got && db.kept.includes(got.kind) && got.value) { put(got.kind as OtherKind, { at: now, value: got.value, side: got.arm, how: 'hand' }); setText(''); return; }
    ask(hear(t), t);
  };
  const flip = (id: Ask) => setPinned(pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id]);
  const know = (n: OtherKind) => store.change('kept', `You can ask about your ${n === 'lab' ? KINDS[n].name : KINDS[n].name.toLowerCase()} now.`, (d) => ({ ...keep(d, n), points: { ...d.points, [n]: livedInDb().points[n] } }));

  if (page === 'lock') return <Later now={SPRING} title="Your answer is two months old" words="New readings would freshen it. Or leave it: nothing is counted." actions={[{ label: 'Enter one', onPress: () => { setNow(SPRING); setStart(undefined); setPage('enter'); } }, { label: 'Leave it', onPress: () => { setNow(SPRING); setPage('none'); setTab('today'); } }]} />;
  const over = (
    <>
      {page === 'enter' ? <EnterSitting id="bhn-7" title="" now={now} u={u} start={start} onBack={() => { setPage('none'); setStart(undefined); }} onDone={(r, how) => { store.change('kept', `${say(average(r))} is kept.`, (d) => addSit(d, { at: now, arm: 'left', how, r })); setPage('none'); setStart(undefined); setTab('coach'); setAsked('last'); setOpen(false); }} /> : null}
      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} /> : null}
    </>
  );

  if (tab === 'today') return (
    <>
      <Screen tab="today" onTab={setTab} now={now}>
        <Box row between middle wrap gap={6} pt={8} minH={44}><T role="strong">form</T><T role="small" tint="soft">{longDate(now)}</T></Box>
        <Box gap={18} pt={18}>
          <T role="title" heading>Upper body and balance</T><T tint="soft">35 minutes, 6 movements</T>
          <Btn label="Start 35-minute workout" onPress={() => setTab('workout')} />
          {pinned.map((id) => { const x = answer(id); return (
            <Tap key={id} testID={`bhn-7-today-${id}`} label={`${x.q} ${x.a}`} onPress={() => { setTab('coach'); ask(id); }} style={[look.pinned, { backgroundColor: c.quiet, borderRadius: c.radius }]}>
              <T role="small" tint="soft">{x.q}</T><T role="head">{x.a}</T>{x.why ? <T role="small">{x.why.split('. ')[0].replace(/\.$/, '')}.</T> : null}
            </Tap>); })}
          {pinned.length ? <Link center tint="ink" label="Close Form" testID="bhn-7-close" onPress={() => { store.settle(); setPage('lock'); }} /> : <Link label="Ask Coach about your numbers" icon="message-circle" testID="bhn-7-coach" onPress={() => setTab('coach')} />}
        </Box>
      </Screen>{over}
    </>
  );
  if (tab !== 'coach') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('coach')} goLabel="Ask about your numbers, in Coach" />;

  const x = asked ? answer(asked) : null, absent = isOther(asked) && !db.kept.includes(asked), canPin = asked === 'usual' || asked === 'last' || (isOther(asked) && !absent);
  const row = (id: Ask) => <Tap key={id} testID={`bhn-7-ask-${id}`} onPress={() => ask(id)} style={[look.question, { borderTopColor: c.line }]}><T role={asked ? 'body' : 'head'} flex>{answer(id).q}</T><Glyph name="chevron-right" size={18} tint="soft" /></Tap>;
  return (
    <>
      <Screen tab="coach" onTab={setTab} now={now} scrollKey={asked ? `${asked}${words}` : 'all'} footer={db.kept.length ? <Box row middle gap={8}><Box flex><Field label="Ask, or type a reading" hint={roomy ? 'Ask' : 'Ask, or type 130/83'} value={text} onChange={setText} onSend={send} testID="bhn-7-text" /></Box><RoundBtn name="send" label="Send" testID="bhn-7-send" onPress={send} /></Box> : undefined}>
        <Box row middle between wrap gap={6} pt={8} minH={48}>
          {asked ? <Link label="All questions" icon="chevron-left" tint="ink" testID="bhn-7-all" onPress={() => { store.settle(); setAsked(null); }} /> : <T role="strong">Coach</T>}
          {bp ? <Link label="Enter one" testID="bhn-7-enter" onPress={() => { store.settle(); setStart(undefined); setPage('enter'); }} /> : null}
        </Box>
        {!db.kept.length ? (
          <Ease on={bring ? 1 : 0}><Box gap={20} pt={10}>
            <T role="title" heading>{bring ? 'Your cuff’s app has 18 readings in Apple Health.' : 'What would you like to ask about?'}</T>
            <T>{bring ? 'Form can answer from them. It reads them and never changes them.' : 'Coach knows none of your health numbers. It learns only the ones you pick.'}</T>
            {bring ? <>
              <Btn label="Use them" testID="bhn-7-use" onPress={() => { store.change('kept', 'You can ask about your blood pressure now.', () => ({ ...livedInDb(['bp']), questions: [], visit: null })); setBring(false); }} />
              <Btn tone="line" label="Start with today" testID="bhn-7-fresh" onPress={() => { store.change('kept', 'You can ask about your blood pressure now.', (d) => keep(d, 'bp')); setBring(false); setPage('enter'); }} />
            </> : <Box row wrap gap={8}>{ALL.map((n) => <Chip key={n} label={KINDS[n].short} testID={`bhn-pick-${n}`} onPress={() => { if (n === 'bp') setBring(true); else know(n); }} />)}</Box>}
            <Undo store={store} at="kept" />
          </Box></Ease>
        ) : x ? (
          <Ease on={`${asked}${words}`}><Box gap={16} pt={12}>
            <T tint="soft">{x.q}</T>
            <T role="title" heading live style={look.answer}>{x.a}</T>
            {x.why ? <T>{x.why}</T> : null}
            <Undo store={store} at="kept" />
            {asked === 'signs' ? <Btn label="Call 911" testID="bhn-7-call" onPress={() => setCalled(true)} /> : null}
            {called ? <T role="small" live>This is a sample, so nothing was called. In the finished app your phone opens with 911 ready.</T> : null}
            {asked === 'bring' ? <Btn label="Open the page" testID="bhn-7-page" onPress={() => setPage('print')} /> : null}
            {absent ? <Btn tone="soft" label="Keep it from now on" testID="bhn-7-keep" onPress={() => know(asked as OtherKind)} /> : null}
            {x.doctor && !db.questions.includes(x.q) ? <Btn tone="soft" label="Put it on my doctor’s list" testID="bhn-7-list" onPress={() => store.change('list', 'On the page for your doctor.', (d) => ({ ...d, questions: [...d.questions, x.q] }))} /> : null}
            <Undo store={store} at="list" />
            {asked === 'good' ? <><Link label="The public categories" open={open} testID="bhn-7-cats" onPress={() => setOpen(!open)} />{open ? <Ease><Categories /></Ease> : null}</> : null}
            {x.rows?.length ? <Box><Link label="What this rests on" open={open} testID="bhn-7-why" onPress={() => setOpen(!open)} />
              {open ? <Ease><Box gap={12} pb={8}>
                <Sideways gap={20} start="end">{x.rows.map((s) => <Box key={s.id} gap={2}><T role="small" tint="soft">{day3(s.at)}, {monthDay(s.at)}</T><T role="numS" tabular>{show(average(s.r))}</T></Box>)}</Sideways>
                <T role="small" tint="soft">{capital(rests(x.rows))}. Latest: {monthDay(x.rows.at(-1)!.at)}.</T><Manage store={store} kind="bp" where="kept" onGone={() => setAsked(null)} />
              </Box></Ease> : null}</Box> : null}
            {canPin ? <Box><Link label={pinned.includes(asked!) ? 'Take this off Today' : 'Keep this on Today'} icon="bookmark" testID="bhn-7-pin" onPress={() => { store.change('pin', pinned.includes(asked!) ? 'Taken off Today.' : 'On Today, and it stays current.', (d) => d); flip(asked!); }} /><Undo store={store} at="pin" onUndo={() => flip(asked!)} /></Box> : null}
            {isOther(asked) && !absent ? <EnterPoint key={asked} store={store} kind={asked} id="bhn-7" now={now} onSave={(p) => put(asked, p)} /> : null}
            {isOther(asked) && !absent ? <Manage store={store} kind={asked as Kind} where="kept" onGone={() => setAsked(null)} /> : null}
            <Box>{offer.filter((id) => id !== asked).slice(0, 3).map(row)}</Box>
          </Box></Ease>
        ) : (
          <Ease><Box gap={16} pt={12}>
            <T role="title" heading>What would you like to know?</T>
            <Undo store={store} at="kept" />
            <Box>{offer.map(row)}</Box>
          </Box></Ease>
        )}
      </Screen>{over}
    </>
  );
}
