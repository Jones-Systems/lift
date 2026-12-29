// 4. Standard: collect it from what you have done. Past workouts lie side by side in Progress; a tap on a movement drops it
// into the new workout waiting at the foot of the screen. The numbers are your own from last time, and every time the
// workout comes back it starts from what you did the time before. Pattern: a music app, where a playlist grows out of
// what you played. New: after each round it offers what you really did as the next number.
import { useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { Arrive, Bar, Box, Btn, Changed, Chip, Coach, Ico, Input, Link, MoveRow, Numbers, Page, T, Tabs, Tap, useBuild, useItemRows, useLook, useRoom, Week, st, useTell } from './kit';
import { about, add, dateIn, dayOf, draft, gaps, GAPS, item, join, joined, list, moveOf, MOVES, PAST, patch, plural, remove, say, shift, weigh, type Day, type Done, type Item, type Session } from './model';

type At = 'progress' | 'mix' | 'saved' | 'later';
const keyOf = (s: Session, d: Done) => `${s.id}-${d.move}`;
const pick = (s: Session, i: number): Item => item(s.did[i].move, { ...s.did[i], key: keyOf(s, s.did[i]) });
const filled = () => [pick(PAST[0], 0), pick(PAST[0], 2), pick(PAST[1], 1), pick(PAST[1], 2)];
const from = (key: string) => { const s = PAST.find((x) => key.startsWith(`${x.id}-`)); return s ? { s, d: s.did.find((x) => keyOf(s, x) === key)! } : null; };

export function Take4({ state }: { state: string }) {
  const l = useLook(), room = useRoom(), full = ['some', 'mix', 'missing', 'when', 'saved', 'later'].includes(state), empty = state === 'empty';
  const b = useBuild(() => draft(full ? { items: state === 'some' ? filled().slice(0, 2) : filled(), name: state === 'some' ? '' : 'Thursday favorites', day: ['saved', 'later', 'when'].includes(state) ? 'Thu' : null, weeks: 0 } : {}), shift);
  const [at, go] = useState<At>(state === 'saved' ? 'saved' : state === 'later' ? 'later' : ['mix', 'missing', 'when'].includes(state) ? 'mix' : 'progress'), [open, setOpen] = useState<string | null>(null), [hush, setHush] = useState(false), [every, setEvery] = useState(true), [learned, setLearned] = useState<Record<string, 'new' | 'old'>>({}), [page, setPage] = useState(0), [other, setOther] = useState(false);
  useTell(at);
  const items = b.d.items, has = (key: string) => items.some((x) => x.key === key), rows = useItemRows(b, (k) => setOpen(open === k ? null : k)), strip = useRef<ScrollView>(null), wide = room.w - l.side * 2 - 30;
  const toggle = (s: Session, i: number) => { const key = keyOf(s, s.did[i]); if (has(key)) b.change({ items: remove(items, key) }); else b.change({ items: [...items.filter((x) => x.move !== s.did[i].move), pick(s, i)] }); };
  const missing = gaps(items).find((g) => g === 'pull' || g === 'push'), was = missing ? PAST.flatMap((s) => s.did.map((d, i) => ({ s, d, i }))).find((x) => GAPS[missing].moves.includes(x.d.move)) : undefined;

  if (at === 'progress') return (
    <Box f bg={l.paper}>
      <Page g={18} head={<Box minH={48} jc="center"><T b>Progress</T></Box>}>
        <T s="title" head>{empty ? 'Your workouts\nwill stand here.' : 'What you\nhave done.'}</T>
        {empty ? <Box g={10}><T soft>After your first workout you can build a new one from it. Until then, start with a few movements most people know.</T><Box>{['goblet-squat', 'push-up', 'bent-over-row', 'glute-bridge'].map((id) => { const mv = moveOf(id), mine = items.find((x) => x.move === id); return <MoveRow key={id} mv={mv} has={!!mine} onPress={() => b.change({ items: mine ? remove(items, mine.key) : add(items, id) })} testID={`tbw-add-${id}`} />; })}</Box></Box> : (
          <>
            <T soft>Tap what you want again. It goes into a new workout, with the numbers you did.</T>
            <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} snapToInterval={wide + 12} decelerationRate="fast" onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / (wide + 12)))} scrollEventThrottle={64} style={{ marginHorizontal: -l.side, flexGrow: 0 }} contentContainerStyle={[st.aside, { paddingHorizontal: l.side }]}>
              {PAST.map((s) => { const all = s.did.every((d) => has(keyOf(s, d))); return (
                <Box key={s.id} w={wide} bg={l.quiet} r={l.round + 6} px={16} pt={16} pb={8}>
                  <Box row jc="space-between" ai="flex-start"><Box f><T s="head" head>{s.day}</T><T soft>{`${s.date}. ${s.name}`}</T></Box><Link testID={`tbw-all-${s.id}`} label={all ? 'All in' : 'Take all'} off={all} s="small" onPress={() => b.change({ items: [...items.filter((x) => !s.did.some((d) => d.move === x.move)), ...s.did.map((_, i) => pick(s, i))] })} /></Box>
                  <Box pt={6}>{s.did.map((d, i) => { const key = keyOf(s, d), on = has(key), x = item(d.move, { ...d }); return <Tap key={key} testID={`tbw-take-${s.id}-${i + 1}`} role="checkbox" on={on} label={`${moveOf(d.move).name}, ${say(x)}`} onPress={() => toggle(s, i)} row g={12} minH={60} down={l.quietDown} r={l.small}><Box f><T s="name">{moveOf(d.move).name}</T><T s="small" soft>{moveOf(d.move).load === 'lb' ? say(x) : say(x)}</T></Box><Box w={34} h={34} r={17} ai="center" jc="center" bg={on ? l.main : l.raised}><Ico name={on ? 'check' : 'plus'} s={18} c={on ? l.onMain : l.main} /></Box></Tap>; })}</Box>
                </Box>); })}
            </ScrollView>
            <Box row jc="center" g={8}>{PAST.map((s, i) => <Tap key={s.id} label={`${s.day}, ${s.date}`} on={page === i} onPress={() => strip.current?.scrollTo({ x: i * (wide + 12), animated: !room.still })} minH={44} minW={44} ai="center"><T s="small" b={page === i} soft={page !== i} c={page === i ? l.main : undefined}>{s.date}</T></Tap>)}</Box>
          </>
        )}
      </Page>
      {items.length ? <Arrive from={40}><Tap testID="tbw-tray" label={`New workout, ${plural(items.length, 'movement')}. Open it`} onPress={() => go('mix')} row g={12} bg={l.wash} px={l.side} py={12} minH={70} down={l.quietDown}><Box f><T b>{`New workout, ${about(items)}`}</T><T s="small" soft lines={1}>{list(items.map((x) => moveOf(x.move).name))}</T></Box><Box bg={l.main} r={22} minH={44} px={18} jc="center"><T b c={l.onMain}>Open</T></Box></Tap></Arrive> : null}
      <Tabs at="progress" />
    </Box>
  );
  if (at === 'saved') return (
    <Page tabs={<Tabs at="plan" />} head={<Box minH={48} jc="center"><T b>Plan</T></Box>} g={18}>
      <Week on={b.d.day} busy={b.d.day ? { [b.d.day]: b.d.name } : {}} onPick={(day: Day) => { if (!b.d.day) b.change({ day }); }} />
      <Arrive><Box g={8}><T s="small" soft>{!b.d.day ? 'Not on a day yet. Tap one above when you know.' : every ? `Every ${dayOf(b.d.day).name}, until you stop it` : `${dayOf(b.d.day).name}, ${dateIn(b.d.day, 1)}`}</T><T s="title" head>{b.d.name || 'From your workouts'}</T><T soft>{`${plural(items.length, 'movement')}, ${about(items)}`}</T></Box></Arrive>
      <Box>{items.map((x) => <Box key={x.key} row jc="space-between" g={10} minH={44}><T f>{moveOf(x.move).name}</T><T soft>{say(x)}</T></Box>)}</Box>
      <T soft>{every && b.d.day ? `Saved. Each ${dayOf(b.d.day).name} opens with what you did the time before. It starts when you press Start.` : 'Saved. It starts when you press Start.'}</T>
      <Box row wrap g={18}><Link testID="tbw-open" label="Open it" onPress={() => go('mix')} /><Link label="Make another from it" testID="tbw-copy" onPress={() => { b.change({ name: `${b.d.name} 2`, day: null }); go('mix'); }} /></Box>
    </Page>
  );
  if (at === 'later') {
    const did: Record<string, number> = { [items[0]?.key ?? '']: 12, [items[2]?.key ?? '']: 11 };
    return (
      <Page g={6} head={<Bar back={() => go('saved')} title="Thursday, January 28" />} foot={<Btn testID="tbw-save" label="Keep it like this" onPress={() => go('saved')} />}>
        <T s="title" head>{b.d.name}</T><T soft>You have done it twice. Two numbers moved last Thursday. Next time can start from them, or from what it said before.</T>
        <Changed b={b} at="gap0" />
        {items.map((x, i) => { const now = did[x.key], state2 = learned[x.key]; return (
          <Box key={x.key} py={12} g={8}>
            <Box row jc="space-between" g={10}><T s="name" f>{moveOf(x.move).name}</T><T b={state2 === 'new'} c={state2 === 'new' ? l.main : l.soft}>{say(x)}</T></Box>
            {now && !state2 ? <Box g={8}><T soft>{`You did ${now} each set, not ${x.amount}.`}</T><Box row wrap g={8}><Chip role="button" testID={`tbw-use-${i + 1}`} label={`Start from ${now}`} onPress={() => { b.change({ items: patch(items, x.key, { amount: now }) }, `Next time starts at ${now}`, x.key); setLearned({ ...learned, [x.key]: 'new' }); }} /><Chip role="button" label={`Stay at ${x.amount}`} onPress={() => setLearned({ ...learned, [x.key]: 'old' })} /></Box></Box> : null}
            {b.at === x.key ? <Changed b={{ ...b, undo: () => { b.undo(); const { [x.key]: _, ...more } = learned; setLearned(more); } }} at={x.key} /> : null}
          </Box>); })}
        <Box pt={8} g={4}><T s="small" soft>January 14 and 21 stay in your history as you did them. To change the movements, open the workout.</T><Box self="flex-start"><Link label="Change the movements" onPress={() => go('mix')} testID="tbw-change" /></Box></Box>
      </Page>
    );
  }
  return (
    <Page r={rows} g={4} head={<Bar back={() => go('progress')} backLabel="Back to past workouts" title="New workout" right={<T s="small" soft>{items.length ? about(items) : ''}</T>} />}
      foot={<Btn testID="tbw-save" label={b.d.day ? (every ? `Save for every ${dayOf(b.d.day).name}` : `Save for ${dayOf(b.d.day).name}`) : 'Save without a day'} off={!items.length} onPress={() => go('saved')} />}>
      <Input s="title" face="title" testID="tbw-name" value={b.d.name} onChangeText={(name) => b.change({ name })} placeholder="Give it a name" accessibilityLabel="Name of the workout" />
      {items.length ? null : <Box g={8} py={12}><T soft>Nothing in here. Go back and tap a movement you want again.</T><Changed b={b} at="gap0" /></Box>}
      {items.length ? <Changed b={b} at="gap0" /> : null}
      {items.map((x, i) => { const on = open === x.key, src = from(x.key), own = !!src && (src.d.amount !== x.amount || src.d.load !== x.load || src.d.sets !== x.sets), two = joined(items, i); return rows.row(x.key, (
        <Box key={x.key}>
          <Box row><Tap testID={`tbw-row-${i + 1}`} label={`${moveOf(x.move).name}, ${say(x)}`} expanded={on} onPress={() => setOpen(on ? null : x.key)} f minH={64} py={8} down={l.quiet} r={l.small}><T s="name">{moveOf(x.move).name}</T><T s="small" soft>{`${say(x)}. ${own ? 'Your new numbers' : src ? `As on ${src.s.date}` : 'New to you'}`}</T></Tap>{rows.dots(x.key, i)}</Box>
          {on ? <Arrive><Box pb={10} g={8}><Numbers x={x} on={(f, by) => b.num(x.key, f, by)} /><Box row wrap g={18}>{own && src ? <Link s="small" label={`Back to ${src.s.date}`} onPress={() => b.change({ items: patch(items, x.key, { sets: src.d.sets, amount: src.d.amount, load: src.d.load }) })} /> : null}<Link s="small" soft label="Take it out" testID="tbw-drop" onPress={() => { setOpen(null); b.change({ items: remove(items, x.key) }, `Took out ${moveOf(x.move).low}`, `gap${i}`); }} /></Box></Box></Arrive> : null}
          <Changed b={b} at={x.key} />{b.at === `gap${i + 1}` ? <Changed b={b} at={b.at} /> : null}
          {i < items.length - 1 ? <Tap testID={`tbw-pair-${i + 1}`} label={two ? 'Done back to back. Tap to separate' : 'Tap to do these two back to back'} on={two} onPress={() => b.change({ items: join(items, x.key) })} row g={8} minH={44} self="flex-start" down={l.quiet} r={l.small}>{two ? <Box w={3} h={26} r={2} bg={l.main} /> : null}<T s="small" soft>{two ? 'Straight on.' : 'Rest.'}</T><T s="small" b c={l.main}>{two ? 'Rest between them' : 'Or go straight on'}</T></Tap> : null}
        </Box>)); })}
      <Changed b={b} at="list" />
      <Box self="flex-start" pt={6}><Link icon="plus" label={other ? 'Close the list' : 'Something you have not done yet'} onPress={() => setOther(!other)} testID="tbw-other" /></Box>
      {other ? <Arrive><Box>{MOVES.filter((mv) => !items.some((x) => x.move === mv.id) && !PAST.some((s) => s.did.some((d) => d.move === mv.id))).slice(0, 5).map((mv) => <MoveRow key={mv.id} mv={mv} onPress={() => { b.change({ items: add(items, mv.id) }, `Added ${mv.low}`, 'list'); setOther(false); }} testID={`tbw-new-${mv.id}`} />)}</Box></Arrive> : null}
      {hush || !items.length ? null : <Box pt={16}><Coach items={items} onAct={(a, w) => b.act(a, w)} says={was ? `You did a ${moveOf(was.d.move).low} on ${was.s.date}, ${weigh(item(was.d.move, { ...was.d }))}. Nothing in this one ${GAPS[missing!].verb}.` : items.every((x) => from(x.key)) ? 'All of these are movements you have done before.' : null} answers={was ? [{ label: 'Bring it over', testID: 'tbw-gap-add', go: () => b.change({ items: [...items, pick(was.s, was.i)] }, `Added from ${was.s.date}`, 'list') }, { label: 'Not this time', go: () => setHush(true) }] : items.every((x) => from(x.key)) ? [{ label: 'Good', go: () => setHush(true) }] : []} /></Box>}
      <Box pt={14} g={10}><T s="head" head>When should it come back?</T><Week on={b.d.day} onPick={(day: Day) => b.change({ day: b.d.day === day ? null : day })} /><Box row wrap g={8}><Chip label="Every week, no end" on={every} onPress={() => setEvery(true)} /><Chip label="Just once" on={!every} onPress={() => setEvery(false)} testID="tbw-once" /></Box>{every ? <T s="small" soft>Each time opens with the numbers you did the time before. Nothing goes up on its own.</T> : null}</Box>
    </Page>
  );
}
