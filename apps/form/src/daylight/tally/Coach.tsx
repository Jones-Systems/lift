// Coach: a narrow strip over the bottom of any page, so the rows above it can be watched as they change.
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, IconButton, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { lift, wash } from '../shared/tokens';
import { aboutStart } from '../../whole/areas/people/about';
import { beforeFirst } from '../../whole/areas/people/told';
import { toGoThrough } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf, pause } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useOpen } from './glance';
import { useLiveCoach } from './coaching';
import { Hearing } from './more';
import { Act, Log, Sets, Steady } from './parts';
import { replyAbout } from '../../whole/areas/body/heard';
import { openers, reply, type Said } from './talk';
import { gutter, SAFE, sizes } from './tokens';

/** Where Coach stands aside: the page itself is what matters. */
const aside = ['sore', 'get-help', 'unwell', 'safety', 'seen'];
/** On a small phone its words stop growing sooner, so the page behind stays in view. */
export function Coach() { const { short } = useLook(); return <Steady to={short ? 1.25 : 1.5}><Strip /></Steady>; }
function Strip() {
  const { s, set, change, go, home, coach, undo, mine } = useForm(), { start } = useWorkout(), open = useOpen(), styles = useStyles(), { c, short } = useLook(), live = useLiveCoach(), type = useInputType('body'), [about, keepAbout] = mine('coach', aboutStart), [said, setSaid] = useState<Said>(() => (toGoThrough(s) ? beforeFirst(s) : { text: s.live ? 'What should change in this set?' : 'What would you like to change?', options: openers(s) })), [words, setWords] = useState(''), [hearing, setHearing] = useState(false), [did, setDid] = useState(false), under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1);
  /** Opens a place and keeps Coach over it, unless it is somewhere Coach should stand aside. */
  const show = ([name, p]: [string, Record<string, string>?]) => { if (['plan', 'progress', 'today', 'people'].includes(name)) home(name as 'plan'); else open(name, p); if (!aside.includes(name)) coach(true); };
  const say = (text: string) => {
    const asked = text.trim(); if (!asked) return; let a = reply(s, replyAbout(asked, said.asks), { name: under?.name ?? 'today', p: under?.p ?? {} }, about.notes); setWords(''); setHearing(false);
    if (a.undo) { if (s.notice?.before) undo(); else a = { text: 'There is nothing to put back.' }; } if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] }); if (a.keep) set(a.keep);
    setSaid(a); setDid(!!a.change); if (a.change) change(...a.change); const to = a.go ?? (a.change ? a.show : undefined); if (to) show(to);
  };
  const follow = (link: NonNullable<Said['links']>[number]) => { if (link.start) { coach(false); start(link.start); return; } if (link.pause) set((f) => pause(f, Date.now())); coach(false); const [name, p] = link.to; if (name === 'plan' || name === 'progress' || name === 'today' || name === 'people') home(name); else open(name, p); };
  useEffect(() => { if (about.begin) { const words = about.begin; keepAbout({ begin: undefined }); say(words); } }, [about.begin]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = said.options?.map((x) => ({ label: x, say: x })) ?? said.picks ?? [], links = [...(said.links ?? [])].sort((x, y) => Number(!!y.stop) - Number(!!x.stop));
  const ways = s.live && !s.live.pausedAt && !live.on ? <View style={styles.ways}>{live.canWalk(s.live.moves[s.live.at]?.id ?? '') ? <Act white testID="coach-walk" icon="play" label="Talk me through it" onPress={() => { coach(false); live.startWalk(); }} /> : null}<Act white testID="coach-stay" icon="mic" label="Stay while I train" onPress={() => { coach(false); live.start(); }} /></View> : null;
  return <Arrive rise={60} fast style={styles.spot}><View testID="coach" accessibilityLabel="Coach" role="dialog" style={styles.strip}>
    <View style={styles.head}><View accessibilityLiveRegion="polite" style={styles.grow}>{hearing ? <Hearing sample="Lighter weights today" onWords={setWords} /> : <><ScrollView showsVerticalScrollIndicator={false} style={short ? sizes.coachShort : sizes.coachTall}><Txt role="bodyStrong">{said.text}</Txt>{said.lines?.map((x) => <Txt key={x}>{x}</Txt>)}{said.logs?.map((log) => <View key={`${log.name}${log.date}`} style={styles.log}><Txt role="meta" tone="soft" digits>{`${log.name}. ${longDay(log.date)}, ${shortDate(log.date)}`}</Txt>{log.moves.map((m, i) => <View key={`${m.id}${i}`}>{nameOf(m.id) === log.name ? null : <Txt>{nameOf(m.id)}</Txt>}<Sets id={m.id} sets={m.sets} kinds="last" box="small" /></View>)}</View>)}</ScrollView>{said.log ? <Log id={said.log.id} date={said.log.date} sets={said.log.sets} box="small" /> : null}</>}</View>
      {did && s.notice?.before && !hearing ? <Button small kind="quiet" testID="undo" icon="undo-2" label="Undo" onPress={() => { undo(); setDid(false); setSaid({ text: 'Put back.', options: openers(s) }); }} /> : null}<IconButton bare icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    {links.length && !hearing ? <View style={styles.ways}>{links.map((x) => (x.stop ? <Button key={x.label} small kind="stop" label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} style={styles.stop} /> : <Act white key={x.label} testID={`coach-link-${x.to[0]}`} label={x.label} onPress={() => follow(x)} />))}</View> : null}
    {hearing || said.stop ? null : ways}
    {options.length && !hearing ? <ScrollView key={options.map((x) => x.label).join()} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={styles.options}>{options.map((x, i) => <Act white key={x.label} testID={`say-${i}`} label={x.label} onPress={() => say(x.say)} />)}</ScrollView> : null}
    <View style={styles.foot}><TextInput testID="coach-input" accessibilityLabel="Tell Coach" placeholder={hearing ? 'Your words show here' : 'Say it or type it'} placeholderTextColor={c.soft} value={words} onFocus={() => setHearing(false)} onChangeText={setWords} onSubmitEditing={() => say(words)} {...type.scaling} style={[type.style, styles.input]} />
      {words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" tone="action" onPress={() => say(words)} /> : <IconButton icon={hearing ? 'x' : 'mic'} label={hearing ? 'Stop listening' : 'Talk'} testID="coach-mic" tone="action" onPress={() => { setWords(''); setHearing(!hearing); }} />}</View>
  </View></Arrive>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0, gap: space.s4 }, spot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, strip: { backgroundColor: wash.sun, ...sizes.strip, ...lift.high, paddingTop: space.s12, paddingBottom: SAFE.bottom, gap: space.s8 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: gutter, paddingRight: space.s8, minHeight: size.target },
  log: { paddingTop: space.s8, gap: space.s4 }, stop: { backgroundColor: c.panel }, ways: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingHorizontal: gutter }, scroll: { flexGrow: 0 }, options: { paddingHorizontal: gutter, gap: space.s8 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: c.panel, ...sizes.field, paddingHorizontal: space.s20, paddingVertical: space.s12 },
}));
