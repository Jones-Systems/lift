// 1. Standard: one line under training. There is no health section. Today stays about the workout; under it sits one line
// that opens in place, takes a reading and folds back to one line. Ignore it and it stays a line.
// Useful extra: it knows when you trained. Exercise in the half hour before can change a reading, so it says to wait,
// and one entered anyway is kept but left out of the usual range.
import { useEffect, useState } from 'react';
import { HOW_IN, KINDS, NOW, ago, lastLine, OTHERS, addPoint, addSit, average, beside, check, clock, count, day3, dateNumber, DAY, emptyDb, keep, livedInDb, say, show, startOfDay, usual, usualShort, type Arm, type Kind, type OtherKind, type Reading } from './data';
import { CopyCuff, Handout, Manage, TwoNumbers, VeryHigh, gapWords, lastOf, otherLine, todayAt, RestOfApp, type VersionProps } from './shared';
import { look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Glyph, Link, Pair, Screen, Sideways, Stepper, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

type Mode = 'line' | 'choose' | 'bring' | 'first' | 'between' | 'second' | 'look' | 'soon';
const WEEK = [['Lower body and core', true], ['Upper body and balance', false], [null, false], ['Full-body strength', false], [null, false], ['Easy mobility', false], [null, false]] as const;

export function V1({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), started = state === 'kept' || state === 'open' || state === 'trained' || state === 'high' || state === 'folded';
  const store = useStore(() => (started ? livedInDb(['bp']) : emptyDb())), { db } = store;
  const [mode, setMode] = useState<Mode>(state === 'open' ? 'look' : 'line'), [tab, setTab] = useState<TabId>('today'), [page, setPage] = useState<'none' | 'print' | 'copy' | 'high'>(state === 'high' ? 'high' : 'none');
  const [trained, setTrained] = useState<'no' | 'doing' | 'done'>(state === 'trained' ? 'done' : 'no'), [folded, setFolded] = useState(state === 'folded');
  const [kind, setKind] = useState<Kind>('bp'), [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [value, setValue] = useState(0), [arm, setArm] = useState<Arm>('left');
  const [first, setFirst] = useState<Reading | null>(null), [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null);
  useEffect(onScreen, [onScreen, mode, tab, page, trained]);

  const u = usual(db.sits), last = lastOf(db), kept = db.kept[0], bp = kept === 'bp', now = trained === 'done' ? todayAt(8, 50) : NOW, today = db.sits.filter((s) => s.at >= startOfDay(NOW));
  const from = last ? average(last.r) : { up: 120, low: 78 };
  const clear = () => { setUp(0); setLow(0); setAsk(null); };
  const finish = (r: Reading[], how: 'hand' | 'camera' = 'hand') => {
    store.change('line', r.length > 1 ? `${say(average(r))} saved, the average of two.` : `${say(r[0])} saved.`, (d) => addSit(d, { at: now, arm, how, r, aside: trained === 'done' ? 'Right after training' : undefined }));
    clear(); setFirst(null); setPage('none'); setMode('line');
  };
  const save = (sure = false) => {
    const x = check(up, low, u);
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd') return setAsk({ words: x.ask });
    if (x.kind === 'far' && !sure) return setAsk({ words: x.ask, sure: true });
    const r = { up, low };
    if (first) finish([first, r]); else { setFirst(r); clear(); setMode('between'); }
  };

  if (tab !== 'today') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('today')} goLabel="Back to today’s training" />;

  const head = !kept ? null : bp ? (last ? { name: 'Blood pressure', shown: show(average(last.r)), sub: today.length ? 'today' : 'last night' } : { name: 'Blood pressure', shown: '', sub: 'nothing yet' })
    : { name: KINDS[kept].name, shown: lastLine(db, kept)?.text ?? '', sub: db.points[kept as OtherKind].length ? '' : 'nothing yet' };

  return (
    <>
      <Screen tab="today" onTab={setTab} now={now} scrollKey={mode === 'line' ? undefined : mode}>
        <Box row middle between wrap gap={6} pt={8} minH={44}><T role="head">form</T><T role="small" tint="soft">Tue, Dec 29</T></Box>
        {mode === 'line' ? (
          <Ease><Box gap={16} pt={22}>
            <T role="title" heading>{trained === 'done' ? 'Done for today.' : 'Upper body and balance'}</T>
            <T tint="soft">{trained === 'done' ? 'Finished at 8:45. Six movements, 35 minutes.' : trained === 'doing' ? 'Started at 8:10. Take your time.' : '35 minutes, 6 movements'}</T>
            {trained === 'done' ? null : <Btn label={trained === 'doing' ? 'Finish workout' : 'Start 35-minute workout'} testID="bhn-train" onPress={() => { store.settle(); setTrained(trained === 'doing' ? 'done' : 'doing'); }} />}
          </Box></Ease>
        ) : <Tap onPress={() => { setMode('line'); setFirst(null); clear(); }} testID="bhn-1-fold" label="Back to today’s workout" style={look.foldRow}><Glyph name="chevron-down" size={18} tint="soft" /><T role="small" tint="soft">Upper body and balance, 35 minutes</T></Tap>}

        <Box mt={mode === 'line' ? 26 : 8} gap={12}>
          {/* The line itself */}
          {!kept && mode !== 'choose' && mode !== 'bring' ? (
            <Tap testID="bhn-1-start" onPress={() => setMode('choose')} style={look.addRow}><Glyph name="plus" tint="accent" size={20} /><T role="strong" tint="accent" flex>Keep one health number here</T></Tap>
          ) : null}
          {kept && head && mode === 'line' ? (
            folded ? <Link label="Blood pressure is folded away" icon="chevrons-up" tint="soft" testID="bhn-1-unfold" onPress={() => { setFolded(false); setMode('look'); }} /> : (
              <Tap testID="bhn-1-line" label={`${head.name}, ${head.shown || head.sub}. Open`} onPress={() => { store.settle(); setMode(trained === 'done' && bp ? 'soon' : last || !bp ? 'look' : 'first'); }} style={[look.oneLine, { backgroundColor: c.quiet, borderRadius: c.radius }]}>
                <Box flex><T role="strong">{head.name}</T>{roomy ? <T role="small" tint="soft">{head.sub}</T> : null}</Box><T role="numS" tabular>{head.shown}</T>{roomy ? null : <T role="small" tint="soft">{head.sub}</T>}<Glyph name="chevron-down" size={18} tint="soft" />
              </Tap>)
          ) : null}
          <Undo store={store} at="line" />

          {mode === 'choose' ? <Ease on="choose"><Box gap={16}>
            <T role="head" heading>Which one matters to you?</T>
            <T>It sits on one line under your workout. Nothing is kept until you pick.</T>
            <Box row wrap gap={10}>{(['bp', ...OTHERS.filter((x) => x !== 'lab')] as Kind[]).map((x) => <Chip key={x} label={KINDS[x].short} testID={`bhn-pick-${x}`} onPress={() => { setKind(x); if (x === 'bp' || x === 'rhr') setMode('bring'); else { store.change('line', `${KINDS[x].name} has its own line now.`, (d) => keep({ ...d, kept: [] }, x)); setMode('line'); } }} />)}</Box>
          </Box></Ease> : null}
          {mode === 'bring' ? <Ease on="bring"><Box gap={16}>
            <T role="head" heading>{kind === 'bp' ? 'Apple Health already has 18 readings from your cuff.' : 'Apple Health has your resting heart rate.'}</T>
            <T>Form can show them, and never changes them.</T>
            <Btn label="Use them" testID="bhn-1-use" onPress={() => { const full = livedInDb([kind]); store.change('line', `${KINDS[kind].name} is here now.`, () => ({ ...full, visit: null, questions: [] })); setMode('line'); }} />
            <Btn label="Start with today" tone="line" testID="bhn-1-fresh" onPress={() => { store.change('line', `${KINDS[kind].name} has its own line now.`, (d) => keep({ ...d, kept: [] }, kind)); setMode(kind === 'bp' ? 'first' : 'line'); }} />
          </Box></Ease> : null}

          {mode === 'soon' ? <Ease on="soon"><Box gap={16}>
            <T role="head" heading>Better after {clock(todayAt(9, 15))}.</T>
            <T>You finished training at 8:45. Exercise in the last half hour can change a reading.</T>
            <Btn label="Put it off until 9:15" testID="bhn-1-wait" onPress={() => { store.change('line', 'The line will ask once, at 9:15.', (d) => d); setMode('line'); }} />
            <Btn label="Enter one anyway" tone="line" testID="bhn-1-anyway" onPress={() => setMode('first')} />
            <T role="small" tint="soft">It’s kept, marked “right after training”, and left out of your usual range.</T>
          </Box></Ease> : null}

          {mode === 'first' || mode === 'second' ? <Ease on={mode}><Box gap={12}>
            <T role="head" heading>{mode === 'first' ? 'What does your cuff show?' : 'And the second one?'}</T>
            <TwoNumbers id="bhn-1" up={up} low={low} from={from} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
            {ask ? <Ease on={ask.words}><Box bg={c.quiet} r={20} p={16} gap={10}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-1-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" testID="bhn-1-sure" onPress={() => save(true)} /> : null}</Box></Ease> : null}
            <Box row wrap gap={8} middle>{(['left', 'right'] as const).map((a) => <Chip key={a} role="radio" label={a === 'left' ? 'Left arm' : 'Right arm'} on={arm === a} onPress={() => setArm(a)} />)}</Box>
            <Btn label={mode === 'first' ? 'Save first reading' : 'Save both'} testID="bhn-1-save" onPress={() => save()} />
            <Link center label="Copy from the cuff’s screen" testID="bhn-1-copy" onPress={() => setPage('copy')} />
          </Box></Ease> : null}
          {mode === 'between' && first ? <Ease on="between"><Box gap={16}>
            <T role="num" tabular>{show(first)}</T>
            <CareLine r={[first]} />
            <T>Leave the cuff on. A second reading a minute later makes a steadier number than one.</T>
            <Btn label="Enter the second" testID="bhn-1-second" onPress={() => setMode('second')} />
            <Btn label="One is enough today" tone="line" testID="bhn-1-one" onPress={() => finish([first])} />
          </Box></Ease> : null}

          {mode === 'look' && bp ? <Ease on="look"><Box gap={16}>
            <Box gap={4}><T role="small" tint="soft">Your blood pressure is usually</T><T role="title" heading>{u ? usualShort(u) : 'Not enough to say yet'}</T>
              <T role="small" tint="soft">{u ? `From your last ${u.from} sittings.` : 'Five sittings make a usual range.'} {last ? `The latest was ${HOW_IN[last.how]}, ${ago(last.at)}.` : ''}</T></Box>
            <Btn label="Enter a reading" testID="bhn-1-enter" onPress={() => setMode('first')} />
            <Sideways start="end">{db.sits.slice().sort((a, b) => a.at - b.at).slice(-9).map((s) => <Box key={s.id} w={roomy ? undefined : 104} gap={2} py={6} style={roomy ? look.stripGap : null}><T role="small" tint="soft">{day3(s.at)} {dateNumber(s.at)}</T><T role="numS" tabular>{show(average(s.r))}</T><T role="small" tint="soft">{s.aside ? 'left out' : s.arm}</T></Box>)}</Sideways>
            {last ? <T>{beside(average(last.r), u)}{gapWords(db.sits) ? ` ${gapWords(db.sits)}` : ''}</T> : null}
            <Box><Link label="Make a page for my doctor" icon="clipboard-list" testID="bhn-1-page" onPress={() => setPage('print')} />
              <Link label="Fold the line away" icon="chevrons-down" tint="ink" testID="bhn-1-away" onPress={() => { setFolded(true); setMode('line'); }} />
              <Manage store={store} kind="bp" where="line" onGone={() => setMode('line')} /></Box>
          </Box></Ease> : null}
          {mode === 'look' && kept && !bp ? <Ease on="look2"><Box gap={16}>
            <T role="head" heading>{KINDS[kept].name}</T>
            <T>{otherLine(db, kept as OtherKind) ?? 'Nothing written yet.'}</T>
            {kept === 'rhr' ? null : <><Stepper value={value} step={kept === 'weight' ? 0.1 : 1} from={kept === 'weight' ? 81.6 : kept === 'waist' ? 93 : 25} onChange={setValue} label={KINDS[kept].name} role="numM" testID="bhn-1-value" /><Btn label={value ? `Save ${value} ${KINDS[kept].unit}` : 'Save'} disabled={!value} onPress={() => { store.change('line', `${value} ${KINDS[kept].unit} saved.`, (d) => addPoint(d, kept as OtherKind, { at: NOW, value, how: 'hand' })); setValue(0); setMode('line'); }} /></>}
            <Manage store={store} kind={kept} where="line" onGone={() => setMode('line')} />
          </Box></Ease> : null}
        </Box>

        {mode === 'line' ? <Box mt={22} gap={12}>
          <T role="head" heading>This week</T>
          <Sideways gap={6}>{WEEK.map(([name, done], i) => { const day = NOW - DAY + i * DAY, s = db.sits.filter((x) => startOfDay(x.at) === startOfDay(day)).at(-1); return (
            <Box key={i} w={150} gap={2} px={14} py={12} r={20} bg={i === 1 ? c.quiet : undefined}>
              <T role="small" tint="soft">{day3(day)} {dateNumber(day)}</T><T role="strong" lines={2} style={look.twoLines}>{name ?? 'Rest'}</T><T role="small" tint={done ? 'accent' : 'soft'}>{done || (i === 1 && trained === 'done') ? 'Done' : name ? 'Planned' : ' '}</T>
              {bp && !folded ? <T role="strong" tabular>{s ? show(average(s.r)) : ' '}</T> : null}
            </Box>); })}</Sideways>
          {bp && !folded ? <T role="small" tint="soft">Side by side, that’s all. Form doesn’t read one from the other. {count(db.sits.length, 'sitting')} kept.</T> : null}
        </Box> : null}
      </Screen>
      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} /> : null}
      {page === 'copy' ? <CopyCuff r={first ? { up: 126, low: 81 } : { up: 130, low: 83 }} now={now} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { setPage('none'); if (first) finish([first, r], 'camera'); else { setFirst(r); clear(); setMode('between'); } }} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} now={now} onWrong={() => { setPage('none'); setMode(first ? 'second' : 'first'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}
