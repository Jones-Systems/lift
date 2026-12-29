// 9. Three weeks on one screen: a lane for every piece, full while it was on Today and empty while it was away. Press a lane or a day to take just that back.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieces, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, Page, useApp } from './frame';
import { Aside, Btn, Changed, Chip, Link, reveal, Rise, Row, st, T, useKit } from './kit';
import { at, cap, changesIn, count, dayName, has, list, lostIn, NOW, pageOn, rank, restorePiece, same, STORY, storyFor, takeBack, weekday, when, type Arrangement, type DeviceId } from './model';
import { pieceKey, Pieces } from './pieces';
import { useStore } from './store';
import { fades, gaps, radii, sizes, strokes } from './tokens';
import type { VersionProps } from './versions';

const FROM = 7, SPAN = NOW - FROM + 1;
type Run = { from: number; to: number };

export function V9({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store, { page: ['weeks', 'devices', 'new-phone'].includes(state) ? 'weeks' : null }), { arr } = app, { skin, gutter, empty, width, short, roomy } = useKit();
  const [sel, setSel] = useState<PieceId | null>(state === 'weeks' ? 'squat' : null), [day, setDay] = useState<number | null>(null), [tablet, setTablet] = useState(state === 'devices'), [note, setNote] = useState<{ text: string; id: PieceId | null } | null>(null);
  const wide = width - gutter * 2, unit = wide / SPAN, fresh = state === 'new-phone' && !store.canUndo;
  const onDay = (d: number, device: DeviceId): Arrangement => (d >= NOW && !fresh ? store.now[device] : pageOn(store.log, d, device));
  /** On a new phone the lanes still tell the old phone's story, until a page is chosen. */
  const told = fresh ? STORY.now.phone : arr;
  const phoneLog = store.log.filter((e) => e.device === 'phone'), ids = [...new Set([...Array.from({ length: SPAN }, (_, i) => onDay(FROM + i, 'phone')), ...(tablet ? Array.from({ length: SPAN }, (_, i) => onDay(FROM + i, 'tablet')) : []), arr].flatMap((a) => a.today.map((x) => x.id)))].filter((id) => id !== 'workout');
  const weight = (id: PieceId) => (has(onDay(NOW, 'phone'), 'today', id) ? 100 + at(onDay(NOW, 'phone'), 'today', id) : 0), sorted = [...ids].sort((a, b) => weight(a) - weight(b) || (lostIn(store.log, told, b)?.day ?? 0) - (lostIn(store.log, told, a)?.day ?? 0));
  const runs = (id: PieceId, device: DeviceId): Run[] => { const out: Run[] = []; for (let d = FROM; d <= NOW; d++) { if (!has(onDay(d, device), 'today', id)) continue; const last = out[out.length - 1]; if (last && last.to === d) last.to = d + 1; else out.push({ from: d, to: d + 1 }); } return out; };
  const dots = (id: PieceId, device: DeviceId) => store.log.filter((e) => e.device === device && e.day >= FROM && changesIn(e).some((c) => c.id === id && (c.kind === 'moved' || c.kind === 'sized'))).map((e) => e.day);
  const days = [...new Set(phoneLog.map((e) => e.day))].reverse(), made = day === null ? [] : phoneLog.filter((e) => e.day === day);
  const act = (next: Arrangement, text: string, id: PieceId | null) => { store.change({ phone: next }, text); setNote({ text, id }); setDay(null); setSel(id); };
  const undo = () => { store.undo(); setNote(null); };

  const track = (id: PieceId, device: DeviceId) => (
    <View style={[s.track, device === 'tablet' && s.thin, { backgroundColor: skin.tint }]}>
      {runs(id, device).map((r) => <View key={r.from} style={[s.run, { left: (r.from - FROM) * unit, width: (r.to - r.from) * unit - (r.to > NOW ? 0 : 2), backgroundColor: skin.accent, opacity: device === 'tablet' ? 0.42 : 1 }]} />)}
      {dots(id, device).map((d, i) => <View key={`${d}${i}`} style={[s.dot, device === 'tablet' && s.dotThin, { left: (d - FROM + 0.5) * unit - 3, backgroundColor: skin.onAccent }]} />)}
      {day !== null ? <View style={[s.mark, { left: (day - FROM) * unit, width: unit, borderColor: skin.ink }]} /> : null}
    </View>
  );
  const lane = (id: PieceId) => {
    const here = has(onDay(NOW, 'phone'), 'today', id), lost = lostIn(store.log, told, id), on = sel === id, away = lost ? NOW - lost.day : 0, last = [...phoneLog].reverse().find((e) => e.kind === 'change' && changesIn(e).some((c) => c.id === id)), can = last && !same(takeBack(arr, last), arr);
    return (
      <View key={id} style={[s.lane, on && { backgroundColor: skin.sand }]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${pieces[id].name}, ${here ? 'on Today' : `away ${away} days`}`} onPress={() => { setSel(on ? null : id); setDay(null); setNote(null); }} style={({ pressed }) => [s.press, pressed && st.pressed]} testID={`cbk-lane-${id}`}>
          <Row gap={8}><T k="strong" s={17} style={st.fill}>{pieces[id].name}</T><T k={here ? 'text' : 'strong'} s={16} c={here ? 'soft' : 'accent'}>{here ? cap(rank(at(onDay(NOW, 'phone'), 'today', id))) : lost ? (away ? `Away ${away} days` : 'Away') : has(store.now.tablet, 'today', id) ? 'Tablet only' : 'Not here'}</T></Row>
          {track(id, 'phone')}{tablet ? track(id, 'tablet') : null}
        </Pressable>
        {on ? <Rise style={s.more}>
          {note ? <Changed text={note.text} onUndo={undo} /> : null}
          {note ? null : <T s={16}>{lost ? `You put it away ${when(lost.day)} at ${lost.time}. It was ${rank(at(lost.before, 'today', id))} on Today.` : last ? `Last change ${when(last.day)}: you ${list(changesIn(last).filter((c) => c.id === id).map((c) => c.did))}.` : here ? 'You haven’t changed this one.' : 'You added this on the tablet on Sunday.'}</T>}
          {note ? null : <Row wrap gap={18}>{lost ? has(arr, 'today', id) ? null : <Btn soft small label="Bring it back" onPress={() => act(restorePiece(arr, lost.before, 'today', id), `Back, ${rank(at(lost.before, 'today', id))} on Today.`, id)} testID="cbk-bring" /> : can && last ? <Btn soft small label={changesIn(last)[0].kind === 'added' ? 'Take it off again' : 'Put it as it was'} onPress={() => act(takeBack(arr, last), 'As it was. The rest stayed.', id)} /> : !here ? <Btn soft small label="Have it here" onPress={() => act(restorePiece(arr, has(store.now.tablet, 'today', id) ? store.now.tablet : STORY.now.phone, 'today', id), 'On this phone now.', id)} /> : null}</Row>}
          {note && has(arr, 'today', id) ? <Link label="Show me on Today" after="chevron-right" onPress={() => { app.go('today'); reveal(pieceKey('today', id), 200); }} /> : null}
        </Rise> : null}
      </View>
    );
  };
  const awayNow = sorted.filter((id) => !has(told, 'today', id) && lostIn(store.log, told, id)).length, normal = phoneLog[phoneLog.length - 1];
  const stat = (n: number, words: string) => <View style={st.fill}><T k="num" s={short ? 28 : 36} most={1.3}>{String(n)}</T><T s={16} c="soft" most={1.2}>{words}</T></View>;
  const weeks = (
    <Page onBack={() => app.open(null)}>
      {empty ? <><T k="title" s={26}>Nothing has changed yet.</T><T s={17}>From your first change, each piece gets a lane here that shows when it was on Today.</T></> : <>
        {fresh ? <View style={[s.fresh, { backgroundColor: skin.sand }]}><T k="strong" s={18}>This phone is new. Your three weeks came with you.</T><T s={16} c="soft">The page itself is as it came until you choose.</T><Row wrap gap={8}><Btn soft small label="Bring my page over" onPress={() => { store.change({ phone: STORY.now.phone }, 'Brought over from your old phone'); setNote({ text: 'This is the page from your old phone.', id: null }); app.go('today'); }} /><Btn quiet small label="Stay as it came" onPress={() => app.open(null)} /></Row></View>
          : <Row gap={12}>{stat(phoneLog.length, 'changes')}{stat(awayNow, awayNow === 1 ? 'piece away' : 'pieces away')}{stat(days.length, 'days with one')}</Row>}
        {note && !sel ? <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} /> : null}
        <Aside>{days.map((d) => <Chip key={d} radio label={d === NOW ? 'Today' : `${weekday(d).slice(0, 3)} ${d}`} spoken={d === NOW ? 'Today' : dayName(d)} on={day === d} onPress={() => { setDay(day === d ? null : d); setSel(null); setNote(null); }} />)}<Chip label={tablet ? 'Hide tablet' : 'Add tablet'} icon={tablet ? 'minus' : 'plus'} onPress={() => setTablet(!tablet)} /></Aside>
        {day !== null && made.length ? <Rise style={[s.fresh, { backgroundColor: skin.sand }]}>
          <T k="strong" s={18}>{day === NOW ? 'Today' : dayName(day)}</T>{made.map((e) => <T key={e.id} s={16}>{`${e.time}: ${e.text ? e.text.replace(/^You /, 'you ') : `you ${list(changesIn(e).map((c) => c.did))}`}.`}</T>)}
          <Row wrap gap={8}><Btn soft small label={made.length > 1 ? `Take back all ${count(made.length)}` : 'Take this back'} onPress={() => act(made[made.length - 1].kind === 'change' ? [...made].reverse().reduce(takeBack, arr) : made[0].before, `${day === NOW ? 'Today' : weekday(day)} is taken back. Other days stayed.`, null)} testID="cbk-day" />{day === NOW ? null : <Btn quiet small label="Whole page, day before" onPress={() => act(onDay(day - 1, 'phone'), `The page is as it was on ${dayName(day - 1)}.`, null)} />}</Row>
        </Rise> : null}
        <View><Row style={s.axis}><T s={16} c="soft" style={st.fill} most={1.2}>8 December</T>{tablet ? <Row gap={6}><View style={[s.chip, { backgroundColor: skin.accent }]} /><T s={16} c="soft" most={1.1}>Phone</T><View style={[s.chip, s.chipThin, { backgroundColor: skin.accent }]} /><T s={16} c="soft" most={1.1}>Tablet</T></Row> : <T s={16} c="soft" most={1.2}>Today</T>}</Row>{sorted.map(lane)}</View>
        <T s={16} c="soft">{`A dot is a move or a new size. Changes here are on this phone only. ${ONLY_PAGE}`}</T>
      </>}
    </Page>
  );
  const today = <Pieces screen="today" arr={arr} ring={note?.id ? [note.id] : undefined} under={({ id }, i) => (note && (note.id === id || (!note.id && i === 0)) ? <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} style={s.under} /> : i === 0 && normal?.kind === 'normal' ? <Changed text="This phone is back to normal. The tablet didn’t change." undo="Put mine back" onUndo={() => { store.change({ phone: normal.before }, 'Your own page is back'); setNote({ text: 'Your own page is back.', id: null }); }} style={s.under} /> : null)} />;
  const small = sorted.slice(0, 4);
  const dock = empty || note ? null : (
    <Pressable accessibilityRole="button" accessibilityLabel="What changed in the last three weeks" onPress={() => app.open('weeks')} style={({ pressed }) => [s.door, { marginHorizontal: gutter, backgroundColor: skin.mark }, pressed && st.pressed]} testID="cbk-weeks">
      {roomy ? null : <View style={s.tiny}>{small.map((id) => <View key={id} style={[s.tinyTrack, { backgroundColor: skin.panel }]}>{runs(id, 'phone').map((r) => <View key={r.from} style={[s.run, { left: ((r.from - FROM) / SPAN) * 74, width: ((r.to - r.from) / SPAN) * 74, backgroundColor: skin.accent }]} />)}</View>)}</View>}
      <View style={st.fill}><T k="strong" s={17}>Last three weeks</T><T s={16} c="soft">{`${phoneLog.length} changes, ${awayNow} ${awayNow === 1 ? 'piece' : 'pieces'} away`}</T></View><Icon name="chevron-right" size={20} color={skin.soft} />
    </Pressable>
  );
  return <AppFrame app={app} today={<>{today}{empty ? <T s={16} c="soft" style={{ paddingHorizontal: gutter, paddingTop: gaps.s14 }}>When you change this page, the last three weeks collect here.</T> : null}</>} dock={dock} pages={{ weeks }} settings={<View style={s.more}><T k="strong" s={19}>Your pages</T><Link label="See the last three weeks" after="chevron-right" onPress={() => app.open('weeks')} /></View>} />;
}
const s = StyleSheet.create({
  lane: { borderRadius: radii.s16, marginHorizontal: -gaps.s10, paddingHorizontal: gaps.s10 }, press: { minHeight: sizes.s56, justifyContent: 'center', gap: gaps.s6, paddingVertical: gaps.s8 }, track: { height: sizes.s14, borderRadius: radii.s7, overflow: 'hidden' }, thin: { height: sizes.s9 }, run: { position: 'absolute', top: 0, bottom: 0, borderRadius: radii.s7 }, dot: { position: 'absolute', top: sizes.s4, width: sizes.s6, height: sizes.s6, borderRadius: radii.s3 }, dotThin: { top: sizes.s1h5 }, mark: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: strokes.line, borderRightWidth: strokes.line },
  more: { gap: gaps.s8, paddingBottom: gaps.s12 }, axis: { minHeight: sizes.s26 }, chip: { width: sizes.s18, height: sizes.s14, borderRadius: radii.s7 }, chipThin: { height: sizes.s9, opacity: fades.p42, marginLeft: gaps.s8 }, fresh: { borderRadius: radii.s20, padding: gaps.s14, gap: gaps.s8 }, under: { marginTop: gaps.s8 },
  door: { flexDirection: 'row', alignItems: 'center', gap: gaps.s14, borderRadius: radii.s18, paddingHorizontal: gaps.s14, paddingVertical: gaps.s8, marginTop: gaps.s6 }, tiny: { width: sizes.s74, gap: gaps.s5 }, tinyTrack: { height: sizes.s6, borderRadius: radii.s3, overflow: 'hidden' },
});
