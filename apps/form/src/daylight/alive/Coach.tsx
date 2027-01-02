// Coach: words over the page being read. It rises from the foot; in a workout it comes down from the top, so the set, the
// numbers and the log button stay in reach.
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { aboutStart } from '../../whole/areas/people/about';
import { replyAbout } from '../../whole/areas/body/heard';
import { answer, opening, sampleWords, type Answer } from '../../whole/areas/people/coachTalk';
import { useLiveCoach } from '../../whole/areas/people/live';
import { longDay, shortDate } from '../../whole/core/dates';
import { nameOf, pause, saySet } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { withHelp } from '../shared/care';
import { inView } from '../shared/Host';
import { lift, wash } from '../shared/tokens';
import { gutter, SAFE, sizes } from './tokens';
import { Round } from './words';

/** Where Coach stands aside, because the page itself is what matters. */
const aside = ['sore', 'get-help', 'unwell', 'safety', 'seen', 'workout'];
const TABS = ['today', 'plan', 'progress', 'people'];
export function Coach() {
  const { s, set, change, undo, go, home, coach, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { c, short, roomy } = useLook(), { height } = useWindowDimensions(), live = useLiveCoach(), type = useInputType('body'), [about, keepAbout] = mine('coach', aboutStart);
  const route = inView({ ...s.nav, sheet: null }), at = { name: route?.name ?? 'today', p: route?.p ?? {} }, high = at.name === 'workout', [asked, setAsked] = useState(''), [said, setSaid] = useState<Answer & { context?: string }>(() => opening(s, at)), [words, setWords] = useState(''), [hearing, setHearing] = useState(false), [did, setDid] = useState(false);
  const show = ([name, p]: [string, Record<string, string>?]) => { if (TABS.includes(name)) home(name as 'plan'); else go(name, p); if (!aside.includes(name)) coach(true); };
  const say = (text: string) => {
    const asks = text.trim(); if (!asks) return; let a = withHelp(asks, answer(s, replyAbout(asks, said.asks), at, about.notes)); setWords(''); setHearing(false); setAsked(asks);
    if (a.undo) { if (s.notice?.before) undo(); else a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] }); if (a.keep) set(a.keep);
    setSaid(a); setDid(!!a.change); if (a.change) { change(...a.change); if (a.show) show(a.show); }
  };
  const follow = (link: NonNullable<Answer['links']>[number]) => { if (link.start) { coach(false); start(link.start); return; } if (link.pause) set((f) => pause(f, Date.now())); coach(false); const [name, p] = link.to; if (TABS.includes(name)) home(name as 'plan'); else go(name, p); };
  useEffect(() => { if (about.begin) { const begin = about.begin; keepAbout({ begin: undefined }); say(begin); } }, [about.begin]); // eslint-disable-line react-hooks/exhaustive-deps
  // Prototype: nothing is recorded. The sample words arrive as if they had been said.
  useEffect(() => { if (!hearing) return undefined; const all = sampleWords(s, at).split(' '); let n = 0; const timer = setInterval(() => { n += 1; setWords(all.slice(0, n).join(' ')); if (n >= all.length) clearInterval(timer); }, 220); return () => clearInterval(timer); }, [hearing]); // eslint-disable-line react-hooks/exhaustive-deps
  const /** The way to get help never scrolls away. */ help = said.links?.find((x) => x.stop), links = (said.links ?? []).filter((x) => x !== help), /** With little room, the answers to a question about a sore leg stand at the foot, in view from the start. */ replies = (short || roomy) && said.asks ? said.picks : undefined, most = replies ? height * 0.58 : high ? height * (short ? 0.3 : 0.34) : height * (short ? (roomy && help ? 0.32 : 0.42) : 0.46);
  return <View pointerEvents="box-none" style={[styles.over, high ? styles.fromTop : styles.fromFoot]}><Tap testID="coach-away" label="Close Coach" onPress={() => coach(false)} style={styles.away}><View /></Tap><Arrive rise={high ? -60 : 60} fast><View testID="coach" role="dialog" accessibilityLabel="Coach" style={[styles.panel, high ? styles.panelTop : styles.panelFoot]}>
    <View style={styles.head}><Txt role="sectionTitle" style={styles.grow}>Coach</Txt>{did && s.notice?.before ? <Button small kind="plain" testID="undo" icon="undo-2" label="Undo" onPress={() => { undo(); setDid(false); setSaid({ text: 'Put back.' }); }} /> : null}<Round icon="x" label="Close Coach" testID="sheet-close" onPress={() => coach(false)} /></View>
    <ScrollView style={{ maxHeight: most }} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
      {asked && !(replies && short && roomy) ? <View style={styles.asked}><Txt role="bodyStrong">{asked}</Txt></View> : said.context ? <Txt role="meta" tone="soft">{said.context}</Txt> : null}
      <Arrive key={said.text} fast style={styles.said}><View accessibilityLiveRegion="polite" style={styles.said}><Txt role={asked ? 'body' : 'bodyStrong'} tone={said.stop ? 'stop' : 'ink'}>{said.text}</Txt>{said.lines?.map((x) => <Txt key={x}>{x}</Txt>)}</View>
        {said.logs?.map((log) => <View key={`${log.name}${log.date}`} style={styles.log}><Txt role="meta" tone="soft">{`${log.name}, ${longDay(log.date)}, ${shortDate(log.date)}`}</Txt>{log.moves.flatMap((m) => m.sets.map((x, i) => <View key={`${m.id}${i}`} style={styles.logLine}><Txt role="meta" tone="soft" digits>{`${nameOf(m.id) === log.name ? 'Set' : nameOf(m.id)} ${i + 1}`}</Txt><Txt role="bodyStrong" digits>{saySet(x, m.id, s.profile.units)}</Txt></View>))}</View>)}
        {links.map((x) => <Button key={x.label} small kind={said.stop ? 'quiet' : 'main'} label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} />)}</Arrive>
      {(replies ? [] : said.picks ?? []).map((x, i) => <Tap key={x.label} testID={`say-${i}`} label={x.label} onPress={() => say(x.say)} down={styles.pickDown} style={styles.pick}>{x.id ? <Pic id={x.id} box={48} plain /> : null}<View style={styles.grow}><Txt role="bodyStrong" tone="action">{x.label}</Txt>{x.sub ? <Txt role="meta" tone="soft">{x.sub}</Txt> : null}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}
      {high && s.live && !live.on && !said.stop && !said.asks ? <><Tap testID="coach-stay" label="Coach me by voice" onPress={() => { coach(false); live.start(); }} down={styles.pickDown} style={styles.pick}><Icon name="mic" tone="action" /><View style={styles.grow}><Txt role="bodyStrong" tone="action">Coach me by voice</Txt><Txt role="meta" tone="soft">Counts holds and slow reps, and listens when you talk</Txt></View></Tap>
        {live.canWalk(s.live.moves[s.live.at]?.id ?? '') ? <Tap testID="coach-walk" label="Talk me through this one" onPress={() => { coach(false); live.startWalk(); }} down={styles.pickDown} style={styles.pick}><Icon name="play" tone="action" /><View style={styles.grow}><Txt role="bodyStrong" tone="action">Talk me through this one</Txt></View></Tap> : null}</> : null}
    </ScrollView>
    {help ? <View style={styles.help}><Button kind="stop" label={help.label} testID={`coach-link-${help.to[0]}`} onPress={() => follow(help)} /></View> : null}
    {replies ? <View style={[styles.foot, styles.replies]}>{replies.map((x) => <Button key={x.say} small kind="quiet" label={x.label} onPress={() => say(x.say)} style={styles.reply} />)}</View> : <View style={styles.foot}><TextInput testID="coach-input" accessibilityLabel="Tell Coach" placeholder={hearing ? 'Listening' : 'Ask, or say what to change'} placeholderTextColor={c.soft} value={words} onFocus={() => setHearing(false)} onChangeText={setWords} onSubmitEditing={() => say(words)} {...type.scaling} style={[type.style, styles.input]} />
      {words.trim() && !hearing ? <Round icon="arrow-up" label="Send" testID="coach-send" onPress={() => say(words)} /> : <Round icon={hearing ? 'check' : 'mic'} label={hearing ? 'Done talking' : 'Talk'} testID="coach-mic" chosen={hearing} onPress={() => { if (hearing) say(words); else { setWords(''); setHearing(true); } }} />}</View>}
  </View></Arrive></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, fromFoot: { justifyContent: 'flex-end' }, fromTop: { justifyContent: 'flex-start' }, away: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  panel: { backgroundColor: c.panel, ...lift.high }, panelFoot: { ...sizes.sheet, paddingBottom: SAFE.bottom, paddingTop: space.s12 }, panelTop: { borderBottomLeftRadius: sizes.sheet.borderTopLeftRadius, borderBottomRightRadius: sizes.sheet.borderTopLeftRadius, paddingTop: SAFE.top, paddingBottom: space.s16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: gutter, paddingRight: space.s12 }, body: { paddingHorizontal: gutter, paddingBottom: space.s12, gap: space.s8 }, said: { gap: space.s8 }, asked: { alignSelf: 'flex-end', ...sizes.asked, backgroundColor: wash.leaf, borderRadius: sizes.round.borderRadius, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  log: { gap: space.s4, paddingVertical: space.s8 }, logLine: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s12 }, pick: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, borderTopWidth: sizes.hair, borderTopColor: c.line, paddingVertical: space.s8 }, pickDown: { backgroundColor: wash.leafPale },
  replies: { gap: space.s4 }, reply: { flexGrow: 1, flexShrink: 1, paddingHorizontal: space.s4 }, help: { paddingHorizontal: gutter, paddingTop: space.s8 }, foot: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: gutter, paddingTop: space.s8 }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: wash.leafPale, ...sizes.field, paddingHorizontal: space.s20, paddingVertical: space.s12 },
}));
