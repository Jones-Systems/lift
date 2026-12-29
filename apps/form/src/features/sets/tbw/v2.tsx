// 2. Standard: the trainer's sheet stays the original. A photo of a card is read line by line, the unclear lines are asked
// one at a time with the paper in view, and afterwards every movement keeps its own strip of the card beside it.
// Pattern: receipt scanners, which show the paper next to what they read and ask only about what they could not.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { Arrive, Bar, Box, Btn, Changed, Chip, Coach, Ico, Input, Link, Numbers, Page, st, T, Tabs, Tap, useBuild, useGlide, useItemRows, useLook, useRoom, Week, useTell } from './kit';
import { about, add, CARD, dateIn, draft, gaps, GAPS, inWords, Cap, item, join, moveOf, patch, plural, remove, say, shift, type CardLine, type Item } from './model';
import { card as paper } from './tokens';

type At = 'plan' | 'photo' | 'cut' | 'ask' | 'read' | 'weeks' | 'saved' | 'later';
type Q = { line: string; says: string; answers: readonly { label: string; to: Partial<Item>; then: string }[] };
const QUESTIONS: readonly Q[] = [
  { line: 'c2', says: 'The weight on this line is smudged. I can make out a 2 and nothing after it.', answers: [{ label: 'Leave it for the day', to: { load: null }, then: 'Weight left open' }, { label: '20 lb', to: { load: 20 }, then: '20 lb' }, { label: '25 lb', to: { load: 25 }, then: '25 lb' }] },
  { line: 'c4', says: '“HIP ABD. EA” reads to me as a side-lying leg raise, on each side. Is that what your trainer means?', answers: [{ label: 'Yes, that one', to: { move: 'side-leg-raise' }, then: 'Side-lying leg raise' }, { label: 'No, side steps with a band', to: { move: 'band-walk' }, then: 'Side steps with a band' }] },
  { line: 'c5', says: '“3x40” for the carry. 40 what?', answers: [{ label: '40 seconds', to: { amount: 40 }, then: '40 seconds' }, { label: '40 steps, about 30 seconds', to: { amount: 30 }, then: 'About 30 seconds' }] },
];
const START: Record<string, Partial<Item>> = { c1: { load: 45 }, c2: { load: null }, c3: { load: 65 }, c4: { sets: 3 }, c5: { load: 30 } }, MOVE: Record<string, string> = { c1: 'bent-over-row', c2: 'overhead-press', c3: 'romanian-deadlift', c4: 'side-leg-raise', c5: 'farmer-carry' };
const seed = () => { const all = CARD.map((c) => item(MOVE[c.id], { ...START[c.id], key: c.id })); return draft({ name: 'Trainer’s card, January', items: join(all, 'c3') }); };
const ROW = 38;

export function Take2({ state }: { state: string }) {
  const l = useLook(), room = useRoom(), b = useBuild(seed, shift), [at, go] = useState<At>(({ photo: 'photo', cut: 'cut', ask: 'ask', read: 'read', missing: 'read', weeks: 'weeks', saved: 'saved', later: 'later' } as Record<string, At>)[state] ?? 'plan');
  useTell(at);
  const [q, setQ] = useState(0), [lost, setLost] = useState(false), [seen, setSeen] = useState(at === 'photo' ? 0 : CARD.length), [open, setOpen] = useState<string | null>(at === 'later' ? 'c1' : null), [out, setOut] = useState<readonly string[]>([]), [asks, setAsks] = useState<readonly string[]>([]), [hush, setHush] = useState(false), [weeks, setWeeks] = useState(4), [day, setDay] = useState<'Thu' | 'Fri' | string>('Thu'), [reading, setReading] = useState(false);
  const rows = useItemRows(b, (k) => setOpen(open === k ? null : k)), items = b.d.items, lineOf = (key: string) => CARD.find((c) => c.id === key), gap = gaps(items)[0];
  // The lines tick off as they are read, once. With reduced motion they are all read at once.
  useEffect(() => { if (!reading) return undefined; if (room.still || seen >= CARD.length) { const t = setTimeout(() => { setReading(false); setSeen(CARD.length); go('ask'); }, room.still ? 0 : 350); return () => clearTimeout(t); } const t = setTimeout(() => setSeen(seen + 1), 260); return () => clearTimeout(t); }, [reading, seen, room.still]);

  if (at === 'plan' || at === 'saved') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={18}>
      <T s="title" head>{'Your week,\nyour pace.'}</T>
      <Week on={(at === 'saved' ? day : 'Thu') as 'Thu'} busy={at === 'saved' ? { [day]: b.d.name } : {}} onPick={setDay} />
      {at === 'saved' ? (
        <Arrive><Box g={12}>
          <Box row g={14} ai="stretch"><Thumb /><Box f g={2}><T s="small" soft>{`${dateIn(day as 'Thu', 1)}${weeks > 1 ? ` to ${dateIn(day as 'Thu', weeks)}` : ''}`}</T><T s="head" head>{b.d.name}</T><T soft>{`${plural(items.length, 'movement')}, ${about(items)}${weeks > 1 ? `. ${Cap(inWords(weeks))} weeks, as the card says` : ''}`}</T></Box></Box>
          <T soft>Saved with the photo of the card. Nothing starts until you press Start on the day.</T>
          {asks.length ? <Box bg={l.quiet} r={l.round} p={16} g={4}><T b>To ask your trainer</T>{asks.map((a) => <T key={a}>{a}</T>)}</Box> : null}
          <Box row wrap g={18}><Link label="Open it" onPress={() => go('read')} testID="tbw-open" /><Link label="Make a copy" onPress={() => { b.change({ name: `${b.d.name}, copy` }); go('read'); }} /></Box>
        </Box></Arrive>
      ) : (
        <Box g={14}>
          <T s="head" head>Thursday is open</T>
          <Tap testID="tbw-sheet" label="Use a sheet from your trainer" onPress={() => go('photo')} row g={16} bg={l.quiet} r={l.round + 4} p={16} down={l.quietDown}><Thumb /><Box f g={2}><T s="name">Have it on paper?</T><T soft>Take a picture of your trainer’s sheet. You check what I read.</T></Box><Ico name="chevron-right" c={l.soft} /></Tap>
          <T s="small" soft>You can also share a photo to Form from your pictures. The photo stays with the workout and is seen by nobody else.</T>
        </Box>
      )}
    </Page>
  );
  if (at === 'photo' || at === 'cut') {
    const cut = at === 'cut';
    return (
      <Page g={14} head={<Bar back={() => go('plan')} title="Your sheet" />} foot={cut ? <><Btn testID="tbw-again" label="Take it again" onPress={() => { setSeen(0); setLost(false); setWeeks(4); go('photo'); }} /><Btn kind="plain" label="Go on with week 1" testID="tbw-three" onPress={() => { setLost(true); setWeeks(1); go('ask'); }} /></> : <><Btn testID="tbw-shoot" label={reading ? 'Reading the card' : 'Use this photo'} off={reading} onPress={() => setReading(true)} /><Btn kind="plain" label="Choose another" onPress={() => go('cut')} testID="tbw-other" /></>}>
        <Box bg={paper.table} r={l.round + 4} py={room.low ? 16 : 30} px={14} clip h={cut ? 296 : undefined}><Card seen={cut ? 0 : seen} cut={cut} /></Box>
        {cut ? <Box g={4}><T s="head" head>The bottom is cut off</T><T soft>I can read all five movements. What the card says about the later weeks is not in the picture.</T></Box>
          : <T soft>{seen && reading ? `${plural(seen, 'line')} read` : 'All four corners are in the picture, so I can read the whole card. I will show you every line, and ask about the ones I am not sure of.'}</T>}
      </Page>
    );
  }
  if (at === 'ask') {
    const ask = QUESTIONS[q], answer = (to: Partial<Item>) => { b.change((d) => ({ items: patch(d.items, ask.line, to) })); if (q + 1 < QUESTIONS.length) setQ(q + 1); else { setOpen(null); go('read'); } };
    return (
      <Page g={18} head={<Bar back={() => (q ? setQ(q - 1) : go('photo'))} title={`${q + 1} of ${QUESTIONS.length} to check`} right={<Link label="Skip" soft onPress={() => (q + 1 < QUESTIONS.length ? setQ(q + 1) : go('read'))} testID="tbw-skip" />} />}>
        <Closer line={ask.line} />
        <Arrive key={ask.line}><Box g={14}><T s="lead" head live>{ask.says}</T><Box g={8}>{ask.answers.map((a, i) => <Btn key={a.label} testID={`tbw-answer-${i + 1}`} kind="line" label={a.label} onPress={() => answer(a.to)} />)}</Box></Box></Arrive>
        <Typed place={ask.line === 'c2' ? 'Or type the weight' : 'Or say what it is'} onSend={(w) => { const n = Number(/\d+/.exec(w)?.[0]); if (ask.line === 'c2' && n) answer({ load: n }); else if (ask.line === 'c5' && n) answer({ amount: n }); else answer({ words: w }); }} />
        <T s="small" soft>{`The other ${inWords(CARD.length - QUESTIONS.length)} lines were clear. You see them next.`}</T>
      </Page>
    );
  }
  if (at === 'weeks') return (
    <Page g={18} head={<Bar back={() => go('read')} title="Days and weeks" />} foot={<Btn testID="tbw-save" label={weeks > 1 ? `Save ${inWords(weeks)} weeks` : 'Save'} onPress={() => go('saved')} />}>
      <T s="head" head>{lost ? 'Week 1 is all I could read' : 'The card has four weeks on it'}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -l.side, flexGrow: 0 }} contentContainerStyle={[st.aside, { paddingHorizontal: l.side }]}>
        {Array.from({ length: lost ? 1 : 4 }, (_, w) => (
          <Box key={w} w={244} bg={w && weeks === 1 ? l.quiet : l.wash} op={w && weeks === 1 ? 0.5 : 1} r={l.round + 2} p={16} g={6}><T b>{`Week ${w + 1}`}</T><T s="small" soft>{dateIn(day as 'Thu', w + 1)}</T>
            {items.map((x) => { const c = lineOf(x.key), reps = c?.weeks[w], up = w > 0 && c && reps !== c.weeks[w - 1]; return <Box key={x.key} row jc="space-between" g={8}><T s="small" f lines={1}>{moveOf(x.move).name}</T><T s="small" b={!!up} c={up ? l.main : undefined}>{`${x.sets} × ${reps ?? x.amount}`}</T></Box>; })}
          </Box>
        ))}
      </ScrollView>
      <T s="small" soft>{lost ? 'These are your trainer’s numbers for the first week. The other weeks stay empty until you can show them to me.' : 'These are your trainer’s numbers, worked out from the two lines at the foot of the card. Form adds nothing to them.'}</T>
      {lost ? <Box self="flex-start"><Link testID="tbw-rest" label="Photograph the rest" onPress={() => { setLost(false); setWeeks(4); setSeen(0); go('photo'); }} /></Box> : <Box row wrap g={8}><Chip label="Use all four" on={weeks > 1} onPress={() => setWeeks(4)} /><Chip label="Only the first week" on={weeks === 1} onPress={() => setWeeks(1)} testID="tbw-one" /></Box>}
      <Box g={8}><T b>Which day?</T><Week on={day as 'Thu'} onPick={setDay} /></Box>
    </Page>
  );
  const later = at === 'later';
  return (
    <Page r={rows} g={4} head={<Bar back={() => go(later ? 'saved' : 'ask')} title={later ? 'Week 2 of 4' : 'What I read'} right={<T s="small" soft>{about(items)}</T>} />} foot={<Btn testID="tbw-next" label={later ? 'Save from week 2 on' : 'Next: days and weeks'} onPress={() => go(later ? 'saved' : 'weeks')} />}>
      <Input s="title" face="title" value={b.d.name} onChangeText={(name) => b.change({ name })} accessibilityLabel="Name of the workout" testID="tbw-name" />
      <T soft>{later ? 'Week 1 is done and stays as it was. The card never changes: your own numbers stand beside it.' : 'Each movement keeps its line from the card. Tap one to change it.'}</T>
      <Changed b={b} at="gap0" />
      {items.map((x, i) => { const c = lineOf(x.key), on = open === x.key, first = c ? START[c.id] : undefined, diff = !!c && later && x.key === 'c1' ? x.load !== first?.load : !!c && first?.load !== undefined && first.load !== null && x.load !== first.load; return rows.row(x.key, (
        <Box key={x.key} py={8}>
          <Box row ai="flex-start"><Tap testID={`tbw-row-${i + 1}`} label={`${moveOf(x.move).name}, ${say(x)}`} expanded={on} onPress={() => setOpen(on ? null : x.key)} f g={6} py={4} down={l.quiet} r={l.small}>
            {c ? <Strip c={c} /> : <T s="small" soft>Your own addition</T>}
            <Box><T s="name">{moveOf(x.move).name}</T><T soft>{`${say(x)}${x.pair ? ', back to back' : ''}`}{diff ? <T c={l.main} b>{`  Card says ${first?.load} lb`}</T> : null}</T></Box>
          </Tap>{rows.dots(x.key, i)}</Box>
          {on ? <Arrive><Box g={6} pt={8} pb={6}><Numbers x={x} on={(f, by) => b.num(x.key, f, by)} /><Box row wrap g={18}>{c && diff ? <Link s="small" label="Back to the card" onPress={() => b.change({ items: patch(items, x.key, first ?? {}) }, 'Back to the card’s number', x.key)} testID="tbw-card" /> : null}{i < items.length - 1 ? <Link s="small" label={x.pair && items[i + 1]?.pair === x.pair ? 'Do them one at a time' : 'Back to back with the next'} onPress={() => b.change({ items: join(items, x.key) }, 'Changed how these two are done', x.key)} testID="tbw-pair" /> : null}<Link s="small" soft label="Leave this line out" testID="tbw-drop" onPress={() => { setOut([...out, x.key]); b.change({ items: remove(items, x.key) }, `Left out ${moveOf(x.move).low}`, `gap${i}`); }} /></Box></Box></Arrive> : null}
          <Changed b={b} at={x.key} />{b.at === `gap${i + 1}` ? <Changed b={b} at={b.at} /> : null}
        </Box>)); })}
      <Changed b={b} at="list" />
      {later || hush ? null : <Box pt={12}><Coach items={items} onAct={(a, w) => b.act(a, w)} says={gap ? `Nothing on this card ${GAPS[gap].verb}. Your trainer may have a reason. Worth asking?` : 'Everything on the card is in here.'} answers={gap ? [{ label: 'Note it, I will ask', go: () => { setAsks([...asks, `Is there a reason nothing ${GAPS[gap].verb}?`]); setHush(true); }, testID: 'tbw-ask-trainer' }, { label: `Add ${moveOf(GAPS[gap].moves[0]).low}`, go: () => b.change({ items: add(items, GAPS[gap].moves[0]) }, 'Added one of your own', 'list'), testID: 'tbw-gap-add' }] : [{ label: 'Looks right', go: () => setHush(true) }]} /></Box>}
      {asks.length ? <Arrive><Box bg={l.quiet} r={l.round} p={16} mt={12} g={2}><T b>To ask your trainer</T>{asks.map((a) => <T key={a}>{a}</T>)}<Box self="flex-start"><Link s="small" soft label="Take the note off" onPress={() => { setAsks([]); setHush(false); }} /></Box></Box></Arrive> : null}
    </Page>
  );
}

const Mono = ({ c, strong, dim, children }: { c?: string; strong?: boolean; dim?: boolean; children: ReactNode }) => <T s="small" lines={1} c={c ?? (dim ? paper.faint : paper.ink)} style={[paper.print, { fontFamily: strong ? paper.monoStrong : paper.mono }]}>{children}</T>;
/** The one smudge on the card. */
const Smudge = () => <Box w={22} h={12} r={6} bg={paper.faint} op={0.45} ml={-4} />;
function CardRow({ c, cut, tick, dim }: { c: CardLine; cut?: boolean; tick?: boolean; dim?: boolean }) {
  const l = useLook();
  return <Box row h={ROW} px={12} g={8} op={dim ? 0.38 : 1}><Box w={24}><Mono dim>{c.label}</Mono></Box><Box f><Mono strong>{c.text}</Mono></Box><Box w={42}><Mono>{c.numbers}</Mono></Box><Box w={34} row><Mono>{c.at}</Mono>{c.smudged ? <Smudge /> : null}</Box><Box w={20} ai="center">{tick ? <Ico name="check" s={16} c={l.main} /> : null}</Box></Box>;
}
/** The card itself, as a photo would show it. */
function Card({ seen = 0, cut, focus }: { seen?: number; cut?: boolean; focus?: string }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="A photo of a printed training card with five movements" style={{ backgroundColor: paper.paper, boxShadow: paper.shade, transform: [{ rotate: focus ? '0deg' : '-0.8deg' }, { translateY: cut ? 6 : 0 }] } as object}>
      <Box px={12} pt={14} pb={8} row jc="space-between"><Mono strong>TRAINING CARD</Mono><Mono dim>JAN, 4 WKS</Mono></Box>
      {CARD.map((c, i) => <CardRow key={c.id} c={c} cut={cut} tick={i < seen} dim={!!focus && focus !== c.id} />)}
      <Box px={12} pt={8} pb={12} g={2}><Mono dim>WK1 AS SHOWN. WK2 SAME REPS.</Mono><Mono dim>WK3 +2. WK4 EASIER, -2.</Mono></Box>
    </View>
  );
}
/** The same card, closer, with one line in the middle. */
function Closer({ line }: { line: string }) {
  const l = useLook(), i = CARD.findIndex((c) => c.id === line), y = useGlide(-(44 + ROW * i + ROW / 2) * 1.12 + 82);
  return <Box h={164} bg={paper.table} r={l.round + 4} clip><Animated.View style={[st.over, { top: 0, bottom: undefined, transform: [{ translateY: y }, { scale: 1.12 }], transformOrigin: 'top center' } as object]}><Card focus={line} /></Animated.View></Box>;
}
/** One line cut out of the card. */
function Strip({ c }: { c: CardLine }) {
  return <View style={[st.mark, { backgroundColor: paper.paper, boxShadow: '0 1px 4px #1c2c3b26', alignSelf: 'flex-start' } as object]}><Box row g={10}><Mono dim>{c.label}</Mono><Mono strong>{c.text}</Mono><Mono>{c.numbers}</Mono><Box row><Mono>{c.at}</Mono>{c.smudged ? <Smudge /> : null}</Box></Box></View>;
}
function Thumb() { const l = useLook(); return <View style={{ backgroundColor: paper.paper, boxShadow: '0 2px 8px #1c2c3b26' } as object}><Box w={54} h={70} p={8} g={5}>{[0.8, 1, 0.7, 0.9, 0.6].map((w, i) => <Box key={i} h={4} r={2} bg={i ? l.quietDown : l.soft} w={`${w * 100}%` as `${number}%`} />)}</Box></View>; }
export function Typed({ place, onSend }: { place: string; onSend: (words: string) => void }) {
  const l = useLook(), [w, setW] = useState(''), send = () => { if (w.trim()) { onSend(w.trim()); setW(''); } };
  return <Box row bw={1.5} bc={l.edge} r={26} pl={18} pr={4} minH={52}><Input testID="tbw-typed" value={w} onChangeText={setW} onSubmitEditing={send} placeholder={place} accessibilityLabel={place} style={st.fill} /><Tap label="Send" onPress={send} w={44} h={44} r={22} ai="center" jc="center" down={l.quiet}><Ico name="send" s={19} c={w.trim() ? l.main : l.soft} /></Tap></Box>;
}
