// 3. Three finished pages side by side, drawn with your own numbers. Look closer at one, use it whole, or take a single piece from it.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieces, type PieceId } from './data';
import { AppFrame, safeBottom, safeTop, useApp } from './frame';
import { Btn, Changed, Chip, Link, reveal, Round, Row, st, T, useKit } from './kit';
import { apply, differences, FULL, list, NORMAL, same, type Arrangement, type Placed, type ScreenId } from './model';
import { Mini } from './preview';
import { pieceKey, Pieces } from './pieces';
import { opening, type VersionProps } from './versions';
import { gaps, radii, sizes, strokes } from './tokens';

const p = (text: string): Placed[] => text.split(' ').map((x) => { const [id, size] = x.split(':'); return { id, size } as Placed; });
const finished: readonly { name: string; line: string; arr: Arrangement }[] = [
  { name: 'Just the workout', line: 'Today’s workout and your week. Nothing below.', arr: { ...NORMAL, today: p('workout:l week:m'), progress: p('squat:l count:m'), tabs: ['today', 'plan', 'progress'] } },
  { name: 'Shoulders lead', line: 'Shoulder work first and opened up, then the workout.', arr: { ...NORMAL, today: p('shoulder:l workout:m week:m coach:m'), progress: p('balance:l squat:m history:m') } },
  { name: 'Numbers lead', line: 'Your lifts and weeks up front, and History in the tabs.', arr: { ...NORMAL, today: p('squat:l workout:m week:m walking:s last:s count:m'), progress: p('count:l squat:m balance:m history:l'), tabs: ['today', 'progress', 'history', 'plan'] } },
];

export function V3({ state }: VersionProps) {
  const kit = useKit(), { skin, width, height, gutter, short, empty } = kit, mine = state === 'full' ? FULL : NORMAL, used = state === 'used' || state === 'later';
  const app = useApp(used ? finished[1].arr : mine), [saved, setSaved] = useState<Arrangement | null>(used ? mine : null), up = state === 'pages' || state === 'one-piece' || state === 'empty-pages', [open, setOpen] = useState(opening(state) || up), [near, setNear] = useState(up), [at, setAt] = useState(state === 'one-piece' ? 3 : state === 'empty-pages' ? 1 : 2), [taking, setTaking] = useState(state === 'one-piece'), [screen, setScreen] = useState<ScreenId>('today');
  const [note, setNote] = useState<{ text: string; before: Arrangement; undo: string; id?: PieceId } | null>(used ? { text: 'You’re using Shoulders lead.', before: mine, undo: 'Back to mine' } : null), rail = useRef<ScrollView>(null);
  const choices = [{ name: 'Yours now', line: 'How Today looks at the moment.', arr: app.arr }, ...finished, ...(saved && !same(saved, app.arr) ? [{ name: 'Yours before', line: 'The page you had until 29 December.', arr: saved }] : [])];
  const scale = Math.min(0.7, (height - (short ? 312 : 334)) / 660), card = Math.round(402 * scale), tall = height - (short ? 312 : 334), stepX = card + 18, pad = (width - card) / 2, now = choices[Math.min(at, choices.length - 1)];
  const go = (i: number) => { const n = Math.max(0, Math.min(choices.length - 1, i)); setAt(n); rail.current?.scrollTo({ x: n * stepX, animated: !kit.calm }); };
  const use = () => { if (same(now.arr, app.arr)) { setOpen(false); return; } setSaved(app.arr); setNote({ text: `You’re using ${now.name}.`, before: app.arr, undo: 'Back to mine' }); app.set({ ...now.arr, look: app.arr.look }, now.name); app.go('today'); setOpen(false); setTaking(false); };
  const take = (id: PieceId) => {
    const from = now.arr[screen].find((x) => x.id === id); if (!from) return;
    const without = { ...app.arr, [screen]: app.arr[screen].filter((x) => x.id !== id) } as Arrangement, next = id === 'workout' ? apply(app.arr, { t: 'size', screen, id, size: from.size }) : apply(without, { t: 'add', screen, id, size: from.size, to: Math.min(1, without[screen].length) });
    setNote({ text: `${pieces[id].name} is now on your page, near the top.`, before: app.arr, undo: 'Undo', id }); app.set(next); app.go(screen); setOpen(false); setTaking(false); reveal(pieceKey(screen, id), 160);
  };
  const change = (() => { const d = differences(app.arr, now.arr).filter((x) => x.screen === screen), gone = d.filter((x) => x.text.includes('put away')), add = d.filter((x) => x.text.includes('added')); return at === 0 ? '' : [gone.length ? `Leaves out ${gone.length > 2 ? `${gone.length} pieces` : list(gone.map((x) => pieces[x.id as PieceId].inline))}.` : '', add.length ? `Adds ${list(add.map((x) => pieces[x.id as PieceId].inline))}.` : ''].filter(Boolean).join(' '); })();

  const cover = (
    <View style={[st.fill, { backgroundColor: skin.calm }]}>
      <Row style={{ paddingTop: safeTop(short), paddingHorizontal: gutter - 6, justifyContent: 'space-between' }}><Link label="All three" icon="chevron-left" c="ink" onPress={() => { setNear(false); setTaking(false); if (at < 1 || at > 3) setAt(2); }} testID="cap-all" /><Row gap={6}><Chip radio label="Today" on={screen === 'today'} onPress={() => setScreen('today')} /><Chip radio label="Progress" on={screen === 'progress'} onPress={() => setScreen('progress')} /></Row></Row>
      <ScrollView {...({ dataSet: { side: '1' } } as object)} ref={rail} horizontal showsHorizontalScrollIndicator={false} snapToInterval={stepX} decelerationRate="fast" scrollEventThrottle={32} contentOffset={{ x: at * stepX, y: 0 }}
        onLayout={() => rail.current?.scrollTo({ x: at * stepX, animated: false })} onScroll={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / stepX); if (n !== at && n >= 0 && n < choices.length) setAt(n); }}
        style={[st.grow, { scrollSnapType: 'x mandatory' } as object]} contentContainerStyle={{ paddingHorizontal: pad, gap: gaps.s18, paddingVertical: gaps.s12 }}>
        {choices.map((c, i) => <View key={c.name} style={[{ scrollSnapAlign: 'center' } as object, { opacity: i === at ? 1 : 0.6 }]}><Mini plain numbers arr={{ ...c.arr, look: app.arr.look }} screen={screen} scale={scale} height={tall} label={`${c.name}: ${c.line}`} onPiece={taking && i === at && i > 0 ? take : undefined} around={taking && i === at && i > 0 ? (_, body) => <View>{body}<View pointerEvents="none" style={[s.plus, { backgroundColor: skin.accent }]}><Icon name="plus" size={26} color={skin.onAccent} /></View></View> : undefined} /></View>)}
      </ScrollView>
      <View style={[s.words, { paddingHorizontal: gutter, paddingBottom: safeBottom(short) + 8, backgroundColor: skin.bg }]}>
        <Row><Round icon="chevron-left" label="The one before" disabled={at === 0} onPress={() => go(at - 1)} /><View style={st.fill} accessibilityLiveRegion="polite"><T k="title" s={24} center>{now.name}</T></View><Round icon="chevron-right" label="The next one" disabled={at >= choices.length - 1} onPress={() => go(at + 1)} /></Row>
        <T center c="soft" style={s.line} numberOfLines={kit.roomy ? undefined : 3}>{taking ? 'Press the piece you’d like on your own page.' : empty ? 'Shown with sample numbers until you have your own.' : [now.line, change].filter(Boolean).join(' ')}</T>
        {taking ? <Btn quiet label="Not just one" onPress={() => setTaking(false)} /> : at === 0 ? <Btn label="Keep mine" onPress={() => setOpen(false)} /> : <Row wrap={kit.roomy}><View style={st.fill}><Btn label="Use this page" onPress={use} testID="cap-use" /></View><Btn quiet label="Just one piece" onPress={() => setTaking(true)} testID="cap-one" /></Row>}
      </View>
    </View>
  );
  const third = Math.floor((width - gutter * 2 - 20) / 3), closer = (one: boolean) => { setTaking(one); setNear(true); };
  const three = (
    <View style={[st.fill, { backgroundColor: skin.calm }]}>
      <Row style={{ paddingTop: safeTop(short), paddingHorizontal: gutter - 6 }}><Link label="Keep mine" icon="chevron-left" c="ink" onPress={() => setOpen(false)} testID="cap-mine" /></Row>
      <ScrollView style={st.fill} contentContainerStyle={{ paddingHorizontal: gutter, gap: gaps.s16, paddingBottom: gaps.s18 }}>
        <View style={s.title}><T k="title" s={30} most={1.1} accessibilityRole="header">Three finished pages</T>{kit.roomy ? null : <T c="soft">{empty ? 'Sample numbers, until you have your own.' : 'With your own numbers in them.'}</T>}</View>
        <View style={s.three} accessibilityRole="radiogroup">{finished.map((c, i) => { const on = at === i + 1; return (
          <Pressable key={c.name} testID={`cap-page-${i + 1}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${c.name}: ${c.line}`} onPress={() => setAt(i + 1)} style={({ pressed }) => [{ width: third, gap: gaps.s8 }, pressed && st.pressed]}>
            <View style={[s.edge, { borderColor: on ? skin.accent : 'transparent' }]}><Mini plain numbers arr={{ ...c.arr, look: app.arr.look }} scale={(third - 6) / 402} height={kit.roomy && short ? 176 : short ? 210 : 320} label="" /></View>
            {kit.roomy ? null : <T k={on ? 'strong' : 'text'} s={16} center>{c.name}</T>}
          </Pressable>
        ); })}</View>
      </ScrollView>
      <View style={[s.choice, { paddingHorizontal: gutter, paddingBottom: safeBottom(short) + 8, backgroundColor: skin.bg }]}>
        <View accessibilityLiveRegion="polite" style={s.about}><T k="title" s={24}>{now.name}</T><T c="soft">{kit.roomy ? now.line : [now.line, change].filter(Boolean).join(' ')}</T></View>
        <Row wrap={kit.roomy}><View style={st.fill}><Btn label="Use this page" onPress={use} testID="cap-use" /></View><Btn quiet label="Look closer" onPress={() => closer(false)} testID="cap-closer" /></Row>
        <Link label="Take just one piece from it" c="ink" onPress={() => closer(true)} testID="cap-one" />
      </View>
    </View>
  );
  const see = <Link label={saved ? 'See the other pages again' : 'See this page three other ways'} after="chevron-right" onPress={() => { setAt(2); setNear(false); setOpen(true); }} style={s.see} testID="cap-see" />;
  const body = (which: ScreenId) => <View style={s.page}>
    <Pieces screen={which} arr={app.arr} under={({ id }, i) => <>{note?.id === id && which === app.tab ? <Changed text={note.text} undo={note.undo} onUndo={() => { app.set(note.before); setNote(null); }} style={s.note} /> : null}{i === 0 ? <>{note && !note.id ? <Changed text={note.text} undo={note.undo} onUndo={() => { const was = app.arr; app.set(note.before); setSaved(was); setNote({ text: 'Back to yours.', before: was, undo: 'Undo' }); }} onClose={() => setNote(null)} style={s.note} /> : null}{see}</> : null}</>} /></View>;
  return <AppFrame app={app} cover={open ? (near ? cover : three) : undefined} today={body('today')} progress={body('progress')} />;
}
const s = StyleSheet.create({ page: { gap: gaps.s12 }, title: { gap: gaps.s4 }, three: { flexDirection: 'row', gap: gaps.s10 }, edge: { borderWidth: strokes.strong, borderRadius: radii.s29, overflow: 'hidden' }, choice: { borderTopLeftRadius: radii.s28, borderTopRightRadius: radii.s28, paddingTop: gaps.s18, gap: gaps.s10 }, about: { gap: gaps.s4 }, words: { flex: 1, borderTopLeftRadius: radii.s28, borderTopRightRadius: radii.s28, paddingTop: gaps.s12, gap: gaps.s8, justifyContent: 'space-between' }, plus: { position: 'absolute', top: -gaps.s6, right: -gaps.s6, width: sizes.s44, height: sizes.s44, borderRadius: radii.s22, alignItems: 'center', justifyContent: 'center' }, line: { minHeight: sizes.s46 }, see: { marginTop: gaps.s2 }, note: { marginTop: gaps.s8 } });
