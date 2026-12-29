// 3. Everything on one page. All four movements stay in view, one of them large; tapping a set logs it on the spot, with no
// start and no second screen. New here: write down one you already did, in your own words.
import { useState } from 'react';
import { Image, TextInput, View } from 'react-native';
import { Figure } from '../Figure';
import { Btn, C, F, Icon, IconBtn, Page, Row, T, Tap, useCue, useSettings } from '../kit';
import { clock, moments, NOW, ORDER, SNACKS, tonight, weightText, type Entry, type Flow } from '../model';
import type { MoveId } from '../moves';
import { pictures } from '../pictures';
import { readSet } from '../readSets';

type Saved = Entry & { at: string };
type Page_ = { log: Saved[]; says: string; back: Page_ | null };
export function V3({ f }: { f: Flow }) {
  const { s } = f, { height, scale } = useSettings(), short = height < 740, [big, setBig] = useState<MoveId>('squat'), [page, setPage] = useState<Page_>(() => ({ log: s.done.map((e) => ({ ...e, at: NOW })), says: '', back: null })), [text, setText] = useState(''), [note, setNote] = useState(''), { cue, show } = useCue();
  const { log } = page, of = (m: MoveId) => log.filter((e) => e.move === m), left = tonight({ ...s, counts: true, done: log }), snack = SNACKS[big], last = of(big)[of(big).length - 1];
  const put = (next: Saved[], says: string) => { setNote(''); setPage({ log: next, says, back: { ...page, back: null } }); };
  const add = (m: MoveId, reps = SNACKS[m].reps, weight = 0, at = NOW) => { put([...log, { move: m, reps, seconds: null, weight, at }], `${reps} ${SNACKS[m].unit} saved`); setBig(m); };
  const change = (patch: Partial<Saved>) => { const at = log.lastIndexOf(last); setPage({ ...page, log: log.map((e, i) => (i === at ? { ...e, ...patch } : e)) }); };
  const send = () => { if (!text.trim()) return; const said = readSet(text); if (!said) { setNote('Add how many, like “12 squats at 9:30”.'); return; } add(said.move ?? big, said.reps, said.weight, said.at ?? NOW); setText(''); };
  /** Two sets to tap, side by side; a third appears if someone does more. */
  const sets = (m: MoveId, size: number) => { const own = of(m), n = Math.max(2, Math.min(4, own.length + (own.length >= 2 && m === big ? 1 : 0))); return Array.from({ length: n }, (_, i) => { const e = own[i]; return (
    <Tap key={i} chosen={!!e} label={e ? `${SNACKS[m].name}, set ${i + 1}, ${e.reps} done` : `Log ${SNACKS[m].reps} ${SNACKS[m].unit}, set ${i + 1}`} onPress={() => (e ? setBig(m) : add(m))} style={{ minWidth: size * 1.35, minHeight: size, borderRadius: size / 2, paddingHorizontal: 12, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: e ? C.green : C.mist }}>
      {e ? <Icon name="check" size={18} color={C.onDark} /> : null}<T kind="strong" color={e ? C.onDark : C.ink} max={1.4}>{e ? e.reps : SNACKS[m].reps}</T>
    </Tap>); }); };
  const nudge = (label: string, icon: 'minus' | 'plus', go: () => void) => <IconBtn icon={icon} label={label} size={46} bg={C.mist} disabled={!last} onPress={go} />;
  return (
    <Page pad={0}>
      <Row style={{ paddingHorizontal: 22, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><T kind="title" size={short ? 28 : 36} header>{log.length ? `${log.length} ${log.length === 1 ? 'set' : 'sets'} today` : 'Tap a set, done'}</T><T color={C.soft} live>{left.off ? `Tonight is ${left.minutes} minutes, was 33` : 'Each one comes off tonight’s 33 minutes'}</T></View>
      </Row>
      <View style={{ minHeight: short ? 216 : 330, flexGrow: 1 }}>
        <Figure move={big} bg={C.paper} mat={C.mist} cue={cue} side={big === 'pushup' ? 0.78 : 0.62} bottom={8} label={`3D person doing ${snack.name.toLowerCase()}`} />
        <View pointerEvents="box-none" style={{ marginLeft: 22, paddingTop: short ? 10 : 24, paddingBottom: 8, width: '44%', flexGrow: 1, gap: 8, justifyContent: 'space-between' }}>
          <View style={{ gap: 4 }}><T kind="head" size={24} line={30}>{snack.name}</T><T style={{ width: short ? 150 : undefined }}>{snack.cues[Math.min(of(big).length, 2)]}</T><Btn label="Show me" look="plain" icon="play" tall={44} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={show} /></View>
          <View style={{ gap: 8, flexDirection: short ? 'row' : 'column', alignItems: 'flex-start' }}>{sets(big, short ? 50 : 58)}</View>
        </View>
      </View>
      <View style={{ paddingHorizontal: 22 }}>
        {last ? <Row gap={2} style={{ minHeight: 56, flexWrap: scale > 1.3 ? 'wrap' : 'nowrap' }}>
          {nudge('One rep less', 'minus', () => change({ reps: Math.max(1, (last?.reps ?? 1) - 1) }))}<T kind="strong" style={{ minWidth: 58, textAlign: 'center' }}>{last?.reps ?? snack.reps} reps</T>{nudge('One rep more', 'plus', () => change({ reps: Math.min(60, (last?.reps ?? 1) + 1) }))}
          <View style={{ flexGrow: 1 }} />
          {snack.canLoad ? <Row gap={2}>{nudge('5 pounds less', 'minus', () => change({ weight: Math.max(0, (last?.weight ?? 0) - 5) }))}<T kind="smallStrong" style={{ minWidth: 54, textAlign: 'center' }}>{last?.weight ? weightText(last.weight) : '0 lb'}</T>{nudge('5 pounds more', 'plus', () => change({ weight: (last?.weight ?? 0) + 5 }))}</Row> : <T>Bodyweight</T>}
        </Row> : <View style={{ minHeight: 56, justifyContent: 'center' }}><T>Tap a number once that set is done. You can change it after.</T></View>}
        <Row gap={4} style={{ minHeight: 44 }}>{note ? <T kind="small" live>{note}</T> : page.back ? <><T kind="small" color={C.soft} live>{page.says}</T><Btn label="Undo" look="plain" tall={44} onPress={() => { if (page.back) setPage(page.back); }} /></> : <T kind="small" color={C.soft}>{moments(s).length ? `Reminders at ${moments(s).map(clock).join(' and ')}` : 'No more reminders today'}</T>}
          <View style={{ flex: 1 }} />{page.back || note ? null : <Btn label={moments(s).length ? 'Quiet today' : 'Ask me'} look="plain" tall={44} onPress={() => f.act({ type: 'remind', patch: { paused: moments(s).length ? 'today' : 'no' } })} />}</Row>
        {ORDER.filter((m) => m !== big).map((m) => (
          <Row key={m} gap={8} style={{ minHeight: short ? 54 : 66 }}>
            <Tap label={`Make ${SNACKS[m].name.toLowerCase()} the large one`} onPress={() => setBig(m)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Image source={pictures[m].far} resizeMode="contain" accessible={false} style={{ width: 56, height: short ? 50 : 62 }} /><T kind="strong" style={{ flex: 1 }}>{SNACKS[m].name}</T></Tap>
            {sets(m, 46)}
          </Row>
        ))}
        <Row gap={8} style={{ paddingTop: short ? 4 : 10 }}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={send} accessibilityLabel="Write down one you already did" placeholder="Did one? 12 squats at 9:30" placeholderTextColor={C.soft} style={{ flex: 1, minWidth: 0, minHeight: 52, borderRadius: 26, borderWidth: 1.5, borderColor: '#9db8b4', paddingHorizontal: 16, fontFamily: F.body, fontSize: 17, color: C.ink, backgroundColor: C.paper }} />
          <IconBtn icon="check" label="Save what I wrote" onPress={send} bg={C.green} color={C.onDark} size={52} />
        </Row>
      </View>
    </Page>
  );
}
