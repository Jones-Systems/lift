// 5. Ask, and answers gather above. You write at the thumb, and what the group has said before appears over your words as you write.
// Already answered: you may find what you need before you have to ask.
import { useState } from 'react';
import { answers, answerTo, person, questions, topics, type Topic } from './data';
import { CareSheet, LeftNote, PrivacySheet, Ready } from './shared';
import { sampleAnswer, toggle, useAsk } from './state';
import { Bar, Box, Button, Changed, Choice, Enter, Field, Letter, Plain, Round, Screen, useFrame, useRoom, useStoreNow, W } from './ui';

/** Which subject somebody is writing about, from everyday words. */
export const topicOf = (text: string): Topic | null => topics.find((t) => t.words.some((w) => text.toLowerCase().includes(w)))?.id ?? null;
export function V5({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), ask = useAsk(s, 'asked'), { tight } = useRoom(), [picked, setPicked] = useState<Topic | null>(state === 'found' ? 'knees' : null), [text, setText] = useState(''), [helping, setHelping] = useState(state === 'help'), [sheet, setSheet] = useState(state === 'privacy' ? 'privacy' : '');
  const topic = topicOf(text) ?? picked, found = answers.find((a) => a.topic === topic && !s.quiet.includes(a.from)) ?? null, typed = text.trim(), wrote = typed.length > 0, helped = !!found && s.thanked.includes(found.id);
  const send = () => { if (!typed) return; ask(typed); setText(''); setPicked(null); };
  const answer = () => { if (!typed) return; s.set({ replied: typed }, { where: 'replied', text: 'Walter can read your answer.' }); setText(''); setHelping(false); };
  const view = helping ? 'help' : wrote || picked ? 'found' : s.asked ? 'asked' : 'start';
  const said = (from: typeof sampleAnswer.from, words: string, id: string) => <Box gap={tight ? 10 : 16}><W k="lead">{words}</W><Box row center gap={12}><Letter who={from} s={44} /><W k="strong" f={1}>{person(from).name}, {person(from).age}</W><Round id="care" name="ellipsis" label={`Report or stop seeing ${person(from).name}`} onPress={() => setSheet(from)} /></Box>
    {s.change?.where === id ? <Changed where={id} /> : <Box row><Plain id="helped" icon="check" text={s.thanked.includes(id) ? `${person(from).name} knows that it helped` : 'This helped me'} onPress={() => { if (!s.thanked.includes(id)) s.set({ thanked: toggle(s.thanked, id) }, { where: id, text: `Only ${person(from).name} sees that it helped.` }); }} /></Box>}</Box>;
  return <><Screen step={`ask-${view}`} tabs head={<Bar title="Ask the group" onBack={helping ? () => { setHelping(false); setText(''); } : undefined} back="Ask the group" right={<Round id="open-privacy" name="eye" label="What others see of you" onPress={() => setSheet('privacy')} />} />}
    foot={s.left ? undefined : helping ? <Box gap={12}><Ready id="reply" lines={questions.replies} value={text} onPick={setText} /><Field id="question" value={text} onChange={setText} hint="Or answer in your own words" /><Button id="send" text="Send to Walter" off={!wrote} onPress={answer} /></Box>
      : <Box gap={12}><Box row wrap gap={8}>{topics.map((t) => <Choice key={t.id} id={`topic-${t.id}`} role="checkbox" text={t.name} on={topic === t.id} onPress={() => { setPicked(topic === t.id ? null : t.id); setText(''); }} />)}</Box><Field id="question" value={text} onChange={setText} hint="Or write your question" />{wrote ? <Button id="send" quiet={!!found} text={found ? 'Ask it all the same' : 'Ask the group'} onPress={send} /> : null}</Box>}>
    <Box f={1} end pb={tight ? 6 : 18}><LeftNote />{s.left ? null : <Enter id={`${view}-${found?.id ?? ''}-${s.answered}`}><Box gap={tight ? 10 : 18}>
      {view === 'help' ? <><W soft>Walter would like to know</W><W k="title">{questions.open.text}</W></>
        : view === 'found' ? found ? <><W soft>{person(found.from).name} has answered this before</W><W k="title">{found.q}</W>{said(found.from, found.a, found.id)}</> : <><W k="title">Nobody has answered this yet.</W><W k="lead">Ask it, and Ruth, Walter and Ines will see it. One good answer is enough.</W></>
        : view === 'asked' ? <><W soft>You asked</W><W k="title">{s.asked}</W>{s.answered ? said(sampleAnswer.from, answerTo(s.asked ?? ''), 'answer') : <><W k="lead">We will tell you when someone answers. There is nothing to wait for on this screen.</W><Changed where="asked" /></>}</>
        : <><W k="display">What would you like to know?</W><W k="lead">Choose a subject or write below. If someone has already answered, you will see it here before you ask.</W>
          <Box p={18} pb={10} mt={tight ? 0 : 14} r={look.radius} bg={look.tone} gap={4}>{s.replied ? <><W k="small" soft>You answered Walter</W><W>{s.replied}</W><Changed where="replied" /></> : <><W k="small" soft>Walter is waiting for an answer</W><W>{questions.open.text}</W><Plain id="help" text="Answer Walter" onPress={() => { setHelping(true); setText(''); }} /></>}</Box><Changed where="care" /></>}
      {view !== 'start' ? <Changed where="care" /> : null}</Box></Enter>}</Box>
  </Screen>{sheet === 'privacy' ? <PrivacySheet onClose={() => setSheet('')} /> : sheet ? <CareSheet about={sheet as typeof sampleAnswer.from} onClose={() => setSheet('')} /> : null}</>;
}
