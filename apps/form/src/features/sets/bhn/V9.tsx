// 9. Clinical: the grouping. Apple Health starts it: the readings are already there, and you choose which numbers to
// keep. Each sitting is one mark in a field, your usual is the area most of them fall in, and an ordinary wobble is
// simply another mark inside it.
// Pattern: shot dispersion in golf launch monitors, where the grouping matters and no single shot does.
// Useful extra: it notices the same reading arriving from two places and asks which to keep.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { HOW, KINDS, NOW, addSit, average, beside, check, clockLong, count, dayName, emptyDb, isMorning, livedInDb, say, show, shortDate, usual, usualWords, at, type Db, type Kind, type OtherKind, type Reading, type Sit } from './data';
import { Categories, CopyCuff, Handout, Manage, RestOfApp, TwoNumbers, VeryHigh, gapWords, otherLine, type VersionProps } from './shared';
import { Box, Btn, Chip, Ease, Glyph, Link, RoundBtn, Screen, Sideways, Switch, T, Tap, Undo, useSkin, useStore, type TabId } from './ui';

type Filter = 'all' | 'morning' | 'evening' | 'left' | 'right';
const FILTERS: [Filter, string][] = [['all', 'All'], ['morning', 'Morning'], ['evening', 'Evening'], ['left', 'Left arm'], ['right', 'Right arm']];
const FOUND: [Kind, string, string][] = [['bp', '19 readings, from your cuff’s app', 'Updated last night'], ['rhr', 'Daily, from your watch', 'Updated today'], ['weight', '3 entries, typed in Health', 'Updated Dec 19']];
/** The field: top number across, bottom number up. */
const X: [number, number] = [105, 155], Y: [number, number] = [66, 100];
const twin: Sit = { id: 'twin', at: at(12, 24, 7, 56), arm: 'left', how: 'health', r: [{ up: 131, low: 83 }] };
const imported = (): Db => { const d = livedInDb([]); return { ...d, sits: [...d.sits.map((s) => (s.id === 's12-24' ? { ...s, how: 'hand' as const } : { ...s, how: 'health' as const })), twin] }; };

export function V9({ state, onScreen }: VersionProps) {
  const c = useSkin(), ready = state === 'field' || state === 'high' || state === 'mark', store = useStore(() => (ready ? { ...imported(), kept: ['bp', 'rhr'] } : emptyDb())), { db } = store;
  const [tab, setTab] = useState<TabId>('progress'), [step, setStep] = useState<'find' | 'pick' | 'field' | 'add'>(ready ? 'field' : 'find'), [on, setOn] = useState<Kind[]>([]), [filter, setFilter] = useState<Filter>('all'), [mark, setMark] = useState<string | null>(state === 'mark' ? 's12-22' : null);
  const [wide, setWide] = useState(0), [up, setUp] = useState(state === 'high' ? 188 : 0), [low, setLow] = useState(state === 'high' ? 124 : 0), [first, setFirst] = useState<Reading | null>(null), [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null), [fixing, setFixing] = useState<string | null>(null);
  const [page, setPage] = useState<'none' | 'print' | 'copy' | 'high'>(state === 'high' ? 'high' : 'none'), [cats, setCats] = useState(false), [other, setOther] = useState<OtherKind | null>(null), [twinSeen, setTwinSeen] = useState(false);
  useEffect(onScreen, [onScreen, tab, step, page, filter, mark]);

  const sits = useMemo(() => db.sits.slice().sort((a, b) => a.at - b.at), [db.sits]);
  const fits = (s: Sit) => filter === 'all' || (filter === 'morning' ? isMorning(s.at) : filter === 'evening' ? !isMorning(s.at) : s.arm === filter);
  const shown = sits.filter(fits), u = usual(shown, 60), whole = usual(sits), chosen = shown.find((s) => s.id === mark) ?? null, latest = sits.filter((s) => s.id !== 'twin').at(-1), double = sits.some((s) => s.id === 'twin') && !twinSeen;
  const high = step === 'add' ? 200 : 268, px = (n: number) => 14 + ((Math.min(X[1], Math.max(X[0], n)) - X[0]) / (X[1] - X[0])) * (wide - 28), py = (n: number) => high - 26 - ((Math.min(Y[1], Math.max(Y[0], n)) - Y[0]) / (Y[1] - Y[0])) * (high - 44);
  const finish = (r: Reading[], how: 'hand' | 'camera' = 'hand') => {
    if (fixing) store.change('field', `Corrected to ${say(average(r))}.`, (d) => ({ ...d, sits: d.sits.map((s) => (s.id === fixing ? { ...s, r, how: 'hand' } : s)) })); else store.change('field', `${say(average(r))} is in the field.`, (d) => addSit(d, { at: NOW, arm: 'left', how, r }));
    setFirst(null); setUp(0); setLow(0); setAsk(null); setFixing(null); setPage('none'); setFilter('all'); setMark(null); setStep('field');
  };
  const save = (sure = false) => {
    const x = check(up, low, whole);
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd' || (x.kind === 'far' && !sure)) return setAsk({ words: x.ask, sure: x.kind === 'far' });
    if (first || fixing) finish(first ? [first, { up, low }] : [{ up, low }]); else { setFirst({ up, low }); setUp(0); setLow(0); setAsk(null); }
  };
  const move = (by: number) => { const i = shown.findIndex((s) => s.id === mark); setMark(shown[Math.min(shown.length - 1, Math.max(0, i < 0 ? shown.length - 1 : i + by))]?.id ?? null); };
  const near = (x: number, y: number) => { let best: string | null = null, far = 40; for (const s of shown) { const a = average(s.r), d = Math.hypot(px(a.up) - x, py(a.low) - y); if (d < far) { far = d; best = s.id; } } setMark(best === mark ? null : best); };

  const field = (
    <View testID="bhn-9-field" onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ height: high, backgroundColor: c.panel, borderRadius: c.radius, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}
      accessibilityLabel={`${count(shown.length, 'sitting')}${u ? `. Usual area ${usualWords(u)}` : ''}. Use Earlier and Later to step through them.`}>
      {wide ? <Tap role="button" label="Choose the nearest mark" onPress={undefined} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        <Svg width={wide} height={high} onPress={(e) => { const n = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number }; near(n.locationX ?? n.offsetX ?? 0, n.locationY ?? n.offsetY ?? 0); }}>
          {[110, 120, 130, 140, 150].map((n) => <Line key={n} x1={px(n)} x2={px(n)} y1={10} y2={high - 24} stroke={c.line} strokeWidth={1} />)}
          {[70, 80, 90].map((n) => <Line key={n} x1={10} x2={wide - 10} y1={py(n)} y2={py(n)} stroke={c.line} strokeWidth={1} />)}
          {u ? <Rect x={px(u.up[0]) - 14} y={py(u.low[1]) - 14} width={px(u.up[1]) - px(u.up[0]) + 28} height={py(u.low[0]) - py(u.low[1]) + 28} rx={24} fill={c.band} opacity={0.75} /> : null}
          {shown.map((s) => { const a = average(s.r), me = s.id === mark, newest = s.id === latest?.id; return <Circle key={s.id} cx={px(a.up)} cy={py(a.low)} r={me ? 10 : newest ? 8 : 6} fill={me || newest ? c.accent : c.edge} stroke={c.panel} strokeWidth={2} opacity={mark && !me ? 0.55 : 1} />; })}
          {step === 'add' && up > 60 && low > 30 ? <><Line x1={px(up)} x2={px(up)} y1={10} y2={high - 24} stroke={c.accent} strokeWidth={1.5} /><Line x1={10} x2={wide - 10} y1={py(low)} y2={py(low)} stroke={c.accent} strokeWidth={1.5} /><Circle cx={px(up)} cy={py(low)} r={10} fill={c.accent} stroke={c.panel} strokeWidth={2} /></> : null}
        </Svg></Tap> : null}
      {wide ? [110, 130, 150].map((n) => <T key={n} role="tab" tint="soft" style={{ position: 'absolute', bottom: 5, left: px(n) - 10 }}>{n}</T>) : null}
      {wide ? [70, 80, 90].map((n) => <T key={n} role="tab" tint="soft" style={{ position: 'absolute', left: 8, top: py(n) - 15 }}>{n}</T>) : null}
    </View>
  );

  if (tab !== 'progress') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('progress')} goLabel="Your numbers, in Progress" />;
  return (
    <>
      {step === 'find' ? (
        <Screen tab="progress" onTab={setTab}>
          <Box pt={8} h={44} row middle><T role="strong">Progress</T></Box>
          <Box gap={16} pt={10}><T role="title" heading>Look what adds up.</T><Box row middle gap={12}><T role="num" tabular>8</T><T flex>workouts in 4 weeks</T></Box>
            <Tap testID="bhn-9-open" onPress={() => setStep('pick')} style={{ backgroundColor: c.quiet, borderRadius: c.radius, padding: 18, gap: 4 }}><T role="head">Apple Health has 3 numbers Form could show</T><T>None of them is on. Choose which to keep.</T><Box row middle gap={6} pt={6}><T role="strong" tint="accent">See what’s there</T><Glyph name="chevron-right" size={18} tint="accent" /></Box></Tap>
          </Box>
        </Screen>
      ) : null}

      {step === 'pick' ? (
        <Screen back={() => setStep('find')} title="From Apple Health" footer={<><Btn label={on.length ? `Keep ${on.length}` : 'Nothing is on'} disabled={!on.length} testID="bhn-9-keep" onPress={() => { store.quietly(() => ({ ...imported(), kept: on })); setStep('field'); }} /><Link center tint="ink" label="Not now" onPress={() => setStep('find')} /></>}>
          <Box gap={8} pt={4}><T role="title" heading>Which do you want here?</T><T>Form reads these and never changes them.</T>
            {FOUND.map(([n, what, when]) => <Box key={n} row middle py={10} gap={8}><Box flex><T role="strong">{KINDS[n].name}</T><T role="small">{what}</T><T role="small" tint="soft">{when}</T></Box><Switch label={KINDS[n].name} on={on.includes(n)} testID={`bhn-pick-${n}`} onPress={() => setOn(on.includes(n) ? on.filter((y) => y !== n) : [...on, n])} /></Box>)}
          </Box>
        </Screen>
      ) : null}

      {step === 'field' ? (
        <Screen tab="progress" onTab={setTab}>
          <Box row middle between pt={8} h={48}><T role="strong">Progress</T><Link label="Page for my doctor" testID="bhn-9-page" onPress={() => setPage('print')} /></Box>
          <Box gap={14} pt={4}>
            {db.kept.includes('bp') ? <>
              <Box><T role="small" tint="soft">Blood pressure, {FILTERS.find(([f]) => f === filter)![1].toLowerCase()}, {count(shown.length, 'sitting')}</T><T role="title" heading>{u ? `Usually ${usualWords(u)}` : 'Too few to show a usual area'}</T></Box>
              <Undo store={store} at="field" />
              {field}
              <Box row middle between gap={8}><RoundBtn name="chevron-left" label="Earlier" testID="bhn-9-earlier" onPress={() => move(-1)} />
                <Box flex>{chosen ? <Ease on={chosen.id}><T center><T role="numS" tabular>{show(average(chosen.r))}</T>  {shortDate(chosen.at)}, {isMorning(chosen.at) ? 'am' : 'pm'}</T></Ease> : <T center role="small" tint="soft">Tap a mark, or step through them</T>}</Box>
                <RoundBtn name="chevron-right" label="Later" testID="bhn-9-later" onPress={() => move(1)} /></Box>
              {chosen ? <Ease on={chosen.id}><Box bg={c.quiet} r={c.radius} p={16} gap={2}><T>{beside(average(chosen.r), whole)}</T><T role="small" tint="soft">{chosen.r.length > 1 ? `Average of ${chosen.r.map(show).join(' and ')}` : 'One reading'}, {clockLong(chosen.at)}, {chosen.arm} arm. {HOW[chosen.how]}.</T>
                <Box row wrap gap={18}><Link label="Correct" icon="pencil" onPress={() => { const a = average(chosen.r); setFixing(chosen.id); setUp(a.up); setLow(a.low); setStep('add'); }} /><Link label="Remove" icon="trash-2" tint="ink" testID="bhn-9-remove" onPress={() => { store.change('field', `${dayName(chosen.at)}’s mark is removed.`, (d) => ({ ...d, sits: d.sits.filter((s) => s.id !== chosen.id) })); setMark(null); }} /></Box></Box></Ease> : null}
              {double && !chosen ? <Box bg={c.quiet} r={c.radius} p={16} gap={4}><T role="strong">The same reading, twice?</T><T role="small">December 24 at 7:55, typed by hand, and one at 7:56 from Apple Health.</T><Box row wrap gap={18}><Link label="Keep one" testID="bhn-9-one" onPress={() => store.change('field', 'Kept one of the two.', (d) => ({ ...d, sits: d.sits.filter((s) => s.id !== 'twin') }))} /><Link label="Keep both" tint="ink" onPress={() => setTwinSeen(true)} /></Box></Box> : null}
              <Btn label="Add a reading" testID="bhn-9-add" onPress={() => { store.settle(); setMark(null); setFirst(null); setFixing(null); setUp(0); setLow(0); setAsk(null); setStep('add'); }} />
              <Sideways gap={8}>{FILTERS.map(([f, name]) => <Chip key={f} role="radio" label={name} on={filter === f} testID={`bhn-9-filter-${f}`} onPress={() => { setFilter(f); setMark(null); }} />)}</Sideways>
              <T role="small" tint="soft">Across: top number. Up: bottom number. {gapWords(sits) ?? ''} Apple Health, updated last night.</T>
            </> : <Undo store={store} at="field" />}
            {db.kept.filter((n): n is OtherKind => n !== 'bp').map((n) => <Box key={n}><Tap on={other === n} testID={`bhn-9-other-${n}`} onPress={() => setOther(other === n ? null : n)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Box flex><T role="strong">{KINDS[n].name}</T><T role="small">{otherLine(db, n)}</T></Box><Glyph name={other === n ? 'chevron-up' : 'chevron-down'} size={18} /></Tap>{other === n ? <Manage store={store} kind={n} where="field" onGone={() => setOther(null)} /> : null}</Box>)}
            {!db.kept.length ? <Box gap={10}><T role="title" heading>Nothing is kept.</T><Btn tone="line" label="Choose from Apple Health" onPress={() => { store.settle(); setOn([]); setStep('pick'); }} /></Box> : null}
            {db.kept.includes('bp') ? <><Link label="What are the public categories?" open={cats} testID="bhn-9-cats" onPress={() => setCats(!cats)} />{cats ? <Ease><Categories /></Ease> : null}<Manage store={store} kind="bp" where="field" /></> : null}
          </Box>
        </Screen>
      ) : null}

      {step === 'add' ? (
        <Screen back={() => { setStep('field'); setFixing(null); }} title={fixing ? 'Correct it' : first ? 'Second reading' : 'First reading'} footer={<><Btn label={fixing ? 'Save the correction' : first ? 'Save both' : 'Next: the second'} testID="bhn-9-save" onPress={() => save()} />{first ? <Link center label="One is enough" testID="bhn-9-enough" onPress={() => finish([first])} /> : fixing ? null : <Link center label="Copy from the cuff’s screen" testID="bhn-9-copy" onPress={() => setPage('copy')} />}</>}>
          <Box gap={12} pt={2}>{field}
            <T role="small" tint="soft">{first ? `First: ${show(first)}. Wait a minute, then measure again.` : 'The mark moves as you enter.'}</T>
            <TwoNumbers id="bhn-9" role="numM" up={up} low={low} from={first ?? { up: 128, low: 82 }} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
            {ask ? <Box bg={c.quiet} r={16} p={14} gap={10}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID="bhn-9-fix" onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" onPress={() => save(true)} /> : null}</Box> : null}
          </Box>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} /> : null}
      {page === 'copy' ? <CopyCuff r={{ up: 130, low: 83 }} onBack={() => setPage('none')} onType={() => setPage('none')} onKeep={(r) => { setFirst(r); setPage('none'); }} /> : null}
      {page === 'high' ? <VeryHigh first={{ up, low }} onWrong={() => { setPage('none'); setStep('add'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => finish(first ? [first, ...r] : r)} /> : null}
    </>
  );
}
