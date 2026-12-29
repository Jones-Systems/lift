// 4. One page, two moments. Flip the real page between before and now, and put single things back with the switch beside each, where it stands.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, useApp } from './frame';
import { Aside, Btn, Changed, Chip, Link, Panel, reveal, Row, st, T, useKit } from './kit';
import { at, cap, changesIn, count, differences, has, NORMAL, pageOn, placeFor, restorePiece, same, STORY, storyFor, when, type Arrangement, type Difference } from './model';
import { pieceKey, Pieces } from './pieces';
import { useStore } from './store';
import { gaps, paints, radii, sizes } from './tokens';
import type { VersionProps } from './versions';

type Against = 'week' | 'month' | 'normal' | 'tablet' | 'mine';
const names: Record<Against, string> = { week: 'Last Monday', month: '16 December', normal: 'How it came', tablet: 'The tablet', mine: 'Your own page' };

/** A plain switch: off is now, on is as it was. */
function Turn({ on, label, line, onPress, away }: { on: boolean; label: string; line: string; onPress: () => void; /** Stands in for a piece that isn't on the page. */ away?: boolean }) {
  const { skin } = useKit();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${label}, as it was. ${line}`} onPress={onPress} style={({ pressed }) => [s.turn, { backgroundColor: skin.mark }, pressed && st.pressed]}>
      <View style={st.fill}>{away ? <T k="strong" s={17}>{label}</T> : null}<T s={16} c={away ? 'soft' : 'ink'}>{line}</T></View>
      <View style={[s.track, { backgroundColor: on ? skin.accent : `${skin.soft}99` }]}><View style={[s.knob, { marginLeft: on ? 24 : 2 }]} /></View>
    </Pressable>
  );
}

export function V4({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store), { arr } = app, { skin, gutter, empty, roomy } = useKit();
  const kept = [...store.log].reverse().find((e) => e.kind === 'normal' && e.device === 'phone')?.before ?? STORY.now.phone, swapped = state === 'normal' || state === 'new-phone';
  const [on, setOn] = useState(state === 'comparing' || state === 'devices'), [against, setAgainst] = useState<Against>(state === 'devices' ? 'tablet' : swapped ? 'mine' : 'week'), [then, setThen] = useState<readonly string[]>([]), [side, setSide] = useState<'then' | 'now'>('now'), [note, setNote] = useState<{ text: string; id: PieceId | null } | null>(null);
  const bases: Record<Against, Arrangement> = { week: pageOn(STORY.log, 21), month: pageOn(STORY.log, 16), normal: NORMAL, tablet: store.now.tablet, mine: kept }, base = bases[against], diff = differences(base, arr).filter((d) => d.screen === 'today');
  const draft = diff.filter((d) => then.includes(d.key)).reduce((a, d) => restorePiece(a, base, d.screen, d.id), arr), before = side === 'then', shown = before ? base : draft, touched = !same(draft, arr);
  const choices: readonly Against[] = state === 'devices' ? ['tablet', 'week', 'month', 'normal'] : swapped || !same(kept, STORY.now.phone) ? ['mine', 'week', 'normal', 'tablet'] : ['week', 'month', 'normal', 'tablet'];
  const place = (id: PieceId) => placeFor(arr, has(arr, 'today', id) ? arr : base, 'today', id);
  /** Opens at the first difference, so the change is what you see. */
  useEffect(() => { const d = [...diff].sort((a, b) => place(a.id) - place(b.id))[0]; if (on && d) reveal(has(arr, 'today', d.id) ? pieceKey('today', d.id) : `cbk-line-${d.id}`, 160, 'start'); }, [on, against]);
  const compare = (next: Against) => { setAgainst(next); setThen([]); setSide('now'); };
  const flip = (d: Difference) => { const turning = !then.includes(d.key), stays = has(turning ? base : arr, 'today', d.id); setThen(turning ? [...then, d.key] : then.filter((k) => k !== d.key)); setSide('now'); reveal(stays ? pieceKey('today', d.id) : `cbk-line-${d.id}`, 90); };
  const line = (d: Difference) => { const e = [...store.log].reverse().find((x) => x.device === 'phone' && x.kind === 'change' && changesIn(x).some((c) => c.id === d.id)); return against === 'tablet' ? (d.kind === 'gone' ? 'Only on the tablet' : d.kind === 'added' ? 'Only on this phone' : `${d.short} here`) : `${d.short}${e && (against === 'week' || against === 'month') ? ` ${when(e.day)}` : ''}`; };
  const use = () => { const only = then.length === 1 ? diff.find((d) => d.key === then[0]) : undefined, id = only && has(draft, 'today', only.id) ? only.id : null; store.change({ phone: draft }, 'You put some things back'); const many = `${cap(count(then.length))} ${then.length === 1 ? 'thing' : 'things'}`; setNote({ text: `${against === 'tablet' ? `${many} taken from the tablet` : `${many} ${then.length === 1 ? 'is as it was' : 'are as they were'}`}. The rest stayed.`, id }); setOn(false); setThen([]); reveal(pieceKey('today', id ?? 'workout'), 140); };

  const turn = (d: Difference, away?: boolean) => <Turn on={then.includes(d.key)} away={away} label={pieces[d.id].name} line={then.includes(d.key) ? (against === 'tablet' ? 'As on the tablet' : away ? 'Taken off, as it was' : 'As it was') : line(d)} onPress={() => flip(d)} />;
  const lines = on && !before ? diff.filter((d) => !has(draft, 'today', d.id)).map((d) => ({ key: d.id, at: placeFor(draft, d.kind === 'gone' ? base : arr, 'today', d.id), node: turn(d, true) })) : [];
  const label = (id: PieceId) => { const d = diff.find((x) => x.id === id); if (!on || !d) return null; return before ? <T s={16} c="soft" style={s.label}>{against === 'tablet' ? 'As on the tablet' : 'As it was'}</T> : <View style={s.label}>{turn(d)}</View>; };
  const ring = on ? (before ? diff.filter((d) => has(base, 'today', d.id)).map((d) => d.id) : undefined) : note?.id ? [note.id] : undefined;
  const page = <Pieces screen="today" arr={on ? shown : arr} below={on} still={on} marked inserts={lines} ring={ring} under={({ id }, i) => (note && !on && (note.id === id || (!note.id && i === 0)) ? <Changed text={note.text} onUndo={() => { store.undo(); setNote(null); }} onClose={() => setNote(null)} style={s.under} /> : label(id))} />;
  const moment = (key: 'then' | 'now', text: string) => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: side === key }} onPress={() => { setSide(key); const page = key === 'then' ? base : draft, d = [...diff].filter((x) => has(page, 'today', x.id)).sort((a, b) => at(page, 'today', a.id) - at(page, 'today', b.id))[0]; if (d && key !== side) reveal(pieceKey('today', d.id), 90); }} style={[s.moment, side === key && { backgroundColor: skin.panel, boxShadow: '0 2px 8px rgba(25,61,56,0.14)' }]} testID={`cbk-${key}`}><T k="strong" s={17} center c={side === key ? 'ink' : 'soft'} most={1.2}>{text}</T></Pressable>;
  const head = on ? <View style={[s.head, { paddingHorizontal: gutter, backgroundColor: skin.bg }]}><View accessibilityRole="radiogroup" style={[s.moments, { backgroundColor: skin.tint }]}>{moment('then', names[against])}{moment('now', touched ? 'With your changes' : 'Now')}</View></View> : null;
  const dock = on ? (
    <Panel>
      <Row gap={10} wrap={roomy}><T k="strong" s={17} style={roomy ? s.whole : st.fill}>{!diff.length ? 'The two pages match.' : touched ? `${cap(count(then.length))} of ${count(diff.length)} ${against === 'tablet' ? 'taken' : 'as it was'}` : `${cap(count(diff.length))} ${diff.length === 1 ? 'difference' : 'differences'}`}</T>{touched ? <Btn soft small label="Keep it like this" onPress={use} testID="cbk-keep" /> : diff.length ? <Btn quiet small label={against === 'tablet' ? 'Match it' : 'All as it was'} onPress={() => { setThen(diff.map((d) => d.key)); setSide('now'); }} testID="cbk-all" /> : null}<Btn quiet small label={touched ? 'Leave' : 'Done'} onPress={() => { setOn(false); setThen([]); }} /></Row>
      <Aside>{choices.map((x) => <Chip key={x} radio label={names[x]} on={against === x} onPress={() => compare(x)} />)}</Aside>
      <T s={16} c="soft">{roomy ? 'Only this phone’s page changes.' : `Only this phone changes. ${ONLY_PAGE.split('. ')[1]}`}</T>
    </Panel>
  ) : empty || note ? null : (
    <View style={{ paddingHorizontal: gutter, paddingTop: gaps.s6 }}><View style={[s.offer, { backgroundColor: skin.mark }, roomy && s.offerRoomy]}>
      <T s={16} style={roomy ? undefined : st.fill}>{state === 'normal' ? 'Back to normal since this morning. Your own page is kept.' : state === 'new-phone' ? 'New phone, page as it came. Yours is safe.' : `${cap(count(differences(bases.week, arr).length))} things differ from last Monday`}</T>
      <Link label="Compare" onPress={() => { setOn(true); setSide('now'); }} testID="cbk-compare" />
    </View></View>
  );
  const foot = empty ? <T s={16} c="soft" style={{ paddingHorizontal: gutter, paddingTop: gaps.s16 }}>Once you change this page, you can flip between before and now here.</T> : null;
  return <AppFrame app={app} head={head} dock={dock} tint={!on} shown={on ? shown : arr} today={<>{page}{foot}</>} settings={empty ? null : <View style={s.settings}><T k="strong" s={19}>Before and now</T><Link label="Compare Today with an earlier page" after="chevron-right" onPress={() => { app.go('today'); setOn(true); }} /></View>} />;
}
const s = StyleSheet.create({
  turn: { flexDirection: 'row', alignItems: 'center', gap: gaps.s12, minHeight: sizes.s52, borderRadius: radii.s18, paddingLeft: gaps.s16, paddingRight: gaps.s12, paddingVertical: gaps.s6 }, track: { width: sizes.s52, height: sizes.s30, borderRadius: radii.s15, justifyContent: 'center' }, knob: { width: sizes.s26, height: sizes.s26, borderRadius: radii.s13, backgroundColor: paints.knob },
  head: { paddingBottom: gaps.s8 }, moments: { flexDirection: 'row', borderRadius: radii.s26, padding: gaps.s4 }, moment: { flex: 1, minHeight: sizes.s46, borderRadius: radii.s22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gaps.s8 },
  offer: { flexDirection: 'row', alignItems: 'center', borderRadius: radii.s18, paddingLeft: gaps.s16, paddingRight: gaps.s14, columnGap: gaps.s12, paddingVertical: gaps.s3 }, offerRoomy: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: gaps.s8 }, whole: { width: '100%' }, label: { marginTop: gaps.s8 }, under: { marginTop: gaps.s8 }, settings: { gap: gaps.s4 },
});
