// What must be the same whichever version is chosen: the steps after a very high reading, the page for a doctor, hiding
// and deleting, copying a cuff's screen, and the phone's lock screen when someone comes back later.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  CATEGORIES, DAY, HOW, KINDS, LAB_RANGE, MIN, NOW, PREGNANT_CALL, PREGNANT_SIGNS, SIGNS, afterSecond, average, averageOf, check, clock, count, entries, forget, gaps, hide, isMorning, lastLine, longDate, monthDay, pointRange, say, shortDate, show, usual, usualWords,
  type Db, type Kind, type OtherKind, type Reading, type Sit, type Usual,
} from './data';
import { k, look } from './tokens';
import { Box, Btn, CareLine, Chip, Ease, Field, Glyph, Link, Over, Pair, Screen, Shown, Stepper, T, Tap, Undo, useRoomy, useSkin, type Store, type TabId } from './ui';

export type VersionProps = { state: string | null; onScreen: () => void };

/* ---------------- a very high reading ---------------- */

/**
 * Higher than 180 and/or higher than 120. One set of words and one order for every version, so they are reviewed once:
 * how do you feel, then 911 with any of the signs, else wait a few minutes and measure again, then a doctor: now if it is
 * still very high, today if it is still 140 or 90 or higher. Pregnancy and the weeks after a birth have their own lines.
 * Sources are in data.ts. A clinician must review this before it ships.
 */
export function VeryHigh({ first, onWrong, onDone, now = NOW }: { first: Reading; onWrong: () => void; onDone: (readings: Reading[]) => void; now?: number }) {
  const c = useSkin(), roomy = useRoomy(), [step, setStep] = useState<'signs' | 'call' | 'wait' | 'again' | 'still' | 'high' | 'lower'>('signs'), [left, setLeft] = useState(180), [opened, setOpened] = useState(false);
  const [up, setUp] = useState(0), [low, setLow] = useState(0), [ask, setAsk] = useState(''), [alone, setAlone] = useState(false);
  useEffect(() => { if (step !== 'wait' || left <= 0) return undefined; const id = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(id); }, [step, left]);
  const second = { up, low }, both = alone ? [first] : [first, second];
  const calling = <Link label="One of those signs has started" icon="triangle-alert" testID="bhn-high-signs-later" center onPress={() => setStep('call')} />;
  const save = () => { const x = check(up, low, null); if (x.kind === 'missing') { setAsk('Both numbers, please: the top one and the bottom one.'); return; } if (x.kind === 'swap' || x.kind === 'odd') { setAsk(x.ask); return; } setAsk(''); setStep(afterSecond(first, second).step); };
  if (step === 'call') return (
    <Over><Screen key={step} now={now} testID="bhn-very-high" footer={<><Btn label="Call 911" testID="bhn-high-call" onPress={() => setOpened(true)} />{opened ? <T role="small" center live>This is a sample, so nothing was called. In the finished app your phone opens with 911 ready.</T> : null}<Link label="Close, my reading is saved" center tint="ink" testID="bhn-high-close" onPress={() => onDone([first])} /></>}>
      <Box gap={c.gap} pt={c.gutter}>
        <T role="title" heading>Call 911 now.</T>
        <T>Don’t wait to see whether it comes down by itself.</T>
        <T>Tell them your reading was {say(first)}, at {clock(now)}, and what you feel.</T>
      </Box>
    </Screen></Over>
  );
  if (step === 'signs') return (
    <Over><Screen key={step} now={now} testID="bhn-very-high">
      <Box gap={c.gap} pt={c.gutter}>
        <T role={roomy ? 'head' : 'title'} heading>{say(first)} is very high.{roomy ? '' : ' How do you feel?'}</T>
        <T>Do you have any of these right now?</T>
        <Box bg={roomy ? undefined : c.quiet} r={c.radius} p={roomy ? 0 : 20}><T role="strong">{SIGNS[0].toUpperCase() + SIGNS.slice(1)}.</T></Box>
        <T>{PREGNANT_SIGNS}</T>
        <Btn label="Yes, one or more" testID="bhn-high-yes" onPress={() => setStep('call')} />
        <Btn label="No, none of these" tone="line" testID="bhn-high-no" onPress={() => setStep('wait')} />
        <Link label="That’s not what the cuff shows" icon="pencil" testID="bhn-high-wrong" onPress={onWrong} />
      </Box>
    </Screen></Over>
  );
  if (step === 'wait') return (
    <Over><Screen key={step} now={now} testID="bhn-very-high" footer={<><Btn label="Enter the second reading" testID="bhn-high-again" onPress={() => setStep('again')} />{calling}</>}>
      <Box gap={c.gap} pt={c.gutter}>
        <T role={roomy ? 'head' : 'title'} heading>Sit quietly for a few minutes. Then measure again.</T>
        <T>One very high reading can be a slip of the cuff or a busy moment. The second one tells you more.</T>
        <T>{PREGNANT_CALL}</T>
        <T role="numM" tabular>{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Ready when you are'}</T>
        <T role="small" tint="soft">First reading, {show(first)}, is saved.</T>
        <Link label="I can’t measure again" tint="ink" testID="bhn-high-cannot" onPress={() => { setAlone(true); setStep('still'); }} />
      </Box>
    </Screen></Over>
  );
  if (step === 'again') return (
    <Over><Screen key={step} now={now} testID="bhn-very-high" footer={<><Btn label="Save second reading" testID="bhn-high-save" onPress={save} />{calling}</>}>
      <Box gap={c.gap} pt={c.gutter}>
        <T role="head" heading>What does the cuff show now?</T>
        <T tint="soft">First: {show(first)}.</T>
        <TwoNumbers up={up} low={low} from={first} onUp={(n) => { setUp(n); setAsk(''); }} onLow={(n) => { setLow(n); setAsk(''); }} id="bhn-high" />
        {ask ? <T live>{ask}</T> : null}
      </Box>
    </Screen></Over>
  );
  const still = step === 'still';
  return (
    <Over><Screen key={step} now={now} testID="bhn-very-high" footer={<><Btn label="Done" testID="bhn-high-done" onPress={() => onDone(both)} />{calling}</>}>
      <Box gap={c.gap} pt={c.gutter}>
        <T role={roomy ? 'head' : 'title'} heading>{alone ? 'Call your doctor now.' : afterSecond(first, second).title}</T>
        <T>{still ? 'The American Heart Association says to contact a doctor or nurse as soon as possible, even with none of those signs. If one starts, call 911 and don’t wait.' : step === 'high' ? 'Call your doctor’s office today and read both numbers out. Both are kept, and both go on the page for your doctor.' : 'Both readings are kept, and both go on the page for your doctor. Let them know about the first one.'}</T>
        {still ? null : <T>{PREGNANT_CALL}</T>}
        <Box bg={c.quiet} r={c.radius} p={20} gap={6}><T role="small" tint="soft">To read out</T><T role="numS">{alone ? say(first) : `${say(first)}, then ${say(second)}`}</T><T role="small" tint="soft">{longDate(now)}, {clock(now)}{alone ? '' : ', a few minutes apart'}</T></Box>
      </Box>
    </Screen></Over>
  );
}

/* ---------------- entering ---------------- */

export function TwoNumbers({ up, low, onUp, onLow, id, role = 'num', from }: { up: number; low: number; from?: Reading; onUp: (n: number) => void; onLow: (n: number) => void; id: string; role?: 'num' | 'numM' }) {
  return (
    <Box gap={2}>
      <Stepper value={up} onChange={onUp} label="Top number" from={from?.up} testID={`${id}-up`} role={role} />
      <T role="small" tint="soft" center>over</T>
      <Stepper value={low} onChange={onLow} label="Bottom number" from={from?.low} testID={`${id}-low`} role={role} />
    </Box>
  );
}
/** The cuff's own screen, as the camera sees it. The cuff took the reading; the phone only copies the digits. */
export function CuffScreen({ r, pulse = 64, high = 236, blur }: { r: Reading; pulse?: number; high?: number; blur?: boolean }) {
  const lcd = { fontFamily: k.lcd, color: k.screenInk } as const, unit = high / 236;
  const line = (name: string, n: string, size: number) => <Box row between middle><T role="tab" drawn style={{ color: k.screenInk }}>{name}</T><T role="numM" tabular drawn style={[lcd, { fontSize: size * unit, lineHeight: size * unit * 1.08 }]}>{n}</T></Box>;
  return (
    <View accessibilityLabel={`Your cuff’s screen shows ${say(r)}, pulse ${pulse}`} style={[look.cuffDesk, { height: high, backgroundColor: k.desk }]}>
      <View style={[look.cuffEdge, { width: 196 * unit, padding: 14 * unit, borderRadius: 22 * unit, backgroundColor: k.cuff, borderColor: k.cuffLine }]}>
        <View style={{ paddingHorizontal: 14 * unit, paddingVertical: 8 * unit, borderRadius: 10 * unit, backgroundColor: k.screen }}>
          {line('TOP', String(r.up), 62)}{line('BOTTOM', String(r.low), 62)}{line('PULSE', String(pulse), 30)}
        </View>
        {blur ? <View style={[look.glare, { right: 24 * unit, top: 16 * unit, width: 38 * unit, height: 62 * unit, borderRadius: 20 * unit, backgroundColor: k.sheet }]} /> : null}
      </View>
    </View>
  );
}
/** Copy the cuff's screen, then confirm: nothing is kept until the person says it matches. */
export function CopyCuff({ r, onKeep, onType, onBack, now }: { r: Reading; onKeep: (r: Reading) => void; onType: () => void; onBack: () => void; now?: number }) {
  const c = useSkin(), [taken, setTaken] = useState(false);
  return (
    <Over><Screen back={onBack} title={taken ? 'Check it' : 'Copy from your cuff'} now={now} testID="bhn-copy" footer={taken
      ? <><Btn label="Yes, that’s what it shows" testID="bhn-copy-yes" onPress={() => onKeep(r)} /><Link label="No, let me type it" center testID="bhn-copy-no" onPress={onType} /></>
      : <Btn label="Copy the numbers" testID="bhn-copy-take" onPress={() => setTaken(true)} />}>
      <Box gap={c.gap} pt={8}>
        <CuffScreen r={r} high={taken ? 190 : 330} />
        {taken ? <Ease><T role="num" center>{say(r)}</T><T center tint="soft">Same as your cuff?</T></Ease>
          : <T tint="soft">Your cuff takes the reading. The camera only copies its screen, and the picture isn’t kept.</T>}
      </Box>
    </Screen></Over>
  );
}

/** One sitting, start to finish: type or copy the first, wait a minute, then the second. Asks about slips, never fixes them itself. */
export function EnterSitting({ id, title, now = NOW, u, start, onDone, onBack }: { id: string; title: string; now?: number; u: Usual | null; start?: Reading; onDone: (r: Reading[], how: 'hand' | 'camera') => void; onBack: () => void }) {
  const c = useSkin(), [up, setUp] = useState(start?.up ?? 0), [low, setLow] = useState(start?.low ?? 0), [first, setFirst] = useState<Reading | null>(null), [how, setHow] = useState<'hand' | 'camera'>('hand');
  const [ask, setAsk] = useState<{ words: string; fix?: Reading; sure?: boolean } | null>(null), [page, setPage] = useState<'type' | 'copy' | 'high'>(start && check(start.up, start.low, null).kind === 'veryHigh' ? 'high' : 'type');
  const take = (r: Reading, by: 'hand' | 'camera') => { setAsk(null); setPage('type'); if (first) onDone([first, r], how === 'hand' ? 'hand' : by); else { setFirst(r); setHow(by); setUp(0); setLow(0); } };
  const save = (sure = false) => {
    const x = check(up, low, u);
    if (x.kind === 'missing') return setAsk({ words: 'Both numbers, please: the top one and the bottom one.' });
    if (x.kind === 'veryHigh') return setPage('high');
    if (x.kind === 'swap') return setAsk({ words: x.ask, fix: x.fix });
    if (x.kind === 'odd' || (x.kind === 'far' && !sure)) return setAsk({ words: x.ask, sure: x.kind === 'far' });
    take({ up, low }, 'hand');
  };
  if (page === 'high') return <VeryHigh first={{ up, low }} now={now} onWrong={() => { setPage('type'); setAsk({ words: 'Correct the number here. Nothing was saved.' }); }} onDone={(r) => onDone(first ? [first, ...r] : r, 'hand')} />;
  if (page === 'copy') return <CopyCuff r={first ? { up: 126, low: 81 } : { up: 130, low: 83 }} now={now} onBack={() => setPage('type')} onType={() => setPage('type')} onKeep={(r) => take(r, 'camera')} />;
  return (
    <Over><Screen back={onBack} title={title} now={now} testID={`${id}-sitting`} footer={<><Btn label={first ? 'Save both' : 'Next: the second reading'} testID={`${id}-save`} onPress={() => save()} />{first ? <Link center tint="ink" label="One is enough" testID={`${id}-one`} onPress={() => onDone([first], how)} /> : <Link center label="Copy from the cuff’s screen" testID={`${id}-copy`} onPress={() => setPage('copy')} />}</>}>
      <Ease on={first ? 2 : 1}><Box gap={14} pt={4}>
        <T role="title" heading>{first ? 'And the second?' : 'What does the cuff show?'}</T>
        <T tint="soft">{first ? `First: ${show(first)}. Leave the cuff on for a minute, then measure again.` : 'Best after five quiet minutes, sitting down.'}</T>
        {first ? <CareLine r={[first]} /> : null}
        <TwoNumbers id={id} up={up} low={low} from={first ?? { up: 128, low: 82 }} onUp={(n) => { setUp(n); setAsk(null); }} onLow={(n) => { setLow(n); setAsk(null); }} />
        {ask ? <Box bg={c.quiet} r={16} p={16} gap={10}><T live>{ask.words}</T>{ask.fix ? <Btn small label={`Yes, ${say(ask.fix)}`} testID={`${id}-fix`} onPress={() => { setUp(ask.fix!.up); setLow(ask.fix!.low); setAsk(null); }} /> : ask.sure ? <Btn small label="Yes, that’s right" testID={`${id}-sure`} onPress={() => save(true)} /> : null}</Box> : null}
      </Box></Ease>
    </Screen></Over>
  );
}

/* ---------------- where a number came from ---------------- */

export const sourceWords = (how: Sit['how'], at: number, now = NOW) => `${HOW[how]}, ${at >= now - (now % DAY) ? 'today' : monthDay(at)}`;
/** A sentence about each quiet spell, so nothing is drawn or implied across it. */
export function gapWords(sits: readonly Sit[]): string | null {
  const g = gaps(sits).at(-1); return g ? `Nothing between ${monthDay(g.from)} and ${monthDay(g.to)}.` : null;
}

/* ---------------- hiding and deleting ---------------- */

export function Manage({ store, kind, where, onGone }: { store: Store; kind: Kind; where: string; onGone?: () => void }) {
  const c = useSkin(), [sure, setSure] = useState(false), n = entries(store.db, kind), name = KINDS[kind].name, lower = kind === 'lab' ? name : name.toLowerCase();
  const fromHealth = kind === 'rhr' || (kind === 'bp' && store.db.sits.some((x) => x.how === 'health'));
  if (!sure) return (
    <Box row wrap gap={18}>
      <Link label="Hide it" icon="eye-off" tint="ink" testID={`bhn-hide-${kind}`} onPress={() => { store.change(where, `${name} is hidden, not deleted.`, (d) => hide(d, kind)); onGone?.(); }} />
      <Link label="Delete for good" icon="trash-2" tint="ink" testID={`bhn-delete-${kind}`} onPress={() => setSure(true)} />
    </Box>
  );
  return (
    <Ease><Box gap={10} bg={c.quiet} r={c.radius} p={18}>
      <T role="strong">Delete {n ? `all ${count(n, 'entry', 'entries')} of ` : ''}{lower}?</T>
      <T role="small">This removes them from Form.{fromHealth ? ' Your Apple Health stays as it is.' : ''} Undo works until you leave this page.</T>
      <Pair><Btn small label="Delete for good" testID={`bhn-delete-${kind}-yes`} onPress={() => { store.change(where, `${name} is deleted.`, (d) => forget(d, kind)); setSure(false); onGone?.(); }} /><Btn small tone="line" label="Keep it" testID={`bhn-delete-${kind}-no`} onPress={() => setSure(false)} /></Pair>
    </Box></Ease>
  );
}

/* ---------------- the page for a doctor ---------------- */

/** Everything the page says, worked out once so the page and any version that prints agree. */
export function summary(db: Db, since: number) {
  const sits = db.sits.filter((x) => x.at >= since && !x.aside).sort((a, b) => a.at - b.at), avg = averageOf(sits), u: Usual | null = usual(sits, 60);
  return { sits, avg, u, aside: db.sits.filter((x) => x.at >= since && x.aside).length };
}
export function otherLine(db: Db, kind: OtherKind): string | null {
  const p = db.points[kind], last = lastLine(db, kind); if (!last || !p.length) return null;
  return `${last.text}${p[0].side ? ', in' : ''} ${KINDS[kind].unit}${p.length > 2 && !p[0].side ? `, between ${pointRange(p).replace(' to ', ' and ')}` : ''}. ${sourceWords(last.how, last.at)}.`;
}
export function Handout({ store, onBack, now = NOW, since: firstSince = NOW - 16 * DAY }: { store: Store; onBack: () => void; now?: number; since?: number }) {
  const c = useSkin(), { db } = store, [since, setSince] = useState(firstSince), [out, setOut] = useState<Kind[]>([]), [sent, setSent] = useState(''), [showing, setShowing] = useState(false), [q, setQ] = useState('');
  const x = useMemo(() => summary(db, since), [db, since]), others = db.kept.filter((n): n is OtherKind => n !== 'bp' && db.points[n].length > 0), bp = db.kept.includes('bp') && x.sits.length > 0;
  const paper = (
    <Box bg={c.panel} r={showing ? 0 : 10} p={22} gap={14} style={showing ? null : { boxShadow: k.shadow }} testID="bhn-paper">
      <Box gap={2}><T role="head" heading>Numbers from home</T><T role="small" tint="soft">Prepared {longDate(now)}</T><Box row gap={8} pt={6}><T role="small">Name</T><Box style={[look.nameLine, { borderBottomColor: c.edge }]} /></Box></Box>
      {bp && !out.includes('bp') ? <Box gap={6}>
        <T role="strong">Blood pressure, {monthDay(x.sits[0].at)} to {monthDay(x.sits.at(-1)!.at)}</T>
        <Box row middle gap={12} wrap><T role="numM" tabular>{x.avg ? show(x.avg) : ''}</T><T role="small" flex>mm Hg, the average of {count(x.sits.length, 'sitting')}{x.u ? `. Most were ${usualWords(x.u)}.` : '.'}</T></Box>
        {x.sits.length > 8 ? <T role="small" tint="soft">The latest eight of {x.sits.length}:</T> : null}
        {x.sits.slice(-8).map((v) => <Box key={v.id} row gap={10} middle><T role="small" flex>{shortDate(v.at)}, {isMorning(v.at) ? 'am' : 'pm'}, {v.arm}</T><T role="small" tabular>{v.r.map(show).join('  ')}</T></Box>)}
        <T role="small" tint="soft">Upper-arm cuff at home. {x.sits.some((v) => v.how === 'hand') ? 'Some were typed by hand, the rest copied or from Apple Health.' : 'Copied from the cuff or from Apple Health.'}{gapWords(x.sits) ? ` ${gapWords(x.sits)}` : ''}</T>
      </Box> : null}
      {others.filter((n) => !out.includes(n)).map((n) => <Box key={n} gap={2}><T role="strong">{KINDS[n].name}</T><T role="small">{otherLine(db, n)}{n === 'lab' ? ` ${LAB_RANGE}.` : ''}</T></Box>)}
      {db.questions.length ? <Box gap={4}><T role="strong">Questions</T>{db.questions.map((t) => <T key={t} role="small">{t}</T>)}</Box> : null}
      {!bp && !others.length ? <T>Nothing to print yet. Enter a reading first and it shows up here.</T> : null}
    </Box>
  );
  if (showing) return <Over><Screen now={now} testID="bhn-handover" footer={<Btn label="Back to Form" tone="line" testID="bhn-handover-back" onPress={() => setShowing(false)} />}>{paper}</Screen></Over>;
  return (
    <Over><Screen back={onBack} title="Page for your doctor" now={now} testID="bhn-handout" footer={sent
      ? <Box row middle between gap={12}><T role="small" flex live>{sent}</T><Link label="Close" testID="bhn-handout-close" onPress={() => setSent('')} /></Box>
      : <><Btn label="Print or save" testID="bhn-print" onPress={() => setSent('One page, ready for your printer or Files. This sample stops here.')} /><Btn label="Show it on this phone" tone="line" testID="bhn-show" onPress={() => setShowing(true)} /></>}>
      <Box gap={16}>
        <Box row wrap gap={8}><Chip role="radio" label="Two weeks" on={since > NOW - 40 * DAY} onPress={() => setSince(NOW - 16 * DAY)} /><Chip role="radio" label="Since September" on={since < NOW - 40 * DAY} testID="bhn-handout-all" onPress={() => setSince(NOW - 120 * DAY)} /></Box>
        {paper}
        {others.length || bp ? <Box gap={6}><T role="small" tint="soft">Leave something out</T><Box row wrap gap={8}>{(bp ? ['bp' as Kind] : []).concat(others).map((n) => <Chip key={n} role="checkbox" label={KINDS[n].short} on={!out.includes(n)} testID={`bhn-out-${n}`} onPress={() => setOut(out.includes(n) ? out.filter((y) => y !== n) : [...out, n])} />)}</Box></Box> : null}
        <Box gap={8}><Field label="A question for your doctor" hint="Add a question" value={q} onChange={setQ} testID="bhn-question" onSend={() => { if (q.trim()) { store.change('handout', 'Question added.', (d) => ({ ...d, questions: [...d.questions, q.trim()] })); setQ(''); } }} />
          {q.trim() ? <Btn small tone="soft" label="Add it" testID="bhn-question-add" onPress={() => { store.change('handout', 'Question added.', (d) => ({ ...d, questions: [...d.questions, q.trim()] })); setQ(''); }} /> : null}<Undo store={store} at="handout" /></Box>
      </Box>
    </Screen></Over>
  );
}
/** The association's own categories, for people who ask. Form shows the list and stops there. */
export function Categories() {
  const c = useSkin();
  return (
    <Box gap={10} bg={c.quiet} r={c.radius} p={18}>
      {CATEGORIES.map(([name, words]) => <Box key={name}><T role="strong">{name}</T><T role="small">{words}</T></Box>)}
      <T role="small" tint="soft">American Heart Association, for readings taken in a doctor’s office. Form doesn’t place yours; your doctor can. If you’re pregnant, other limits apply: ask your care team.</T>
    </Box>
  );
}

/* ---------------- later ---------------- */

/** The lock screen some days on. A reminder is one quiet note that can be ignored without anything counting it. */
export function Later({ now, title, words, actions, onOpen }: { now: number; title: string; words: string; actions: { label: string; onPress: () => void; testID?: string }[]; onOpen?: () => void }) {
  const c = useSkin();
  return (
    <Over><Screen now={now} bg={c.quiet} fixed testID="bhn-later">
      <Box pt={28} gap={2}><T role="strong" center>{longDate(now)}</T><T role="num" center tabular style={look.lockClock}>{clock(now)}</T></Box>
      <Box flex />
      <Ease on={now}><Box bg={c.panel} r={c.radius} p={18} gap={10} mt={12}>
        <Tap onPress={onOpen ?? actions[0].onPress} label={title}><Box gap={2}><T role="small" tint="soft">Form</T><T role="strong">{title}</T><T role="small">{words}</T></Box></Tap>
        <Pair>{actions.map((a, i) => <Btn key={a.label} small tone={i ? 'line' : 'main'} label={a.label} testID={a.testID ?? `bhn-later-${i}`} onPress={a.onPress} style={look.half} />)}</Pair>
      </Box></Ease>
      <Box h={40} />
    </Screen></Over>
  );
}

/* ---------------- the rest of the app, small but true ---------------- */

const WEEK = [['Monday', 'Lower body and core', 'Done, 34 minutes'], ['Tuesday', 'Upper body and balance', 'Today, 35 minutes'], ['Thursday', 'Full-body strength', '35 minutes'], ['Saturday', 'Easy mobility', '20 minutes']] as const;
export function RestOfApp({ tab, onTab, go, goLabel }: { tab: TabId; onTab: (t: TabId) => void; go: () => void; goLabel: string }) {
  const c = useSkin(), [asked, setAsked] = useState('');
  const words: Record<TabId, [string, string]> = {
    today: ['Tuesday', 'Upper body and balance, 35 minutes.'], plan: ['Your week, your pace.', 'Four sessions, one done.'], workout: ['Ready when you are.', 'Upper body and balance: six movements, 35 minutes.'],
    coach: ['Make it fit your day.', 'Short on time? Keep the main three.'], progress: ['Look what adds up.', '8 workouts in 4 weeks.'],
  };
  return (
    <Screen tab={tab} onTab={onTab}>
      <Box gap={c.gap} pt={20}>
        <T role="title" heading>{words[tab][0]}</T><T>{words[tab][1]}</T>
        {tab === 'plan' ? WEEK.map(([d, n, w]) => <Box key={d} py={6}><T role="strong">{d}: {n}</T><T role="small" tint="soft">{w}</T></Box>) : null}
        {tab === 'coach' ? <><Box row wrap gap={8}>{['I have 20 minutes', 'Why these movements?'].map((x) => <Chip key={x} label={x} on={asked === x} onPress={() => setAsked(x)} />)}</Box>{asked ? <Ease on={asked}><Box bg={c.quiet} r={c.radius} p={18}><T>{asked.startsWith('I') ? 'Keep the press, the row and the split squat. That’s 20 minutes.' : 'They cover a push, a pull and one leg at a time.'}</T></Box></Ease> : null}<Field label="Ask Coach" hint="Ask about this workout" value={asked.startsWith('I') || asked.startsWith('W') ? '' : asked} onChange={setAsked} /></> : null}
        <Tap onPress={go} testID="bhn-go" style={look.goRow}><T role="strong" tint="accent" style={{ flexShrink: 1 }}>{goLabel}</T><Glyph name="chevron-right" tint="accent" size={k.iconSmall} /></Tap>
      </Box>
    </Screen>
  );
}

export const todayAt = (hour: number, minute = 0) => NOW - (NOW % DAY) + hour * 60 * MIN + minute * MIN;
export const lastOf = (db: Db) => db.sits.slice().sort((a, b) => a.at - b.at).at(-1) ?? null;
export const avgOf = (x: Sit) => average(x.r);
const FIRST: Record<OtherKind, number> = { rhr: 64, weight: 80, waist: 92, lab: 110, grip: 36, balance: 25 };
/** One new entry of any number but blood pressure, typed where the number is shown. */
export function EnterPoint({ store, kind, id, now = NOW, onSave }: { store: Store; kind: OtherKind; id: string; now?: number; onSave: (point: { at: number; value: number; side?: 'left' | 'right'; how: 'hand' }) => void }) {
  const [writing, setWriting] = useState(false), [value, setValue] = useState(0), [side, setSide] = useState<'left' | 'right'>('left'), sided = kind === 'grip' || kind === 'balance';
  if (!writing) return <Link label="Enter a new one" icon="plus" testID={`${id}-add`} onPress={() => { store.settle(); setWriting(true); }} />;
  return (
    <Shown><Ease><Box gap={12}>
      {sided ? <Box row gap={8}>{(['left', 'right'] as const).map((x) => <Chip key={x} role="radio" label={x === 'left' ? 'Left' : 'Right'} on={side === x} testID={`${id}-${x}`} onPress={() => setSide(x)} />)}</Box> : null}
      <Stepper role="numM" value={value} from={store.db.points[kind].at(-1)?.value ?? FIRST[kind]} step={kind === 'weight' ? 0.1 : 1} label={KINDS[kind].name} testID={`${id}-value`} onChange={setValue} />
      <Btn label={value ? `Save ${value} ${KINDS[kind].unit}` : 'Save'} disabled={!value} testID={`${id}-save-value`} onPress={() => { onSave({ at: now, value, side: sided ? side : undefined, how: 'hand' }); setValue(0); setWriting(false); }} />
    </Box></Ease></Shown>
  );
}
