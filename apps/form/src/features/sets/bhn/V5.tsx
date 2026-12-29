// 5. Refined: five quiet minutes. The feature is the sitting, not the number. Form leads one thing at a time: settle,
// rest, measure, wait a minute, measure again. The result comes last, as a sentence.
// Pattern: a guided meditation timer, which leads and then gets out of the way.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { HOUR, KINDS, NOW, OTHERS, addSit, at, average, beside, check, clock, count, gaps, isMorning, livedInDb, longDate, monthDay, say, show, usual, usualShort, usualWords, dayName, type Arm, type Kind, type OtherKind, type Reading } from './data';
import { CopyCuff, Handout, Later, Manage, RestOfApp, TwoNumbers, VeryHigh, lastOf, otherLine, todayAt, type VersionProps } from './shared';
import { look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Field, Link, Over, Pair, Screen, Switch, T, Tap, Undo, useSkin, useStore, type TabId } from './ui';

type Step = 'home' | 'settle' | 'hold' | 'rest' | 'first' | 'minute' | 'second' | 'result' | 'kept';
const REST = 300, PAUSE = 60;
const SETTLE = ['Back supported, both feet flat.', 'Arm resting on a table, at the height of your heart.', 'Cuff on bare skin, just above the elbow.'];

export function V5({ state, onScreen }: VersionProps) {
  const c = useSkin(), store = useStore(() => livedInDb(state === 'new' ? [] : ['bp', 'rhr'])), { db } = store;
  const [tab, setTab] = useState<TabId>('today'), [step, setStep] = useState<Step>(state === 'rest' ? 'rest' : state === 'result' ? 'result' : state === 'kept' ? 'kept' : 'home'), [now, setNow] = useState(NOW);
  const [first, setFirst] = useState<Reading | null>(state === 'result' ? { up: 130, low: 83 } : null), [second, setSecond] = useState<Reading | null>(state === 'result' ? { up: 126, low: 81 } : null), [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [arm, setArm] = useState<Arm>('left');
  const [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null), [page, setPage] = useState<'none' | 'print' | 'copy' | 'high' | 'later' | 'back'>(state === 'high' ? 'high' : state === 'back' ? 'back' : 'none'), [note, setNote] = useState(''), [aside, setAside] = useState<string | undefined>(), [notToday, setNotToday] = useState(false), [open, setOpen] = useState<Kind | null>(null), [often, setOften] = useState('When I start it');
  useEffect(onScreen, [onScreen, tab, step, page]);

  const u = usual(db.sits), last = lastOf(db);
  const begin = () => { store.settle(); setFirst(null); setSecond(null); setUp(0); setLow(0); setAsk(null); setNote(''); setAside(undefined); setNotToday(false); setStep('settle'); };
  const took = (r: Reading) => { setUp(0); setLow(0); setAsk(null); setPage('none'); if (first) { setSecond(r); setStep('result'); } else { setFirst(r); setStep('minute'); } };
  const save = (sure = false) => {
    const x = check(up, low, u);
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd' || (x.kind === 'far' && !sure)) return setAsk({ words: x.ask, sure: x.kind === 'far' });
    took({ up, low });
  };
  const result = first ? average(second ? [first, second] : [first]) : null;
  const keepIt = () => { if (!first) return; store.change('home', `This ${isMorning(now) ? 'morning' : 'evening'} is kept.`, (d) => addSit(d, { at: now, arm, how: 'hand', r: second ? [first, second] : [first], note: note.trim() || undefined, aside })); setStep('home'); };
  const quit = () => { setStep('home'); setFirst(null); setSecond(null); };

  if (page === 'later') return <Later now={at(12, 31, 7, 40)} title="A good moment to sit?" words="Five minutes, then two readings. Before breakfast is fine." actions={[{ label: 'Begin', onPress: () => { setNow(at(12, 31, 7, 40)); setPage('none'); begin(); } }, { label: 'Not today', onPress: () => { setNow(at(12, 31, 7, 40)); setPage('none'); setNotToday(true); setStep('home'); } }]} />;
  if (page === 'back') return <Later now={at(3, 2, 7, 40, 2027)} title="Still here, whenever you like" words="It’s been two months. Nothing was counted, and your readings are where you left them." actions={[{ label: 'Begin', onPress: () => { setNow(at(3, 2, 7, 40, 2027)); setPage('none'); begin(); } }, { label: 'Stop asking', onPress: () => { setNow(at(3, 2, 7, 40, 2027)); setOften('When I start it'); setPage('none'); setStep('home'); setNotToday(true); } }]} />;
  if (tab !== 'today') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('today')} goLabel="Back to Today" />;

  return (
    <>
      {step === 'home' ? (
        <Screen tab="today" onTab={setTab} now={now}>
          <Box row between middle wrap gap={6} pt={8} minH={44}><T role="strong">form</T><T role="small" tint="soft">{longDate(now)}</T></Box>
          <Box gap={20} pt={26}>
            <T role="title" heading>{notToday ? 'Another day, then.' : store.note?.where === 'home' ? 'That’s done.' : 'Five quiet minutes before you train?'}</T>
            <Undo store={store} at="home" />
            {notToday ? <T>Nothing is marked as missed.</T> : store.note?.where === 'home' ? <T>{result ? `${say(result)}. ${beside(result, u)}` : ''}</T> : <T>Sit, rest, then take your blood pressure twice. Form keeps the time and does the sum.</T>}
            {notToday || store.note?.where === 'home' ? <Btn tone="line" label="Close Form" testID="bhn-5-close" onPress={() => { store.settle(); setPage('later'); }} /> : <><Btn label="Begin" testID="bhn-5-begin" onPress={begin} /><Link center label="Not today" tint="ink" testID="bhn-5-no" onPress={() => setNotToday(true)} /></>}
            <Box gap={4} mt={8} pt={20} style={[look.topRule, { borderTopColor: c.line }]}><T role="strong">Then: upper body and balance</T><T role="small" tint="soft">35 minutes, whenever you’re ready</T></Box>
            <Link label="What I’ve kept" testID="bhn-5-kept" onPress={() => { store.settle(); setStep('kept'); }} />
          </Box>
        </Screen>
      ) : null}

      {step === 'settle' ? (
        <Screen back={quit} title="" now={now} footer={<><Btn label="I’m settled" testID="bhn-5-settled" onPress={() => setStep('rest')} /><Link center tint="ink" label="I’ve just had coffee, or moved about" testID="bhn-5-coffee" onPress={() => setStep('hold')} /></>}>
          <Box gap={26} pt={8}><T role="title" heading>Settle in.</T>{SETTLE.map((x) => <T key={x} role="head">{x}</T>)}</Box>
        </Screen>
      ) : null}
      {step === 'hold' ? (
        <Screen back={() => setStep('settle')} title="" now={now} footer={<><Btn label={`Ask me at ${clock(now + HOUR / 2)}`} testID="bhn-5-ask" onPress={() => { store.change('home', `Form will ask once, at ${clock(now + HOUR / 2)}.`, (d) => d); setNotToday(true); setStep('home'); }} /><Btn tone="line" label="Carry on and note it" testID="bhn-5-anyway" onPress={() => { setAside('Coffee or moving about just before'); setNote('Coffee just before'); setStep('rest'); }} /></>}>
          <Box gap={20} pt={8}><T role="title" heading>Then give it half an hour.</T><T>Coffee, tobacco, alcohol and exercise can all change a reading for a while. A later one tells you more.</T><T>If you carry on, the reading is kept with a note and left out of your usual range.</T></Box>
        </Screen>
      ) : null}

      {step === 'rest' ? <Quiet key="rest" seconds={REST} now={now} title="Nothing to do for five minutes." words="No talking, and put the phone down. This page changes when it’s time." quiet onNext={() => setStep('first')} skip="I’ve rested" next="Take the first reading" onQuit={quit} /> : null}
      {step === 'minute' && first ? <Quiet key="minute" seconds={PAUSE} now={now} title={`First one: ${show(first)}.`} words="Leave the cuff on. One minute, then the second." onNext={() => setStep('second')} skip="Enter it now" next="Enter the second" onQuit={quit} care={<CareLine r={[first]} center />} extra={<Link center tint="ink" label="Stop at one" testID="bhn-5-one" onPress={() => setStep('result')} />} /> : null}

      {step === 'first' || step === 'second' ? (
        <Screen back={quit} title="" now={now} footer={<><Btn label="That’s it" testID="bhn-5-save" onPress={() => save()} /><Link center label="Copy it from the cuff’s screen" testID="bhn-5-copy" onPress={() => setPage('copy')} /></>}>
          <Ease on={step}><Box gap={14} pt={4}><T role="title" heading>{step === 'first' ? 'What does the cuff say?' : 'And this time?'}</T>
            <TwoNumbers id="bhn-5" up={up} low={low} from={first ?? (last ? average(last.r) : { up: 120, low: 78 })} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
            {ask ? <Box bg={c.quiet} r={20} p={18} gap={12}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-5-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" testID="bhn-5-sure" onPress={() => save(true)} /> : null}</Box> : null}
          </Box></Ease>
        </Screen>
      ) : null}

      {step === 'result' && result ? (
        <Screen now={now} title="" footer={<><Btn label="Keep it" testID="bhn-5-keep" onPress={keepIt} /><Link center tint="ink" label="Don’t keep this one" testID="bhn-5-drop" onPress={quit} /></>}>
          <Ease><Box gap={18} pt={28}>
            <T tint="soft">This {isMorning(now) ? 'morning' : 'evening'}</T><T role="num" heading>{say(result)}</T>
            <T role="head">{beside(result, u)}</T>
            <CareLine r={second ? [first!, second] : [first!]} />
            <T>{second ? `The average of ${show(first!)} and ${show(second)}.` : 'One reading.'}{u ? ` Most of yours fall between ${u.up[0]} and ${u.up[1]} over ${u.low[0]} and ${u.low[1]}.` : ''}</T>
            <Box row wrap gap={8}>{(['left', 'right'] as const).map((a) => <Chip key={a} role="radio" label={a === 'left' ? 'Left arm' : 'Right arm'} on={arm === a} onPress={() => setArm(a)} />)}</Box>
            <Field label="A note about this sitting" hint="A note, if you like" value={note} onChange={setNote} testID="bhn-5-note" />
          </Box></Ease>
        </Screen>
      ) : null}

      {step === 'kept' ? (
        <Screen back={() => { store.settle(); setStep('home'); }} title="What I’ve kept" now={now}>
          <Box gap={20} pt={8}>
            {db.kept.includes('bp') ? <Box gap={10}>
              <T role="title" heading>{u ? `Usually ${usualShort(u)}` : 'Blood pressure'}</T>
              <T>{u ? `That’s your last ${count(u.from, 'sitting')}, with one odd one left out at each end.` : 'After five sittings, your usual range shows here.'}</T>
              <History sits={db.sits} />
              <Btn tone="soft" label="A page for my doctor" testID="bhn-5-page" onPress={() => setPage('print')} />
              <Manage store={store} kind="bp" where="kept" />
            </Box> : null}
            <Undo store={store} at="kept" />
            <Box gap={6} pt={8}><T role="head" heading>Also at a sitting</T><T tint="soft">Off unless you turn it on.</T>
              {OTHERS.filter((n) => n !== 'lab').map((n) => { const on = db.kept.includes(n); return (
                <Box key={n}><Box row middle between><Tap onPress={() => setOpen(open === n ? null : n)} label={`${KINDS[n].name}, details`} on={open === n} style={{ flex: 1, justifyContent: 'center' }}><T role="strong">{KINDS[n].name}</T></Tap><Switch label={KINDS[n].name} on={on} testID={`bhn-5-keep-${n}`} onPress={() => store.change('kept', on ? `${KINDS[n].name} is off. Its entries stay.` : `${KINDS[n].name} is on.`, (d) => ({ ...d, kept: on ? d.kept.filter((x) => x !== n) : [...d.kept, n] }))} /></Box>
                  {open === n ? <Ease><Box gap={4} pb={8}><T role="small">{on ? otherLine(db, n as OtherKind) ?? 'Nothing yet.' : KINDS[n].about + '.'}</T>{on ? <Manage store={store} kind={n} where="kept" /> : null}</Box></Ease> : null}</Box>); })}
            </Box>
            <Box gap={10}><T role="head" heading>When should Form ask?</T><Box row wrap gap={8}>{['When I start it', 'Twice a week', 'Every morning for a week'].map((n) => <Chip key={n} role="radio" label={n} on={often === n} onPress={() => setOften(n)} />)}</Box><T role="small" tint="soft">Ignore it and it goes away by noon. Ignore it for two weeks and it stops asking.</T></Box>
          </Box>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} /> : null}
      {page === 'copy' ? <CopyCuff r={first ? { up: 126, low: 81 } : { up: 130, low: 83 }} now={now} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={took} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} now={now} onWrong={() => { setPage('none'); if (step === 'home') setStep('first'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => { const all = first ? [first, ...r] : r; store.change('home', all.length > 1 ? 'Kept, both readings.' : 'Kept.', (d) => addSit(d, { at: now, arm, how: 'hand', r: all })); setFirst(all[0]); setSecond(all[1] ?? null); setPage('none'); setStep('home'); }} /> : null}
    </>
  );
}

/** A calm page that fills very slowly while you rest. With reduced motion only the time changes. */
function Quiet({ seconds, title, words, onNext, next, skip, onQuit, extra, care, now, quiet }: { care?: React.ReactNode; quiet?: boolean; seconds: number; title: string; words: string; onNext: () => void; next: string; skip: string; onQuit: () => void; extra?: React.ReactNode; now: number }) {
  const c = useSkin(), calm = useReduceMotion(), [left, setLeft] = useState(seconds), [held, setHeld] = useState(false), [tone, setTone] = useState(false);
  useEffect(() => { if (held || left <= 0) return undefined; const id = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(id); }, [left, held]);
  const over = left <= 0;
  return (
    <Over>
      <View style={[look.fill, { top: 0, backgroundColor: c.quiet }]}><View style={[look.fill, { height: calm ? 0 : `${(1 - left / seconds) * 100}%`, backgroundColor: c.band }]} /></View>
      <Screen bg="transparent" back={onQuit} title="" now={now} testID="bhn-quiet" footer={<>{over ? <Btn label={next} testID="bhn-5-next" onPress={onNext} /> : <Pair><Btn tone="line" label={held ? 'Go on' : 'Pause'} onPress={() => setHeld(!held)} style={{ flex: 1 }} /><Btn label={skip} testID="bhn-5-skip" onPress={onNext} style={look.skip} /></Pair>}{extra}</>}>
        <Box flex centered gap={18}>
          <T role="num" tabular center style={look.restClock}>{over ? 'Now' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</T>
          <T role="head" center heading>{over ? 'When you’re ready.' : title}</T><T center>{words}</T>{care}
          {quiet && !over ? <Link center tint="ink" label={tone ? 'Soft tone at the end: on' : 'Soft tone at the end: off'} testID="bhn-5-tone" onPress={() => setTone(!tone)} /> : null}
        </Box>
      </Screen>
    </Over>
  );
}
function History({ sits }: { sits: ReturnType<typeof livedInDb>['sits'] }) {
  const s = sits.slice().sort((a, b) => b.at - a.at), g = gaps(sits).at(-1), recent = g ? s.filter((x) => x.at >= g.to) : s, older = g ? s.filter((x) => x.at <= g.from) : [], [more, setMore] = useState(false), u = usual(older, 60);
  const row = (x: (typeof s)[number]) => <T key={x.id}><T role="numS" tabular>{show(average(x.r))}</T>  {dayName(x.at)} {isMorning(x.at) ? 'morning' : 'evening'}, {monthDay(x.at)}{x.aside ? ', left out' : ''}</T>;
  return (
    <Box gap={8}>{recent.slice(0, 4).map(row)}
      {more ? <Ease><Box gap={8}>{recent.slice(4).map(row)}{older.length ? <T tint="soft">Then a break. Before it, from {monthDay(older.at(-1)!.at)} to {monthDay(older[0].at)}: {u ? usualWords(u) : count(older.length, 'sitting')}.</T> : null}</Box></Ease> : null}
      <T role="small" tint="soft">{(() => { const typed = recent.filter((x) => x.how === 'hand').length, rest = recent.length - typed; return [rest ? `${rest} copied from the cuff` : '', typed ? `${typed} typed by hand` : ''].filter(Boolean).join(', '); })()}. Latest: {recent[0] ? monthDay(recent[0].at) : 'none'}.</T>
      <Link label={more ? 'Fewer' : 'Earlier ones'} open={more} testID="bhn-5-more" onPress={() => setMore(!more)} /></Box>
  );
}
