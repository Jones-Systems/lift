// 9. Not "how large" but "how many": everything, a few things, or one. The fewer things share a screen, the larger each can be.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { midWork, MOVES, planWords, stepForPhone, WORKOUT, type Look, type MoveId, type Work, USUAL } from './model';
import { App, Clock, Head, useNav, type Place } from './screens';
import { k, sp } from './tokens';
import { Btn, fill, Glyph, Note, Person, Round, Settle, Sight, Title, useInsets, useSight, Words } from './ui';

type Many = Look['things'];
const LOOKS: Record<Many, Look> = { all: USUAL, few: { size: 2, dark: false, big: true, still: false, things: 'few' }, one: { size: 4, dark: true, big: true, still: true, things: 'one' } };
const NAMES: Record<Many, string> = { all: 'All', few: 'Few', one: 'One' };
const SAY: Record<Many, string> = { all: 'Everything on one screen.', few: 'Fewer things, larger words.', one: 'One thing at a time.' };
type Slide = Readonly<{ id: string; over: string; big: string; under?: string; /** Shown above the words where there is room. */ move?: MoveId }>;
const TODAY: readonly Slide[] = [{ id: 'what', over: 'Today', big: WORKOUT.name, under: `${WORKOUT.minutes} minutes` }, ...MOVES.map((m, i) => ({ id: m.id, over: ['First', 'Then', 'Last'][i], big: m.name, under: planWords(m), move: m.id }))];
const inSet = (w: Work): readonly Slide[] => { const m = MOVES[w.move]; return [{ id: 'cue', over: `Set ${w.set} of ${m.sets}`, big: m.cues[0], move: m.id }, { id: 'aim', over: m.name, big: `Aim for ${m.reps}` }, { id: 'also', over: 'Also', big: m.cues[1] }, { id: 'last', over: 'Last time', big: m.last }]; };

export function V9({ state }: { state: string | null }) {
  const set = state === 'set' || state === 'set-few', nav = useNav(set ? 'workout' : 'today', set ? midWork() : null);
  // Sets and the rest of Form each remember their own number of things.
  const [many, setMany] = useState<{ app: Many; set: Many }>(state === 'one' || state === 'largest' ? { app: 'one', set: 'one' } : state === 'few' ? { app: 'few', set: 'all' } : state === 'set' || state === 'later' ? { app: 'all', set: 'one' } : state === 'set-few' ? { app: 'all', set: 'few' } : { app: 'all', set: 'all' });
  const [before, setBefore] = useState<{ app: Many; set: Many } | null>(null), [told, setTold] = useState<'changed' | 'hint' | 'later' | 'phone' | null>(state === 'later' ? 'later' : state === null || state === 'start' ? 'hint' : null), [out, setOut] = useState(state === 'left-out');
  const w = nav.w, working = nav.place === 'workout' && nav.going && w.phase !== 'over', where = working ? 'set' : 'app', now = many[where];
  const pick = (next: Many) => { setOut(false); if (next === now) return; setBefore(many); setMany({ ...many, [where]: next }); setTold('changed'); };
  const show = (p: Place) => { setTold(null); setOut(false); nav.go(p); };
  const notice = out ? <Note say="The whole list." testID="v9-list"><Btn label="One at a time" tone="panel" onPress={() => setOut(false)} testID="v9-one-again" /></Note> : told === 'changed' ? <Note say={SAY[now]} testID="v9-changed"><Btn label="Undo" glyph="undo" tone="plain" onPress={() => { if (before) setMany(before); setTold(null); }} testID="v9-undo" /></Note>
    : told === 'hint' && !working ? <Hint onClose={() => setTold(null)} /> : told === 'later' && !working ? <Note say="Your sets still show one thing at a time. Today shows everything." testID="v9-later"><Btn label="Fine" tone="plain" onPress={() => setTold(null)} testID="v9-fine" /></Note> : null;
  const bar = <Count at={now} onPick={pick} />;
  const one = now === 'one' && !out;
  return (
    <Sight skin="clinical" look={out ? { ...LOOKS.few, things: 'all' } : LOOKS[now]}>
      <App nav={{ ...nav, go: show, begin: () => { setTold(null); nav.begin(); } }} corner={bar} notice={notice} onEasier={() => { nav.go('today'); pick('few'); }}
        todayView={one ? <TodayOne bar={bar} notice={notice} onStart={nav.begin} going={nav.going} onOut={() => setOut(true)} /> : undefined}
        today={{ under: now === 'few' ? <LeftOut items={['The picture', 'What you did last time']} /> : null }}
        set={{ middle: one && w.phase === 'work' ? <Slides key={`${w.move}-${w.set}`} slides={inSet(w)} /> : one && w.phase === 'rest' ? <View style={s.rest}><Words bold size={24} grow="fixed">Rest</Words><Clock left={w.rest} size={96} /></View> : undefined }} />
    </Sight>
  );
}
function Hint({ onClose }: { onClose: () => void }) {
  const { phone } = useSight();
  return <Note say={stepForPhone(phone) > 1 ? 'At your phone’s text size, Few or One fits without scrolling.' : 'Hard to read? Choose fewer things and each gets larger.'} testID="v9-hint"><Btn label="Got it" tone="plain" onPress={onClose} testID="v9-got" /></Note>;
}
/** Always in the same corner, on every screen. */
function Count({ at, onPick }: { at: Many; onPick: (m: Many) => void }) {
  const { skin } = useSight();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How many things on screen" testID="cez-open" style={[s.count, { backgroundColor: skin.mist, borderColor: skin.edge, borderRadius: skin.button }]}>{(['all', 'few', 'one'] as const).map((m) => <Pressable key={m} accessibilityRole="radio" accessibilityLabel={SAY[m]} accessibilityState={{ checked: m === at }} onPress={() => onPick(m)} testID={`v9-${m}`} style={[s.countOne, { borderRadius: skin.button - sp[4] }, m === at && { backgroundColor: skin.accent }]}><Words bold size={17} grow="fixed" color={m === at ? skin.onAccent : skin.ink}>{NAMES[m]}</Words></Pressable>)}</View>;
}
/** What isn't shown is always named, never silently gone. */
function LeftOut({ items }: { items: readonly string[] }) { return <Words size={16} grow="control" soft>{`Left out here: ${items.join(', ').toLowerCase()}. All brings them back.`}</Words>; }

function TodayOne({ bar, notice, onStart, going, onOut }: { bar: ReactNode; notice: ReactNode; onStart: () => void; going: boolean; onOut: () => void }) {
  const { skin } = useSight(), inset = useInsets();
  return (
    <View style={[fill.fill, { backgroundColor: skin.paper, paddingTop: inset.top }]} testID="cez-today">
      <Head left={<Words size={17} grow="fixed" soft>{WORKOUT.day.split(' ')[0]}</Words>} corner={bar} />{notice ? <View style={s.notice}>{notice}</View> : null}
      <View style={s.body}><Slides slides={TODAY} onAll={onOut} /></View>
      <View style={s.foot}><Btn tone="main" size={19} tall={k.log} label={going ? 'Go on with your set' : 'Start workout'} onPress={onStart} testID="cez-start" /></View>
    </View>
  );
}
/** One thing at a time, sideways. The arrows never move, whatever stands between them. */
function Slides({ slides, onAll }: { slides: readonly Slide[]; onAll?: () => void }) {
  const [at, setAt] = useState(0), [side, setSide] = useState(1), { width, skin, short } = useSight(), it = slides[Math.min(at, slides.length - 1)], room = width - 2 * k.gutter, longest = Math.max(...it.big.split(' ').map((x) => x.length)), from = useRef<number | null>(null);
  const px = Math.min(short ? 56 : 68, room / (longest * 0.6)), go = (by: number) => { setSide(by); setAt(Math.min(slides.length - 1, Math.max(0, at + by))); };
  useEffect(() => { if (at >= slides.length) setAt(0); }, [at, slides.length]);
  return (
    <View style={s.slides} testID="v9-slides" onTouchStart={(e) => { from.current = e.nativeEvent.pageX; }} onTouchEnd={(e) => { const x = from.current; from.current = null; if (x === null) return; const far = e.nativeEvent.pageX - x; if (Math.abs(far) > 48) go(far < 0 ? 1 : -1); }}>
      <Settle on={it.id} across={side} style={fill.fill}><ScrollView style={fill.fill} contentContainerStyle={s.slide} showsVerticalScrollIndicator={false}>
        {it.move ? <Person key={it.move} move={it.move} pair least={130} /> : null}
        <Words bold size={23} grow="fixed" color={skin.accent}>{it.over}</Words><Title grow="fixed" size={px} lead={1.05} testID="v9-big">{it.big}</Title>{it.under ? <Words size={26} grow="fixed" lead={1.25}>{it.under}</Words> : null}
      </ScrollView></Settle>
      <View style={s.arrows}><Round glyph="back" spoken="Before" disabled={at === 0} onPress={() => go(-1)} testID="v9-back" style={s.arrow} /><Pressable accessibilityRole="button" accessibilityLabel={onAll ? `${at + 1} of ${slides.length}. See the whole list` : `${at + 1} of ${slides.length}`} disabled={!onAll} onPress={onAll} testID="v9-at" style={s.at}><Words bold size={20} grow="fixed" style={s.tabular}>{`${at + 1} of ${slides.length}`}</Words>{onAll ? <Glyph name="down" size={18} /> : null}</Pressable><Round glyph="on" spoken="Next" disabled={at === slides.length - 1} onPress={() => go(1)} testID="v9-next" style={s.arrow} /></View>
    </View>
  );
}
const s = StyleSheet.create({
  count: { flexDirection: 'row', padding: sp[2], borderWidth: k.edge }, countOne: { minWidth: k.touch, minHeight: k.corner - sp[4], paddingHorizontal: sp[10], alignItems: 'center', justifyContent: 'center' }, notice: { paddingHorizontal: sp[12], paddingBottom: sp[8] }, body: { flex: 1, paddingHorizontal: k.gutter }, foot: { paddingHorizontal: k.gutter, paddingTop: sp[8], paddingBottom: sp[10] }, tabular: { fontVariant: ['tabular-nums'] },
  slides: { flex: 1, minHeight: 0 }, slide: { flexGrow: 1, justifyContent: 'center', gap: sp[6], paddingVertical: sp[8] }, arrows: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, arrow: { width: k.row, height: k.row, borderRadius: k.row / 2 }, at: { minHeight: k.touch, flexDirection: 'row', alignItems: 'center', gap: sp[4], paddingHorizontal: sp[12] }, rest: { flexGrow: 1, justifyContent: 'center', gap: sp[4] },
});
