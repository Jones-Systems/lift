// Coach: a narrow strip over the bottom of any page, so the rows above it can be watched as they change.
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { lift, wash } from '../shared/tokens';
import { useOpen } from './glance';
import { useLiveCoach } from './coaching';
import { Hearing } from './more';
import { Act, Log, Steady } from './parts';
import { openers, reply, type Said } from './talk';
import { gutter, SAFE, sizes } from './tokens';

/** On a small phone its words stop growing sooner, so the page behind stays in view. */
export function Coach() { const { short } = useLook(); return <Steady to={short ? 1.25 : 1.5}><Strip /></Steady>; }
function Strip() {
  const { s, change, go, home, coach, undo } = useForm(), open = useOpen(), styles = useStyles(), { c, short } = useLook(), live = useLiveCoach(), type = useInputType('body'), [said, setSaid] = useState<Said>(() => ({ text: s.live ? 'What should change in this set?' : 'What would you like to change?', options: openers(s) })), [words, setWords] = useState(''), [hearing, setHearing] = useState(false), [did, setDid] = useState(false);
  const say = (text: string) => { const asked = text.trim(); if (!asked) return; const a = reply(s, asked); setSaid(a); setWords(''); setHearing(false); setDid(!!a.change); if (a.change) change(...a.change); if (a.go) { const [name, p] = a.go; if (name === 'plan' || name === 'progress' || name === 'today') home(name); else if (name === 'day' || name === 'trend') open(name, p); else { go(name, p); } if (!['sore', 'get-help', 'unwell'].includes(name)) coach(true); } };
  const ways = s.live && !s.live.pausedAt && !live.on ? <View style={styles.ways}>{live.canWalk(s.live.moves[s.live.at]?.id ?? '') ? <Act white testID="coach-walk" icon="play" label="Talk me through it" onPress={() => { coach(false); live.startWalk(); }} /> : null}<Act white testID="coach-stay" icon="mic" label="Stay while I train" onPress={() => { coach(false); live.start(); }} /></View> : null;
  return <Arrive rise={60} fast style={styles.spot}><View testID="coach" accessibilityLabel="Coach" role="dialog" style={styles.strip}>
    <View style={styles.head}><View accessibilityLiveRegion="polite" style={styles.grow}>{hearing ? <Hearing sample="Lighter weights today" onWords={setWords} /> : <><Txt role="bodyStrong" numberOfLines={short ? 4 : undefined}>{said.text}</Txt>{said.log ? <Log id={said.log.id} date={said.log.date} sets={said.log.sets} box="small" /> : null}</>}</View>
      {did && s.notice?.before && !hearing ? <Button small kind="quiet" testID="undo" icon="undo-2" label="Undo" onPress={() => { undo(); setDid(false); setSaid({ text: 'Put back.', options: openers(s) }); }} /> : null}<IconButton bare icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    {hearing ? null : ways}
    {said.options?.length && !hearing ? <ScrollView key={said.options.join()} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.options}>{said.options.map((x, i) => <Act white key={x} testID={`say-${i}`} label={x} onPress={() => say(x)} />)}</ScrollView> : null}
    <View style={styles.foot}><TextInput testID="coach-input" accessibilityLabel="Tell Coach" placeholder={hearing ? 'Your words show here' : 'Say it or type it'} placeholderTextColor={c.soft} value={words} onFocus={() => setHearing(false)} onChangeText={setWords} onSubmitEditing={() => say(words)} {...type.scaling} style={[type.style, styles.input]} />
      {words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" tone="action" onPress={() => say(words)} /> : <IconButton icon={hearing ? 'x' : 'mic'} label={hearing ? 'Stop listening' : 'Talk'} testID="coach-mic" tone="action" onPress={() => { setWords(''); setHearing(!hearing); }} />}</View>
  </View></Arrive>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0, gap: space.s4 }, spot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, strip: { backgroundColor: wash.sun, ...sizes.strip, ...lift.high, paddingTop: space.s12, paddingBottom: SAFE.bottom, gap: space.s8 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: gutter, paddingRight: space.s8, minHeight: size.target },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingHorizontal: gutter }, scroll: { flexGrow: 0 }, options: { paddingHorizontal: gutter, gap: space.s8 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: c.panel, ...sizes.field, paddingHorizontal: space.s20, paddingVertical: space.s12 },
}));
