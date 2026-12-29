// 9. Clinical: a short list, pinned your way. Apple Health starts it: what's there is listed with where it came from and
// when it was last updated, and nothing is on. Pinned numbers are large and at the top, each beside its own usual range;
// the rest are one line each.
// Pattern: a market watchlist, which shows the last value, the range it moves in and how fresh it is. The red and green
// arrows are left out on purpose.
// Useful extras: it asks for a new reading only when the old one has aged, and notices one reading arriving twice.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ALL, HOW_IN, KINDS, NOW, OTHERS, addPoint, addSit, at, average, beside, capital, count, daysBetween, day3, emptyDb, lastLine, livedInDb, monthDay, say, show, usual, usualShort, type Db, type Kind, type OtherKind, type Reading, type Sit } from './data';
import { EnterSitting, Handout, Later, Manage, RestOfApp, gapWords, otherLine, type VersionProps } from './shared';
import { look } from './tokens';
import { Box, Btn, Chip, Ease, Glyph, Link, Screen, Shown, Sideways, Stepper, Switch, T, Tap, Undo, useSkin, useStore, type TabId } from './ui';

const FOUND: Partial<Record<Kind, string>> = { bp: 'Apple Health, from your cuff’s app. Updated last night', rhr: 'Apple Health, from your watch. Updated today', weight: 'Apple Health, typed there by you. Updated Dec 19' };
const WHEN = ['Never', 'After 2 weeks', 'After 2 months'] as const;
/** Where the plus button starts when there is nothing to start from. */
const START: Record<OtherKind, number> = { rhr: 62, weight: 80, waist: 92, lab: 110, grip: 36, balance: 20 };
/** One reading typed by hand that Apple Health also brought in, a minute apart. */
const twin: Sit = { id: 'twin', at: at(12, 24, 7, 56), arm: 'left', how: 'health', r: [{ up: 131, low: 83 }] };
const imported = (kept: Kind[]): Db => { const d = livedInDb(kept); return { ...d, sits: [...d.sits.map((s) => (s.id === 's12-24' ? { ...s, how: 'hand' as const } : { ...s, how: 'health' as const })), twin] }; };
const aged = (t: number, now: number) => { const n = daysBetween(t, now); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 60 ? `${n} days ago` : `${Math.round(n / 30)} months ago`; };
const sided = (n: Kind) => n === 'grip' || n === 'balance';

export function V9({ state, onScreen }: VersionProps) {
  const c = useSkin(), ready = !!state && state !== 'pick', store = useStore(() => (ready ? imported(['bp', 'rhr', 'weight', 'grip', 'balance']) : emptyDb())), { db } = store;
  const [tab, setTab] = useState<TabId>('progress'), [step, setStep] = useState<'find' | 'pick' | 'list'>(ready ? 'list' : state === 'pick' ? 'pick' : 'find'), [on, setOn] = useState<Kind[]>([]), [pinned, setPinned] = useState<Kind[]>(ready ? ['bp', 'balance'] : []), [was, setWas] = useState<Kind[]>(pinned);
  const [open, setOpen] = useState<Kind | null>(state === 'open' ? 'bp' : null), [page, setPage] = useState<'none' | 'print' | 'enter' | 'lock'>(state === 'high' ? 'enter' : 'none'), [now, setNow] = useState(state === 'later' ? at(3, 2, 7, 40, 2027) : NOW);
  const [when, setWhen] = useState<Partial<Record<Kind, (typeof WHEN)[number]>>>({}), [value, setValue] = useState(0), [side, setSide] = useState<'left' | 'right'>('left'), [writing, setWriting] = useState(false), [both, setBoth] = useState(false), [top, setTop] = useState(0), [start, setStart] = useState<Reading | undefined>(state === 'high' ? { up: 188, low: 124 } : undefined);
  useEffect(onScreen, [onScreen, tab, step, open, page]);

  const sits = db.sits.slice().sort((a, b) => a.at - b.at), latest = sits.at(-1), u = usual(sits), twice = !both && ['twin', 's12-24'].every((id) => sits.some((s) => s.id === id));
  const kept = [...pinned.filter((n) => db.kept.includes(n)), ...ALL.filter((n) => db.kept.includes(n) && !pinned.includes(n))];
  /** Every change to the list remembers the pins too, so Undo puts back both. */
  const change = (words: string, next: (d: Db) => Db, pins = pinned) => { setTop(top + 1); setWas(pinned); setPinned(pins); store.change('list', words, next); };
  const pin = (n: Kind) => { const off = pinned.includes(n); change(off ? `${KINDS[n].name} is back in the list.` : `${KINDS[n].name} is pinned at the top.`, (d) => d, off ? pinned.filter((x) => x !== n) : [n, ...pinned]); setOpen(null); };
  const toggle = (n: Kind) => { store.settle(); setOpen(open === n ? null : n); setWriting(false); setValue(0); };
  const add = (n: OtherKind) => { change(`${KINDS[n].name}: ${value} ${KINDS[n].unit}${sided(n) ? `, ${side}` : ''}.`, (d) => addPoint(d, n, { at: now, value, side: sided(n) ? side : undefined, how: 'hand' })); setValue(0); setWriting(false); setOpen(null); };
  const keepThese = () => {
    const seed = imported(on), first = !db.kept.length;
    change(first ? `${KINDS[on[0]].name} is pinned, because you chose it first.` : 'Your list is updated.', (d) => ({
      ...d, kept: on, sits: d.sits.length || !on.includes('bp') ? d.sits : seed.sits,
      points: Object.fromEntries(OTHERS.map((n) => [n, d.points[n].length || !FOUND[n] || !on.includes(n) ? d.points[n] : seed.points[n]])) as Db['points'],
    }), first ? [on[0]] : pinned);
    setOpen(null); setStep('list');
  };

  const stamp = (n: Kind) => { const x = lastLine(db, n); return x ? <Box row middle gap={6}>{x.how === 'hand' ? <Glyph name="pencil" size={16} tint="soft" /> : null}<T role="small" tint="soft" flex>{capital(HOW_IN[x.how])}, {aged(n === 'rhr' ? now : x.at, now)}</T></Box> : <T role="small" tint="soft">Nothing entered yet</T>; };
  const range = (n: Kind) => {
    if (n === 'bp') {
      if (!latest) return null; if (!u) return <T role="small">Your usual range shows after five sittings.</T>;
      const a = average(latest.r), all = sits.map((s) => average(s.r)), ups = all.map((r) => r.up), lows = all.map((r) => r.low);
      return <Box gap={4}><Box row gap={16}><Box flex><Rail lo={Math.min(...ups)} hi={Math.max(...ups)} from={u.up[0]} to={u.up[1]} value={a.up} label="Top number" /></Box><Box flex><Rail lo={Math.min(...lows)} hi={Math.max(...lows)} from={u.low[0]} to={u.low[1]} value={a.low} label="Bottom number" /></Box></Box><T role="small">Your usual: {usualShort(u)}</T></Box>;
    }
    const p = db.points[n], v = p.map((y) => y.value); if (p.length < 3) return null;
    const a = Math.min(...v), b = Math.max(...v), newest = p.filter((y) => y.at === p.at(-1)!.at);
    return <Box gap={4}><Rail lo={a} hi={b} from={a} to={b} value={newest[0].value} also={newest[1]?.value} label={KINDS[n].name} /><T role="small">So far: {a} to {b} {KINDS[n].unit}</T></Box>;
  };
  const inside = (n: Kind) => (
    <Ease on={n}><Box gap={12} pt={4} pb={6}>
      {n === 'bp' ? <>
        <T>{latest ? beside(average(latest.r), u) : 'Five sittings make a usual range.'}{gapWords(sits) ? ` ${gapWords(sits)}` : ''}</T>
        {twice ? <Box bg={c.quiet} r={c.radius} p={16} gap={2}><T role="strong">The same reading, twice?</T><T role="small">December 24 at 7:55, typed by hand, and at 7:56 from Apple Health.</T><Box row wrap gap={18}><Link label="Keep one" testID="bhn-9-one" onPress={() => store.change('row', 'Kept the one you typed.', (d) => ({ ...d, sits: d.sits.filter((s) => s.id !== 'twin') }))} /><Link label="Keep both" tint="ink" onPress={() => setBoth(true)} /></Box></Box> : null}
        <Undo store={store} at="row" />
        {sits.length ? <Sideways gap={18} start="end">{sits.slice(-10).map((s) => <Box key={s.id} gap={2}><T role="small" tint="soft">{day3(s.at)}, {monthDay(s.at)}</T><T role="numS" tabular>{show(average(s.r))}</T><T role="small" tint="soft">{s.how === 'hand' ? 'by hand' : `${s.arm} arm`}</T></Box>)}</Sideways> : null}
      </> : <>
        {db.points[n].length > 1 ? <Sideways gap={18} start="end">{db.points[n].slice(-10).map((p) => <Box key={p.id} gap={2}><T role="small" tint="soft">{monthDay(p.at)}</T><T role="numS" tabular>{p.value}</T><T role="small" tint="soft">{p.side ?? (p.how === 'hand' ? 'by hand' : 'Health')}</T></Box>)}</Sideways> : <T role="small">{otherLine(db, n) ?? 'Nothing entered yet.'}</T>}
      </>}
      {writing && n !== 'bp' ? <Box gap={10}>
        {sided(n) ? <Box row gap={8}>{(['left', 'right'] as const).map((x) => <Chip key={x} role="radio" label={x === 'left' ? 'Left' : 'Right'} on={side === x} onPress={() => setSide(x)} />)}</Box> : null}
        <Stepper role="numM" value={value} from={db.points[n].at(-1)?.value ?? START[n]} step={n === 'weight' ? 0.1 : 1} label={KINDS[n].name} testID="bhn-9-value" onChange={setValue} /><Btn label={value ? `Save ${value} ${KINDS[n].unit}` : 'Save'} disabled={!value} testID="bhn-9-save-value" onPress={() => add(n)} />
      </Box> : <Btn label="Enter a new one" testID={`bhn-9-enter-${n}`} onPress={() => { store.settle(); if (n === 'bp') { setStart(undefined); setPage('enter'); } else setWriting(true); }} />}
      <Link label={pinned.includes(n) ? 'Unpin' : 'Pin to the top'} icon={pinned.includes(n) ? 'chevrons-down' : 'chevrons-up'} testID={`bhn-9-pin-${n}`} onPress={() => pin(n)} />
      <Box gap={8}><T role="strong">Ask me for a new one</T><Box row wrap gap={8}>{WHEN.map((w) => <Chip key={w} role="radio" label={w} on={(when[n] ?? 'Never') === w} testID={`bhn-9-when-${w.replace(/\W/g, '')}`} onPress={() => setWhen({ ...when, [n]: w })} />)}</Box></Box>
      {n === 'bp' && when.bp && when.bp !== 'Never' ? <Ease><T role="small">Once, when the last one is that old. Ignore it and it won’t repeat.</T><Link label="Close Form" testID="bhn-9-close" onPress={() => { store.settle(); setPage('lock'); }} /></Ease> : null}
      <Manage store={store} kind={n} where="list" onGone={() => { setWas(pinned); setOpen(null); }} />
    </Box></Ease>
  );

  const wake = when.bp === 'After 2 months' ? at(2, 28, 7, 40, 2027) : at(1, 11, 7, 40, 2027);
  if (page === 'lock') return <Later now={wake} title={`Your blood pressure is two ${when.bp === 'After 2 months' ? 'months' : 'weeks'} old`} words="You asked to be told once. Enter a new one or don’t: the list stays as it is." actions={[{ label: 'Enter one', onPress: () => { setNow(wake); setOpen(null); setStart(undefined); setPage('enter'); } }, { label: 'Leave it', onPress: () => { setNow(wake); setOpen(null); setPage('none'); } }]} />;
  if (tab !== 'progress') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('progress')} goLabel="Your numbers, in Progress" />;
  return (
    <>
      {step === 'find' ? (
        <Screen tab="progress" onTab={setTab}>
          <Box pt={8} h={44} row middle><T role="strong">Progress</T></Box>
          <Box gap={16} pt={10}><T role="title" heading>Look what adds up.</T><Box row middle gap={12}><T role="num" tabular>8</T><T flex>workouts in 4 weeks</T></Box>
            <Tap testID="bhn-9-open" onPress={() => setStep('pick')} style={[look.listFound, { backgroundColor: c.quiet, borderRadius: c.radius }]}><T role="head">Apple Health has 3 numbers Form could show</T><T>None of them is on. Choose which to keep.</T><Box row middle gap={6} pt={6}><T role="strong" tint="accent">See what’s there</T><Glyph name="chevron-right" size={18} tint="accent" /></Box></Tap>
          </Box>
        </Screen>
      ) : null}

      {step === 'pick' ? (
        <Screen back={() => setStep(db.kept.length ? 'list' : 'find')} title="Choose your numbers" footer={<Btn label={on.length ? `Keep ${on.length}` : 'Nothing is on'} disabled={!on.length} testID="bhn-9-keep" onPress={keepThese} />}>
          <Box gap={4} pt={2}><T>Form reads Apple Health and never changes it.</T>
            {ALL.map((n) => <Box key={n} row middle py={7} gap={8}><Box flex><T role="strong">{KINDS[n].name}</T><T role="small" tint="soft">{FOUND[n] ?? (n === 'lab' ? 'You’d type it from the lab’s paper' : 'You’d type it')}</T></Box><Switch label={KINDS[n].name} on={on.includes(n)} testID={`bhn-pick-${n}`} onPress={() => setOn(on.includes(n) ? on.filter((y) => y !== n) : [...on, n])} /></Box>)}
          </Box>
        </Screen>
      ) : null}

      {step === 'list' ? (
        <Screen tab="progress" onTab={setTab} now={now} scrollKey={String(top)}>
          <Box row middle between wrap gap={6} pt={8} minH={48}><T role="strong">Progress</T><Link label="Page for my doctor" testID="bhn-9-page" onPress={() => setPage('print')} /></Box>
          <Box gap={12} pt={4}>
            <T role="title" heading>{kept.length ? 'Your numbers' : 'Nothing is kept.'}</T>
            <Undo store={store} at="list" onUndo={() => setPinned(was)} />
            <Box>{kept.map((n) => { const big = pinned.includes(n), x = lastLine(db, n), me = open === n; return (
              <Box key={n} style={[look.listRow, { borderTopColor: c.line }]}>
                <Tap on={me} testID={`bhn-9-row-${n}`} label={`${KINDS[n].name}, ${x?.text ?? 'nothing yet'}. ${me ? 'Close' : 'Open'}`} onPress={() => toggle(n)}>
                  <Box gap={big ? 6 : 0}>
                    <Box row middle gap={10}><T role={big ? 'head' : 'strong'} flex>{KINDS[n].name}</T>{x ? <T role={big && x.text.length < 9 ? 'numM' : 'numS'} tabular>{x.text}{n === 'weight' || n === 'waist' ? ` ${KINDS[n].unit}` : ''}</T> : null}<Glyph name={me ? 'chevron-up' : 'chevron-down'} size={18} tint="soft" /></Box>
                    {big ? range(n) : null}{stamp(n)}
                  </Box>
                </Tap>
                {me ? <Shown on={writing}>{inside(n)}</Shown> : null}
              </Box>); })}</Box>
            <Link label={kept.length ? 'Add or take away a number' : 'Choose your numbers'} icon="plus" testID="bhn-9-add" onPress={() => { store.settle(); setOn(db.kept.slice()); setStep('pick'); }} />
            {kept.length ? <T role="small" tint="soft">{count(kept.length, 'number')} kept, private to you. A pencil marks what was typed by hand.</T> : null}
          </Box>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} /> : null}
      {page === 'enter' ? <EnterSitting id="bhn-9" title="Blood pressure" now={now} u={u} start={start} onBack={() => setPage('none')} onDone={(r, how) => { change(`${say(average(r))} is in your list.`, (d) => addSit(d, { at: now, arm: 'left', how, r })); setStart(undefined); setPage('none'); setOpen(null); }} /> : null}
    </>
  );
}

/** One line: from the lowest to the highest so far, your usual as the thicker part, and a mark for the latest. No colors for good or bad: there are none to give. */
function Rail({ lo, hi, from, to, value, also, label }: { lo: number; hi: number; from: number; to: number; value: number; also?: number; label: string }) {
  const c = useSkin(), room = Math.max(1, (hi - lo) * 0.12), x = (n: number) => Math.min(100, Math.max(0, ((n - lo + room) / (hi - lo + room * 2)) * 100)), pad = 2;
  return (
    <View accessibilityLabel={`${label} ${value}, between ${from} and ${to} so far`} style={look.track}><View style={[look.rail, { backgroundColor: c.quiet }]} />
      <View style={[look.band, { backgroundColor: c.band, left: `${x(from) - pad}%`, right: `${100 - x(to) - pad}%` }]} />
      {also === undefined ? null : <View style={[look.mark, { backgroundColor: c.accent, left: `${x(also)}%` }]} />}
      <View style={[look.mark, { backgroundColor: c.accent, left: `${x(value)}%` }]} /></View>
  );
}
