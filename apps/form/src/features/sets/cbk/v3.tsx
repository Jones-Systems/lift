// 3. The date at the top is the way back. Press it, pick a day, and the page itself becomes that day's page, with today's numbers.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieces, TODAY, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, Panel, reveal, Row, st, T, useKit } from './kit';
import { at, cap, changesIn, dayName, differences, has, list, NORMAL, NOW, pageOn, restorePiece, same, storyFor, weekday, when, type Arrangement, type DeviceId } from './model';
import { pieceKey, Pieces } from './pieces';
import { useStore } from './store';
import { gaps, radii, sizes } from './tokens';
import type { VersionProps } from './versions';

const FIRST = 7, CELL = 54;
export function V3({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store), { arr } = app, { skin, gutter, empty, scale, short, width, roomy } = useKit();
  const [open, setOpen] = useState(['picked', 'devices', 'new-phone', 'normal'].includes(state)), [device, setDevice] = useState<DeviceId>(state === 'devices' ? 'tablet' : 'phone'), [day, setDay] = useState(state === 'picked' ? 21 : state === 'devices' ? 27 : state === 'normal' || state === 'new-phone' ? 28 : NOW);
  const [one, setOne] = useState(false), [note, setNote] = useState<{ text: string; id: PieceId | null } | null>(null), strip = useRef<ScrollView>(null);
  const here = device === 'phone' && day === NOW, page: Arrangement = here ? arr : day < FIRST + 1 ? NORMAL : day === NOW ? store.now.tablet : pageOn(store.log, day, device), diff = differences(arr, page);
  const days = empty ? [NOW] : Array.from({ length: NOW - FIRST + 1 }, (_, i) => FIRST + i), cell = CELL * Math.min(scale, 1.2);
  useEffect(() => { if (open) { const id = setTimeout(() => strip.current?.scrollTo({ x: Math.max(0, days.indexOf(day) * (cell + 4) - width * 0.42), animated: false }), 30); return () => clearTimeout(id); } return undefined; }, [open, device]);
  /** A day opens at what is different about it. */
  const spot = diff.map((d) => d.id).filter((id) => has(page, 'today', id)).sort((a, b) => at(page, 'today', a) - at(page, 'today', b))[0];
  useEffect(() => { if (open && !here && spot) reveal(pieceKey('today', spot), 180, 'start'); }, [open, day, device]);
  const pick = (next: number) => { setDay(next); setOne(false); setNote(null); };
  const use = (next: Arrangement, text: string, id: PieceId | null = null) => { store.change({ phone: next }, text); setNote({ text, id }); setDevice('phone'); setDay(NOW); setOne(false); setOpen(false); reveal(pieceKey('today', id ?? 'workout'), 120); };
  const name = day <= FIRST ? 'How it came' : here ? TODAY : dayName(day), whose = device === 'tablet' ? 'your tablet' : state === 'new-phone' && same(arr, NORMAL) ? 'your old phone' : '';

  const title = (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}. ${open ? 'Close the days' : 'See this page on an earlier day'}`} accessibilityState={{ expanded: open }} onPress={() => { if (open) { setDay(NOW); setDevice('phone'); setOne(false); } setOpen(!open); }} style={({ pressed }) => [s.title, pressed && st.pressed]} testID="cbk-date">
      <Row gap={6}><T k="strong" s={17} most={1.3}>{name}</T><Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={skin.accent} /></Row>
      <T s={16} c="soft" most={1.2}>{here ? (empty ? 'New account · sample' : 'Sample numbers') : whose ? `As it looked on ${whose}` : 'As it looked, with today’s numbers'}</T>
    </Pressable>
  );
  const head = open ? (
    <View style={[s.head, { backgroundColor: skin.bg }]}>
      {empty ? <T s={16} c="soft" style={{ paddingHorizontal: gutter, paddingBottom: gaps.s6 }}>Your days collect here from today. Nothing has changed yet, so there is nothing to go back to.</T> : <>
        <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={st.grow} contentContainerStyle={{ paddingHorizontal: gutter, gap: gaps.s4 }}>
          {days.map((d) => { const on = d === day, marks = store.log.filter((e) => e.day === d && e.device === device).length, first = d === FIRST; return (
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={first ? 'How it came' : `${dayName(d)}${marks ? ', you changed this page' : ''}`} onPress={() => pick(d)} style={({ pressed }) => [s.day, { width: first ? cell * 1.5 : cell, backgroundColor: on ? skin.mark : 'transparent' }, pressed && st.pressed]}>
              <T s={16} c={on ? 'ink' : 'soft'} most={1.2} center>{first ? 'How it' : weekday(d).slice(0, 3)}</T><T k={on || first ? 'strong' : 'text'} s={first ? 16 : 19} c={first ? 'soft' : 'ink'} most={1.2} center>{first ? 'came' : String(d)}</T>
              <View style={[s.dot, { backgroundColor: marks ? skin.accent : 'transparent' }]} />
            </Pressable>
          ); })}
        </ScrollView>
        <Row gap={8} wrap style={{ paddingHorizontal: gutter }}><Chip radio label={state === 'new-phone' && same(arr, NORMAL) ? 'Old phone' : 'This phone'} on={device === 'phone'} onPress={() => { setDevice('phone'); setNote(null); }} /><Chip radio label="Tablet" on={device === 'tablet'} onPress={() => { setDevice('tablet'); setNote(null); }} />{roomy || width < 390 ? null : <View style={s.key}><View style={[s.dot, { backgroundColor: skin.accent }]} /><T s={16} c="soft" most={1.2}>changed</T></View>}<Link label="Done" onPress={() => { setDay(NOW); setDevice('phone'); setOne(false); setOpen(false); }} style={s.done} testID="cbk-done" /></Row>
      </>}
    </View>
  ) : null;

  const made = store.log.filter((e) => e.day === day && e.device === device), gained = diff.filter((d) => d.kind === 'added'), lost = diff.filter((d) => d.kind === 'gone');
  const sentence = [gained.length ? `with ${list(gained.map((d) => pieces[d.id].inline))}` : '', lost.length ? `without ${list(lost.map((d) => pieces[d.id].inline))}` : ''].filter(Boolean).join(' and ') || (diff.length ? 'in a different order' : '');
  const dock = open && !here && !empty ? (
    <Panel>
      {diff.length === 0 ? <><T k="strong" s={18}>The same as now</T><T s={16} c="soft">Nothing on this page has changed since.</T></> : one ? <>
        <T k="strong" s={18}>Which one, and keep the rest?</T>
        <Row wrap gap={8}>{diff.map((d) => <Chip key={d.key} icon={d.kind === 'added' ? 'plus' : undefined} spoken={d.kind === 'added' ? `Bring ${pieces[d.id].inline} back` : undefined} label={d.kind === 'added' ? pieces[d.id].name : d.kind === 'gone' ? `Take ${pieces[d.id].inline} off` : `${pieces[d.id].name}, as it was`} onPress={() => use(restorePiece(arr, page, d.screen, d.id), d.kind === 'added' ? 'Only this came back. The rest stayed.' : `Only ${pieces[d.id].inline} changed. The rest stayed.`, has(page, 'today', d.id) ? d.id : null)} />)}</Row>
        <Link label="Back" icon="chevron-left" c="ink" onPress={() => setOne(false)} />
      </> : <>
        {short && roomy ? null : <T s={17}>{`${cap(device === 'tablet' ? 'your tablet' : day <= FIRST ? 'this page' : when(day))}${device === 'tablet' ? ` ${when(day)}` : ''}, ${sentence}.${made.length && !short ? ` That day: ${list(made.flatMap((e) => (e.text ? [e.text.replace(/^You /, 'you ')] : changesIn(e).map((d) => `you ${d.did}`))))}.` : ''}`}</T>}
        <Pair>{[<Btn key="a" soft small label={device === 'tablet' ? 'Use on my phone' : 'Make it like this'} onPress={() => use(page, device === 'tablet' ? 'This phone now has your tablet’s page. The tablet didn’t change.' : day <= FIRST ? 'Today is how it came.' : `Today looks like ${dayName(day)}.`)} testID="cbk-use" />, <Btn key="b" quiet small label="Just one thing" onPress={() => setOne(true)} />]}</Pair>
        {short ? null : <T s={16} c="soft">{roomy ? 'Only this phone’s page changes.' : `Only this phone changes. ${ONLY_PAGE.split('. ')[1]}`}</T>}
      </>}
    </Panel>
  ) : null;
  const today = <Pieces screen="today" arr={page} below={open} still={!here} marked ring={here ? (note?.id ? [note.id] : undefined) : diff.filter((d) => has(page, 'today', d.id)).map((d) => d.id)} under={({ id }, i) => (note && here && (note.id === id || (!note.id && i === 0)) ? <Changed text={note.text} onUndo={() => { store.undo(); setNote(null); }} onClose={() => setNote(null)} style={s.under} /> : !open && !note && i === 0 && state !== 'largest' ? <T s={16} c="soft" style={s.under}>{empty ? 'Press the date to see earlier days.' : 'Something missing? Press the date to see this page on an earlier day.'}</T> : null)} />;
  return <AppFrame app={app} title={title} head={head} dock={dock} today={today} shown={page} tint={!open} screenKey={`${device}${day}`} settings={<View style={s.settings}><T k="strong" s={19}>Earlier days</T><T s={16} c="soft">Press the date at the top of Today. Every day since 8 December is there, for this phone and for the tablet.</T><Link label="Show the days" after="chevron-right" onPress={() => { app.go('today'); setOpen(true); }} /></View>} />;
}
const s = StyleSheet.create({
  title: { minHeight: sizes.s48, justifyContent: 'center' }, head: { gap: gaps.s8, paddingBottom: gaps.s10 }, day: { minHeight: sizes.s70, borderRadius: radii.s18, alignItems: 'center', justifyContent: 'center', gap: gaps.s1 }, dot: { width: sizes.s7, height: sizes.s7, borderRadius: radii.s4 }, key: { flexDirection: 'row', alignItems: 'center', gap: gaps.s7, marginLeft: gaps.s6 },
  done: { marginLeft: 'auto' }, under: { marginTop: gaps.s8 }, settings: { gap: gaps.s8 },
});
