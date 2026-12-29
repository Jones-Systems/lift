// 10. When phone and tablet meet after being apart, Form counts what fits, asks only about what doesn't, and shows the total before anything changes.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieces, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, Page, useApp } from './frame';
import { Btn, Changed, Link, Pair, reveal, Rise, Row, st, T, useKit } from './kit';
import { apart, apply, cap, dayName, has, list, lostIn, MATCHED, NORMAL, pageOn, restorePiece, same, STORY, storyFor, when, type Apart, type Arrangement, type DeviceId, type Pages } from './model';
import { pieceKey, Pieces, PieceView } from './pieces';
import { useStore } from './store';
import { gaps, radii, sizes, strokes } from './tokens';
import type { VersionProps } from './versions';

type Place = 'both' | 'phone' | 'tablet' | 'neither';
const labels: Record<Place, string> = { both: 'On both', phone: 'Phone only', tablet: 'Tablet only', neither: 'On neither' };
const base = pageOn(STORY.log, MATCHED);
/** A piece only one device added fits both. One that either device put away needs an answer. */
const fits = (x: Apart) => !has(base, 'today', x.id);
const nowPlace = (pages: Pages, id: PieceId): Place => { const a = has(pages.phone, 'today', id), b = has(pages.tablet, 'today', id); return a && b ? 'both' : a ? 'phone' : b ? 'tablet' : 'neither'; };
const wants = (place: Place, device: DeviceId) => place === 'both' || place === device;
export function settle(pages: Pages, choices: Readonly<Partial<Record<PieceId, Place>>>): Pages {
  const one = (device: DeviceId) => (Object.entries(choices) as [PieceId, Place][]).reduce<Arrangement>((arr, [id, place]) => {
    const here = has(arr, 'today', id), want = wants(place, device); if (here === want) return arr;
    if (!want) return apply(arr, { t: 'away', screen: 'today', id });
    const from = [device === 'phone' ? pages.tablet : pages.phone, base].find((a) => has(a, 'today', id)); return from ? restorePiece(arr, from, 'today', id) : arr;
  }, pages[device]);
  return { phone: one('phone'), tablet: one('tablet') };
}

export function V10({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store, { page: ['devices', 'settled', 'new-phone'].includes(state) ? 'meet' : null }), { arr } = app, { skin, gutter, empty, width, short, roomy } = useKit();
  const items = apart(base, STORY.now.phone, STORY.now.tablet).filter((x) => x.screen === 'today'), ask = items.filter((x) => !fits(x)), easy = items.filter(fits);
  const [choices, setChoices] = useState<Readonly<Partial<Record<PieceId, Place>>>>(() => ({ ...Object.fromEntries(easy.map((x) => [x.id, 'both'])), ...(state === 'settled' ? { squat: 'both', walking: 'both' } : {}) })), [step, setStep] = useState(state === 'settled' ? ask.length : 0), [done, setDone] = useState(false), [note, setNote] = useState<{ text: string; undo: string } | null>(null);
  const fresh = state === 'new-phone' && same(arr, NORMAL) && !store.canUndo, pages = store.now, result = settle(pages, choices);
  const use = (next: Partial<Pages>, text: string, undo = 'Undo') => { store.change(next, text); setNote({ text, undo }); app.go('today'); reveal(pieceKey('today', 'workout'), 120); };
  const gained = (d: DeviceId) => result[d].today.filter((x) => !has(pages[d], 'today', x.id)).length, left = (d: DeviceId) => pages[d].today.filter((x) => !has(result[d], 'today', x.id)).length;
  const half = Math.floor((width - gutter * 2 - 10) / (roomy ? 1 : 2));

  const side = (x: Apart, device: DeviceId) => {
    const page = pages[device], placed = page.today.find((y) => y.id === x.id), gone = lostIn(store.log, page, x.id, 'today', device);
    return (
      <View style={[s.side, { width: half }]}>
        <T s={16} c="soft">{device === 'phone' ? 'This phone' : 'Your tablet'}</T>
        <View style={[s.sample, { backgroundColor: placed ? skin.panel : 'transparent', borderColor: placed ? skin.tint : skin.tint2 }]}>{placed ? <PieceView screen="today" placed={{ id: x.id, size: 's' }} first={false} width={half - 20} /> : <T s={16} c="soft">{gone ? `Put away ${when(gone.day)}, ${gone.time}` : 'Not here'}</T>}</View>
      </View>
    );
  };
  const question = (x: Apart) => { const as = nowPlace(pages, x.id), picked = choices[x.id]; return (
    <Rise key={x.id} style={s.gap}>
      <Row gap={10}><T k="title" s={25} style={st.fill}>{pieces[x.id].name}</T><T s={16} c="soft">{`${step + 1} of ${ask.length}`}</T></Row>
      <View style={[s.sides, roomy && st.stack]}>{side(x, 'phone')}{side(x, 'tablet')}</View>
      {short ? null : <T k="strong" s={17}>Where would you like it?</T>}
      <View accessibilityRole="radiogroup" style={s.grid}>{(['both', 'phone', 'tablet', 'neither'] as const).map((p) => <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: picked === p }} accessibilityLabel={`${labels[p]}${as === p ? ', as it is now' : ''}`} onPress={() => setChoices({ ...choices, [x.id]: p })} style={({ pressed }) => [s.option, { width: half, backgroundColor: picked === p ? skin.mark : skin.tint }, pressed && st.pressed]} testID={`cbk-${p}`}><Row gap={8}><T k="strong" s={17} style={st.fill}>{labels[p]}</T>{picked === p ? <Icon name="check" size={20} color={skin.accent} /> : null}</Row>{as === p ? <T s={16} c="soft">as it is now</T> : null}</Pressable>)}</View>
    </Rise>
  ); };
  const big = (n: number, words: string, on: boolean) => <View style={[s.count, { backgroundColor: on ? skin.mark : skin.tint }]}><T k="num" s={short ? 30 : 38} c={on ? 'accent' : 'ink'} most={1.3}>{String(n)}</T><T s={16} c="soft" style={st.fill}>{words}</T></View>;
  const current = ask[step], answered = current ? choices[current.id] !== undefined : true;
  const summary = (
    <Rise style={s.gap}>
      <T k="title" s={25}>All chosen. Have a look.</T>
      <Row gap={10}>{(['phone', 'tablet'] as const).map((d) => <View key={d} style={[s.total, { backgroundColor: skin.tint }]}><T s={16} c="soft">{d === 'phone' ? 'This phone' : 'Your tablet'}</T><Row gap={18}>{([[gained(d), 'added'], [left(d), 'put away']] as const).map(([n, words]) => <View key={words}><T k="num" s={30} most={1.3} c={n ? 'accent' : 'soft'}>{String(n)}</T><T s={16} c="soft">{words}</T></View>)}</Row></View>)}</Row>
      <View>{[...ask, ...easy].map((x) => <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`${pieces[x.id].name}, ${labels[choices[x.id] ?? 'both']}. Change`} onPress={() => { const i = ask.indexOf(x); if (i >= 0) setStep(i); else setChoices({ ...choices, [x.id]: choices[x.id] === 'both' ? nowPlace(pages, x.id) : 'both' }); }} style={({ pressed }) => [s.line, pressed && st.pressed]}><T k="strong" s={17} style={st.fill}>{pieces[x.id].name}</T><T s={16} c="soft">{labels[choices[x.id] ?? 'both']}</T><Icon name="chevron-right" size={18} color={skin.soft} /></Pressable>)}</View>
      <T s={16} c="soft">{`Nothing has changed yet. Phone and tablet both change when you press. ${ONLY_PAGE.split('. ')[1]}`}</T>
    </Rise>
  );
  const meetPage = fresh ? (
    <Page title="This phone is new." onBack={() => app.open(null)}>
      <Row gap={10}>{big(base.today.filter((x) => has(STORY.now.phone, 'today', x.id) && has(STORY.now.tablet, 'today', x.id)).length, 'on both your old phone and the tablet', true)}{big(items.length, 'on only one of them', false)}</Row>
      <T s={17}>Begin from either page, or from what they share. Only this phone changes.</T>
      <Btn soft label="Like my old phone" onPress={() => use({ phone: STORY.now.phone }, 'This phone looks like your old one.')} /><Btn quiet label="Like the tablet" onPress={() => use({ phone: pages.tablet }, 'This phone looks like the tablet.')} /><Btn quiet label="Only what they share" onPress={() => use({ phone: items.reduce<Arrangement>((a, x) => apply(a, { t: 'away', screen: 'today', id: x.id }), STORY.now.phone) }, 'This phone has what the two share.')} />
    </Page>
  ) : done || (same(pages.phone, pages.tablet) && !store.canUndo) ? (
    <Page title="Phone and tablet" onBack={() => app.open(null)}>
      <T s={17}>{empty ? 'Only one device so far, so there is nothing to compare.' : 'Everything is settled. If you changed your mind, both can go back.'}</T>
      {empty ? null : <><Btn soft small label="As they were this morning" onPress={() => { use({ phone: STORY.now.phone, tablet: STORY.now.tablet }, 'Both are as they were this morning.'); setDone(false); setStep(0); }} testID="cbk-before" /><Btn quiet small label={`As they were on ${dayName(MATCHED)}`} onPress={() => use({ phone: base, tablet: base }, 'Both are as they were on 20 December.')} /><T s={16} c="soft">{`Phone and tablet both change. ${ONLY_PAGE.split('. ')[1]}`}</T></>}
    </Page>
  ) : (
    <Page onBack={() => { if (step > 0) setStep(step - 1); else app.open(null); }} back={step > 0 ? 'Back' : 'Today'} foot={current ? <Row gap={10}><View style={st.fill}><Btn soft small label={step + 1 === ask.length ? 'See the total' : 'Next'} disabled={!answered} onPress={() => setStep(step + 1)} testID="cbk-next" /></View><Btn quiet small label="Leave as now" onPress={() => { setChoices({ ...choices, [current.id]: nowPlace(pages, current.id) }); setStep(step + 1); }} /></Row>
      : <Pair>{[<Btn key="a" soft small label="Use these pages" onPress={() => { use(result, 'Phone and tablet are settled. Nothing was dropped.', 'Undo both'); setDone(true); }} testID="cbk-settle" />, <Btn key="b" quiet small label="Not now" onPress={() => app.open(null)} />]}</Pair>}>
      {current ? <>{short ? <T s={16} c="soft">{`${easy.length} fit. ${ask.length} need you.`}</T> : <Row gap={10}>{big(easy.length, `fit: ${list(easy.map((x) => pieces[x.id].name.toLowerCase()))}`, false)}{big(ask.length, 'need you', true)}</Row>}{question(current)}</> : summary}
    </Page>
  );
  const open = !done && !same(pages.phone, pages.tablet) && !empty, normal = store.log[store.log.length - 1];
  const today = <Pieces screen="today" arr={arr} under={(_, i) => (i !== 0 ? null : note ? <Changed text={note.text} undo={note.undo} onUndo={() => { store.undo(); setNote(null); setDone(false); setStep(ask.length); }} onClose={() => setNote(null)} style={s.under} /> : normal?.kind === 'normal' ? <Changed text="This phone is back to normal. The tablet didn’t change." undo="Put mine back" onUndo={() => { store.change({ phone: normal.before }, 'Your own page is back'); setNote({ text: 'Your own page is back.', undo: 'Undo' }); }} style={s.under} /> : null)} />;
  const dock = open && !note && normal?.kind !== 'normal' ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`Phone and tablet: ${easy.length} fit, ${ask.length} need you`} onPress={() => { setStep(0); app.open('meet'); }} style={({ pressed }) => [s.door, { marginHorizontal: gutter, backgroundColor: skin.mark }, pressed && st.pressed]} testID="cbk-meet">
      <View style={st.fill}><T k="strong" s={17}>Phone and tablet differ</T><T s={16} c="soft">{fresh ? 'This phone is as it came' : `${cap(when(27))} the tablet was offline`}</T></View>
      {roomy ? null : <Row gap={12}><View style={s.mini}><T k="num" s={24}>{String(easy.length)}</T><T s={16} c="soft">fit</T></View><View style={s.mini}><T k="num" s={24} c="accent">{String(ask.length)}</T><T s={16} c="soft">to choose</T></View></Row>}
    </Pressable>
  ) : null;
  return <AppFrame app={app} today={<>{today}{empty ? <T s={16} c="soft" style={{ paddingHorizontal: gutter, paddingTop: gaps.s14 }}>When a second device joins, Form tells you here if the two ever differ.</T> : null}</>} dock={dock} pages={{ meet: meetPage }} settings={<View style={s.gap}><T k="strong" s={19}>Phone and tablet</T><Link label={open ? 'Choose what goes where' : 'See how they stand'} after="chevron-right" onPress={() => app.open('meet')} /></View>} />;
}
const s = StyleSheet.create({
  gap: { gap: gaps.s12 }, sides: { flexDirection: 'row', gap: gaps.s10, alignItems: 'stretch' }, side: { gap: gaps.s6 }, sample: { flexGrow: 1, minHeight: sizes.s104, borderRadius: radii.s20, borderWidth: strokes.thin, padding: gaps.s8, justifyContent: 'center' }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: gaps.s10 }, option: { minHeight: sizes.s58, borderRadius: radii.s16, paddingHorizontal: gaps.s16, paddingVertical: gaps.s8, justifyContent: 'center' },
  count: { flex: 1, borderRadius: radii.s20, paddingHorizontal: gaps.s14, paddingVertical: gaps.s8, flexDirection: 'row', alignItems: 'center', gap: gaps.s12 }, total: { flex: 1, borderRadius: radii.s20, padding: gaps.s14, gap: gaps.s2 }, line: { flexDirection: 'row', alignItems: 'center', gap: gaps.s8, minHeight: sizes.s48 }, under: { marginTop: gaps.s8 },
  door: { flexDirection: 'row', alignItems: 'center', gap: gaps.s12, borderRadius: radii.s18, paddingHorizontal: gaps.s16, paddingVertical: gaps.s8, marginTop: gaps.s6 }, mini: { alignItems: 'center' },
});
