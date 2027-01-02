// Coach answers on the panel, one answer at a time, while the stage behind shows what changed. Talk, type or tap. It is not a chat.
import { useState } from 'react';
import { View } from 'react-native';
import { withHelp, yesNo } from '../shared/care';
import { aboutStart } from '../../whole/areas/people/about';
import { replyAbout } from '../../whole/areas/body/heard';
import { answer, opening, type Answer, type Pick } from '../../whole/areas/people/coachTalk';
import { nameOf, pause, sayMove, saySet, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import { Button, Chip, Chips, Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Hearing } from './bits';
import { Board, Part } from './Board';
import { sayOn } from './Past';
import { Lineup, SetTable } from './parts';
import { k } from './tokens';
import { Whole } from './whole';

/** The prototype records nothing. These words stand in for what someone says. */
const SAMPLE = 'Make today shorter';
type Now = { you?: string; text: string; picks: Pick[]; a?: Answer };
type Link = NonNullable<Answer['links']>[number];
export function Coach() {
  const { s, set, change, undo, go, coach, mine } = useForm(), { start } = useWorkout(), [about, keepAbout] = mine('coach', aboutStart), styles = useStyles(), [words, setWords] = useState(''), [talking, setTalking] = useState(false), { short, roomy } = useLook(), [level, setLevel] = useState<'low' | 'half' | 'full'>('half'), w = todays(s), live = s.live, m = live?.moves[live.at];
  const under = s.nav.covers.at(-1) ?? s.nav.stacks[s.nav.tab].at(-1), here = { name: under?.name ?? 'today', p: under?.p ?? {} }, begin = () => opening(s, here).picks ?? [];
  const [now, setNow] = useState<Now>(() => ({ text: opening(s, here).text, picks: begin() }));
  const say = (text: string) => {
    const said = text.trim(); if (!said) return; let a = withHelp(said, answer(s, replyAbout(said, now.a?.asks), here, about.notes)); setWords(''); setTalking(false);
    if (a.undo) { if (s.notice?.before) undo(); else a = { text: 'There is nothing to put back.' }; }
    if (a.remember) keepAbout({ notes: [...about.notes.filter((x) => x !== a.remember), a.remember] });
    if (a.keep) set(a.keep);
    // On a small phone, or in large words, the answer and the way to help need the whole panel.
    if (roomy || short) setLevel('full');
    setNow({ you: said, text: a.text, picks: a.picks ?? (a.links?.length || a.stop ? [] : begin().filter((x) => x.say.toLowerCase().replace(/[?.]/g, '') !== said.toLowerCase().replace(/[?.]/g, ''))), a });
    if (a.change) { change(...a.change); if (a.show) { go(...a.show); coach(true); } }
  };
  const follow = (x: Link) => { if (x.start) { coach(false); start(x.start); return; } if (x.pause) set((f) => pause(f, Date.now())); go(...x.to); };
  const changed = !!now.a?.change, /* A way to get help stands in red at the foot, in view at every size. */ urgent = (now.a?.links ?? []).filter((x) => x.stop), links = (now.a?.links ?? []).filter((x) => !x.stop), asks = short && urgent.length ? yesNo(now.picks.map((x) => x.say)) : null;
  return <Board testID="coach" level={level} onLevel={setLevel} levels={['half', 'full']} title="Coach" line={now.you && !(short && roomy) ? `You said: ${now.you}` : undefined}
    foot={<View style={styles.foot}>{urgent.map((x) => <Button key={x.label} kind="stop" label={short && roomy ? 'Get help' : x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} />)}{talking ? <Hearing sample={SAMPLE} use="Send" onDone={(text) => (text ? say(text) : setTalking(false))} /> : <View style={styles.row}>{asks ? asks.map((x) => <Button key={x.word} fill kind="quiet" label={x.word} spoken={x.say} testID={`coach-${x.word.toLowerCase()}`} onPress={() => say(x.say)} />) : <View style={styles.grow}><Field hideLabel label="Ask Coach" placeholder={roomy ? 'Ask Coach' : 'Ask or change something'} value={words} onChangeText={setWords} onSubmitEditing={() => say(words)} testID="coach-input" /></View>}{words.trim() ? <IconButton icon="send" label="Send" testID="coach-send" onPress={() => say(words)} /> : <IconButton icon="mic" label="Talk" testID="coach-mic" onPress={() => setTalking(true)} />}</View>}</View>}>
    <View style={styles.say} accessibilityLiveRegion="polite"><Txt role={now.a?.stop !== 'now' && now.text.length > 90 ? 'body' : 'sectionTitle'} testID="coach-says" maxFontSizeMultiplier={short && roomy ? k.cueWords : undefined}>{now.text}</Txt>
      {now.a?.lines?.map((x) => <Txt key={x}>{x}</Txt>)}
      {now.a?.logs?.map((log) => <Part key={`${log.name}${log.date}`} title={log.name}><Whole lead><Txt tone="soft">{sayOn(log.date)}</Txt></Whole>{log.moves.map((x, i) => <SetTable key={`${x.id}${i}`} id={x.id} title={nameOf(x.id) === log.name ? '' : nameOf(x.id)} sets={x.sets} />)}</Part>)}
      {links.length ? <Whole style={styles.links}>{links.map((x) => <Button key={x.label} small kind="quiet" label={x.label} testID={`coach-link-${x.to[0]}`} onPress={() => follow(x)} />)}</Whole> : null}
      {talking || asks || !now.picks.length ? null : <Whole><Chips label="Answers">{now.picks.map((x) => <Chip key={x.say} label={x.label} onPress={() => say(x.say)} />)}</Chips></Whole>}</View>
    {changed && m ? <Part title={nameOf(m.id)}><SetTable id={m.id} title="Today" sets={m.sets} now={live!.set} /><Txt tone="soft">{`Set ${live!.set + 1} is now ${saySet(live!.draft, m.id, s.profile.units)}.`}</Txt></Part>
      : changed && w && !w.done ? <Part title={`${w.name}, ${w.minutes} minutes`}><Whole style={styles.bleed}><Lineup testID="coach-lineup" label="Today’s movements" ids={w.moves.map((x) => x.id)} at={0} onPick={(i) => go('movement', { id: w.moves[i].id })} /></Whole><Txt tone="soft">{w.moves.map((x) => `${nameOf(x.id)}: ${sayMove(x, s.profile.units)}`).join('\n')}</Txt></Part> : null}
  </Board>;
}
const useStyles = makeStyles(() => ({ foot: { gap: space.s8 }, grow: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, say: { gap: space.s16 }, links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, bleed: { marginHorizontal: -space.s20 } }));
