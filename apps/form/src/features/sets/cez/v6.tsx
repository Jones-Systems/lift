// 6. One button, always in the same corner, makes everything larger at once. By morning Form is itself again.
import { useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { midWork, SIZE_NAMES, sizeStep, stepForPhone, together, type Look, USUAL } from './model';
import { App, useNav } from './screens';
import { Sizer } from './kept';
import { k, sp } from './tokens';
import { Btn, Choice, Note, RoomContext, Sheet, Sight, Title, useSight, Words } from './ui';

type Until = 'workout' | 'morning' | 'always' | 'evenings';
const UNTIL: Record<Until, { label: string; short: string; detail?: string }> = {
  workout: { label: 'For this workout', short: 'Larger for this workout.' },
  morning: { label: 'Until tomorrow morning', short: 'Larger until morning.', detail: 'It goes back by itself at 5.' },
  evenings: { label: 'Every evening after 8', short: 'Larger every evening after 8.' },
  always: { label: 'Until I change it', short: 'Larger until you change it.' },
};
type Told = 'on' | 'off' | 'morning' | 'habit' | 'waiting' | null;
const at = (size: number): Look => ({ ...together(size), still: size >= 3, things: size >= 4 ? 'few' : 'all' });

export function V6({ state }: { state: string | null }) {
  const set = state === 'set' || state === 'waiting', nav = useNav(set ? 'workout' : 'today', set ? midWork() : null);
  const [on, setOn] = useState(set || state === 'on' || state === 'largest' || state === 'how-long'), [asked, setSize] = useState(state === 'largest' ? 4 : 3), [until, setUntil] = useState<Until>('morning'), [told, setTold] = useState<Told>(state === 'on' || state === 'largest' || state === 'set' ? 'on' : state === 'waiting' ? 'waiting' : state === 'morning' ? 'morning' : state === 'habit' ? 'habit' : null), [sheet, setSheet] = useState(state === 'how-long');
  // On a phone whose words are already large, the button still goes one step further.
  const size = Math.max(asked, sizeStep(stepForPhone(useContext(RoomContext).phone) + 1)), late = state === 'waiting';
  const working = nav.place === 'workout' && nav.going && nav.w.phase !== 'over';
  const flip = () => { setSheet(false); setOn(!on); setTold(on ? 'off' : 'on'); };
  const notice = told === 'on' && on ? <Note say={UNTIL[until].short} testID="v6-on"><Btn label="Change" tone="panel" onPress={() => setSheet(true)} testID="v6-change" /><Btn label="Fine" tone="plain" onPress={() => setTold(null)} testID="v6-fine" /></Note>
    : told === 'off' ? <Note say="Back to the usual size." testID="v6-off"><Btn label="Undo" glyph="undo" tone="plain" onPress={() => { setOn(true); setTold('on'); }} testID="v6-undo" /></Note>
    : told === 'morning' ? <Note say="Good morning. Form is its usual size again." testID="v6-morning"><Btn label="Keep it larger" tone="panel" onPress={() => { setUntil('always'); setOn(true); setTold('on'); }} testID="v6-keep" /><Btn label="Good" tone="plain" onPress={() => setTold(null)} testID="v6-good" /></Note>
    : told === 'habit' ? <Note say="Larger three evenings in a row. Do that after 8 every evening?" testID="v6-habit"><Btn label="Yes" tone="panel" onPress={() => { setUntil('evenings'); setOn(true); setTold('on'); }} testID="v6-habit-yes" /><Btn label="No, just tonight" tone="plain" onPress={() => { setUntil('morning'); setOn(true); setTold('on'); }} testID="v6-habit-no" /></Note>
    : told === 'waiting' ? <Note say="It is morning, but you are mid-workout. Form stays larger until you finish." testID="v6-waiting"><Btn label="Fine" tone="plain" onPress={() => setTold(null)} testID="v6-waiting-ok" /></Note> : null;
  // A workout that ends takes "for this workout" with it.
  const done = () => { if (on && (until === 'workout' || late && until === 'morning')) { setOn(false); setTold('off'); } nav.go('today'); };
  return (
    <Sight skin="refined" look={on ? at(size) : USUAL}>
      <App nav={nav} notice={sheet ? null : notice} onEasier={() => { setOn(true); setTold('on'); }} set={{ onDone: done, onLog: () => setTold((t) => (t === 'on' ? null : t)) }} corner={<Btn label={on ? 'Usual' : 'Larger'} spoken={on ? 'Back to the usual size' : 'Make everything larger now'} size={17} grow="fixed" tall={k.stop} tone={on ? 'picked' : 'quiet'} onPress={flip} testID="cez-open" style={s.corner} />}>
        {sheet ? <HowLong until={until} size={size} working={working} onUntil={setUntil} onSize={(by) => setSize(sizeStep(size + by))} onOff={() => { setSheet(false); setOn(false); setTold('off'); }} onClose={() => { setSheet(false); setTold('on'); }} /> : null}
      </App>
    </Sight>
  );
}
function HowLong({ until, size, working, onUntil, onSize, onOff, onClose }: { until: Until; size: number; working: boolean; onUntil: (u: Until) => void; onSize: (by: 1 | -1) => void; onOff: () => void; onClose: () => void }) {
  const { phone, height } = useSight(), least = sizeStep(stepForPhone(phone) + 1), order: readonly Until[] = working ? ['workout', 'morning', 'evenings', 'always'] : ['morning', 'evenings', 'always'];
  return (
    <Sheet testID="v6-sheet" high={Math.round(height * 0.72)} foot={<Btn label="Done" tone="main" onPress={onClose} testID="v6-done" />}>
      <Title size={27}>Larger for how long?</Title>
      <View style={s.list} accessibilityRole="radiogroup">{order.map((u) => <Choice key={u} label={UNTIL[u].label} detail={UNTIL[u].detail} picked={until === u} onPress={() => onUntil(u)} testID={`v6-until-${u}`} />)}</View>
      <Sizer label="How large" name={SIZE_NAMES[size]} onStep={onSize} least={size <= least} most={size >= 4} testID="v6-size" />
      {phone > 1.15 ? <Words size={16} grow="control" soft>Your phone already uses larger words. Form starts from there.</Words> : null}
      <Btn label="Usual size now" glyph="undo" tone="plain" onPress={onOff} testID="v6-usual" />
    </Sheet>
  );
}
const s = StyleSheet.create({ corner: { minWidth: k.stop * 2, paddingHorizontal: sp[14] }, list: { gap: sp[4] } });
