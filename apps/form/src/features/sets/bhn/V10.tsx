// 10. Clinical: check-up day. Every eight weeks, one short session in the plan does all your numbers in one go, in an
// order that keeps them fair: resting ones first, effort last. Between check-ups there is nothing to do or to ignore.
// The ones you can practice, balance and grip, can go straight into training.
// Pattern: a car's service book, one dated visit after another, each read beside the last.
import { useEffect, useRef, useState } from 'react';
import { DAY, KINDS, NOW, addPoint, addSit, at, average, capital, check, count, day3, emptyDb, livedInDb, longDate, monthDay, needsLine, say, show, shortDate, startOfDay, dateNumber, usual, usualWords, type Arm, type Kind, type OtherKind, type Reading } from './data';
import { CopyCuff, Handout, Manage, RestOfApp, TwoNumbers, VeryHigh, type VersionProps } from './shared';
import { look } from './tokens';
import { Box, Btn, CareLine, Ease, Link, Screen, Sideways, Stepper, Switch, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

type Step = 'plan' | 'build' | 'run' | 'done' | 'book';
/** Resting numbers before anything that takes effort, whatever order they were chosen in. */
const ORDER: Kind[] = ['bp', 'rhr', 'weight', 'waist', 'grip', 'balance'];
const MINUTES: Record<Kind, number> = { bp: 7, rhr: 0, weight: 1, waist: 1, lab: 0, grip: 2, balance: 3 };
const NEXT = at(1, 2, 9, 0, 2027);
const DAYS = [at(1, 1, 9, 0, 2027), NEXT, at(1, 3, 9, 0, 2027), at(1, 5, 9, 0, 2027), at(1, 9, 9, 0, 2027)];
const SEED = { weight: 81.6, waist: 93, grip: 38, balance: 25, rhr: 63, lab: 112 } as const;

export function V10({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), store = useStore(() => (state === 'new' ? emptyDb() : { ...livedInDb([]), kept: state ? ['bp', 'rhr', 'waist', 'grip', 'balance'] : [] })), { db } = store;
  const [tab, setTab] = useState<TabId>('plan'), [step, setStep] = useState<Step>(state === 'balance' || state === 'run' || state === 'high' ? 'run' : state === 'done' ? 'done' : state === 'book' ? 'book' : 'plan'), [day, setDay] = useState(NEXT), [moving, setMoving] = useState(false), [did, setDid] = useState<number | null>(null), [was, setWas] = useState(NEXT);
  const list = ORDER.filter((n) => db.kept.includes(n)), [i, setI] = useState(state === 'balance' ? 4 : 0), today = did ?? NOW, now = step === 'plan' || step === 'build' ? today : day;
  const [got, setGot] = useState<Partial<Record<Kind, string>>>(state === 'done' ? { bp: '128/82', rhr: '62', waist: '93', grip: '38 left, 41 right', balance: '27 left, 29 right' } : {}), [value, setValue] = useState(0), [side, setSide] = useState<Arm>('left'), [one, setOne] = useState(0), [run, setRun] = useState<number | null>(null), [secs, setSecs] = useState(0);
  const [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [first, setFirst] = useState<Reading | null>(null), [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null), [page, setPage] = useState<'none' | 'print' | 'copy' | 'high'>(state === 'high' ? 'high' : 'none'), [added, setAdded] = useState<string[]>([]), [open, setOpen] = useState<Kind | null>(null), [taken, setTaken] = useState<Reading[]>([]);
  const clockRef = useRef(0);
  useEffect(onScreen, [onScreen, tab, step, i, page]);
  useEffect(() => { if (run === null) return undefined; clockRef.current = Date.now(); const id = setInterval(() => setSecs(Math.floor((Date.now() - clockRef.current) / 1000)), 200); return () => clearInterval(id); }, [run]);

  const kind = list[Math.min(i, list.length - 1)], minutes = db.kept.reduce((n, x) => n + MINUTES[x], 0), before = (n: Kind) => { if (n === 'bp') { const s = db.sits.filter((x) => x.at < at(12, 6)); const last = db.sits.find((x) => x.id === 's10-3'); return last ? `${show(average(last.r))}, Oct 3` : s.length ? '' : ''; } const p = db.points[n as OtherKind].filter((x) => x.at < day - DAY); const last = p.at(-1); if (!last) return ''; const pair = last.side ? p.filter((x) => x.at === last.at) : [last]; return `${pair.map((x) => `${x.value}${x.side ? ` ${x.side}` : ''}`).join(', ')}, ${monthDay(last.at)}`; };
  const go = () => { setValue(0); setSide('left'); setOne(0); setRun(null); setSecs(0); setUp(0); setLow(0); setFirst(null); setAsk(null); setPage('none'); if (i + 1 < list.length) setI(i + 1); else setStep('done'); };
  const take = (n: Kind, words: string) => { setGot((g) => ({ ...g, [n]: words })); go(); };
  const finish = (r: Reading[]) => { setTaken(r); store.quietly((d) => addSit(d, { at: day, arm: 'left', how: 'hand', r })); take('bp', show(average(r))); };
  const save = (sure = false) => {
    const x = check(up, low, usual(db.sits));
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd' || (x.kind === 'far' && !sure)) return setAsk({ words: x.ask, sure: x.kind === 'far' });
    if (first) finish([first, { up, low }]); else { setFirst({ up, low }); setUp(0); setLow(0); setAsk(null); }
  };
  const pairDone = (n: OtherKind, a: number, b: number) => { store.quietly((d) => addPoint(addPoint(d, n, { at: day, value: a, side: 'left', how: 'hand' }), n, { at: day, value: b, side: 'right', how: 'hand' })); take(n, `${a} left, ${b} right`); };
  const footDown = () => { const s = Math.max(1, secs); setRun(null); if (side === 'left') { setOne(s); setSide('right'); setSecs(0); } else pairDone('balance', one, s); };

  if (tab !== 'plan') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('plan')} goLabel={list.length ? `Check-up on ${shortDate(day)}` : 'Check-up day, in Plan'} />;
  const monday = startOfDay(today) - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const planRow = (i: number, name: string, length: string, extra: string) => <Box key={i} row={!roomy} gap={roomy ? c.gap : 14} py={6}><T role="strong" tint="soft" style={roomy ? undefined : look.weekDay}>{day3(monday + i * DAY)} {dateNumber(monday + i * DAY)}</T><Box flex={!roomy}><T role="strong">{name}</T>{extra ? <T role="small">{extra}</T> : null}</Box><T role="small" tint="soft">{length}</T></Box>;
  const steps = <Box row gap={5} py={6}>{list.map((n, j) => <Box key={n} flex h={4} r={2} bg={j < i ? c.accent : j === i ? c.ink : c.line} />)}</Box>;

  return (
    <>
      {step === 'plan' ? (
        <Screen tab="plan" onTab={setTab} now={today}>
          <Box row middle between wrap gap={6} pt={8} minH={44}><T role="strong">Plan</T><T role="small" tint="soft">{monthDay(monday)}–{monthDay(monday + 6 * DAY)}</T></Box>
          <Box gap={14} pt={8}><T role="title" heading>Your week</T>
            {planRow(1, 'Upper body and balance', '35 min', added.includes('balance') ? 'From next week, balance practice too' : '')}{planRow(3, 'Full-body strength', '35 min', added.includes('grip') ? 'From next week, a carry too' : '')}
            {list.length ? <Box bg={c.quiet} r={c.radius} p={18} gap={12}>
              <Box row middle gap={14}><Box flex><T role="head" heading>{did ? 'Next check-up' : 'Check-up'}, {shortDate(day)}</T><T role="small">{did ? 'Nothing to do until then.' : `${count(list.length, 'number')}, about ${minutes} minutes. Not a workout.`}</T></Box></Box>
              <T role="small" tint="soft">{capital(list.map((n) => KINDS[n].short.toLowerCase()).join(', '))}</T>
              {did ? null : <Btn label="Do it now" testID="bhn-10-go" onPress={() => { store.settle(); setI(0); setGot({}); setTaken([]); setStep('run'); }} />}
              <Box row wrap gap={18}><Link label="Move it" open={moving} testID="bhn-10-move" onPress={() => setMoving(!moving)} /><Link label="Change what’s in it" testID="bhn-10-change" onPress={() => { store.settle(); setStep('build'); }} /></Box>
              {moving ? <Ease><Sideways bleed={false} gap={8}>{(did ? [-7, -2, 1, 2, 7].map((n) => did + 56 * DAY + n * DAY) : DAYS).filter((d) => d !== day).map((d) => <Tap key={d} testID={`bhn-10-to-${dateNumber(d)}`} label={longDate(d)} onPress={() => { const old = day; setDay(d); setWas(old); setMoving(false); store.change('plan', `Moved from ${monthDay(old)} to ${monthDay(d)}.`, (x) => x); }} style={[look.moveDay, { backgroundColor: c.panel }]}><T role="small" tint="soft">{day3(d)}</T><T role="numS">{dateNumber(d)}</T></Tap>)}</Sideways></Ease> : null}
              <Undo store={store} at="plan" onUndo={() => setDay(was)} style={{ backgroundColor: c.panel }} />
            </Box> : <Box bg={c.quiet} r={c.radius} p={18} gap={12}><T role="head" heading>A check-up day, every eight weeks</T><T>All your numbers in one short session, then nothing until the next. You choose which ones.</T><Btn label="Choose the numbers" testID="bhn-10-start" onPress={() => { store.settle(); setStep('build'); }} /><Undo store={store} at="plan" /></Box>}
            {planRow(5, 'Easy mobility', '20 min', '')}
            <Link label="Past check-ups" icon="calendar-check" testID="bhn-10-book" onPress={() => { store.settle(); setStep('book'); }} />
          </Box>
        </Screen>
      ) : null}

      {step === 'build' ? (
        <Screen back={() => setStep('plan')} title="Check-up day" footer={<Btn label={db.kept.length ? `Put ${count(db.kept.length, 'number')} in, ${minutes} min` : 'Nothing is on'} disabled={!db.kept.length} testID="bhn-10-put" onPress={() => { store.settle(); setStep('plan'); }} />}>
          <Box gap={4} pt={2}><T role="title" heading>What belongs in it?</T><T>Form puts resting numbers first and effort last.</T>
            {ORDER.map((n) => { const on = db.kept.includes(n); return (
              <Box key={n} py={4}><Box row middle gap={8}><Tap on={open === n} label={`${KINDS[n].name}, details`} onPress={() => setOpen(open === n ? null : n)} style={{ flex: 1, justifyContent: 'center' }}><T role="strong">{KINDS[n].name}</T><T role="small" tint="soft">{n === 'balance' || n === 'grip' ? 'You can practice this one' : KINDS[n].about}{MINUTES[n] ? `, ${MINUTES[n]} min` : ', no time'}</T></Tap><Switch label={KINDS[n].name} on={on} testID={`bhn-pick-${n}`} onPress={() => store.quietly((d) => ({ ...d, kept: on ? d.kept.filter((x) => x !== n) : [...d.kept, n] }))} /></Box>
                {open === n ? <Ease><Box pb={6}><Manage store={store} kind={n} where="build" /></Box></Ease> : null}</Box>); })}
            <Undo store={store} at="build" />
          </Box>
        </Screen>
      ) : null}

      {step === 'run' && kind ? (
        <Screen now={day} back={() => (i ? setI(i - 1) : setStep('plan'))} title={`${i + 1} of ${list.length}`} right={<Link label="Skip" tint="ink" testID="bhn-10-skip" onPress={go} style={look.barLink} />}
          footer={kind === 'bp' ? <><Btn label={first ? 'Save both' : 'Next: the second reading'} testID="bhn-10-save" onPress={() => save()} />{first ? <Link center label="One is enough" testID="bhn-10-one" onPress={() => finish([first])} /> : <Link center label="Copy from the cuff’s screen" testID="bhn-10-copy" onPress={() => setPage('copy')} />}</>
            : kind === 'rhr' ? <Btn label="Use 62" testID="bhn-10-save" onPress={() => { store.quietly((d) => addPoint(d, 'rhr', { at: day, value: 62, how: 'health' })); take('rhr', '62'); }} />
              : kind === 'balance' ? (run === null ? <Btn label={`Start on my ${side} leg`} testID="bhn-10-start-leg" onPress={() => { setSecs(0); setRun(1); }} /> : <Btn label="Foot down" testID="bhn-10-foot" onPress={footDown} />)
                : <Btn label={kind === 'grip' && side === 'left' ? 'Next: right hand' : 'Save'} disabled={!value} testID="bhn-10-save" onPress={() => { if (kind === 'grip') { if (side === 'left') { setOne(value); setValue(0); setSide('right'); } else pairDone('grip', one, value); } else { store.quietly((d) => addPoint(d, kind as OtherKind, { at: day, value, how: 'hand' })); take(kind, String(value)); } }} />}>
          {steps}
          {kind !== 'bp' && needsLine(taken) ? <Box bg={c.quiet} r={16} p={14} gap={4}><T role="strong">{say(average(taken))} is kept.</T><CareLine r={taken} /></Box> : null}
          <Ease on={`${kind}${side}${first ? 2 : 1}`}><Box gap={14} pt={8}>
            <T role="title" heading>{kind === 'balance' || kind === 'grip' ? `${KINDS[kind].name}, ${side}` : KINDS[kind].name}</T>
            {before(kind) ? <T role="small" tint="soft">Last time {before(kind)}</T> : null}
            {kind === 'bp' ? <><T>{first ? `First: ${show(first)}. Leave the cuff on for a minute.` : 'Sit for five minutes first, back supported, feet flat, arm at the height of your heart.'}</T>{first ? <CareLine r={[first]} /> : null}
              <TwoNumbers id="bhn-10" up={up} low={low} from={first ?? { up: 128, low: 82 }} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
              {ask ? <Box bg={c.quiet} r={16} p={14} gap={10}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-10-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" testID="bhn-10-sure" onPress={() => save(true)} /> : null}</Box> : null}</>
              : kind === 'rhr' ? <><T role="num" tabular>62</T><T>From Apple Health, your watch’s value for this morning. Nothing to do.</T></>
                : kind === 'balance' ? <><T>Stand beside a wall or counter you can hold. Lift the other foot, then start. Stop if you feel unsteady or anything hurts.</T><T role="num" tabular center style={look.seconds}>{secs}</T><T center tint="soft">seconds{side === 'right' && one ? `. Left was ${one}` : ''}</T></>
                  : <><T>{kind === 'waist' ? 'Tape at your navel, standing, after a breath out.' : kind === 'weight' ? 'Same scale as last time, if you can.' : 'One firm squeeze on your grip meter, arm by your side. No meter? Skip it.'}</T><Box pt={16}><Stepper value={value} from={SEED[kind as OtherKind]} step={kind === 'weight' ? 0.1 : 1} label={KINDS[kind].name} testID="bhn-10-value" onChange={setValue} /><T center tint="soft">{KINDS[kind].unit}</T></Box></>}
          </Box></Ease>
        </Screen>
      ) : null}

      {step === 'done' ? (
        <Screen now={day} title={`Check-up, ${monthDay(day)}`} footer={<><Btn label="Done" testID="bhn-10-finish" onPress={() => { store.settle(); setDid(day); setDay(day + 56 * DAY); setMoving(false); setStep('plan'); }} /><Link center label="Page for my doctor" testID="bhn-10-page" onPress={() => setPage('print')} /></>}>
          <Box gap={18} pt={4}><T role="title" heading>That’s all for eight weeks.</T>
            {([['You can practice these', ['balance', 'grip']], ['Kept for you and your doctor', ['bp', 'rhr', 'weight', 'waist']]] as [string, Kind[]][]).map(([name, kinds]) => { const mine = kinds.filter((n) => got[n]); return mine.length ? <Box key={name} gap={10}><T role="head" heading>{name}</T>{mine.map((n) => <Box key={n} gap={2}><T role="small" tint="soft">{KINDS[n].name}, {KINDS[n].unit}</T><Box row middle gap={12} wrap><T role="numM" tabular>{got[n]}</T><T role="small" tint="soft">{before(n) ? `last time ${before(n)}` : 'first time'}</T></Box>{n === 'bp' ? <CareLine r={taken} /> : null}
              {n === 'balance' || n === 'grip' ? (added.includes(n) ? null : <Link label={n === 'balance' ? 'Add balance practice to Tuesdays, 2 min' : 'Add a carry to Thursdays, 3 min'} icon="plus" testID={`bhn-10-practice-${n}`} onPress={() => { setAdded([...added, n]); store.change(`done-${n}`, n === 'balance' ? 'On Tuesdays, at the end.' : 'On Thursdays, at the end.', (d) => d); }} />) : null}<Undo store={store} at={`done-${n}`} onUndo={() => setAdded(added.filter((x) => x !== n))} /></Box>)}</Box> : null; })}
            {list.some((n) => !got[n]) ? <T role="small" tint="soft">Skipped: {list.filter((n) => !got[n]).map((n) => KINDS[n].name.toLowerCase()).join(', ')}. That’s fine.</T> : null}
          </Box>
        </Screen>
      ) : null}

      {step === 'book' ? (
        <Screen back={() => setStep('plan')} title="Past check-ups" footer={<Btn tone="line" label="Page for my doctor" onPress={() => setPage('print')} />}>
          <Box gap={22} pt={4}>{db.points.grip.length ? <>
            {[{ when: at(12, 5), lines: ['Balance 26 left, 28 right, in seconds', 'Grip 38 left, 40 right, in kg', 'Waist 93 cm'] }, { when: at(10, 3), lines: ['Balance 22 left, 30 right, in seconds', 'Grip 37 left, 40 right, in kg', 'Blood pressure 128/82', 'Waist 94 cm'] }].map((v) => <Box key={v.when} gap={4}><T role="head" heading>{longDate(v.when)}</T>{v.lines.map((l) => <T key={l}>{l}</T>)}</Box>)}
            <T role="small" tint="soft">Typed by hand on the day. {usual(db.sits) ? `Between check-ups you also kept ${count(db.sits.length, 'blood pressure sitting')}, usually ${usualWords(usual(db.sits)!)}.` : ''}</T></> : <Box gap={6}><T role="title" heading>None yet</T><T>Your first check-up starts the book.</T></Box>}</Box>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={day} since={NOW - 120 * DAY} /> : null}
      {page === 'copy' ? <CopyCuff r={{ up: 130, low: 83 }} now={day} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { setFirst(r); setPage('none'); }} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} now={now} onWrong={() => { setPage('none'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}
