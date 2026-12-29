// 5. "What do you look at first?" You answer by pressing the thing itself, then the next. The page follows the order you pressed.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, PageShell, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, Panel, reveal, Rise, Row, Slide, st, T, useKit } from './kit';
import { count, FULL, NORMAL, same, type Arrangement, type Placed, type ScreenId } from './model';
import { pieceKey, Pieces } from './pieces';
import { opening, type VersionProps } from './versions';
import { fades, gaps, radii, sizes, strokes } from './tokens';

type Rest = 'below' | 'smaller' | 'away';
const questions = ['What do you look at first?', 'And then?', 'And after that?', 'Anything else?'];
/** The pieces in the order they were pressed, then the rest the way the person asked. Today's workout is never left out. */
export function inOrder(arr: Arrangement, screen: ScreenId, picked: readonly PieceId[], rest: Rest): Arrangement {
  const find = (id: PieceId) => arr[screen].find((x) => x.id === id) as Placed, others = arr[screen].filter((x) => !picked.includes(x.id));
  const chosen = picked.map((id, i): Placed => ({ id, size: i === 0 ? 'l' : 'm' }));
  const left = rest === 'below' ? others : rest === 'smaller' ? others.map((x): Placed => ({ ...x, size: 's' })) : others.filter((x) => screen === 'today' && x.id === 'workout').map((x): Placed => ({ ...x, size: 'm' }));
  return { ...arr, [screen]: [...chosen.map((x) => (x.id === 'workout' ? { ...x, size: find('workout').size } : x)), ...left] };
}

export function V5({ state }: VersionProps) {
  const { gutter, skin, empty, roomy } = useKit(), begin = state === 'full' ? FULL : NORMAL, sample: readonly PieceId[] = ['shoulder', 'workout', 'week'];
  const app = useApp(state === 'later' ? inOrder(NORMAL, 'today', sample, 'smaller') : begin), { arr } = app, screen: ScreenId = app.tab === 'progress' ? 'progress' : 'today';
  const [picked, setPicked] = useState<readonly PieceId[]>(opening(state) || state === 'picked' ? sample.slice(0, 2) : state === 'result' ? sample : []), [stage, setStage] = useState<'page' | 'ask' | 'result'>(opening(state) || state === 'asking' || state === 'picked' ? 'ask' : state === 'result' ? 'result' : 'page'), [rest, setRest] = useState<Rest>('below');
  const [kept, setKept] = useState<{ text: string; before: Arrangement } | null>(null), draft = stage === 'result' ? inOrder(arr, screen, picked, rest) : arr, left = arr[screen].length - picked.length;
  const start = () => { setPicked([]); setRest('below'); setStage('ask'); };
  const press = (id: PieceId) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const keep = () => { setKept({ text: 'This is your order now.', before: arr }); app.set(draft, 'Your own order'); setStage('page'); reveal(pieceKey(screen, draft[screen][0].id)); };

  if (stage === 'ask') {
    const listed = [...picked, ...arr[screen].map((x) => x.id).filter((id) => !picked.includes(id))];
    const cover = (
      <PageShell title={picked.length === arr[screen].length ? 'That’s everything.' : questions[Math.min(picked.length, 3)]} back="Leave it as it is" onBack={() => setStage('page')} foot={picked.length ? <Btn label={left ? 'That’s enough' : 'See my page'} onPress={() => setStage('result')} testID="cap-enough" /> : <T center c="soft">{empty ? 'Choose what you’d like to see once there is something to show.' : 'Press it. You can press it again to change your mind.'}</T>}>
        <View style={s.asks}>{listed.map((id) => { const n = picked.indexOf(id); return (
          <Slide key={id}><Pressable accessibilityRole="button" accessibilityState={{ selected: n >= 0 }} accessibilityLabel={`${pieces[id].name}${n >= 0 ? `, number ${n + 1}` : ''}`} onPress={() => press(id)} style={({ pressed }) => [s.ask, n >= 0 && { backgroundColor: skin.mark }, pressed && st.pressed]}>
            {n >= 0 ? <Rise style={[s.rank, { backgroundColor: skin.accent }]}><T k="title" s={20} c="onAccent" most={1}>{String(n + 1)}</T></Rise> : <View style={[s.rank, s.ring, { borderColor: skin.soft }]} />}<View style={st.fill}><T k="num" s={20}>{empty ? pieces[id].name : pieces[id].sentence}</T></View>
          </Pressable></Slide>
        ); })}</View>
      </PageShell>
    );
    return <AppFrame app={app} cover={cover} />;
  }
  const panel = stage === 'result' ? (
    <Panel>
      {left ? <><T k="title" s={21}>{left === 1 ? 'And the other one?' : `And the other ${count(left)}?`}</T><Row wrap gap={8}>{([['below', 'Keep below'], ['smaller', 'Smaller'], ['away', 'Put away']] as const).map(([id, label]) => <Chip key={id} radio label={label} on={rest === id} onPress={() => setRest(id)} />)}</Row></> : null}
      <Pair>{[<Btn key="k" label="Keep this order" onPress={keep} testID="cap-keep" />, <Btn key="a" quiet label="Ask me again" onPress={start} />]}</Pair>
    </Panel>
  ) : null;
  const ordered = state === 'later' || kept !== null || !same({ ...arr, look: begin.look }, begin);
  const page = (
    <View style={s.page}>
      <Pieces screen={screen} arr={draft} under={(_, i) => (i !== 0 || stage === 'result' ? null : kept ? <Changed text={kept.text} onUndo={() => { app.set(kept.before); setKept(null); }} onClose={() => setKept(null)} style={s.note} /> : ordered ? null : <Row wrap style={s.note} gap={0}><T c="soft" style={roomy ? null : st.shrink}>Is this the order you’d read it in?</T><Link label="Put it in my order" after="chevron-right" onPress={start} testID="cap-order" /></Row>)} />
      {stage === 'page' && ordered ? <View style={[s.foot, { paddingHorizontal: gutter }]}><T c="soft">{state === 'later' && !kept ? 'Your order, from 29 December.' : 'Your own order.'}</T><Row wrap gap={22}><Link label="Ask me again" onPress={start} /><Link label="How it came" icon="rotate-ccw" c="ink" onPress={() => { setKept({ text: 'Back to how it came.', before: arr }); app.set({ ...arr, [screen]: begin[screen] }); reveal(pieceKey(screen, begin[screen][0].id)); }} /></Row></View> : null}
    </View>
  );
  return <AppFrame app={{ ...app, arr: draft }} today={page} progress={page} panel={panel} start={stage === 'page'} screenKey={stage} />;
}
const s = StyleSheet.create({ page: { gap: gaps.s22 }, asks: { gap: gaps.s6, marginHorizontal: -gaps.s10 }, ask: { minHeight: sizes.s68, flexDirection: 'row', alignItems: 'center', gap: gaps.s14, paddingHorizontal: gaps.s10, paddingVertical: gaps.s10, borderRadius: radii.s24 }, rank: { width: sizes.s34, height: sizes.s34, borderRadius: radii.s17, alignItems: 'center', justifyContent: 'center' }, ring: { borderWidth: strokes.thin, opacity: fades.p55 }, note: { marginTop: gaps.s10, columnGap: gaps.s14 }, foot: { gap: 0 } });
