// 8. Clinical: keypad first. The reminder opens straight on the keys. Five digits and one tap keep a reading; the top and
// bottom numbers split by themselves. Keys that can't come next go quiet, so most slips can't be typed at all.
// Pattern: car navigation, which dims the letters no street name can continue with, and card terminals.
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { ALL, HOUR, KINDS, NOW, addPoint, addSit, at, average, beside, check, day3, emptyDb, keep, lastLine, livedInDb, needsLine, nextKeys, say, show, splitDigits, usual, usualShort, wholeRun, HOW, monthDay, type Arm, type Kind, type OtherKind, type Reading } from './data';
import { Categories, CopyCuff, Handout, Later, Manage, RestOfApp, VeryHigh, gapWords, otherLine, type VersionProps } from './shared';
import { k, look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Glyph, Link, Screen, Shown, Sideways, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

const WHEN = [['Now', 0], ['An hour ago', HOUR], ['Last night', 12 * HOUR]] as const;
/** Two readings share one digit run each; other numbers take one short run, with the decimal point put in for weight. */
const LENGTH: Record<OtherKind, number> = { rhr: 3, weight: 4, waist: 3, lab: 3, grip: 2, balance: 2 };

export function V8({ state, onScreen }: VersionProps) {
  const c = useSkin(), store = useStore(() => (state === 'new' ? emptyDb() : livedInDb(['bp', 'weight', 'balance']))), { db } = store, { height } = useWindowDimensions(), roomy = useRoomy();
  const [home, setHome] = useState<'lock' | 'keys' | 'numbers' | 'app'>(!state ? 'lock' : state === 'numbers' ? 'numbers' : 'keys'), [tab, setTab] = useState<TabId>('today'), [now, setNow] = useState(NOW);
  const [kind, setKind] = useState<Kind>('bp'), [digits, setDigits] = useState(state === 'half' ? '128' : state === 'high' ? '188124' : ''), [first, setFirst] = useState<Reading | null>(null), [arm, setArm] = useState<Arm>('left'), [when, setWhen] = useState(0), [pick, setPick] = useState(state === 'new');
  const [ask, setAsk] = useState<string | null>(null), [page, setPage] = useState<'none' | 'print' | 'copy' | 'high'>(state === 'high' ? 'high' : 'none'), [cats, setCats] = useState(false), [paused, setPaused] = useState(false);
  useEffect(onScreen, [onScreen, home, tab, page, kind]);

  const bp = kind === 'bp', { up, low } = splitDigits(digits), whole = bp ? wholeRun(digits) : null, next = useMemo(() => (bp ? nextKeys(digits) : null), [bp, digits]), u = usual(db.sits), t = now - WHEN[when][1];
  const value = kind === 'weight' && digits.length > 2 ? Number(digits) / 10 : Number(digits), sided = kind === 'grip' || kind === 'balance';
  const press = (n: string) => { setAsk(null); store.settle(); if (n === 'del') setDigits(digits.slice(0, -1)); else if (bp ? next!.has(n) : digits.length < LENGTH[kind as OtherKind] && !(n === '0' && !digits)) setDigits(digits + n); };
  const finish = (r: Reading[], how: 'hand' | 'camera' = 'hand') => { store.change('keys', r.length > 1 ? `${say(average(r))} kept, the average of two.` : `${say(r[0])} kept.`, (d) => addSit(d, { at: t, arm, how, r })); setDigits(''); setFirst(null); setAsk(null); setPage('none'); setWhen(0); };
  const save = (sure = false) => {
    if (!bp) { store.change('keys', `${KINDS[kind].name}, ${value} ${KINDS[kind].unit}. Kept.`, (d) => addPoint(d, kind as OtherKind, { at: t, value, side: sided ? arm : undefined, how: 'hand' })); setDigits(''); return; }
    if (!whole) return;
    const x = check(whole.up, whole.low, u);
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'far' && !sure) return setAsk(x.ask);
    if (first) finish([first, whole]); else { setFirst(whole); setDigits(''); setAsk(null); }
  };
  if (home === 'lock') return <Later now={now} title="Blood pressure" words={paused ? 'Two readings, if you like.' : 'Two readings, about ten seconds to enter.'} actions={[{ label: 'Enter', onPress: () => setHome('keys'), testID: 'bhn-8-lock-enter' }, { label: 'Skip today', onPress: () => setHome('app') }]} />;
  if (home === 'app') return <RestOfApp tab={tab} onTab={setTab} go={() => { setHome('keys'); setDigits(''); }} goLabel="Enter a number" />;

  const keyHigh = height < k.short ? k.keyShort : k.key, kept = db.kept;
  const chips = <Sideways gap={8}>{kept.map((n) => <Chip key={n} role="radio" label={KINDS[n].short} on={kind === n} testID={`bhn-8-kind-${n}`} onPress={() => { setKind(n); setDigits(''); setFirst(null); setAsk(null); store.settle(); }} />)}<Chip label={kept.length ? 'Add' : 'Choose a number'} icon="plus" testID="bhn-8-add" onPress={() => setPick(!pick)} /></Sideways>;
  const add = pick ? <Ease><Box gap={10} bg={c.quiet} r={c.radius} p={16}><T role="strong">{kept.length ? 'What else would you like to keep?' : 'What would you like to keep?'}</T><Box row wrap gap={8}>{ALL.filter((n) => !kept.includes(n)).map((n) => <Chip key={n} label={KINDS[n].short} testID={`bhn-pick-${n}`} onPress={() => { store.change('added', `${KINDS[n].name} is here now.`, (d) => keep(d, n)); setKind(n); setDigits(''); setPick(false); }} />)}</Box></Box></Ease> : <Undo store={store} at="added" onUndo={() => { setKind(db.kept.filter((n) => n !== kind)[0] ?? 'bp'); setPick(db.kept.length < 2); }} />;
  const top = <Box row middle between h={48}><Tap label="Leave" onPress={() => setHome('app')} style={look.leave}><Glyph name="x" /></Tap><Box row bg={c.quiet} r={24} p={3}>{(['keys', 'numbers'] as const).map((h) => <Tap key={h} role="tab" on={home === h} testID={`bhn-8-${h}`} label={h === 'keys' ? 'Enter' : 'Numbers'} onPress={() => { setHome(h); setPick(false); }} style={[look.segment, { backgroundColor: home === h ? c.panel : k.clear }]}><T role="strong">{h === 'keys' ? 'Enter' : 'Numbers'}</T></Tap>)}</Box><Box w={48} /></Box>;

  if (home === 'numbers') {
    const sits = db.sits.slice().sort((a, b) => b.at - a.at), last = sits[0];
    return (
      <>
        <Screen now={now} footer={kept.length ? <Btn label="Page for my doctor" testID="bhn-8-page" onPress={() => setPage('print')} /> : undefined}>
          {top}<Box gap={16} pt={10}>{chips}{add}<Undo store={store} at="keys" />
            {!kept.length ? <Box gap={6} pt={20}><T role="title" heading>Nothing kept yet</T><T>Choose a number above. Form keeps only what you pick.</T></Box> : bp ? <>
              <Box gap={2}><T role="small" tint="soft">Your usual{u ? `, last ${u.from} sittings` : ''}</T><T role="title" heading>{u ? usualShort(u) : 'After five sittings'}</T></Box>
              {u && last ? <Box gap={14}><Track name="Top" range={u.up} value={average(last.r).up} lo={110} hi={150} /><Track name="Bottom" range={u.low} value={average(last.r).low} lo={68} hi={98} /><T role="small" tint="soft">Mark: {show(average(last.r))}, {monthDay(last.at)}, {HOW[last.how].toLowerCase()}. Band: your usual.</T><T>{beside(average(last.r), u)}</T></Box> : null}
              <Sideways gap={18}>{sits.map((s) => <Box key={s.id} gap={2}><T role="small" tint="soft">{day3(s.at)}, {monthDay(s.at)}</T><T role="numS" tabular>{show(average(s.r))}</T><T role="small" tint="soft">{s.arm}, {s.r.length > 1 ? 'two' : 'one'}</T></Box>)}</Sideways>
              <T role="small" tint="soft">{gapWords(sits) ?? ''}</T>
              <Link label="What are the public categories?" open={cats} testID="bhn-8-cats" onPress={() => setCats(!cats)} />{cats ? <Shown><Ease><Categories /></Ease></Shown> : null}
              <Manage store={store} kind="bp" where="keys" onGone={() => { const n = kept.filter((y) => y !== 'bp')[0]; if (n) setKind(n); }} />
            </> : <><T role="title" heading>{KINDS[kind].name}</T><T>{otherLine(db, kind as OtherKind) ?? 'Nothing entered yet.'}</T>
              {db.points[kind as OtherKind].length > 1 ? <Sideways gap={18}>{db.points[kind as OtherKind].slice().reverse().map((p) => <Box key={p.id} gap={2}><T role="small" tint="soft">{monthDay(p.at)}</T><T role="numS" tabular>{p.value}</T><T role="small" tint="soft">{p.side ?? KINDS[kind].unit}</T></Box>)}</Sideways> : null}
              <Manage store={store} kind={kind} where="keys" onGone={() => { const n = kept.filter((y) => y !== kind)[0]; if (n) setKind(n); }} /></>}
          </Box>
        </Screen>
        {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} now={now} /> : null}
      </>
    );
  }

  if (!kept.length) return (
    <Screen now={now}>{top}<Box gap={16} pt={16}><T role="title" heading>Nothing kept yet</T><T>Pick a number and the keys appear. Form keeps only what you choose.</T>{pick ? add : <>{chips}{add}</>}<Undo store={store} at="keys" /></Box></Screen>
  );
  const last = kept.includes(kind) ? lastLine(db, kind) : null, ready = bp ? !!whole : digits.length > 1, done = store.note?.where === 'keys' && !digits && !first;
  const big = height < k.short ? look.bigDigitsShort : look.bigDigits, kept1 = done && bp && last ? last.text.split('/') : null, care = bp && needsLine(first ? [first] : done ? store.note!.saved : []);
  return (
    <>
      <Screen now={now} fixed={!roomy && !pick && !care}>
        {top}<Box pt={6} gap={10}>{chips}{add}</Box>
        <Box flex centered gap={4} pb={care ? 8 : 0} minH={120} testID="bhn-8-display">
          {bp ? <><T role="small" tint="soft">{kept1 ? `Kept, ${WHEN[when][0].toLowerCase()}` : first ? `First ${show(first)}. A minute later, the second:` : last && !digits ? `Last ${last.text}, ${monthDay(last.at)}` : digits && !low ? (Number(up) >= 60 ? 'Now the bottom number' : 'Top number') : digits ? 'Over the bottom number' : 'Top number first'}</T>
            <Box row middle label={digits ? `${up} over ${low || 'nothing yet'}` : 'Empty'}><T role="num" tabular style={big} tint={up || kept1 ? 'ink' : 'soft'}>{up || kept1?.[0] || '–'}</T><T role="num" tint="soft" style={big}>/</T><T role="num" tabular style={big} tint={low || kept1 ? 'ink' : 'soft'}>{low || kept1?.[1] || '–'}</T></Box>
            {u && !(roomy && done) && !care ? <T role="small" tint="soft" center>Your usual: {usualShort(u)}</T> : null}</>
            : <><T role="small" tint="soft">{last && !digits ? `Last ${last.text}, ${monthDay(last.at)}` : KINDS[kind].name}</T><Box row middle gap={8}><T role="num" tabular style={big} tint={digits ? 'ink' : 'soft'}>{digits ? value : '–'}</T><T tint="soft">{KINDS[kind].unit}</T></Box></>}
          {ask ? <Ease on={ask}><Box gap={4}><T center live>{ask}</T><Link center label="Yes, that’s right" testID="bhn-8-sure" onPress={() => save(true)} /></Box></Ease> : null}
          {first && bp ? <CareLine r={[first]} center /> : null}
          {done ? <Undo store={store} at="keys" style={look.keyNote} /> : null}
        </Box>
        <Box gap={8}>
          <Box row between gap={8}>
            {bp || sided ? <Tap testID="bhn-8-arm" label={`${arm} ${kind === 'balance' ? 'leg' : kind === 'grip' ? 'hand' : 'arm'}. Change`} onPress={() => setArm(arm === 'left' ? 'right' : 'left')} style={[look.keySide, { backgroundColor: c.quiet }]}><Glyph name="chevrons-left-right" size={18} tint="accent" /><T role="strong">{arm === 'left' ? 'Left' : 'Right'} {kind === 'balance' ? 'leg' : kind === 'grip' ? 'hand' : 'arm'}</T></Tap> : null}
            <Tap testID="bhn-8-when" label={`${WHEN[when][0]}. Change`} onPress={() => setWhen((when + 1) % WHEN.length)} style={[look.keySide, { backgroundColor: c.quiet }]}><Glyph name="clock" size={18} tint="accent" /><T role="strong">{WHEN[when][0]}</T></Tap>
          </Box>
          <View style={look.keys}>{[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['copy', '0', 'del']].map((row) => <View key={row[0]} style={look.keyRow}>{row.map((n) => {
            const live = n === 'del' ? !!digits : n === 'copy' ? bp : bp ? next!.has(n) : true;
            if (n === 'copy' && !bp) return <View key={n} style={[look.key, { height: keyHigh, borderColor: k.clear }]} />;
            return <Tap key={n} testID={`bhn-8-key-${n}`} label={n === 'del' ? 'Delete' : n === 'copy' ? 'Copy from the cuff' : n} onPress={live ? () => (n === 'copy' ? setPage('copy') : press(n)) : undefined} style={[look.key, !live && look.keyOff, { height: keyHigh, backgroundColor: n.length > 1 || !live ? k.clear : c.panel, borderColor: n.length > 1 || !live ? k.clear : c.line }]}>
              {n === 'del' ? <Glyph name="arrow-left" /> : n === 'copy' ? <T role="strong" tint="accent" center>{roomy ? 'Copy' : 'Copy cuff'}</T> : <T role="numM" tabular>{n}</T>}</Tap>; })}</View>)}</View>
          {first && !digits ? <Btn tone="line" label="One is enough" testID="bhn-8-one" onPress={() => finish([first])} /> : done ? <Btn tone="line" label="Done" testID="bhn-8-done" onPress={() => { store.settle(); setNow(at(12, 30, 7, 30)); setPaused(true); setHome('lock'); }} /> : <Btn label={bp ? (first ? 'Keep both' : 'Keep reading 1') : 'Keep it'} disabled={!ready || !kept.includes(kind)} testID="bhn-8-save" onPress={() => save()} />}
        </Box>
      </Screen>
      {page === 'copy' ? <CopyCuff r={first ? { up: 126, low: 81 } : { up: 130, low: 83 }} now={now} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { if (first) finish([first, r], 'camera'); else { setFirst(r); setDigits(''); setPage('none'); } }} /> : null}
      {page === 'high' && whole ? <VeryHigh first={whole} now={now} onWrong={() => { setPage('none'); setDigits(''); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}

/** One number on a line, with your usual as a band. No colors for good or bad: there are none to give. */
export function Track({ name, range, value, lo, hi }: { name: string; range: [number, number]; value: number; lo: number; hi: number }) {
  const c = useSkin(), x = (n: number) => `${Math.min(100, Math.max(0, ((n - lo) / (hi - lo)) * 100))}%` as const;
  return (
    <Box gap={6} label={`${name} number ${value}. Your usual is ${range[0]} to ${range[1]}.`}>
      <Box row between><T role="strong">{name}</T><T role="small" tint="soft" tabular>{range[0]} to {range[1]}</T></Box>
      <View style={look.track}><View style={[look.rail, { backgroundColor: c.quiet }]} />
        <View style={[look.band, { backgroundColor: c.band, left: x(range[0] - 1), right: `${100 - ((range[1] + 1 - lo) / (hi - lo)) * 100}%` }]} />
        <View style={[look.mark, { backgroundColor: c.accent, left: x(value) }]} /></View>
    </Box>
  );
}
