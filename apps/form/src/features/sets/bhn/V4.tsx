// 4. Standard: paper in, paper out. Numbers come from things you already have: the cuff's screen, a lab paper, a visit
// summary. Point the camera, tick what you want kept, and the picture is thrown away. One tap makes a page to hand back.
// Pattern: receipt scanning in expense apps: the source stays beside every number, and doubt is asked about.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { HOW, LAB_RANGE, NOW, addPoint, addSit, average, check, clockLong, emptyDb, forget, livedInDb, longDate, monthDay, say, show, shortDate, usual, usualShort, veryHigh, type Reading } from './data';
import { CuffScreen, Handout, RestOfApp, TwoNumbers, VeryHigh, type VersionProps } from './shared';
import { k, look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Glyph, Link, Screen, Sideways, Switch, T, Tap, Undo, useRoomy, useSkin, useStore, type TabId } from './ui';

type Step = 'shelf' | 'what' | 'aim' | 'cuff' | 'doubt' | 'type' | 'lab';
type Line = { id: string; name: string; value: number; unit: string; range: string };
const LAB: Line[] = [
  { id: 'ldl', name: 'LDL cholesterol', value: 112, unit: 'mg/dL', range: 'below 130' }, { id: 'hdl', name: 'HDL cholesterol', value: 54, unit: 'mg/dL', range: 'above 40' },
  { id: 'glu', name: 'Glucose, fasting', value: 94, unit: 'mg/dL', range: '65 to 99' }, { id: 'vit', name: 'Vitamin D', value: 34, unit: 'ng/mL', range: '30 to 100' },
];

export function V4({ state, onScreen }: VersionProps) {
  const c = useSkin(), roomy = useRoomy(), full = state === 'full' || state === 'high', store = useStore(() => (full ? livedInDb(['bp', 'lab']) : emptyDb())), { db } = store;
  const [tab, setTab] = useState<TabId>('progress'), [step, setStep] = useState<Step>(state === 'lab' ? 'lab' : 'shelf'), [target, setTarget] = useState<'cuff' | 'lab'>(state === 'lab' ? 'lab' : 'cuff');
  const [page, setPage] = useState<'none' | 'print' | 'high'>(state === 'high' ? 'high' : 'none'), [readings, setReadings] = useState<Reading[]>([]), [ticked, setTicked] = useState<string[]>([]), [keptLab, setKeptLab] = useState<string[]>(full ? ['ldl'] : []), [labBefore, setLabBefore] = useState<string[]>([]), [open, setOpen] = useState<string | null>(null), [typed, setTyped] = useState<Reading>({ up: 126, low: 81 });
  useEffect(onScreen, [onScreen, tab, step, page, open]);
  if (tab !== 'progress') return <RestOfApp tab={tab} onTab={setTab} go={() => setTab('progress')} goLabel="Papers and screens, in Progress" />;

  const seen: Reading = readings.length ? { up: 126, low: 81 } : { up: 130, low: 83 }, u = usual(db.sits), sits = db.sits.slice().sort((a, b) => b.at - a.at);
  const done = (r: Reading[], how: 'camera' | 'hand' = 'camera') => { setLabBefore(keptLab); store.change('shelf', r.length > 1 ? `Kept ${say(average(r))}, the average of two.${how === 'camera' ? ' The pictures are gone.' : ''}` : `Kept ${say(r[0])}.${how === 'camera' ? ' The picture is gone.' : ''}`, (d) => addSit(d, { at: NOW, arm: 'left', how, r })); setReadings([]); setPage('none'); setStep('shelf'); };
  const take = (r: Reading, how: 'camera' | 'hand' = 'camera', next: 'aim' | 'type' = 'aim') => { if (veryHigh(r)) { setTyped(r); setPage('high'); return; } if (readings.length) done([...readings, r], how); else { setReadings([r]); setTyped({ up: 0, low: 0 }); setStep(next); } };
  const keepLab = () => { setLabBefore(keptLab); setKeptLab(ticked); store.change('shelf', `Kept ${ticked.length} of 4 from your lab paper. The picture is gone.`, (d) => (ticked.includes('ldl') && !d.points.lab.length ? addPoint(d, 'lab', { at: Date.UTC(2026, 11, 3), value: 112, how: 'paper' }) : d)); setStep('shelf'); };
  const sheet = (id: string, name: string, when: string, body: string[], big?: string) => (
    <Tap key={id} label={`${name}, ${when}`} testID={`bhn-4-sheet-${id}`} on={open === id} onPress={() => setOpen(open === id ? null : id)}>
      <View style={[look.sheet, open === id ? look.sheetOn : look.sheetOff, { backgroundColor: c.panel, boxShadow: k.shadow, borderColor: open === id ? c.accent : c.line }]}>
        <T role="small" tint="soft">{when}</T><T role="strong">{name}</T>{big ? <T role={big.length > 6 ? 'numS' : 'numM'} lines={1} tabular>{big}</T> : null}{body.map((b) => <T key={b} role="small">{b}</T>)}
      </View>
    </Tap>);

  return (
    <>
      {step === 'shelf' ? (
        <Screen tab="progress" onTab={setTab}>
          <Box pt={8} h={44} row middle><T role="strong">Progress</T></Box>
          <Box gap={18} pt={10}>
            <Box gap={6}><T role="title" heading>Numbers from paper</T><T>From your cuff’s screen, a lab paper or a visit summary. You pick what stays.</T></Box>
            <Btn label="Copy a number" testID="bhn-4-copy" onPress={() => { store.settle(); setReadings([]); setStep('what'); }} />
            <Undo store={store} at="shelf" onUndo={() => setKeptLab(labBefore)} />
            {sits.length || keptLab.length ? <>
              <Sideways gap={14}>
                {sits.slice(0, 3).map((s) => sheet(s.id, s.how === 'camera' ? 'Cuff screen' : 'Typed', shortDate(s.at), [s.r.length > 1 ? 'Average of two' : 'One reading'], show(average(s.r))))}
                {keptLab.length ? sheet('lab', 'Lab paper', 'Thu, Dec 3', LAB.filter((l) => keptLab.includes(l.id)).map((l) => `${l.name} ${l.value}`)) : null}
                {sits.length > 3 ? sheet('older', 'Apple Health', 'Sep 8 to Oct 17', ['10 cuff readings', 'Then nothing until Dec 14']) : null}
              </Sideways>
              {open ? <Ease on={open}><Box gap={4} bg={c.quiet} r={c.radius} p={20}>
                {open === 'lab' ? <>{LAB.filter((l) => keptLab.includes(l.id)).map((l) => <Box key={l.id} pb={8}><T role="strong">{l.name}: {l.value} {l.unit}</T><T role="small">The lab’s own printed range: {l.range}</T></Box>)}<T role="small" tint="soft">Your doctor can say what it means for you.</T></>
                  : open === 'older' ? <><T role="strong">{u ? `Usually ${usualShort(u)}` : ''}</T><T role="small">Brought in from your cuff’s app, last updated December 28.</T></>
                    : (() => { const s = sits.find((x) => x.id === open); return s ? <><T role="strong">{s.r.map(show).join(', then ')}</T><T role="small">{longDate(s.at)}, {clockLong(s.at)}, {s.arm} arm. {HOW[s.how]}.</T></> : null; })()}
                <Link label={open === 'lab' ? 'Delete these results for good' : open === 'older' ? 'Take them out of Form' : 'Delete this one for good'} icon="trash-2" tint="ink" testID="bhn-4-delete" onPress={() => {
                  const id = open; setOpen(null); setLabBefore(keptLab); if (id === 'lab') setKeptLab([]);
                  store.change('shelf', id === 'lab' ? 'Lab results deleted.' : id === 'older' ? 'Taken out. Apple Health still has them.' : 'Deleted.', (d) => (id === 'lab' ? forget(d, 'lab') : { ...d, sits: d.sits.filter((s) => (id === 'older' ? s.how !== 'health' : s.id !== id)) })); }} />
              </Box></Ease> : null}
              <Box bg={c.panel} r={c.radius} p={20} gap={10} line={c.line}><T role="head" heading>Paper out</T><T>One page with everything you kept, and where each number came from.</T><Btn tone="soft" label="Make the page" testID="bhn-4-page" onPress={() => setPage('print')} /></Box>
            </> : <Box gap={6} pt={6}><T role="head" heading>Nothing kept yet</T><T tint="soft">Form doesn’t look for anything by itself. It reads what you point it at, once, and throws the picture away.</T></Box>}
          </Box>
        </Screen>
      ) : null}

      {step === 'what' ? (
        <Screen back={() => setStep('shelf')} title="Copy a number">
          <Box gap={14} pt={8}><T role="title" heading>What do you have?</T>
            {([['cuff', 'My cuff’s screen', 'Right after a reading'], ['lab', 'A lab paper', 'Blood test results, one page at a time'], ['type', 'Just the numbers', 'Type them instead']] as const).map(([id, name, sub]) => (
              <Tap key={id} testID={`bhn-4-have-${id}`} label={name} onPress={() => { if (id === 'type') { setTyped({ up: 0, low: 0 }); setStep('type'); } else { setTarget(id); setStep('aim'); } }} style={look.haveRow}><Box flex gap={2}><T role="head">{name}</T><T role="small" tint="soft">{sub}</T></Box><Glyph name="chevron-right" size={18} tint="soft" /></Tap>))}
          </Box>
        </Screen>
      ) : null}

      {step === 'aim' ? (
        <Screen back={() => { setReadings([]); setStep('what'); }} title={target === 'lab' ? 'Lab paper' : readings.length ? 'Second reading' : 'First reading'} footer={<>
          <Btn label={target === 'lab' ? 'Read this page' : 'Copy the numbers'} testID="bhn-4-take" onPress={() => setStep(target === 'lab' ? 'lab' : readings.length ? 'doubt' : 'cuff')} />
          {readings.length ? <Link center label="One reading is enough" testID="bhn-4-one" onPress={() => done(readings)} /> : <Link center label="Type it instead" onPress={() => { setTyped({ up: 0, low: 0 }); setStep('type'); }} />}</>}>
          <Box gap={14} pt={4}>
            {readings.length ? <T>First: {show(readings[0])}. Leave the cuff on, wait a minute, and measure again.</T> : null}
            <CareLine r={readings} />
            {target === 'lab' ? <LabPaper /> : <CuffScreen r={seen} blur={!!readings.length} high={340} />}
            <T role="small" tint="soft">{target === 'lab' ? 'Flat, in good light, one page.' : 'Your cuff takes the reading. The camera only copies its screen.'}</T>
          </Box>
        </Screen>
      ) : null}

      {step === 'cuff' ? (
        <Screen back={() => setStep('aim')} title="Check it" footer={<><Btn label="Yes, keep it" testID="bhn-4-yes" onPress={() => take(seen)} /><Link center label="No, let me correct it" onPress={() => { setTyped(seen); setStep('type'); }} /></>}>
          <Box gap={16} pt={4}><CuffScreen r={seen} high={210} /><Ease><T role="num" center tabular>{show(seen)}</T><T center>Is that what your cuff shows?</T></Ease></Box>
        </Screen>
      ) : null}

      {step === 'doubt' ? (
        <Screen back={() => setStep('aim')} title="One digit is hidden" footer={<Btn tone="line" label="Take it again" onPress={() => setStep('aim')} />}>
          <Box gap={14} pt={4}><CuffScreen r={seen} blur high={190} />
            <Box row middle gap={6} style={{ alignSelf: 'center' }}><T role="num" tabular>12</T><Box w={42} h={56} r={12} bg={c.quiet} line={c.accent} /><T role="num" tabular>/81</T></Box>
            <T center>Light on the screen hides the last digit of the top number. Which is it?</T>
            <Box row wrap gap={8} w={roomy ? undefined : 290} style={{ alignSelf: 'center', justifyContent: 'center' }}>{Array.from({ length: 10 }, (_, n) => <Chip key={n} label={String(n)} testID={`bhn-4-digit-${n}`} onPress={() => take({ up: 120 + n, low: 81 })} />)}</Box>
          </Box>
        </Screen>
      ) : null}

      {step === 'type' ? <TypeIt key={readings.length} first={readings} start={typed} onBack={() => setStep('what')} onKeep={(r) => take(r, 'hand', typed.up ? 'aim' : 'type')} onOne={readings.length ? () => done(readings, 'hand') : undefined} /> : null}

      {step === 'lab' ? (
        <Screen back={() => setStep('aim')} title="Lab paper, Dec 3" footer={<Btn label={ticked.length ? `Keep ${ticked.length} of 4` : 'Nothing is ticked'} disabled={!ticked.length} testID="bhn-4-keep-lab" onPress={keepLab} />}>
          <Box gap={8} pt={8}><T role="title" heading>Which do you want to keep?</T><T>All off until you choose. The rest is forgotten with the picture.</T>
            {LAB.map((l) => <Box key={l.id} row middle gap={8} py={8}><Box flex><T role="strong">{l.name}</T><T><T role="numS" tabular>{l.value}</T> {l.unit}</T><T role="small" tint="soft">{l.id === 'ldl' ? LAB_RANGE : `The lab’s own printed range: ${l.range}`}</T></Box><Switch label={`Keep ${l.name}`} on={ticked.includes(l.id)} testID={`bhn-4-tick-${l.id}`} onPress={() => setTicked(ticked.includes(l.id) ? ticked.filter((x) => x !== l.id) : [...ticked, l.id])} /></Box>)}
          </Box>
        </Screen>
      ) : null}

      {page === 'print' ? <Handout store={store} onBack={() => setPage('none')} since={NOW - 120 * 86_400_000} /> : null}
      {page === 'high' ? <VeryHigh first={state === 'high' && !readings.length && typed.up < 181 ? { up: 188, low: 124 } : typed} onWrong={() => { setPage('none'); setStep('type'); }} onDone={(r) => done([...readings, ...r], 'hand')} /> : null}
    </>
  );
}

function TypeIt({ first, start, onBack, onKeep, onOne }: { first: Reading[]; start: Reading; onBack: () => void; onKeep: (r: Reading) => void; onOne?: () => void }) {
  const [up, setUp] = useState(start.up), [low, setLow] = useState(start.low), [ask, setAsk] = useState(''), swapped = up > 0 && low > up;
  const keep = () => { const x = check(up, low, null); if (x.kind === 'missing') setAsk('Both numbers, please: the top one and the bottom one.'); else if (x.kind === 'swap' || x.kind === 'odd') setAsk(x.ask); else onKeep({ up, low }); };
  return (
    <Screen back={onBack} title={onOne ? 'Second reading' : 'First reading'} footer={<><Btn label="Keep it" testID="bhn-4-type-keep" onPress={keep} />{onOne ? <Link center label="One reading is enough" testID="bhn-4-type-one" onPress={onOne} /> : null}</>}>
      <Box gap={14} pt={8}><T role="head" heading>What does the cuff show?</T>{first.length ? <T tint="soft">First: {show(first[0])}. Leave the cuff on for a minute, then measure again.</T> : null}<CareLine r={first} /><TwoNumbers id="bhn-4" from={{ up: 130, low: 83 }} up={up} low={low} onUp={(n) => { setUp(n); setAsk(''); }} onLow={(n) => { setLow(n); setAsk(''); }} />
        {ask ? <Ease on={ask}><T live>{ask}</T>{swapped ? <Link label={`Yes, ${low} over ${up}`} onPress={() => { setUp(low); setLow(up); setAsk(''); }} /> : null}</Ease> : null}</Box>
    </Screen>
  );
}
function LabPaper() {
  const c = useSkin();
  return (
    <View accessibilityLabel="Your lab paper from December 3, with four results" style={[look.desk, { backgroundColor: k.desk }]}>
      <View style={[look.lab, { backgroundColor: k.sheet }]}>
        <T role="strong">Laboratory report</T><T role="small" tint="soft">Collected {monthDay(Date.UTC(2026, 11, 3))}, 2026</T>
        {LAB.map((l) => <Box key={l.id} style={[look.labRow, { borderTopColor: c.line }]}><Box row between gap={8}><T role="small" flex>{l.name}</T><T role="small" tabular>{l.value} {l.unit}</T></Box><T role="small" tint="soft">Reference {l.range}</T></Box>)}
      </View>
    </View>
  );
}
