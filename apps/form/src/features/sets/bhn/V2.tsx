// 2. Standard: the week before a visit. It begins with a date the doctor's office gave, works back seven days, asks for
// two sittings a day, and packs itself up afterwards. Between visits there is nothing to look at.
// Pattern: a trip itinerary. It counts down, shows only the next thing, and ends.
import { useEffect, useState } from 'react';
import { DAY, KINDS, NOW, VISIT, addSit, at, average, averageOf, check, clock, clockLong, count, day3, dateNumber, dayName, emptyDb, livedInDb, longDate, monthDay, say, show, shortDate, startOfDay, usual, word, type Arm, type Db, type Kind, type Reading, type Sit } from './data';
import { CopyCuff, Handout, Later, RestOfApp, TwoNumbers, VeryHigh, type VersionProps } from './shared';
import { k, look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Field, Glyph, Link, Pair, Screen, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

type Step = 'plan' | 'when' | 'what' | 'week' | 'enter' | 'visit' | 'after' | 'over';
type Half = 'am' | 'pm';
const DATES = [at(1, 5, 9, 0, 2027), VISIT, at(1, 12, 14, 0, 2027), at(1, 14, 10, 30, 2027), at(1, 20, 11, 0, 2027)];
/** What the week looks like once it is under way: one evening was missed, and that is fine. */
const TAKEN: [number, Half, number, number, number, number][] = [[0, 'am', 131, 84, 127, 82], [0, 'pm', 134, 85, 130, 83], [1, 'am', 128, 82, 126, 80], [2, 'am', 133, 85, 129, 83], [2, 'pm', 130, 83, 128, 81], [3, 'am', 126, 81, 124, 79], [3, 'pm', 132, 84, 128, 82]];
const LAST: [number, Half, number, number, number, number][] = [[5, 'am', 129, 83, 127, 81], [5, 'pm', 131, 84, 129, 82], [6, 'am', 127, 81, 125, 80], [6, 'pm', 130, 83, 126, 81]];

export function V2({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), under = state === 'week' || state === 'visit' || state === 'after' || state === 'high';
  const [visit, setVisit] = useState(VISIT), begin = startOfDay(visit) - 7 * DAY;
  const slot = (day: number, half: Half) => begin + day * DAY + (half === 'am' ? 7.5 : 19.5) * 3_600_000;
  const sits = (rows: typeof TAKEN): Sit[] => rows.map(([d, h, a, b, x, y]) => ({ id: `w${d}${h}`, at: slot(d, h), arm: 'left', how: 'camera', r: [{ up: a, low: b }, { up: x, low: y }] }));
  const seed = (): Db => (under ? { ...livedInDb(['bp']), sits: sits(state === 'week' || state === 'high' ? TAKEN : [...TAKEN, ...LAST]) } : emptyDb());
  const store = useStore(seed), { db } = store;
  const [step, setStep] = useState<Step>(state === 'week' || state === 'high' ? 'week' : state === 'visit' ? 'visit' : state === 'after' ? 'after' : 'plan'), [tab, setTab] = useState<TabId>('plan');
  const [now, setNow] = useState(state === 'week' || state === 'high' ? slot(4, 'pm') : state === 'visit' ? slot(7, 'am') : state === 'after' ? visit + DAY / 4 : NOW), [later, setLater] = useState<'none' | 'first' | 'mid' | 'day'>('none');
  const [wanted, setWanted] = useState<Kind[]>([]), [pick, setPick] = useState<number | null>(null), [moving, setMoving] = useState(false), [target, setTarget] = useState<{ day: number; half: Half }>({ day: 4, half: 'pm' });
  const [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [arm, setArm] = useState<Arm>('left'), [first, setFirst] = useState<Reading | null>(null), [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null);
  const [page, setPage] = useState<'none' | 'print' | 'copy' | 'high'>(state === 'high' ? 'high' : 'none'), [said, setSaid] = useState(''), [skipped, setSkipped] = useState<string[]>(under ? ['1pm'] : []), [moved, setMoved] = useState<{ visit: number; skipped: string[] } | null>(null);
  useEffect(onScreen, [onScreen, step, tab, later, page]);

  const inWeek = db.sits.filter((s) => s.at >= begin && s.at < startOfDay(visit)), avg = averageOf(inWeek), today = Math.floor((now - begin) / DAY), left = Math.round((startOfDay(visit) - startOfDay(now)) / DAY);
  const get = (day: number, half: Half) => inWeek.find((s) => Math.abs(s.at - slot(day, half)) < DAY / 5);
  const chosen = pick ?? Math.min(6, Math.max(0, today));
  const finish = (r: Reading[]) => {
    store.change('week', r.length > 1 ? `${say(average(r))} saved, the average of two.` : `${say(r[0])} saved.`, (d) => addSit(d, { at: slot(target.day, target.half), arm, how: 'hand', r }));
    setFirst(null); setUp(0); setLow(0); setAsk(null); setPage('none'); setPick(target.day); setStep('week');
  };
  const save = (sure = false) => {
    const x = check(up, low, usual(db.sits));
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd' || (x.kind === 'far' && !sure)) return setAsk({ words: x.ask, sure: x.kind === 'far' });
    if (first) finish([first, { up, low }]); else { setFirst({ up, low }); setUp(0); setLow(0); setAsk(null); }
  };
  const enter = (day: number, half: Half) => { store.settle(); setTarget({ day, half }); setFirst(null); setUp(0); setLow(0); setAsk(null); setStep('enter'); };
  const jump = () => {
    if (left > 7 || today < 0) setLater('first');
    else if (today < 4) setLater('mid');
    else setLater('day');
  };
  const wake = (open: boolean) => {
    if (later === 'first') setNow(slot(0, 'am')); else if (later === 'mid') { setNow(slot(4, 'pm')); store.quietly((d) => ({ ...d, sits: [...d.sits.filter((s) => !TAKEN.some(([x, h]) => Math.abs(s.at - slot(x, h)) < DAY / 5)), ...sits(TAKEN)] })); setSkipped(['1pm', '4am']); }
    else { setNow(slot(7, 'am')); store.quietly((d) => ({ ...d, sits: [...d.sits, ...sits(LAST).filter((s) => !d.sits.some((y) => Math.abs(y.at - s.at) < DAY / 5))] })); }
    const was = later; setLater('none'); setPick(null); store.settle();
    if (was === 'day') setStep('visit'); else if (open) enter(was === 'first' ? 0 : 4, was === 'first' ? 'am' : 'pm'); else { setSkipped((x) => [...x, was === 'first' ? '0am' : '4pm']); setStep('week'); }
  };

  if (tab !== 'plan') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('plan')} goLabel={step === 'plan' ? 'A visit coming up? It’s in Plan' : `Your visit on ${monthDay(visit)}`} />;
  if (later !== 'none') return <Later now={later === 'first' ? slot(0, 'am') : later === 'mid' ? slot(4, 'pm') : slot(7, 'am')}
    title={later === 'first' ? 'Day one of seven' : later === 'mid' ? 'This evening’s reading' : `Your visit is today at ${clock(visit)}`}
    words={later === 'first' ? 'Two blood pressure readings, a minute apart.' : later === 'mid' ? 'Two readings, whenever you sit down.' : 'Your page is ready to print or show.'}
    actions={later === 'day' ? [{ label: 'Open the page', onPress: () => wake(true) }] : [{ label: 'Enter it', onPress: () => wake(true) }, { label: 'Not today', onPress: () => wake(false) }]} />;

  return (
    <>
      {step === 'plan' || step === 'over' ? (
        <Screen tab="plan" onTab={setTab} now={now}>
          <Box row middle between wrap gap={6} pt={8} minH={44}><T role="strong">Plan</T><T role="small" tint="soft">{step === 'over' ? 'Jan 4–10' : 'Dec 28–Jan 3'}</T></Box>
          <Box gap={18} pt={18}>
            <T role="title" heading>Your week, your pace.</T>
            {[['Tuesday', 'Upper body and balance', '35 minutes'], ['Thursday', 'Full-body strength', '35 minutes'], ['Saturday', 'Easy mobility', '20 minutes']].map(([d, n, w], i) => <Box key={d} row middle gap={14}><T role="numS" style={roomy ? null : look.planDay}>{d.slice(0, 3)}</T><Box flex><T role="strong">{n}</T><T role="small" tint="soft">{step === 'over' ? (i ? w : 'Done') : `${w}${i ? '' : ', today'}`}</T></Box></Box>)}
            {step === 'over' ? <><T>{db.sits.length ? 'Your readings are kept with their page. Nothing to do until the next visit.' : 'Your visit week and its readings are deleted.'}</T><Undo store={store} at="over" />{db.sits.length ? <Link label="Open the page again" icon="clipboard-list" onPress={() => setPage('print')} /> : null}</> : null}
            <Box bg={c.quiet} r={c.radius} p={20} gap={12} mt={4}>
              <T role="head" heading>{step === 'over' ? 'Another visit?' : 'A doctor’s visit coming up?'}</T>
              <T>Were you asked for readings from home? Give the date and Form lays out the week before it.</T>
              <Btn label="Add the date" testID="bhn-2-start" onPress={() => { store.settle(); setStep('when'); }} />
            </Box>
          </Box>
        </Screen>
      ) : null}

      {step === 'when' ? (
        <Screen back={() => setStep('plan')} title="Your visit" now={now}>
          <Box gap={18} pt={8}>
            <T role="title" heading>When is it?</T>
            {DATES.map((d) => <Tap key={d} testID={`bhn-2-date-${dateNumber(d)}`} label={longDate(d)} onPress={() => { setVisit(d); setStep('what'); }} style={look.dateRow}><T role="numM" style={roomy ? null : look.dateNumber} tabular>{dateNumber(d)}</T><Box flex><T role="strong">{dayName(d)}</T><T role="small" tint="soft">{monthDay(d).split(' ')[0]}, {clockLong(d)}, in {count(Math.round((startOfDay(d) - startOfDay(NOW)) / DAY), 'day')}</T></Box><Glyph name="chevron-right" size={18} tint="soft" /></Tap>)}
            <T role="small" tint="soft">Only the date is used, to count back seven days. It stays on this phone.</T>
          </Box>
        </Screen>
      ) : null}

      {step === 'what' ? (
        <Screen back={() => setStep('when')} title={shortDate(visit)} now={now} footer={<Btn label={wanted.length ? 'Lay out the week' : 'Choose at least one'} disabled={!wanted.length} testID="bhn-2-lay" onPress={() => { store.quietly((d) => ({ ...d, kept: wanted, visit })); setStep('week'); }} />}>
          <Box gap={18} pt={8}>
            <T role="title" heading>What did they ask you to bring?</T>
            <T>Nothing is chosen for you.</T>
            <Box row wrap gap={10}>{(['bp', 'rhr', 'weight', 'lab', 'balance'] as Kind[]).map((x) => <Chip key={x} role="checkbox" label={KINDS[x].short} on={wanted.includes(x)} testID={`bhn-pick-${x}`} onPress={() => setWanted(wanted.includes(x) ? wanted.filter((y) => y !== x) : [...wanted, x])} />)}</Box>
            {wanted.includes('bp') ? <Ease><T>You’ll need your own upper-arm cuff. Two readings, a minute apart, morning and evening, as often as you manage.</T></Ease> : null}
            {wanted.length && !wanted.includes('bp') ? <Ease><T>Those go on the page as they are. They don’t need a week.</T></Ease> : null}
          </Box>
        </Screen>
      ) : null}

      {step === 'week' ? (
        <Screen tab="plan" onTab={setTab} now={now} scrollKey={String(chosen)}>
          <Box gap={18} pt={12}>
            <Box gap={4}><T role="title" heading>{left > 7 ? `Starts ${dayName(begin)}` : `${word(left)} ${left === 1 ? 'day' : 'days'} to go`}</T><Box row middle wrap={roomy} between gap={6}><Tap testID="bhn-2-day-7" label={`The visit, ${longDate(visit)}. Open`} onPress={() => setStep('visit')} style={look.visitRow}><Glyph name="flag" size={18} tint="accent" /><T role="strong" tint="accent" style={{ flexShrink: 1 }}>Visit {shortDate(visit)}, {clock(visit)}</T><Glyph name="chevron-right" size={18} tint="accent" /></Tap><Link label="Move" tint="ink" open={moving} testID="bhn-2-move" onPress={() => setMoving(!moving)} /></Box>
              {moving ? <Ease><Box row wrap gap={8}>{DATES.filter((d) => d !== visit && d > now).slice(0, 3).map((d) => <Chip key={d} label={shortDate(d)} testID={`bhn-2-move-${dateNumber(d)}`} onPress={() => { const old = visit; setMoved({ visit, skipped }); setSkipped([]); setVisit(d); setMoving(false); setPick(null); store.change('move', `Moved from ${monthDay(old)} to ${monthDay(d)}. Your readings stay.`, (x) => ({ ...x, visit: d })); }} />)}</Box></Ease> : null}
              <Undo store={store} at="move" onUndo={() => { if (moved) { setVisit(moved.visit); setSkipped(moved.skipped); } setPick(null); }} /></Box>
            <Box row>{Array.from({ length: 7 }, (_, i) => { const t = begin + i * DAY, on = i === chosen; return (
              <Tap key={i} role="tab" on={on} testID={`bhn-2-day-${i}`} label={longDate(t)} onPress={() => setPick(i)} style={[look.stripDay, { borderColor: on ? c.ink : k.clear }]}>
                <T role="small" tint="soft">{roomy ? day3(t).charAt(0) : day3(t)}</T><T role="numS" tabular style={roomy ? look.stripRoomy : null}>{dateNumber(t)}</T>
                <Box row gap={5} h={14} middle>{(['am', 'pm'] as Half[]).map((h) => { const done = get(i, h), gone = skipped.includes(`${i}${h}`) && !done; return <Box key={h} w={gone ? 10 : 12} h={gone ? 2 : 12} r={6} bg={done ? c.accent : gone ? c.edge : undefined} line={done || gone ? undefined : c.edge} />; })}</Box>
              </Tap>); })}</Box>
            <Ease on={chosen}><Box gap={14}>
              <T role="head" heading>{today === chosen ? 'Today' : dayName(begin + chosen * DAY)}</T>
              {(['am', 'pm'] as Half[]).map((h) => { const s = get(chosen, h), gone = skipped.includes(`${chosen}${h}`) && !s, future = chosen > today || (chosen === today && h === 'pm' && now < slot(chosen, 'pm') - DAY / 6); return (
                <Box key={h} row middle between gap={12} minH={58}>
                  <Box flex><T role="strong">{h === 'am' ? 'Morning' : 'Evening'}</T><T role="small" tint="soft">{s ? `${s.r.length > 1 ? 'Average of two' : 'One reading'}, ${s.arm} arm` : gone ? 'Left empty, and that’s fine' : future ? 'Later' : 'Two readings, a minute apart'}</T></Box>
                  {s ? <T role="numM" tabular>{show(average(s.r))}</T> : future ? null : <Btn small tone={gone ? 'line' : 'main'} label={gone ? 'Add late' : 'Enter'} testID={`bhn-2-enter-${h}`} onPress={() => enter(chosen, h)} />}
                </Box>); })}
              <Undo store={store} at="week" />
            </Box></Ease>
            <Box gap={8} bg={c.quiet} r={c.radius} p={20}>
              <T role="strong">{avg ? `So far: ${say(avg)}` : 'The week adds up here'}</T>
              <T role="small">{avg ? `The average of ${count(inWeek.length, 'sitting')}. Missed ones stay empty, with nothing to catch up on.` : 'Missed ones stay empty. There’s nothing to catch up on.'}</T>
            </Box>
            <Btn label={left > 7 ? 'That’s all for now' : 'Done for now'} tone="line" testID="bhn-2-done" onPress={jump} />
            <Box>
              <Link label="Cancel this week" icon="x" tint="ink" testID="bhn-2-cancel" onPress={() => { store.change('over', 'The week is cancelled.', (d) => ({ ...d, kept: [], visit: null })); setStep('over'); }} /></Box>
          </Box>
        </Screen>
      ) : null}

      {step === 'enter' ? (
        <Screen back={() => setStep('week')} title={`${dayName(slot(target.day, target.half))} ${target.half === 'am' ? 'morning' : 'evening'}`} now={now}
          footer={<><Btn label={first ? 'Save both' : 'Next: the second reading'} testID="bhn-2-save" onPress={() => save()} />{first ? <Link center label="One is enough" testID="bhn-2-one" onPress={() => finish([first])} /> : <Link center label="Copy from the cuff’s screen" testID="bhn-2-copy" onPress={() => setPage('copy')} />}</>}>
          <Ease on={first ? 2 : 1}><Box gap={14} pt={8}>
            <T role="head" heading>{first ? 'The second reading' : 'The first reading'}</T>
            <T tint="soft">{first ? `First: ${show(first)}. Leave the cuff on for a minute, then measure again.` : 'Sit quietly for five minutes before you start.'}</T>
            {first ? <CareLine r={[first]} /> : null}
            <TwoNumbers id="bhn-2" up={up} low={low} from={first ?? { up: 128, low: 82 }} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
            {ask ? <Box bg={c.quiet} r={20} p={16} gap={10}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-2-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" testID="bhn-2-sure" onPress={() => save(true)} /> : null}</Box> : null}
            <Box row wrap gap={8}>{(['left', 'right'] as const).map((a) => <Chip key={a} role="radio" label={a === 'left' ? 'Left arm' : 'Right arm'} on={arm === a} onPress={() => setArm(a)} />)}</Box>
          </Box></Ease>
        </Screen>
      ) : null}

      {step === 'visit' ? (
        <Screen back={() => setStep('week')} title="The visit" now={now} footer={<><Btn label="Open the page" testID="bhn-2-page" onPress={() => setPage('print')} />{left <= 0 ? <Btn label="The visit is over" tone="line" testID="bhn-2-been" onPress={() => { setNow(visit + DAY / 4); setStep('after'); }} /> : null}</>}>
          <Box gap={18} pt={8}>
            <T role="title" heading>{left <= 0 ? 'Today' : dayName(visit)} at {clock(visit)}</T>
            {avg ? <Box gap={2}><T role="num" tabular>{show(avg)}</T><T>Your average at home, from {count(inWeek.length, 'sitting')} over {count(new Set(inWeek.map((s) => startOfDay(s.at))).size, 'day')}.</T></Box> : <T>Nothing entered yet. The page fills as the week goes on.</T>}
            <Questions store={store} />
          </Box>
        </Screen>
      ) : null}

      {step === 'after' ? (
        <Screen title="After the visit" now={now} footer={<><Btn label="Keep the page, end the week" testID="bhn-2-end" onPress={() => { store.change('over', 'Packed away.', (d) => ({ ...d, said })); setStep('over'); }} /><Link center tint="ink" label="Delete the week for good" icon="trash-2" testID="bhn-2-delete" onPress={() => { store.change('over', `${count(inWeek.length, 'sitting')} deleted.`, (d) => ({ ...d, sits: [], kept: [] })); setStep('over'); }} /></>}>
          <Box gap={18} pt={8}>
            <T role="title" heading>What was said?</T>
            <T>In your own words, while it’s fresh. Only you see this.</T>
            <Field label="What was said" hint="For example: same again before the spring visit" value={said} onChange={setSaid} lines={5} testID="bhn-2-said" />
            <T role="small" tint="soft">Reminders stop here. The week doesn’t start again unless you add another date.</T>
          </Box>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} since={begin} /> : null}
      {page === 'copy' ? <CopyCuff r={{ up: 131, low: 84 }} now={now} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { setFirst(r); setPage('none'); }} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} now={now} onWrong={() => { setPage('none'); setStep('enter'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}

function Questions({ store }: { store: ReturnType<typeof useStore> }) {
  const [q, setQ] = useState('');
  const add = () => { const t = q.trim(); if (t) { store.change('questions', 'Question added.', (d) => ({ ...d, questions: [...d.questions, t] })); setQ(''); } };
  return (
    <Box gap={10}>
      <T role="head" heading>Questions to ask</T>
      {store.db.questions.map((t) => <Box key={t} row middle gap={8}><T flex>{t}</T><Link label="Remove" tint="soft" onPress={() => store.change('questions', 'Question removed.', (d) => ({ ...d, questions: d.questions.filter((x) => x !== t) }))} /></Box>)}
      <Undo store={store} at="questions" />
      <Field label="Add a question" hint="Add a question" value={q} onChange={setQ} onSend={add} testID="bhn-2-question" />
      {q.trim() ? <Pair><Btn small tone="soft" label="Add it" onPress={add} /></Pair> : null}
    </Box>
  );
}
