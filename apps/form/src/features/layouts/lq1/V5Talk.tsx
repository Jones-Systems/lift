// 5. A conversation. The coach says what is next and your answer is the log: tap "Did it", or write "5 at 130". What was
// said before stays above, quieter.
// New here: a cue in your own words. Write "say: big breath first" and the coach puts it that way from then on.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { goOn, halfDone, Icon, Marks, Person, Round, Stages, Swap, T, Tap, useCue, useFlow } from './kit';
import { clock, doneSets, logsOf, minutesLeft, minutesOf, moveOf, planText, PLANS, readSet, restLeft, setText, type Action } from './model';
import { at, bg, col, css, flex, high, least, pad, rad, row, up, wide, SP, Z } from './tokens';

type Line = { me?: boolean; say: string; more?: string };

export function Talk() { return <Stages open={<Thread />} work={<Thread />} />; }

function Thread() {
  const { s, act, skin, top, bottom, short, now, calm, big } = useFlow(), { move, cue, say, sets, done } = useCue(), work = s.stage === 'work', half = halfDone(s), change = s.panel === 'change';
  const [past, setPast] = useState<Line[]>(() => (s.undo ? [{ me: true, say: s.undo.say.replace(/^.*: /, '') }] : [])), [text, setText_] = useState(''), [own, setOwn] = useState<Record<string, string>>({}), [run, setRun] = useState(0), [see, setSee] = useState(false), roll = useRef<ScrollView | null>(null), left = restLeft(s, now);
  useEffect(() => { const id = setTimeout(() => roll.current?.scrollToEnd({ animated: !calm }), 30); return () => clearTimeout(id); }, [past.length, s.at, s.cue, s.stage, s.panel, see, calm]);

  const list = s.slots.map((x) => moveOf(x.id).name.toLowerCase().replace('bent-over row', 'row').replace('reverse lunge', 'lunge').replace('push-up', 'push-ups')).join(', ');
  const words = s.other ? say : own[`${s.at} ${s.cue}`] ?? say, asked = s.ask ? own[`${s.ask.move} ${s.ask.cue}`] ?? moveOf(s.ask.move).cues[s.ask.cue].say : '', field = useRef<TextInput | null>(null);
  /** The person stands above the first words, and rolls away as the talk grows. Asked for later, they come in below it. */
  const first = !see && past.length <= (short ? 0 : 4), show = () => { if (!first) setSee(true); setRun((n) => n + 1); };
  /** What the coach says now, in one lead sentence and one that helps. */
  const lead: Line = change ? { say: 'What suits you better today?', more: 'Or keep it as it is.' }
    : !work ? half ? { say: `You did ${doneSets(s)} sets. Go on with ${goOn(s).replace(',', ' at').toLowerCase()}?`, more: `${minutesLeft(s)} min left. Everything you logged is still here.` } : { say: `${PLANS[s.plan].name}, ${minutesOf(s.slots)} minutes. Ready?`, more: `${list.replace(/^./, (x) => x.toUpperCase())}.` }
      : s.ask && s.ask.move === s.at ? { say: `Did “${asked.toLowerCase()}” hold for all ${logsOf(s, s.at)[done - 1]?.reps ?? move.reps}?`, more: 'It decides what I say next.' }
        : { say: words, more: `${move.name}, set ${done + 1} of ${sets}. ${cue.more}` };
  const said = (me: string, then: Action | Action[], note?: string) => { setPast((p) => [...p, { say: lead.say }, { me: true, say: me }, ...(note ? [{ say: note }] : [])].slice(-24)); (Array.isArray(then) ? then : [then]).forEach(act); setText_(''); setSee(false); };
  const logIt = (l = s.draft) => said(setText(l), [{ type: 'reps', reps: l.reps }, ...(l.load === null ? [] : [{ type: 'load', load: l.load } as Action]), { type: 'log', now: Date.now() }]);

  const send = () => {
    const t = text.trim(); if (!t) return; const low = t.toLowerCase(), set = work ? readSet(t, s.draft) : null;
    const mineNow = work && low.startsWith('say') ? t.replace(/^say:?\s*/i, '') : '';
    if (mineNow) { setOwn((o) => ({ ...o, [`${s.at} ${s.cue}`]: mineNow.replace(/^./, (x) => x.toUpperCase()) })); said(t, { type: 'cue', cue: s.cue }, 'Saved. That’s how I’ll say it from now on.'); }
    else if (set) logIt(set);
    else if (!work && !half && /short|time|quick/.test(low)) said(t, { type: 'plan', plan: 'short' }); else if (!work && !half && /leg|upper/.test(low)) said(t, { type: 'plan', plan: 'upper' }); else if (/tomorrow|not today|later/.test(low)) said(t, { type: 'later' });
    else if (work && /skip|next exercise|move on/.test(low)) said(t, { type: 'skip' }); else if (work && /stop|break|leave/.test(low)) said(t, { type: 'leave' });
    else if (work && /hurt|pain|sore/.test(low)) said(t, [], 'Then leave this one out today. Write “skip” and we go on with the next exercise.');
    else if (/undo|oops|wrong/.test(low)) said(t, { type: 'undo' }); else if (!work && /yes|ready|start|go|ok/.test(low)) said(t, { type: 'start' });
    else if (/why|how|show|see/.test(low)) { setSee(true); setRun((n) => n + 1); setPast((p) => [...p, { say: lead.say }, { me: true, say: t }, { say: cue.more }]); setText_(''); }
    else said(t, [], work ? 'Write reps and weight, like “5 at 130”, and I log it. “Skip” moves to the next exercise.' : half ? 'Say ready to go on, or “tomorrow” to finish then.' : 'Tell me “shorter”, “upper body” or “tomorrow”, or just say ready.');
  };

  const answers: { say: string; on: () => void; id: string; main?: boolean }[] = change
    ? [{ say: `Shorter, ${minutesOf(PLANS.short.slots)} min`, on: () => said('Shorter', { type: 'plan', plan: 'short' }), id: 'plan-short' }, { say: 'Rest my legs', on: () => said('Rest my legs', { type: 'plan', plan: 'upper' }), id: 'plan-upper' }, { say: 'Tomorrow', on: () => said('Tomorrow', { type: 'later' }), id: 'later' }, { say: 'Keep it', on: () => said('Keep it as it was', [{ type: 'panel', panel: null }, { type: 'plan', plan: 'full' }]), id: 'keep' }]
    : !work ? half ? [{ say: 'Carry on', on: () => said('Carry on', { type: 'start' }), id: 'main', main: true }, { say: 'Start over', on: () => said('Start over', { type: 'restart' }), id: 'restart' }, { say: 'Finish tomorrow', on: () => said('Finish tomorrow', { type: 'later' }), id: 'later' }]
      : [{ say: 'Ready', on: () => said('Ready', { type: 'start' }), id: 'main', main: true }, { say: 'Something else', on: () => said('Something else', { type: 'panel', panel: 'change' }), id: 'change' }]
      : s.ask && s.ask.move === s.at ? [{ say: 'Yes, it held', on: () => said('Yes, it held', { type: 'held', held: true }), id: 'held', main: true }, { say: 'Not every rep', on: () => said('Not every rep', { type: 'held', held: false }, 'Then we stay with it, in other words.'), id: 'slipped' }]
        : [{ say: `Did it, ${setText(s.draft)}`, on: () => logIt(), id: 'main', main: true }, { say: s.other ? 'First wording' : 'Say it another way', on: () => act({ type: 'words' }), id: 'words' }, s.other ? { say: 'In my own words', on: () => { setText_('Say: '); field.current?.focus(); }, id: 'own' } : { say: 'Show me', on: show, id: 'show' }];
  return (
    <View style={[flex(), { paddingTop: top, paddingBottom: bottom }]} testID="talk">
      <View style={[row(12), pad(0, Z.edge), least(48)]}>
        <View style={flex()}><T s={17} w="strong" lines={1} head>{work ? move.name : 'Coach'}</T><T s={16} c="soft" lines={1}>{work ? planText(move, sets) : half ? PLANS[s.plan].name : 'Tuesday'}</T></View>
        {s.rest ? <T s={17} w="num" c={left ? 'ink' : 'liveInk'}>{left ? `Rest ${clock(left)}` : 'Rested'}</T> : null}
        {work ? <Round g="close" label="Stop for now" fill="none" on={() => act({ type: 'leave' })} testID="leave" /> : null}
      </View>
      {work ? <Marks style={{ marginHorizontal: Z.edge }} /> : null}

      <ScrollView ref={roll} style={flex()} showsVerticalScrollIndicator={false} contentContainerStyle={[pad(16, Z.edge + 2), { flexGrow: 1, justifyContent: 'flex-end' }]}>
        {!first ? null : <View style={[{ flexGrow: 1, minHeight: short ? 150 : 210, marginHorizontal: -Z.edge }]}><Person run={run} {...(work ? {} : { at: move.cues[1].at })} /></View>}
        {past.map((l, i) => l.me ? <View key={i} style={[{ alignSelf: 'flex-end' }, rad(20), bg(skin.tint), pad(8, 16), up(8), wide('80%')]}><T s={17} w="num">{l.say}</T></View> : <T key={i} s={17} c="soft" style={[up(18), wide('86%')]}>{l.say}</T>)}
        {s.undo ? <Tap testID="undo" label={`Undo: ${s.undo.say}`} on={() => { act({ type: 'undo' }); setPast((p) => [...p, { say: 'Taken back.' }]); }} style={[row(6), { alignSelf: 'flex-end' }]}><Icon g="undo" size={18} c="steel" /><T s={16} w="strong" c="steel">Undo</T></Tap> : null}
        {see && work ? <View style={[high(short ? 170 : 250), up(8)]}><Person run={run} /></View> : null}
        <Swap id={lead.say} far={16} style={up(past.length ? 18 : 0)}>
          {work && !s.ask ? <T s={17} w="strong" c="liveInk">{cue.when}</T> : null}
          <T s={(past.length || short || big > 1.3 ? 32 : 38) * skin.hero} w="bold">{lead.say}</T><T s={17} c="soft" style={up(8)}>{lead.more}</T>
        </Swap>
      </ScrollView>

      <View style={[pad(0, Z.edge), col(10)]}>
        <View style={row(8, { flexWrap: 'wrap' })}>
          {answers.map((a) => <Tap key={a.id} testID={a.id} label={a.say} on={a.on} style={[least(52), rad(26), bg(a.main ? skin.deep : skin.tint), pad(8, 20), { justifyContent: 'center' }, a.main && answers.length === 3 ? { flexGrow: 1, alignItems: 'center' } : null]}><T s={18} w="strong" c={a.main ? 'onDeep' : 'ink'}>{a.say}</T></Tap>)}
        </View>
        <View style={[row(4), least(56), rad(28), bg(skin.panel), { paddingLeft: SP.edge, paddingRight: SP.tuck }]}>
          <TextInput ref={field} value={text} onChangeText={setText_} onSubmitEditing={send} returnKeyType="send" accessibilityLabel="Write to your coach" placeholder={work ? '5 at 130, or a question' : 'Or tell me about today'} placeholderTextColor={skin.soft} allowFontScaling={false}
            style={[flex(), high(50), { fontSize: Math.round(17 * Math.min(big, 1.4)), fontFamily: skin.font.text, color: skin.ink }, css({ outlineStyle: 'none' })]} testID="say" />
          <Round g="send" label="Send" on={send} off={!text.trim()} fill={text.trim() ? 'deep' : 'tint'} size={46} testID="send" />
        </View>
      </View>
    </View>
  );
}
