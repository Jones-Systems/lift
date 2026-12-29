// 7. Refined: put away until there are enough. You write a reading down and Form closes it away without a word. After six,
// it opens them together as one usual range. For people a single number would worry. You can always look sooner, and a
// very high reading is never put away.
// Pattern: blind weigh-ins, where the number is recorded and the person is shown the pattern, not the day.
import { useEffect, useState } from 'react';
import { DAY, KINDS, NOW, addSit, average, check, count, dayName, emptyDb, isMorning, livedInDb, longDate, monthDay, say, show, usual, usualWords, word, type Kind, type Reading, type Sit } from './data';
import { CopyCuff, Handout, Later, Manage, RestOfApp, TwoNumbers, VeryHigh, type VersionProps } from './shared';
import { Box, Btn, Chip, Ease, Glyph, Link, Screen, T, Tap, Undo, useSkin, useStore, type TabId } from './ui';

type Step = 'today' | 'start' | 'drawer' | 'enter' | 'opened';
const six = (n: number): Sit[] => livedInDb().sits.slice(-n - 1, -1).map((s) => ({ ...s, how: 'hand' as const }));

export function V7({ state, onScreen }: VersionProps) {
  const c = useSkin(), under = state === 'drawer' || state === 'opened' || state === 'high' || state === 'back';
  const store = useStore(() => (under ? { ...livedInDb(['bp']), sits: six(state === 'opened' ? 6 : 4) } : emptyDb())), { db } = store;
  const [tab, setTab] = useState<TabId>('today'), [step, setStep] = useState<Step>(state === 'drawer' || state === 'high' ? 'drawer' : state === 'opened' ? 'opened' : 'today'), [now, setNow] = useState(NOW), [need, setNeed] = useState(6), [kinds, setKinds] = useState<Kind[]>([]);
  const [peek, setPeek] = useState<string | null>(null), [sure, setSure] = useState<string | null>(null), [page, setPage] = useState<'none' | 'print' | 'copy' | 'high' | 'later'>(state === 'high' ? 'high' : 'none'), [from, setFrom] = useState(0), [shut, setShut] = useState(false);
  const [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [first, setFirst] = useState<Reading | null>(null), [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null);
  useEffect(onScreen, [onScreen, tab, step, page]);

  const sits = db.sits.slice().sort((a, b) => a.at - b.at), now6 = sits.slice(from), left = Math.max(0, need - now6.length), ready = now6.length >= need, u = usual(now6, need);
  const finish = (r: Reading[]) => {
    store.change('drawer', 'Written down and put away.', (d) => addSit(d, { at: now, arm: 'left', how: 'hand', r })); setFirst(null); setUp(0); setLow(0); setAsk(null); setPage('none'); setShut(true); setStep('drawer');
  };
  const save = (yes = false) => {
    const x = check(up, low, usual(db.sits));
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd' || (x.kind === 'far' && !yes)) return setAsk({ words: x.kind === 'far' ? 'That’s some way from the others. Is it what the cuff shows?' : x.ask, sure: x.kind === 'far' });
    if (first) finish([first, { up, low }]); else { setFirst({ up, low }); setUp(0); setLow(0); setAsk(null); }
  };
  const enter = () => { store.settle(); setPeek(null); setFirst(null); setUp(0); setLow(0); setAsk(null); setStep('enter'); };
  /** A week or so later: earlier sittings have filled in, so one more is enough to open them. */
  const comeBack = () => {
    const short = Math.max(0, need - 1 - now6.length), fill = Array.from({ length: short }, (_, i) => ({ ...six(8)[i % 8], id: `later${now}-${i}`, at: now + (i + 1) * 2 * DAY }));
    store.quietly((d) => ({ ...d, sits: [...d.sits, ...fill] })); setNow(now + (short + 1) * 2 * DAY);
  };

  if (page === 'later') return <Later now={now} title="Time for a reading?" words={`${word(now6.length)} put away, ${left === 1 ? 'one' : left} to go. No hurry.`} actions={[{ label: 'Write one down', onPress: () => { setPage('none'); setTab('today'); enter(); } }, { label: 'Not today', onPress: () => { setPage('none'); setTab('today'); setStep('drawer'); setShut(false); } }]} />;
  if (tab !== 'today') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('today')} goLabel="Back to Today" />;

  return (
    <>
      {step === 'today' ? (
        <Screen tab="today" onTab={setTab} now={now}>
          <Box row between middle pt={8} h={44}><T role="strong">form</T><T role="small" tint="soft">{longDate(now)}</T></Box>
          <Box gap={20} pt={26}>
            <T role="title" heading>Upper body and balance</T><T tint="soft">35 minutes, 6 movements</T>
            <Btn label="Start 35-minute workout" onPress={() => setTab('workout')} />
            <Tap testID="bhn-7-open" onPress={() => setStep(db.kept.length ? 'drawer' : 'start')} style={{ backgroundColor: c.quiet, borderRadius: c.radius, padding: 22, gap: 6, marginTop: 10 }}>
              <T role="head">{db.kept.length ? `${word(now6.length)} put away` : 'Watching a number, without watching it'}</T>
              <T>{db.kept.length ? (ready ? 'Ready to open.' : `Opens after ${count(left, 'more reading')}.`) : 'Write down your blood pressure. Form keeps it out of sight and shows you the range once there are enough.'}</T>
            </Tap>
            <Undo store={store} at="drawer" />
          </Box>
        </Screen>
      ) : null}

      {step === 'start' ? (
        <Screen back={() => setStep('today')} title="" now={now} footer={<Btn label={kinds.length ? 'Start' : 'Choose what to write down'} disabled={!kinds.length} testID="bhn-7-start" onPress={() => { store.quietly((d) => ({ ...d, kept: kinds })); setStep('drawer'); }} />}>
          <Box gap={22} pt={4}>
            <T role="title" heading>One reading on its own says little.</T>
            <T>So Form puts each one away. When there are enough, they open together as your usual range.</T>
            <Box gap={10}><T role="strong">What would you like to write down?</T><Box row wrap gap={8}>{(['bp', 'weight', 'rhr'] as Kind[]).map((n) => <Chip key={n} role="checkbox" label={KINDS[n].name} on={kinds.includes(n)} testID={`bhn-pick-${n}`} onPress={() => setKinds(kinds.includes(n) ? kinds.filter((y) => y !== n) : [...kinds, n])} />)}</Box></Box>
            <Box gap={10}><T role="strong">Open them after</T><Box row wrap gap={8}>{[6, 10, 14].map((n) => <Chip key={n} role="radio" label={`${n} readings`} on={need === n} onPress={() => setNeed(n)} />)}</Box></Box>
            <Box row gap={12}><Glyph name="info" tint="accent" /><T flex>A very high blood pressure reading is never put away. Form tells you at once, and what to do.</T></Box>
          </Box>
        </Screen>
      ) : null}

      {step === 'drawer' ? (
        <Screen tab="today" onTab={(t) => { if (t === 'today') setStep('today'); else setTab(t); }} now={now} scrollKey={shut ? 'shut' : 'open'}>
          <Box row middle h={48} pt={4}><Link label="Today" icon="chevron-left" tint="ink" onPress={() => { setStep('today'); setShut(false); }} /></Box>
          <Box gap={22} pt={8}>
            <Ease on={now6.length}><T role="title" heading>{ready ? `${word(now6.length)} put away. Ready to open.` : now6.length ? `${word(now6.length)} put away, ${left === 1 ? 'one' : word(left).toLowerCase()} to go.` : 'Nothing put away yet.'}</T></Ease>
            <Box row wrap gap={10}>{Array.from({ length: Math.max(need, now6.length) }, (_, i) => { const s = now6[i], shown = peek === s?.id; return (
              <Tap key={i} testID={`bhn-7-slot-${i}`} label={s ? `${dayName(s.at)}, put away. Look` : 'Still to come'} on={shown} onPress={s ? () => { if (shown) setPeek(null); else setSure(sure === s.id ? null : s.id); } : undefined}
                style={{ width: '30.5%', minHeight: 84, borderRadius: 18, padding: 12, justifyContent: 'space-between', backgroundColor: s ? (shown ? c.panel : c.band) : 'transparent', borderWidth: 1.5, borderColor: s ? (sure === s.id || shown ? c.accent : c.band) : c.line }}>
                <T role="small" tint={s ? 'ink' : 'soft'}>{s ? `${dayName(s.at).slice(0, 3)}, ${monthDay(s.at).split(' ')[1]}` : ' '}</T>{shown ? <T role="numS" tabular>{show(average(s!.r))}</T> : s ? <Glyph name="lock" size={18} tint="accent" /> : null}
              </Tap>); })}</Box>
            {sure && !peek ? <Ease on={sure}><Box gap={10}><T>Look at this one now? It’s one of {need}, and it may read higher or lower than your range.</T><Box row wrap gap={18}><Link label="Yes, show it" icon="eye" testID="bhn-7-look" onPress={() => { setPeek(sure); setSure(null); }} /><Link label="Leave it" tint="ink" onPress={() => setSure(null)} /></Box></Box></Ease> : null}
            {peek ? <Ease on={peek}><T>{(() => { const s = sits.find((y) => y.id === peek)!; return `${dayName(s.at)} ${isMorning(s.at) ? 'morning' : 'evening'}, ${s.arm} arm. ${s.r.length > 1 ? 'Average of two' : 'One reading'}, typed by hand.`; })()}</T><Link label="Put it away again" icon="eye-off" testID="bhn-7-again" onPress={() => setPeek(null)} /></Ease> : null}
            <Undo store={store} at="drawer" />
            {ready ? <Btn label="Open them" testID="bhn-7-reveal" onPress={() => { store.settle(); setStep('opened'); }} /> : <Btn label="Write one down" testID="bhn-7-enter" onPress={enter} />}
            {shut && !ready ? <Btn tone="line" label="Close Form" testID="bhn-7-close" onPress={() => { store.settle(); setShut(false); comeBack(); setPage('later'); }} /> : null}
            <Box>{!ready && now6.length > 1 ? <Link label="Open them early" tint="ink" testID="bhn-7-early" onPress={() => setStep('opened')} /> : null}
              <Manage store={store} kind={db.kept[0] ?? 'bp'} where="drawer" onGone={() => setStep('today')} /></Box>
          </Box>
        </Screen>
      ) : null}

      {step === 'enter' ? (
        <Screen back={() => setStep('drawer')} title="" now={now} footer={<><Btn label={first ? 'Put it away' : 'Next: the second reading'} testID="bhn-7-save" onPress={() => save()} />{first ? <Link center tint="ink" label="One is enough" testID="bhn-7-one" onPress={() => finish([first])} /> : <Link center label="Copy from the cuff’s screen" testID="bhn-7-copy" onPress={() => setPage('copy')} />}</>}>
          <Ease on={first ? 2 : 1}><Box gap={14} pt={4}><T role="title" heading>{first ? 'And the second?' : 'What does the cuff show?'}</T><T tint="soft">{first ? 'Leave the cuff on for a minute first.' : 'Copy it down and let it go.'}</T>
            <TwoNumbers id="bhn-7" up={up} low={low} from={first ?? { up: 128, low: 82 }} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
            {ask ? <Box bg={c.quiet} r={20} p={18} gap={12}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-7-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" onPress={() => save(true)} /> : null}</Box> : null}
          </Box></Ease>
        </Screen>
      ) : null}

      {step === 'opened' ? (
        <Screen back={() => setStep('drawer')} title="" now={now} footer={<Btn label={`Put the next ${need} away`} testID="bhn-7-next" onPress={() => { setFrom(sits.length); setShut(false); store.settle(); setStep('drawer'); }} />}>
          <Ease><Box gap={18} pt={12}>
            <T tint="soft">{monthDay(now6[0]?.at ?? now)} to {monthDay(now6.at(-1)?.at ?? now)}, {count(now6.length, 'sitting')}</T>
            <T role="title" heading style={{ fontSize: 46, lineHeight: 52 }}>{u ? `Usually ${usualWords(u)}` : 'A few more, and your usual range shows.'}</T>
            <T>They moved up and down from one sitting to the next, as readings do. This is where most of them were.</T>
            <Box gap={8}>{now6.slice().reverse().slice(0, 6).map((s) => <T key={s.id}><T role="numS" tabular>{show(average(s.r))}</T>  {dayName(s.at)} {isMorning(s.at) ? 'morning' : 'evening'}</T>)}</Box>
            {from ? <T tint="soft">The set before: {(() => { const b = usual(sits.slice(Math.max(0, from - need), from), need); return b ? usualWords(b) : 'too few to say'; })()}.</T> : null}
            <Box><Link label="A page for my doctor" icon="clipboard-list" testID="bhn-7-page" onPress={() => setPage('print')} /><Link label="Stop putting them away" icon="eye" tint="ink" testID="bhn-7-stop" onPress={() => { setNeed(1); store.change('opened', 'New readings will stay in view.', (d) => d); }} /><Undo store={store} at="opened" onUndo={() => setNeed(6)} /></Box>
          </Box></Ease>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} /> : null}
      {page === 'copy' ? <CopyCuff r={first ? { up: 126, low: 81 } : { up: 130, low: 83 }} now={now} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { if (first) finish([first, r]); else { setFirst(r); setPage('none'); } }} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} now={now} onWrong={() => { setPage('none'); setStep('enter'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}
