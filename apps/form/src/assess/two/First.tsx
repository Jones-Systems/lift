// After the first real set: how many more someone could have done. The sets left of that movement follow, right here, and can go back.
import { View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { AFTER } from '../before';
import { EFFORT_ASK, effortName, type Effort } from '../results';
import { firstSet, fitRest, useFlow } from './flow';
import { Ask, Frame, Pick, Picks } from './parts';
import { sayPlain } from './Sets';
import { k, sizes, soft } from './tokens';

export function FirstSet() {
  const { s, set, go } = useForm(), flow = useFlow(), styles = useStyles(), { roomy, short } = useLook(), m = firstSet(s), { first } = flow.more; if (!m || !s.live) return null;
  const did = s.live.done[m.key].length, left = m.sets.slice(did), now = left.length ? sayPlain({ ...m, sets: left }) : '', moved = !!first && sayPlain({ ...m, sets: first.was }) !== sayPlain(m);
  return <Frame testID="first-set" tone="strength" head={<View style={styles.head}>{roomy ? null : <Pic id={m.id} box={short ? k.miniShort : k.mini} playing={false} />}<View style={styles.grow}><Ask above={`${nameOf(m.id)}, first set`} title={EFFORT_ASK} /></View></View>}
    foot={<Button label={first ? 'Back to my workout' : 'Skip this question'} kind={first ? undefined : 'quiet'} testID="first-on" onPress={() => flow.keep({ asked: true })} />}>
    <Picks label={EFFORT_ASK}>{(['easy', 'okay', 'hard'] as Effort[]).map((x) => <Pick key={x} testID={`first-${x}`} label={effortName[x]} on={first?.effort === x} onPress={() => { haptic('medium'); set((f) => fitRest(f, x)); }} />)}</Picks>
    {first ? <Arrive key={first.effort}><View style={styles.said} accessibilityLiveRegion="polite"><Txt role="sectionTitle">{!left.length ? 'Good to know' : moved ? first.effort === 'hard' ? 'Fewer next time' : 'A little more next time' : 'Your sets stay as they are'}</Txt>{left.length ? <Txt role="bodyStrong" digits>{`Left today: ${now}`}</Txt> : null}{moved ? <Button kind="plain" small icon="undo-2" label="Put it back" testID="first-back" onPress={() => set((f) => fitRest(f, null))} style={styles.start} /> : null}</View></Arrive>
      : <View style={styles.wrong}><Txt role="bodyStrong" tone="soft">Or did something feel wrong?</Txt><Pick role="button" testID="first-hurt" label={AFTER.hurt} onPress={() => { flow.keep({ asked: true }); go('sore'); }} /><Pick role="button" testID="first-unwell" label={AFTER.unwell} onPress={() => { flow.keep({ asked: true }); go('get-help'); }} /></View>}
  </Frame>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', gap: space.s16, alignItems: 'center', paddingTop: space.s12 }, said: { backgroundColor: soft.changed, padding: space.s16, gap: space.s4, ...sizes.row }, start: { alignSelf: 'flex-start' as const, marginLeft: -space.s8 }, wrong: { gap: space.s8, paddingTop: space.s12 } }));
