// 6. Refined: the letter that fills itself. There is no dashboard: the only screen is the page you will hand over, and
// it starts with your questions. Every sentence is also its own control; tap one and it opens where it stands.
// Pattern: fill-in-the-blank forms and document editors, where you work on the finished thing itself.
import { useEffect, useState, type ReactNode } from 'react';
import { DAY, HOW, KINDS, NOW, OTHERS, VISIT, addPoint, addSit, at, average, check, count, emptyDb, forget, livedInDb, longDate, monthDay, say, show, usual, usualWords, type Kind, type OtherKind, type Reading } from './data';
import { CopyCuff, RestOfApp, TwoNumbers, VeryHigh, gapWords, otherLine, summary, type VersionProps } from './shared';
import { k, look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Field, Glyph, Link, Over, Pair, Screen, Shown, Stepper, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

const VISITS = [at(1, 5, 9, 0, 2027), VISIT, at(1, 14, 10, 30, 2027)];
const ASKS = ['Is my cuff the right size?', 'How often should I measure?', 'Which arm should I use?'];

export function V6({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), full = state === 'full' || state === 'after' || state === 'high', store = useStore(() => (full ? livedInDb(['bp', 'lab', 'balance']) : emptyDb())), { db } = store;
  const [tab, setTab] = useState<TabId>('progress'), [inside, setInside] = useState(!!state && state !== 'start'), [open, setOpen] = useState<string | null>(null), [struck, setStruck] = useState<Kind[]>([]), [after, setAfter] = useState(state === 'after');
  const [page, setPage] = useState<'none' | 'copy' | 'high' | 'show'>(state === 'high' ? 'high' : 'none'), [sent, setSent] = useState(false), [since, setSince] = useState(NOW - 120 * DAY), [q, setQ] = useState(''), [adding, setAdding] = useState(false), [value, setValue] = useState(0);
  const [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [first, setFirst] = useState<Reading | null>(null), [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null), [entering, setEntering] = useState(false);
  useEffect(onScreen, [onScreen, tab, inside, open, page, after]);

  const x = summary(db, since), u = x.u, serif = look.letter;
  const toggle = (id: string) => { setOpen(open === id ? null : id); setEntering(false); setAsk(null); };
  const addQ = (t: string) => { const v = t.trim(); if (v) { store.change('ask', 'Added to the letter.', (d) => ({ ...d, questions: [...d.questions, v] })); setQ(''); } };
  const finish = (r: Reading[], how: 'hand' | 'camera' = 'hand') => { store.change('bp', `${say(average(r))} is in the letter.`, (d) => addSit(d, { at: NOW, arm: 'left', how, r })); setFirst(null); setUp(0); setLow(0); setAsk(null); setEntering(false); setOpen(null); setPage('none'); };
  const save = (sure = false) => {
    const y = check(up, low, usual(db.sits));
    if (y.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (y.kind === 'veryHigh') return setPage('high');
    if (y.kind === 'swap') return setAsk({ words: y.ask, fix: y.fix });
    if (y.kind === 'odd' || (y.kind === 'far' && !sure)) return setAsk({ words: y.ask, sure: y.kind === 'far' });
    if (first) finish([first, { up, low }]); else { setFirst({ up, low }); setUp(0); setLow(0); setAsk(null); }
  };
  if (tab !== 'progress') return <RestOfApp tab={tab} onTab={setTab} go={() => { setTab('progress'); setInside(true); }} goLabel="Your letter for the next visit" />;
  if (!inside) return (
    <Screen tab="progress" onTab={setTab}>
      <Box pt={8} h={44} row middle><T role="strong">Progress</T></Box>
      <Box gap={20} pt={18}>
        <T role="title" heading>Look what adds up.</T><Box row middle gap={12}><T role="num">8</T><T flex>workouts in 4 weeks</T></Box>
        <Tap testID="bhn-6-open" label="Seeing a doctor soon? Start a letter" onPress={() => setInside(true)} style={[look.letterCard, { backgroundColor: c.panel, borderRadius: c.radius, boxShadow: k.shadow }]}>
          <T role="head">Seeing a doctor soon?</T><T>Start the page you’ll hand over: your questions, and the few numbers you want on it.</T><Box row middle gap={6} pt={6}><T role="strong" tint="accent">Start a letter</T><Glyph name="chevron-right" size={18} tint="accent" /></Box>
        </Tap>
      </Box>
    </Screen>
  );

  /** A sentence of the letter, and what opens beneath it. */
  const para = (id: string, words: ReactNode, inner: ReactNode, blank = false) => (
    <Box key={id}>
      <Tap testID={`bhn-6-${id}`} on={open === id} onPress={() => toggle(id)} style={[look.sentence, { backgroundColor: open === id ? c.quiet : k.clear }]}><T style={serif} tint={blank ? 'accent' : 'ink'}>{words}</T></Tap>
      {open === id ? <Shown on={`${id}${entering}`}><Ease><Box gap={14} pt={12} pb={14}>{inner}</Box></Ease></Shown> : null}
    </Box>);
  const crossed = (kind: Kind) => (
    <Box key={kind} pb={8}><T style={serif} struck tint="soft">{kind === 'bp' ? 'My blood pressure at home.' : `${KINDS[kind].name}.`}</T>
      <Box row wrap gap={18}><Link label="Put it back" icon="undo-2" testID={`bhn-6-back-${kind}`} onPress={() => setStruck(struck.filter((n) => n !== kind))} /><Link tint="ink" label="Delete the numbers too" icon="trash-2" testID={`bhn-6-forget-${kind}`} onPress={() => { store.change('gone', `${KINDS[kind].name} is deleted from Form.`, (d) => forget(d, kind)); setStruck(struck.filter((n) => n !== kind)); }} /></Box></Box>);
  const strike = (kind: Kind) => <Link tint="ink" label="Cross it out" icon="x" testID={`bhn-6-strike-${kind}`} onPress={() => { setStruck([...struck, kind]); setOpen(null); }} />;
  const others = OTHERS.filter((n) => db.kept.includes(n)), absent = OTHERS.filter((n) => !db.kept.includes(n)), hasBp = db.kept.includes('bp');

  const letter = (handing: boolean) => (
    <Box bg={c.panel} r={handing ? 0 : 6} px={24} py={28} style={handing ? null : { boxShadow: k.shadow }} testID="bhn-letter">
      <T role="small" tint="soft">{longDate(NOW)}</T>
      {handing ? <T role="head" style={look.letterFirst}>{db.visit ? `For my visit on ${longDate(db.visit)}` : 'For my doctor'}</T> : para('when', db.visit ? `For my visit on ${longDate(db.visit)}.` : 'For my visit on … choose a day', <Box row wrap gap={8}>{VISITS.map((d) => <Chip key={d} role="radio" label={longDate(d)} on={db.visit === d} testID={`bhn-6-day-${new Date(d).getUTCDate()}`} onPress={() => { store.change('when', `Set to ${monthDay(d)}.`, (y) => ({ ...y, visit: d })); setOpen(null); }} />)}</Box>, !db.visit)}
      {handing ? null : <Undo store={store} at="when" />}
      <T role="head" style={look.letterHead}>I’d like to ask</T>
      {db.questions.map((t, i) => handing ? <Box key={t} pb={8}><T style={serif}>{t}</T></Box> : para(`q${i}`, t, <Box row wrap gap={18}><Link tint="ink" label="Take it out" icon="x" onPress={() => { setOpen(null); store.change('ask', 'Taken out.', (d) => ({ ...d, questions: d.questions.filter((y) => y !== t) })); }} />{i ? <Link tint="ink" label="Ask this first" icon="chevron-up" onPress={() => { setOpen(null); store.change('ask', 'Moved to the top.', (d) => ({ ...d, questions: [t, ...d.questions.filter((y) => y !== t)] })); }} /> : null}</Box>))}
      {handing ? null : <><Undo store={store} at="ask" />{para('ask', db.questions.length ? '… and another question' : '… write your first question', <><Field label="Your question" hint="In your own words" value={q} onChange={setQ} onSend={() => addQ(q)} lines={2} testID="bhn-6-question" />{q.trim() ? <Btn small label="Add it" testID="bhn-6-question-add" onPress={() => addQ(q)} /> : <Box row wrap gap={8}>{ASKS.filter((a) => !db.questions.includes(a)).map((a) => <Chip key={a} label={a} onPress={() => addQ(a)} />)}</Box>}</>, true)}</>}
      <T role="head" style={look.letterHead}>My numbers from home</T>
      {hasBp && struck.includes('bp') ? (handing ? null : crossed('bp')) : hasBp ? (() => {
        const words = x.sits.length ? `My blood pressure is ${u ? `usually ${usualWords(u)}` : `${show(x.avg!)} on average`}. That’s ${count(x.sits.length, 'sitting')} since ${monthDay(x.sits[0].at)}, mostly on my left arm.${gapWords(x.sits) ? ` ${gapWords(x.sits)}` : ''}` : 'I’ll add my blood pressure here.';
        return handing ? <Box pb={8}><T style={serif}>{words}</T></Box> : para('bp', words, entering ? <>
          <T role="strong">{first ? `First: ${show(first)}. Wait a minute, then the second.` : 'What does your cuff show?'}</T>
          {first ? <CareLine r={[first]} /> : null}
          <TwoNumbers id="bhn-6" role="numM" up={up} low={low} from={first ?? { up: 128, low: 82 }} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
          {ask ? <Box bg={c.quiet} r={20} p={16} gap={10}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-6-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" testID="bhn-6-sure" onPress={() => save(true)} /> : null}</Box> : null}
          <Btn label={first ? 'Add both to the letter' : 'Next'} testID="bhn-6-save" onPress={() => save()} />
          {first ? <Link center label="One is enough" testID="bhn-6-one" onPress={() => finish([first])} /> : <Link center label="Copy from the cuff’s screen" testID="bhn-6-copy" onPress={() => setPage('copy')} />}
        </> : <>
          <Btn label="Add today’s reading" testID="bhn-6-enter" onPress={() => setEntering(true)} />
          <Box row wrap gap={8}><Chip role="radio" label="Since September" on={since < NOW - 40 * DAY} onPress={() => setSince(NOW - 120 * DAY)} /><Chip role="radio" label="Last two weeks" on={since > NOW - 40 * DAY} testID="bhn-6-recent" onPress={() => setSince(NOW - 16 * DAY)} /></Box>
          {x.sits.slice(-4).reverse().map((s) => <T key={s.id} role="small">{show(average(s.r))} on {monthDay(s.at)}, {HOW[s.how].toLowerCase()}</T>)}
          {strike('bp')}
        </>);
      })() : handing ? null : para('bp', '… my blood pressure, if you want it here', <><T>Your cuff’s app has put 18 sittings in Apple Health since September.</T><Btn label="Use those" testID="bhn-6-use" onPress={() => { store.change('bp', '18 sittings are in the letter.', (d) => ({ ...d, kept: ['bp', ...d.kept], sits: livedInDb().sits })); setOpen(null); }} /><Btn tone="line" label="Start from today" testID="bhn-6-fresh" onPress={() => { store.change('bp', 'Blood pressure has a place in the letter.', (d) => ({ ...d, kept: ['bp', ...d.kept] })); setEntering(true); }} /></>, true)}
      {handing ? null : <Undo store={store} at="bp" />}
      {others.map((n) => struck.includes(n) ? (handing ? null : crossed(n)) : handing ? <Box key={n} pb={8}><T style={serif}>{KINDS[n].name}: {otherLine(db, n)}</T></Box> : para(n, db.points[n].length ? `${KINDS[n].name}: ${otherLine(db, n)}` : `${KINDS[n].name}: … add the number`, <>
        {n === 'rhr' ? null : <><Stepper role="numM" value={value} from={db.points[n].at(-1)?.value ?? { weight: 81.6, waist: 93, lab: 112, grip: 38, balance: 25 }[n as 'grip']} step={n === 'weight' ? 0.1 : 1} label={KINDS[n].name} onChange={setValue} /><Btn small label={value ? `Add ${value} ${KINDS[n].unit}` : 'Add'} disabled={!value} onPress={() => { store.change('more', `${KINDS[n].name} is updated.`, (d) => addPoint(d, n, { at: NOW, value, how: 'hand' })); setValue(0); setOpen(null); }} /></>}
        {strike(n)}</>, !db.points[n].length))}
      {handing ? null : <><Undo store={store} at="more" /><Undo store={store} at="gone" />
        {adding ? <Ease><Box gap={12} pt={8}><T tint="soft">Pick what belongs in this letter.</T><Box row wrap gap={8}>{absent.map((n) => <Chip key={n} label={KINDS[n].short} testID={`bhn-6-add-${n}`} onPress={() => { const has = n === 'rhr' || n === 'lab' || n === 'balance'; store.change('more', `${KINDS[n].name} is in the letter.`, (d) => ({ ...d, kept: [...d.kept, n], points: has ? { ...d.points, [n]: livedInDb().points[n as OtherKind] } : d.points })); setAdding(false); }} />)}</Box></Box></Ease> : absent.length ? <Link label="Add something else" icon="plus" testID="bhn-6-more" onPress={() => setAdding(true)} /> : null}</>}
      {after || db.said ? <><T role="head" style={look.letterHead}>What was said</T>{handing ? <T style={serif}>{db.said}</T> : <Box pt={8}><Field label="What was said" hint="In your own words, while it’s fresh" lines={3} value={db.said} testID="bhn-6-said" onChange={(v) => store.quietly((d) => ({ ...d, said: v }))} /></Box>}</> : null}
    </Box>
  );

  const ready = !!db.questions.length || x.sits.length > 0;
  return (
    <>
      <Screen back={() => { setInside(false); store.settle(); }} title="Your letter" now={NOW} right={<Link label={roomy ? (after ? 'Before' : 'After') : after ? 'Before the visit' : 'After the visit'} testID="bhn-6-been" onPress={() => setAfter(!after)} style={look.barLink} />} footer={sent
        ? <Box row middle between gap={12}><T role="small" flex live>One page, ready for your printer or Files. This sample stops here.</T><Link label="Close" onPress={() => setSent(false)} /></Box>
        : <Pair><Btn label="Print" disabled={!ready} testID="bhn-6-print" onPress={() => setSent(true)} style={{ flex: 1 }} /><Btn tone="line" label="Hand it over" disabled={!ready} testID="bhn-6-show" onPress={() => setPage('show')} style={{ flex: 1.3 }} /></Pair>}>
        <Box pt={8}>{letter(false)}</Box>
      </Screen>
      {page === 'show' ? <Over><Screen bg={c.panel} testID="bhn-handover" footer={<Btn tone="line" label="Back to Form" testID="bhn-handover-back" onPress={() => setPage('none')} />}>{letter(true)}</Screen></Over> : null}
      {page === 'copy' ? <CopyCuff r={first ? { up: 126, low: 81 } : { up: 130, low: 83 }} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { if (first) finish([first, r], 'camera'); else { setFirst(r); setPage('none'); } }} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} onWrong={() => { setPage('none'); setOpen('bp'); setEntering(true); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}
