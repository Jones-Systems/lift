// 3. Cues lead. One cue fills the top in large words and the next is a swipe away; the movement waits in the corner. The log
// stays below. Brings: a cue you keep in view for the whole exercise, and your own note from last time as one of the pages.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLarge, CoachButton, EditSet, Effort, Enter, Finish, Icon, ListButton, Main, MoreRest, Movement, muscles, PauseButton, RestClock, Round, s0, Sets, Stepper, SwapButton, T, Tap, Undo, useApi, useFlow } from './kit';
import { kgText, minutesLeft, target, TITLE, totalSets } from './model';
import { useTheme } from './theme';
import { at, radius, size, space } from './tokens';

export function V3() {
  const { s, act, top, bottom, width, height, calm } = useApi(), th = useTheme(), { it, cues, main, resting } = useFlow(), small = height < 720, large = useLarge(), wide = width - 40;
  const [page, setPage] = useState(0), [kept, setKept] = useState<Record<string, number>>({}), [grown, setGrown] = useState(false), [fix, setFix] = useState<number | null>(null), [card, setCard] = useState(0), pager = useRef<ScrollView | null>(null);
  const pages = [...cues.map((text) => ({ text, note: false })), ...(it.note ? [{ text: it.note, note: true }] : [])], home = kept[it.id] ?? 0;
  const go = (n: number, move = true) => { const to = Math.min(pages.length - 1, Math.max(0, n)); setPage(to); pager.current?.scrollTo({ x: to * wide, animated: move && !calm }); };
  useEffect(() => { setGrown(false); const id = setTimeout(() => go(home, false), 0); return () => clearTimeout(id); /* A new set opens on the cue that was kept. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it.id, s.set, s.phase]);
  const frame = [st.page, { paddingTop: top, paddingBottom: bottom }];
  if (s.phase === 'done' || s.phase === 'saved') return <View style={frame}><Finish /></View>;
  if (s.phase === 'start') return (
    <View style={frame}>
      <View style={st.head}><T size={36} kind="title" accessibilityRole="header">{TITLE}</T><T size={17} color={th.soft} style={s0.tab}>{`${s.items.length} exercises · ${totalSets(s)} sets · about ${minutesLeft(s)} min`}</T></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.deck} contentContainerStyle={st.deckIn} scrollEventThrottle={64} testID="lw1-deck" onScroll={(e) => { const { contentOffset: o, contentSize: c, layoutMeasurement: m } = e.nativeEvent, k = Math.round((o.x / Math.max(1, c.width - m.width)) * (s.items.length - 1)); if (k !== card) setCard(Math.min(s.items.length - 1, Math.max(0, k))); }}>{s.items.map((x, i) => (
        <View key={x.id} style={[st.card, { width: width * 0.68, backgroundColor: th.surface, borderRadius: radius.s32 }]}>
          <View style={[s0.fill, st.cardStage, { backgroundColor: th.look.sky[1] }]} pointerEvents="none">{i === card ? <Movement item={x} auto={false} controls="none" style={s0.fill} /> : null}<View style={st.cardNumber}><T size={40} kind="number" color={th.accent}>{i + 1}</T></View></View><View style={st.cardWords}><T size={28} kind="title">{x.name}</T><T size={18} kind="strong" style={s0.tab}>{`${x.sets} × ${x.reps}`}</T><T size={17} color={th.soft}>{kgText(x.kg, x.each)}</T><T size={16} color={th.soft}>{muscles(x)}</T></View></View>))}</ScrollView>
      <T size={16} color={th.soft} center>Slide to see all five</T>
      <Main label="Start workout" testID="lw1-start" onPress={() => act({ type: 'start', now: Date.now() })} />
    </View>
  );
  return (
    <View style={frame}>
      <View style={s0.between}><PauseButton /><View style={s0.row8}><ListButton /><SwapButton /><CoachButton /></View></View>
      <T size={18} kind="strong" color={th.soft} accessibilityRole="header">{`${it.name}, set ${s.set} of ${it.sets}`}</T>
      <View style={st.cues}>
        {resting ? <Enter key="rest" style={st.rest}><RestClock size={small ? 64 : 92} />{small ? null : <Effort />}<View style={s0.row8}><MoreRest /></View></Enter> : (
          <><ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} testID="lw1-cues" onScroll={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / wide); if (n !== page && n >= 0 && n < pages.length) setPage(n); }}>
            {pages.map((p) => <ScrollView key={p.text} style={{ width: wide }} showsVerticalScrollIndicator={false}><T size={large ? 28 : small ? 30 : 40} kind="title" style={st.cue}>{p.text}</T>{p.note ? <T size={16} color={th.soft}>Your note from last time</T> : null}</ScrollView>)}</ScrollView>
          <View style={st.foot}>
            <View style={s0.gap}><View style={s0.row8}><Round icon="chevron-left" label="Previous cue" onPress={() => go(page - 1)} disabled={page === 0} /><T size={16} color={th.soft} style={s0.tab}>{`${page + 1} of ${pages.length}`}</T><Round icon="chevron-right" label="Next cue" onPress={() => go(page + 1)} disabled={page === pages.length - 1} testID="lw1-next-cue" /></View>
              <Tap label={home === page ? 'This cue opens every set' : 'Open every set on this cue'} on={kept[it.id] === page} testID="lw1-keep" onPress={() => setKept({ ...kept, [it.id]: page })} style={st.keep}><Icon name={kept[it.id] === page ? 'check' : 'bookmark'} size={18} color={th.accent} /><T size={16} kind="strong" color={th.accent}>{kept[it.id] === page ? 'Kept for every set' : 'Keep this one'}</T></Tap></View>
            {grown ? null : <Tap label="Show the movement larger" testID="lw1-grow" onPress={() => setGrown(true)} style={[st.pip, (small || large) && st.pipSmall, { borderRadius: th.radius }]}><View pointerEvents="none" style={s0.fill}><Movement controls="none" auto={false} style={s0.fill} /></View></Tap>}
          </View>
          {grown ? <Enter style={[StyleSheet.absoluteFill, st.clip]}><Movement style={StyleSheet.absoluteFill}><View style={st.caption}><T size={18} kind="strong">{pages[page]?.text}</T></View></Movement><View style={st.shut}><Round icon="minus" label="Make the movement small" size={44} onPress={() => setGrown(false)} testID="lw1-shrink" /></View></Enter> : null}</>
        )}
      </View>
      {fix ? <EditSet item={s.at} set={fix} onClose={() => setFix(null)} /> : <Sets compact onPick={setFix} />}
      <View style={st.steps}><Stepper field="reps" size={30} style={s0.fill} /><Stepper field="kg" size={30} style={s0.fill} /></View>
      <Undo quiet={<T size={16} color={th.soft} style={s0.tab}>{`Aim for ${target(it)}`}</T>} />
      <Main label={main.label} icon={main.icon} onPress={main.press} />
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s20, gap: space.s10 }, head: { paddingTop: space.s12, gap: space.s4 }, deck: { flex: 1, marginHorizontal: -space.s20 }, deckIn: { gap: space.s12, paddingHorizontal: space.s20, paddingVertical: space.s12 }, card: { padding: space.s10 }, cardStage: { borderRadius: radius.s24, overflow: 'hidden' }, cardNumber: { position: 'absolute', left: at.s16, top: at.s10 }, cardWords: { padding: space.s14, gap: space.s4 },
  cues: { flex: 1, minHeight: size.s170 }, cue: { paddingRight: space.s8 }, foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: space.s6 }, keep: { flexDirection: 'row', alignItems: 'center', gap: space.s6 },
  pip: { width: size.s172, height: size.s216, overflow: 'hidden' }, pipSmall: { width: size.s96, height: size.s96 }, clip: { borderRadius: radius.s28, overflow: 'hidden' }, shut: { position: 'absolute', right: at.s10, top: at.s10 }, caption: { position: 'absolute', left: at.s16, right: at.s70, top: at.s14 }, rest: { flex: 1, justifyContent: 'center', gap: space.s20 }, steps: { flexDirection: 'row', gap: space.s14 },
});
