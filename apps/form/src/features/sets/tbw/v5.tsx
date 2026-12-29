// 5. Refined: point at the body. The 3D person stands still and each part has its name beside it. You choose parts, then
// one page for each part shows one movement at a time, done by the same person. One question about how it should feel
// fills in all the numbers. At the end the person shows again, with what the workout reaches and what it does not.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Arrive, Bar, Box, Btn, Changed, Chip, Coach, Ico, Input, Link, Numbers, Page, st, T, Tabs, Tap, useBuild, useItemRows, useLook, useRoom, useTell } from './kit';
import { about, add, AREAS, Cap, dateIn, DAYS, dayOf, draft, inWords, item, join, joined, list, moveOf, MOVES, plural, remove, SAVED, say, shift, type Area, type Day, type Draft, type Item, type Move } from './model';
import { Figure } from './person/Figure';
import { DAYLIGHT } from './person/person';
import type { Place } from './person/figureProps';

type At = 'plan' | 'body' | 'part' | 'feel' | 'whole' | 'when' | 'saved' | 'later';
type Feel = 'easy' | 'middle' | 'hard';
const FEELS: readonly { id: Feel; name: string; note: string; to: (x: Item) => Partial<Item> }[] = [
  { id: 'easy', name: 'I could do several more', note: 'Two sets of each. Good for a new movement or a tired week.', to: (x) => ({ sets: 2, amount: moveOf(x.move).amount }) },
  { id: 'middle', name: 'I could do two or three more', note: 'Mostly three sets. A steady place to begin.', to: (x) => ({ sets: moveOf(x.move).sets, amount: moveOf(x.move).amount }) },
  { id: 'hard', name: 'That was close to my last', note: 'Fewer repetitions with more weight, and longer rests.', to: (x) => ({ sets: Math.min(4, moveOf(x.move).sets + 1), amount: Math.max(5, moveOf(x.move).amount - 2), rest: moveOf(x.move).rest + 30 }) },
];
/** Where each part's name stands beside the person, and the point on the body it belongs to. */
const FRONT: readonly { id: Area; place: Place; side: 'l' | 'r'; y: number }[] = [{ id: 'shoulders', place: 'shoulders', side: 'l', y: 0.1 }, { id: 'arms', place: 'elbows', side: 'l', y: 0.3 }, { id: 'hips', place: 'hips', side: 'l', y: 0.5 }, { id: 'chest', place: 'chest', side: 'r', y: 0.1 }, { id: 'back', place: 'spine', side: 'r', y: 0.27 }, { id: 'middle', place: 'middle', side: 'r', y: 0.44 }, { id: 'legs', place: 'knees', side: 'r', y: 0.66 }];
const forArea = (a: Area): readonly Move[] => { const all = MOVES.filter((x) => x.areas[0] === a), shown = all.filter((x) => x.figure), more = all.filter((x) => !x.figure); return [shown[0], more[0], ...shown.slice(1, 2), ...more.slice(1, 2)].filter((x): x is Move => !!x); };
const seed = (over: Partial<Draft> = {}) => draft({ items: join([item('romanian-deadlift'), item('side-leg-raise'), item('biceps-curl'), item('triceps-press-down')], '').map((x, i) => ({ ...x, key: `p${i}` })), name: 'Hips and arms', ...over });

export function Take5({ state }: { state: string }) {
  const l = useLook(), room = useRoom(), done = ['whole', 'gap', 'when', 'saved', 'later'].includes(state), [at, go] = useState<At>(({ body: 'body', chosen: 'body', part: 'part', feel: 'feel', whole: 'whole', gap: 'whole', when: 'when', saved: 'saved', later: 'later' } as Record<string, At>)[state] ?? 'plan');
  useTell(at);
  const b = useBuild(() => (done ? seed({ day: 'Thu', weeks: state === 'later' ? 6 : 1 }) : state === 'feel' ? seed() : draft()), shift), items = b.d.items, rows = useItemRows(b, (k) => setOpen(open === k ? null : k));
  const [areas, setAreas] = useState<readonly Area[]>(done || ['chosen', 'part', 'feel'].includes(state) ? ['hips', 'arms'] : []), [part, setPart] = useState(0), [n, setN] = useState(0), [feel, setFeel] = useState<Feel>('middle'), [open, setOpen] = useState<string | null>(null), [quiet, setQuiet] = useState(false), [scope, setScope] = useState<'on' | 'only'>('on'), [again, setAgain] = useState(0);
  const reach = AREAS.filter((a) => items.some((x) => moveOf(x.move).areas.includes(a.id))), out = AREAS.filter((a) => !reach.includes(a)), names = (a: readonly { name: string }[]) => list(a.map((x) => x.name.toLowerCase()));
  const area = areas[part], choices = area ? forArea(area) : [], mv = choices[Math.min(n, choices.length - 1)], mine = area ? items.filter((x) => choices.some((c) => c.id === x.move)) : [];
  const finish = () => { if (part + 1 < areas.length) { setPart(part + 1); setN(0); } else go('feel'); };

  if (at === 'plan') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={22}>
      <T s="title" head>Your workouts</T>
      <Box>{SAVED.map((w) => <Tap key={w.id} label={w.name} onPress={() => { b.change({ items: w.moves.map((id) => item(id)), name: `${w.name}, copy` }); setAreas([]); go('whole'); }} minH={76} bb={1} bc={l.line} row g={12} down={l.quiet}><Box f><T s="lead" face="title">{w.name}</T><T soft>{`${w.when}, ${inWords(w.moves.length)} movements`}</T></Box><Ico name="chevron-right" c={l.soft} /></Tap>)}</Box>
      <Tap testID="tbw-new" label="Make one for a part of the body" onPress={() => go('body')} bg={l.quiet} r={l.round} p={22} g={6} down={l.quietDown}><T s="head" head>Make a new one</T><T soft>Show me where you would like to work, and we choose the movements together.</T><Box row g={6} pt={6}><T b c={l.main}>Begin</T><Ico name="arrow-right" s={19} c={l.main} /></Box></Tap>
    </Page>
  );
  if (at === 'body') return (
    <Page g={10} pad head={<Bar back={() => go('plan')} />} foot={<Btn testID="tbw-next" off={!areas.length} label={areas.length ? `Next: ${list(areas.map((a) => AREAS.find((x) => x.id === a)!.name.toLowerCase()))}` : 'Choose one or two'} onPress={() => { setPart(0); setN(0); go('part'); }} />}>
      <T s="title" head>Where would you like to work?</T>
      <Body areas={areas} high={room.low ? 380 : 540} onPick={(a) => setAreas(areas.includes(a) ? areas.filter((x) => x !== a) : [...areas, a].slice(-3))} />
      {areas.length ? <T s="small" soft center live>{`${Cap(AREAS.find((x) => x.id === areas[0])!.name.toLowerCase())} come${areas[0] === 'back' || areas[0] === 'chest' || areas[0] === 'middle' ? 's' : ''} first. Up to three parts fit well.`}</T> : null}
    </Page>
  );
  if (at === 'part' && mv && area) {
    const inIt = items.find((x) => x.move === mv.id), areaName = AREAS.find((a) => a.id === area)!.name.toLowerCase();
    return (
      <Page g={14} head={<Bar back={() => (part ? (setPart(part - 1), setN(0)) : go('body'))} right={<T soft>{`${part + 1} of ${areas.length}`}</T>} />}
        foot={<><Btn testID="tbw-add" kind={inIt ? 'line' : 'main'} icon={inIt ? 'check' : undefined} label={inIt ? 'It is in. Take it out' : 'Add this one'} onPress={() => b.change({ items: inIt ? remove(items, inIt.key) : add(items, mv.id) })} />{mine.length ? <Btn testID="tbw-done" kind={inIt ? 'main' : 'plain'} label={part + 1 < areas.length ? `Go on to ${AREAS.find((a) => a.id === areas[part + 1])!.name.toLowerCase()}` : 'Go on'} onPress={finish} /> : null}</>}>
        <T s="title" head>{`For your ${areaName}`}</T>
        {mv.figure ? <Box h={room.low ? 210 : 300} mx={-l.side} bg={l.quiet}><Figure move={mv.figure} at={0.5} person={DAYLIGHT} still={room.still} again={again} label={`${mv.name}, shown by the 3D person`} />{room.still ? null : <Box style={{ position: 'absolute', right: 10, bottom: 6 } as object}><Link s="small" label="Show it again" onPress={() => setAgain(again + 1)} /></Box>}</Box> : <Box h={room.low ? 90 : 130} mx={-l.side} px={l.side} bg={l.quiet} jc="center"><T s="lead" face="italic" soft>{mv.small ? 'A small, quiet movement. You will feel it more than you see it.' : 'You know this one from everyday life.'}</T></Box>}
        <Arrive key={mv.id}><Box g={4}><T s="head" head>{mv.name}</T><T s="lead" soft>{mv.about}</T></Box></Arrive>
        <Box row jc="space-between"><Link testID="tbw-prev" icon="chevron-left" label="Before" soft off={n === 0} onPress={() => setN(n - 1)} /><T soft>{`${n + 1} of ${choices.length}`}</T><Link testID="tbw-another" label="Show me another" off={n + 1 >= choices.length} onPress={() => setN(n + 1)} end /></Box>
        {mine.length ? <T s="small" soft live>{`Chosen so far: ${list(mine.map((x) => moveOf(x.move).name.toLowerCase()))}.`}</T> : null}
      </Page>
    );
  }
  if (at === 'feel' || at === 'part') return (
    <Page g={20} head={<Bar back={() => { setPart(Math.max(0, areas.length - 1)); go('part'); }} />} foot={<Btn testID="tbw-next" label="Next" onPress={() => { const f = FEELS.find((x) => x.id === feel)!; b.change((d) => ({ items: d.items.map((x) => ({ ...x, ...f.to(x) })), name: d.name || Cap(list(areas.map((a) => AREAS.find((x) => x.id === a)!.name.toLowerCase()))) })); go('whole'); }} />}>
      <T s="title" head>How should the end of a set feel?</T>
      <T soft>This one answer sets the sets, repetitions and rests. The weights you choose on the day, by how it feels.</T>
      <Box g={10}>{FEELS.map((f) => { const on = f.id === feel; return <Tap key={f.id} testID={`tbw-feel-${f.id}`} role="radio" on={on} label={`${f.name}. ${f.note}`} onPress={() => setFeel(f.id)} bg={on ? l.wash : l.raised} bw={1.5} bc={on ? l.main : l.line} r={l.round} px={20} py={16} g={4} down={l.quiet}><Box row g={10}><T s="lead" face="title" f>{f.name}</T>{on ? <Ico name="check" c={l.main} /> : null}</Box><T soft>{f.note}</T></Tap>; })}</Box>
    </Page>
  );
  if (at === 'when') return (
    <Page g={22} head={<Bar back={() => go('whole')} />} foot={<Btn testID="tbw-save" label="Save it" onPress={() => go('saved')} />}>
      <T s="title" head>When would you like it?</T>
      <Box>{DAYS.map((d) => { const on = b.d.day === d.id; return <Tap key={d.id} testID={`tbw-day-${d.id}`} role="radio" on={on} label={`${d.name}, ${d.date}${d.has ? `. ${d.has} is on this day` : ''}`} onPress={() => b.change({ day: d.id })} row g={12} minH={52} px={14} mx={-14} r={l.small} bg={on ? l.wash : undefined} down={l.quiet}><T s="lead" face="title" c={on ? l.main : undefined} f>{d.name}</T><T soft>{d.has ?? (on ? d.date : '')}</T>{on ? <Ico name="check" c={l.main} s={20} /> : null}</Tap>; })}</Box>
      <Box g={12}><T s="head" head>And after that?</T><Box row wrap g={8}>{([[1, 'Just this once'], [6, 'Every week for six weeks'], [12, 'Until I change it']] as const).map(([w, s]) => <Chip key={w} label={s} on={b.d.weeks === w} onPress={() => b.change({ weeks: w, rule: w > 1 ? 'reps' : 'same' })} testID={`tbw-weeks-${w}`} />)}</Box>{b.d.weeks > 1 ? <T s="small" soft>After each time, one question: how did the end of a set feel? Your answer decides whether the next week asks for a little more, the same, or less.</T> : null}</Box>
    </Page>
  );
  if (at === 'saved') { const day = dayOf(b.d.day ?? 'Thu'); return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={18}>
      <Arrive><Box g={8}><T s="lead" face="italic" soft>{b.d.weeks > 1 ? `${day.name}s from ${day.date}` : `${day.name}, ${day.date}`}</T><T s="title" head>{b.d.name}</T><T s="lead" soft>{`${Cap(inWords(items.length))} movements, ${about(items)}.`}</T></Box></Arrive>
      <Box>{items.map((x, i) => <Box key={x.key} py={10} bb={i < items.length - 1 ? 1 : 0} bc={l.line}><T s="lead" face="title">{moveOf(x.move).name}</T><T soft>{say(x)}</T></Box>)}</Box>
      <T soft>It is saved and waits for you. It starts when you press Start on the day.</T>
      <Box row wrap g={20}><Link testID="tbw-open" label="Change something" onPress={() => go('whole')} /><Link label="Make another like it" onPress={() => { b.change({ name: `${b.d.name}, another` }); go('body'); }} /></Box>
    </Page>); }
  const later = at === 'later';
  return (
    <Page r={rows} g={8} head={<Bar back={() => go(later ? 'saved' : 'feel')} right={<T soft>{about(items)}</T>} />} foot={<Btn testID="tbw-next" label={later ? (scope === 'on' ? 'Keep for the weeks ahead' : 'Keep for this Thursday') : 'Next: choose a day'} onPress={() => go(later ? 'saved' : 'when')} />}>
      {later ? <Box g={10} pb={8}><T s="title" head>{b.d.name}</T><T soft>You are in the third of six weeks. The two you finished stay in your history. What you change now is for:</T><Box row wrap g={8}><Chip label="This week and after" on={scope === 'on'} onPress={() => setScope('on')} /><Chip label={`Only ${dateIn('Thu', 3)}`} on={scope === 'only'} onPress={() => setScope('only')} testID="tbw-only" /></Box></Box> : <Input testID="tbw-name" s="title" face="title" value={b.d.name} onChangeText={(name) => b.change({ name })} accessibilityLabel="Name of the workout" placeholder="Name it" />}
      <Changed b={b} at="gap0" />
      {items.map((x, i) => { const on = open === x.key; return rows.row(x.key, (
        <Box key={x.key} py={6} bb={i < items.length - 1 && !joined(items, i) ? 1 : 0} bc={l.line}>
          <Box row><Tap testID={`tbw-row-${i + 1}`} label={`${moveOf(x.move).name}, ${say(x)}`} expanded={on} onPress={() => setOpen(on ? null : x.key)} f minH={62} py={6} down={l.quiet} r={l.small}><T s="lead" face="title">{moveOf(x.move).name}</T><T soft>{`${say(x)}${joined(items, i) ? ', then straight to' : ''}`}</T></Tap>{rows.dots(x.key, i)}</Box>
          {on ? <Arrive><Box g={6} pb={6}><Numbers x={x} on={(f, by) => b.num(x.key, f, by)} /><Box row wrap g={20}>{i < items.length - 1 ? <Link s="small" testID="tbw-pair" label={joined(items, i) ? 'One at a time' : 'Back to back with the next'} onPress={() => b.change({ items: join(items, x.key) })} /> : null}<Link s="small" soft testID="tbw-drop" label="Take it out" onPress={() => { setOpen(null); b.change({ items: remove(items, x.key) }, `Took out ${moveOf(x.move).name.toLowerCase()}`, `gap${i}`); }} /></Box></Box></Arrive> : null}
          <Changed b={b} at={x.key} />{b.at === `gap${i + 1}` ? <Changed b={b} at={b.at} /> : null}
        </Box>)); })}
      <Changed b={b} at="list" />
      {items.length ? null : <T soft>There is nothing in it now. Undo, or go back and choose again.</T>}
      {quiet || !items.length ? null : <Box pt={12}><Coach items={items} onAct={(a, w) => b.act(a, w)} place="Or tell Coach what you would like" says={out.length ? <Box g={4}><T s="lead" face="title">{`This reaches your ${names(reach)}.`}</T><T>{`Your ${names(out)} ${out.length > 1 ? 'have' : 'has'} no part in it. That is fine if another day looks after ${out.length > 1 ? 'them' : 'it'}.`}</T></Box> : 'This reaches every part of the body once.'} answers={out.length ? [{ label: 'Another day does', go: () => setQuiet(true), testID: 'tbw-fine' }, { label: `Add one for the ${out.find((a) => a.id === 'back')?.name.toLowerCase() ?? out[0].name.toLowerCase()}`, testID: 'tbw-gap-add', go: () => { const a = out.find((x) => x.id === 'back') ?? out[0]; b.change({ items: add(items, forArea(a.id)[0].id) }, `Added ${forArea(a.id)[0].name.toLowerCase()}`, 'list'); } }] : [{ label: 'Good', go: () => setQuiet(true) }]} /></Box>}
      {later ? null : <T s="small" soft>{`${plural(items.length, 'movement')}. Weights are open until the day.`}</T>}
    </Page>
  );
}
/** The person with a name beside each part. A thin line joins a name to its place; a chosen part is marked at both ends. */
function Body({ areas, high, onPick }: { areas: readonly Area[]; high: number; onPick: (a: Area) => void }) {
  const l = useLook(), room = useRoom(), w = room.w - l.side * 2, [spots, setSpots] = useState<Record<Place, readonly [number, number]> | null>(null), wide = room.w < 390 ? 106 : 114, tall = high / 540 < 0.8 ? 46 : 50;
  return (
    <View style={{ height: high, marginHorizontal: 0 }}>
      <View style={[st.over, { left: wide - 50, right: wide - 50 }]}><Figure move="calf-raise" at={0} quiet person={DAYLIGHT} still camera={{ yaw: 0.32, pitch: 0.05, zoom: 1.06 }} onPlaces={setSpots} label="A person standing, seen from the front" /></View>
      {spots ? <Svg style={st.over} width={w} height={high} pointerEvents="none">{FRONT.map((f) => { const [sx, sy] = spots[f.place] ?? [0.5, 0.5], x = wide - 50 + sx * (w - (wide - 50) * 2), y = sy * high, on = areas.includes(f.id), x1 = f.side === 'l' ? wide + 2 : w - wide - 2, y1 = f.y * high + tall / 2; return [<Line key={`${f.id}l`} x1={x1} y1={y1} x2={x} y2={y} stroke={on ? l.main : l.edge} strokeWidth={on ? 1.75 : 1} />, <Circle key={`${f.id}c`} cx={x} cy={y} r={on ? 6 : 3.5} fill={on ? l.main : l.paper} stroke={on ? l.paper : l.edge} strokeWidth={1.5} />]; })}</Svg> : null}
      {FRONT.map((f) => { const on = areas.includes(f.id), name = AREAS.find((a) => a.id === f.id)!.name; return <Tap key={f.id} testID={`tbw-area-${f.id}`} role="checkbox" on={on} label={name} onPress={() => onPick(f.id)} w={wide} minH={tall} r={tall / 2} ai="center" bw={1.5} bc={on ? l.main : l.line} bg={on ? l.main : l.raised} down={l.quietDown} style={{ position: 'absolute', top: f.y * high, [f.side === 'l' ? 'left' : 'right']: 0 } as object}><T face="title" s="name" c={on ? l.onMain : undefined}>{name}</T></Tap>; })}
    </View>
  );
}
