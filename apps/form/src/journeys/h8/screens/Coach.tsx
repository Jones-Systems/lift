import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useApp, useTheme } from '../app';
import { moves } from '../data/sample';
import { Figure } from '../parts/Figure';
import { Icon } from '../parts/Icon';
import { Settle } from '../parts/motion';
import { shadow } from '../parts/paint';
import { Page, Round, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { coach as s } from './coach.tokens';

const answers: Record<string, string> = {
  tired: 'Then let us make it lighter, not cancel it. Do the first two movements with a little less weight, and stop there if that feels like enough. A short workout still counts.',
  hurts: 'Leave that movement out today. If the pain is sharp, spreading, or still there tomorrow, please talk to a doctor or a physical therapist. Everything you have done so far is kept.',
  swap: 'Of course. A sit to stand from a sturdy chair works the same muscles with nothing to hold. You can swap it from the movement’s own page, or in your plan.',
  heavier: 'When every set ends with two or three good repetitions to spare, go up by the smallest step you have. For most people that is five pounds.',
};
const other = 'Thank you for telling me. This is a sample conversation, so I can only answer the suggested questions here. In the app, your question goes to the coach with your plan and today’s page beside it.';

export function Coach() {
  const { state: { live, settings } } = useApp();
  const { c, type, roles, scale, composed, shape, shadow: lift } = useTheme();
  const [talk, say] = useState<{ q: string; a: string }[]>([]);
  const [text, write] = useState('');
  const move = live && moves[live.workout.moves[live.at.move].move];
  const openers = [
    { q: 'I’m tired today. What should I do?', a: answers.tired },
    { q: move ? move.name + ' hurts a little' : 'One of the movements hurts a little', a: answers.hurts },
    { q: move ? 'What could I do in place of the ' + move.name.toLowerCase().replace('romanian', 'Romanian') + '?' : 'I have no dumbbells with me. What now?', a: answers.swap },
    { q: 'When should I lift something heavier?', a: answers.heavier },
  ].filter(o => !talk.some(t => t.q === o.q));
  const ask = (q: string, a = other) => { if (q.trim()) { say([...talk, { q: q.trim(), a }]); write(''); } };
  return <Page back title="Coach" footer={<View style={[s.write, { backgroundColor: c.raised, borderRadius: shape.chip + 10 }, shadow(lift.float)]}>
    <TextInput value={text} onChangeText={write} onSubmitEditing={() => ask(text)} placeholder="Write a question" placeholderTextColor={c.soft} aria-label="Your question" multiline={false}
      style={[s.input, { fontFamily: type.text, fontSize: roles.body.size * scale, color: c.ink }]} />
    <Round icon="send" label="Send" color={c.onAction} fill={c.action} onPress={() => ask(text)} />
  </View>}>
    <T role="title" accessibilityRole="header">{live ? 'Your workout will wait' : 'What can I help with?'}</T>
    {!talk.length && <T tone="soft">Pick a question below, or write your own.</T>}
    {!!talk.length && <View style={s.talk} aria-live="polite">
      {talk.map((t, i) => <View key={i} style={s.talk}>
        <View style={[s.mine, shape.small, { backgroundColor: composed ? c.sunk : c.deep }]}><T>{t.q}</T></View>
        <Settle style={s.theirs}><T role={composed ? 'lead' : 'body'}>{t.a}</T></Settle>
      </View>)}
    </View>}
    {live && move && <View style={[s.now, shape.panel, { backgroundColor: composed ? c.rest : c.deep }]}>
      <View style={base.grow}><T role="note" tone="onDeepSoft">Where you are</T><T role="subheading" tone="onDeep">{move.name}, set {live.at.set + 1}</T></View>
      {settings.figure.shown && <Figure move={move.id} size={96} still edge={composed ? c.rest : c.deep} />}
    </View>}
    {composed ? <View style={s.lines}>
      {openers.map((o, i) => <Tap key={o.q} onPress={() => ask(o.q, o.a)} label={o.q} style={s.line}>
        <Icon name="leaf" color={i % 2 ? c.chart2 : c.chart3} size={26} /><T role="subheading" style={base.grow}>{o.q}</T>
      </Tap>)}
    </View> : <View style={s.openers}>
      {openers.map(o => <Tap key={o.q} onPress={() => ask(o.q, o.a)} label={o.q} style={[s.opener, shape.small, { backgroundColor: c.raised }, shadow(lift.raised)]}>
        <T style={base.grow}>{o.q}</T><Icon name="next" color={c.accentInk} size={20} />
      </Tap>)}
    </View>}
  </Page>;
}
