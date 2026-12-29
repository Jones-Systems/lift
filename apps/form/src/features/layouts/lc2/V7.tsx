// 7. A sentence you finish. You say who you hope to meet, and what they may see, in one large sentence. Each marked word can be changed.
import { useState } from 'react';
import { Text } from 'react-native';
import { people, type Person, type PersonId, type Trait } from './data';
import { HelloForm } from './meeting';
import { CareSheet } from './shared';
import { Bar, Box, Button, Changed, Choice, Enter, Letter, Pick, Plain, Round, Screen, useFrame, useRoom, useStoreNow, useType, W } from './ui';

type Word = 'count' | 'care' | 'when' | 'where' | 'see';
const WORDS: Record<Word, { ask: string; options: readonly string[] }> = {
  count: { ask: 'How many people?', options: ['one person', 'two people', 'three people'] },
  care: { ask: 'Who are they?', options: ['is careful with knees', 'is careful with a shoulder', 'is coming back after a break', 'is anyone at all'] },
  when: { ask: 'When do they train?', options: ['in the morning', 'at any time'] },
  where: { ask: 'Where do they train?', options: ['at home', 'at a gym', 'anywhere'] },
  see: { ask: 'What may they see?', options: ['which days I trained', 'what I trained', 'only that I am here'] },
};
const CARE: readonly (Trait | null)[] = ['knees', 'shoulder', 'returning', null];
type Said = Record<Word, number>;
/** Who fits the sentence, nearest first. Anyone who misses even one part is left out, so an empty answer is honest. */
export const fits = (said: Said, all: readonly Person[] = people): Person[] => all.filter((p) => { const care = CARE[said.care], home = p.traits.includes('home'); return (!care || p.traits.includes(care)) && (said.when === 1 || p.traits.includes('mornings')) && (said.where === 2 || (said.where === 0 ? home : !home)); });

export function V7({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), { tight, big } = useRoom(), [said, setSaid] = useState<Said>({ count: 1, care: 0, when: 1, where: 0, see: 0 }), [word, setWord] = useState<Word | null>(state === 'word' ? 'care' : null), [found, setFound] = useState(state === 'found' || state === 'sent'), [who, setWho] = useState<PersonId | null>(null), [care, setCare] = useState<PersonId | null>(null);
  const base = useType(tight || big ? 'heading' : 'title'), style = big ? base : { ...base, fontSize: tight ? 26 : 33 }, all = fits(said).filter((p) => !s.quiet.includes(p.id)), list = all.slice(0, said.count + 1);
  const choose = (w: Word, i: number) => { setSaid({ ...said, [w]: i }); if (w === 'see') s.set({ what: i }); };
  const part = (w: Word, stop = '') => <Text testID={`word-${w}`} accessibilityRole="button" accessibilityLabel={`${WORDS[w].ask} Now: ${WORDS[w].options[said[w]]}`} onPress={() => setWord(word === w ? null : w)} style={{ color: look.ink, backgroundColor: word === w ? look.tone : undefined }}><Text style={{ color: look.accent, textDecorationLine: 'underline' }}>{WORDS[w].options[said[w]]}</Text>{stop}</Text>;
  if (found) { const p = people.find((x) => x.id === who); if (p && !s.said[p.id]) return <Screen step="write" head={<Bar back="Everyone who fits" onBack={() => setWho(null)} />}><Box gap={18} pt={8}><W k="title">What would you like to say to {p.name}?</W><HelloForm who={p.id} onSend={(text) => { s.set({ said: { ...s.said, [p.id]: text } }, { where: `hello-${p.id}`, text: `Your hello is with ${p.name}.` }); setWho(null); }} /></Box></Screen>;
    return <><Screen step="found" tabs head={<Bar back="Change the sentence" onBack={() => setFound(false)} />}><Box gap={tight ? 18 : 30} pt={8} pb={12}><W k="title">{list.length ? `${['One person fits', 'Two people fit', 'Three people fit'][list.length - 1]} your sentence.` : 'Nobody fits the whole sentence yet.'}</W><Changed where="care" />
      {list.map((q) => <Enter key={q.id} id={q.id}><Box row gap={16}><Letter who={q.id} s={52} /><Box f={1} gap={6}><Box row center between><W k="heading">{q.name}, {q.age}</W><Round id={`care-${q.id}`} name="ellipsis" label={`Report or stop seeing ${q.name}`} onPress={() => setCare(q.id)} /></Box><W>{q.about}</W>
        {s.said[q.id] ? s.change?.where === `hello-${q.id}` ? <Changed where={`hello-${q.id}`} /> : <W k="strong" c={look.accent}>Your hello is with {q.name}.</W> : <Box row pt={4}><Button id={`hello-${q.id}`} slim quiet text={`Say hello to ${q.name}`} onPress={() => setWho(q.id)} /></Box>}</Box></Box></Enter>)}
      {list.length ? <W soft>{list.length < said.count + 1 ? 'We will tell you when someone else fits.' : 'We stop here, so that nobody has to choose from a crowd.'}</W> : <Box gap={14}><W k="lead">You can loosen one part of it, or let us keep looking.</W><Button id="loosen" text="Look anywhere, at any time" onPress={() => setSaid({ ...said, when: 1, where: 2 })} /></Box>}</Box></Screen>{care ? <CareSheet about={care} onClose={() => setCare(null)} /> : null}</>; }
  return <Screen step={`sentence-${word ?? 'whole'}`} tabs head={<Bar title="Community" />} foot={word ? <Enter id={word}><Box p={18} pt={10} r={24} bg={look.panel} lift gap={tight ? 6 : 2}><Box row center between><W k="strong" f={1}>{WORDS[word].ask}</W><Plain id="word-done" text="Done" onPress={() => setWord(null)} /></Box>{tight ? <Box row wrap gap={8}>{WORDS[word].options.map((o, i) => <Choice key={o} id={`option-${i}`} text={o} on={said[word] === i} onPress={() => choose(word, i)} />)}</Box> : WORDS[word].options.map((o, i) => <Pick key={o} id={`option-${i}`} text={o[0].toUpperCase() + o.slice(1)} on={said[word] === i} onPress={() => choose(word, i)} />)}</Box></Enter> : <Box gap={6}><W k="small" soft mid>Tap any underlined words to change them.</W><Button id="look" text="See who fits" onPress={() => setFound(true)} /></Box>}>
    <Box f={1} pt={tight ? 4 : 20} gap={20}><Text testID="sentence" style={[style, { color: look.ink, lineHeight: style.fontSize * (tight && !big ? 1.7 : 1.5) }]}>I would like to meet {part('count')} who {part('care')} and trains {part('where')} {part('when', '.')} They may see {part('see', '.')}</Text></Box>
  </Screen>;
}
