// 10. Two saved views, one for every day and one for workouts, each set piece by piece over the live screen. Form changes over by itself.
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { larger, midWork, same, SIZE_NAMES, stepForPhone, type Look, USUAL } from './model';
import { App, useNav } from './screens';
import { SampleSet, Sizer, Toggle, useLook } from './kept';
import { k, sp } from './tokens';
import { Aa, Btn, Note, Round, Sheet, Sight, useSight, Words } from './ui';

type Which = 'home' | 'workout';
const NAME: Record<Which, string> = { home: 'Every day', workout: 'Workouts' };
const FAR: Look = { size: 3, dark: true, big: true, still: true, things: 'few' };

export function V10({ state }: { state: string | null }) {
  const set = state === 'set' || state === 'started', nav = useNav(set ? 'workout' : 'today', set ? midWork() : null);
  const made = set || state === 'later' || state === 'edit-workout' || state === 'saved', home = useLook(state === 'largest' ? { ...FAR, size: 4, things: 'all' } : state === 'edit' ? { ...USUAL, size: 1 } : USUAL), sets = useLook(made ? FAR : USUAL);
  const [open, setOpen] = useState<Which | null>(state === 'edit' ? 'home' : state === 'edit-workout' ? 'workout' : null), [was, setWas] = useState<{ home: Look; workout: Look }>({ home: USUAL, workout: USUAL }), [held, setHeld] = useState(false), [told, setTold] = useState<'switched' | 'saved' | null>(state === 'started' ? 'switched' : state === 'saved' ? 'saved' : null), [once, setOnce] = useState<Which | null>(null);
  const working = nav.place === 'workout' && nav.going && nav.w.phase !== 'over', natural: Which = working ? 'workout' : 'home', which = open ?? once ?? natural, of = { home, workout: sets };
  const look = held ? was[which] : of[which].look, differ = !same(home.look, sets.look);
  const start = (w: Which) => { setWas({ home: home.look, workout: sets.look }); setTold(null); setOpen(w); };
  const done = () => { const changed = !same(was.home, home.look) || !same(was.workout, sets.look); setOpen(null); setHeld(false); setTold(changed ? 'saved' : null); };
  const undo = () => { home.keep(was.home); sets.keep(was.workout); setTold(null); };
  const notice = open ? null : told === 'saved' ? <Note say={differ && !working ? 'Saved. Your workout view comes on when you start.' : 'Saved.'} testID="v10-saved"><Btn label="Undo" glyph="undo" tone="plain" onPress={undo} testID="v10-undo" /></Note>
    : told === 'switched' && working && differ ? <Note say={once === 'home' ? 'Everyday view, for this workout.' : 'Your workout view is on.'} testID="v10-switched"><Btn label={once === 'home' ? 'Workout view' : 'Everyday view'} tone="panel" onPress={() => setOnce(once === 'home' ? null : 'home')} testID="v10-other" /><Btn label="Fine" tone="plain" onPress={() => setTold(null)} testID="v10-fine" /></Note> : null;
  const corner = <Round spoken="Views" onPress={() => start(natural)} testID="cez-open"><Aa /></Round>, preview = open === 'workout' && !working;
  const bench = open ? <Bench which={open} look={of[open].look} held={held} changed={!same(of[open].look, was[open])} onHold={setHeld} onWhich={(w) => { setHeld(false); setOpen(w); }} onLook={(l) => { setHeld(false); of[open].keep(l); }} onDone={done} /> : null;
  return (
    <Sight skin="clinical" look={look}>
      {preview ? <View style={s.fill}><SampleSet corner={corner} onLeave={() => setOpen(null)} />{bench}</View> : (
        <App nav={{ ...nav, go: (p) => { setOnce(null); setTold(null); nav.go(p); }, begin: () => { nav.begin(); setOnce(null); setTold(differ ? 'switched' : null); } }} corner={corner} notice={notice} onEasier={() => start('home')}>{bench}</App>
      )}
    </Sight>
  );
}
/** The real screen stays above, at its true size, and follows every change. This panel keeps its own quiet size. */
function Bench({ which, look, held, changed, onHold, onWhich, onLook, onDone }: { which: Which; look: Look; held: boolean; changed: boolean; onHold: (on: boolean) => void; onWhich: (w: Which) => void; onLook: (l: Look) => void; onDone: () => void }) {
  const { height, phone, short } = useSight(), least = stepForPhone(phone);
  return (
    <Sight skin="clinical" look={{ ...USUAL, size: look.size >= 2 ? 2 : look.size, dark: look.dark, big: look.big }}>
      <Sheet testID="v10-bench" high={Math.round(height * (short ? 0.58 : 0.6))} foot={<View style={s.foot}><Hold on={held} able={changed} onHold={onHold} /><Btn label="Done" tone="main" onPress={onDone} testID="v10-done" style={s.half} /></View>}>
        <View accessibilityRole="tablist" style={s.tabs}>{(['home', 'workout'] as const).map((w) => <Btn key={w} label={NAME[w]} tone={w === which ? 'picked' : 'quiet'} selected={w === which} onPress={() => onWhich(w)} testID={`v10-tab-${w}`} style={s.half} />)}</View>
        <Sizer label="Words" name={SIZE_NAMES[Math.max(look.size, least)]} least={look.size <= least} most={look.size === 4} onStep={(by) => { const next = larger(look, by); onLook({ ...next, things: next.size >= 3 ? 'few' : 'all' }); }} testID="v10-words" />
        <Toggle label="Darker words, clear edges" on={look.dark} onChange={(dark) => onLook({ ...look, dark })} testID="v10-dark" />
        <Toggle label="Bigger buttons" on={look.big} onChange={(big) => onLook({ ...look, big })} testID="v10-big" />
        <Toggle label="Less movement" on={look.still} onChange={(still) => onLook({ ...look, still })} testID="v10-still" />
        {look.size >= 3 ? <Words size={16} grow="control" soft>{which === 'workout' ? 'At this size one cue shows at a time.' : 'At this size Today shows the first movement and opens the rest.'}</Words> : null}
        {least > 0 ? <Words size={16} grow="control" soft>Your phone already uses larger words. Form starts there.</Words> : null}
        {same(look, USUAL) ? null : <Btn label={`${NAME[which]}: back to normal`} glyph="undo" tone="plain" onPress={() => onLook(USUAL)} testID="v10-normal" style={s.start} />}
      </Sheet>
    </Sight>
  );
}
/** Hold to see how it was; let go to see how it is. A quick tap leaves it showing until the next tap, for anyone who can't hold. */
function Hold({ on, able, onHold }: { on: boolean; able: boolean; onHold: (on: boolean) => void }) {
  const { skin, look } = useSight(), from = useRef({ at: 0, on: false, down: false });
  const press = () => { from.current = { at: Date.now(), on, down: true }; onHold(true); }, release = () => { if (from.current.on || Date.now() - from.current.at > k.holdFor) onHold(false); };
  // A screen reader sends only the tap, with no press before it.
  const tap = () => { if (from.current.down) from.current.down = false; else onHold(!on); };
  return <Pressable accessibilityRole="button" accessibilityLabel={on ? 'Showing how it was. Tap to go back' : 'See how it was'} disabled={!able} accessibilityState={{ disabled: !able, selected: on }} onPress={tap} onPressIn={press} onPressOut={release} testID="v10-hold" style={[s.hold, s.half, { minHeight: look.big ? k.touchBig : k.touch, borderRadius: skin.button, backgroundColor: on ? skin.picked : skin.mist, borderColor: on ? skin.accent : skin.edge }, !able && s.off]}><Words bold size={17} grow="control" lead={1.2} centre testID={on ? 'v10-as-it-was' : undefined}>{on ? 'As it was' : 'Hold to compare'}</Words></Pressable>;
}
const s = StyleSheet.create({ fill: { flex: 1 }, foot: { flexDirection: 'row', gap: sp[8] }, half: { flex: 1, minWidth: 0, paddingHorizontal: sp[8] }, tabs: { flexDirection: 'row', gap: sp[8] }, hold: { alignItems: 'center', justifyContent: 'center', borderWidth: k.edge }, off: { opacity: k.off }, start: { alignSelf: 'flex-start' } });
