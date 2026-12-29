// The start of a workout, shared by every version so "Start" really starts. The set, reps, weight and Log button keep their
// places. "I don't feel right" is always there: stop and keep what's done, or report a warning sign.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { easyTen, type Move, type Sign } from './data';
import { Btn, Enter, Go, Page, Press, Row, s, SignCheck, T, useLook, useStage } from './kit';
import { sp } from './tokens';

export type Session = Readonly<{ moves: readonly Move[] | 'easy'; onCare: (signs: Sign[]) => void; onDone?: () => void }>;
type Turn = { name: string; of: string; big: string; unit: string; kg: number | null };

export function Going({ moves, onCare, onDone, onClose }: Session & { onClose: () => void }) {
  const look = useLook(), { short } = useStage(), [at, setAt] = useState(0), [less, setLess] = useState(0), [asking, setAsking] = useState<'no' | 'stop' | 'signs'>('no'), [over, setOver] = useState(false);
  const turns: Turn[] = moves === 'easy' ? easyTen.map((m, i) => ({ name: m.name, of: `${i + 1} of ${easyTen.length}`, big: String(m.minutes), unit: 'minutes, slowly', kg: null }))
    : moves.flatMap((m) => Array.from({ length: m.sets }, (_, i) => ({ name: m.name, of: `Set ${i + 1} of ${m.sets}`, big: String(m.reps), unit: 'reps', kg: m.kg })));
  const turn = turns[Math.min(at, turns.length - 1)], word = moves === 'easy' ? 'parts' : 'sets', kg = turn.kg === null ? null : Math.max(2, turn.kg - less);
  const log = () => (at + 1 >= turns.length ? setOver(true) : setAt(at + 1)), close = () => { onClose(); if (at + 1 >= turns.length) onDone?.(); };

  if (over) {
    const done = at + 1 >= turns.length && asking === 'no' ? turns.length : at;
    return (
      <Page name={done === turns.length ? 'Workout done' : 'Workout stopped'} foot={<><Btn label="Close" onPress={close} testID="going-close" />{done < turns.length ? <Go center label="Undo, carry on" icon="undo-2" onPress={() => { setOver(false); setAsking('no'); }} testID="going-undo" /> : null}</>}>
        <View style={st.done}><T r="title" header>{done === turns.length ? 'That’s all of it' : 'Stopped here'}</T><T>{done === turns.length ? `${done} ${word}, saved.` : done ? `${done} ${done === 1 ? word.slice(0, -1) : word} saved. The rest is let go, not owed.` : 'Nothing logged, nothing owed.'}</T></View>
      </Page>
    );
  }
  if (asking === 'signs') return <Page name="Not feeling right" onBack={() => setAsking('stop')}><View style={s.gap16}><T r="title" header>What is it?</T><SignCheck onDone={(found) => { onClose(); onCare(found); }} onNone={() => setOver(true)} /></View></Page>;
  if (asking === 'stop') return (
    <Page name="Not feeling right" foot={<><Btn label="Stop here" onPress={() => setOver(true)} testID="going-stop" /><Btn kind="quiet" label="It could be something serious" onPress={() => setAsking('signs')} testID="going-signs" /><Go center label="Carry on" onPress={() => setAsking('no')} testID="going-on" /></>}>
      <View style={st.done}><T r="title" header>Stop whenever you like</T><T>What you’ve logged is saved. Stop at once if you have chest pain, feel faint or are unusually short of breath.</T></View>
    </Page>
  );
  return (
    <Page name="In a workout" fill foot={<><Btn label={moves === 'easy' ? 'Next' : 'Log set'} onPress={log} testID="going-log" /><Go center label="I don’t feel right" onPress={() => setAsking('stop')} testID="going-stop-ask" /></>}>
      <T r="small" color={look.soft}>{turn.of}</T><T r="title" header live lines={2} style={st.name}>{turn.name}</T>
      <View style={st.spacer} />
      <Enter key={at} from={0} style={st.big}><T r="number" size={short ? 72 : 96} most={1.1}>{turn.big}</T><T r="head" color={look.soft}>{turn.unit}</T></Enter>
      <View style={[st.weight, { backgroundColor: look.quiet }]}>
        {kg === null ? <T center style={s.fill}>No weight</T> : (
          <Row style={s.fill}><Press label="Two kilos lighter" onPress={() => setLess(Math.min(less + 2, (turn.kg ?? 4) - 2))} testID="going-lighter" style={[st.round, { backgroundColor: look.card }]}><Icon name="minus" size={24} color={look.ink} /></Press><T r="head" center style={s.fill} live>{`${kg} kg`}</T><Press label="Two kilos heavier" onPress={() => setLess(Math.max(-20, less - 2))} testID="going-heavier" style={[st.round, { backgroundColor: look.card }]}><Icon name="plus" size={24} color={look.ink} /></Press></Row>
        )}
      </View>
    </Page>
  );
}
const st = StyleSheet.create({ done: { gap: sp[14], paddingTop: sp[24] }, name: { minHeight: sp[44] }, spacer: { flexGrow: 1 }, big: { alignItems: 'center' }, weight: { borderRadius: sp[34], minHeight: sp[68], padding: sp[8], marginTop: sp[24], flexDirection: 'row', alignItems: 'center' }, round: { width: sp[52], height: sp[52], borderRadius: sp[26], alignItems: 'center' } });
