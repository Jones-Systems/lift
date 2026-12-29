// 4. Two of you, side by side. One person, one week: time runs down the middle, with your friend on the left and you on the right.
// A standing pair: the same two people for four weeks, so that nobody has to start over every time.
import { useState, type ReactNode } from 'react';
import { DayMark, useJoin } from './company';
import { dayOf, pairDays, pairWords, person } from './data';
import { CareSheet } from './shared';
import { useAsk } from './state';
import { Box, Button, Changed, Enter, Field, Letter, Plain, Round, Screen, Tap, useFrame, useRoom, useStoreNow, W } from './ui';

export function V4({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), join = useJoin(), say = useAsk(s, 'said', 'Ruth can read it.'), { big, tight, short } = useRoom(), [text, setText] = useState(''), [care, setCare] = useState(state === 'report'), ruth = person('ruth'), wed = dayOf('wed'), sat = dayOf('sat'), at = s.together.includes('wed'), walk = s.together.includes('sat');
  const send = () => { if (text.trim()) { say(text.trim()); setText(''); } }, gone = s.quiet.includes('ruth') || s.left;
  const half = (left: ReactNode, right: ReactNode) => <Box row={!big} gap={big ? 10 : 34}><Box f={big ? undefined : 1}>{left}</Box><Box f={big ? undefined : 1}>{right}</Box></Box>;
  if (gone) return <Screen step="alone" tabs><Box f={1} middle gap={16}><W k="display">You are no longer a pair.</W><W k="lead">Nobody was told why. When you would like company again, we can introduce someone else.</W><Changed where="care" /><Changed where="left" /></Box></Screen>;
  return <><Screen step="pair" tabs toEnd={!!s.asked && short} head={<Box row center gap={10} pb={tight ? 4 : 12}><Box f={1}><W k="title">You and Ruth</W><W k="small" soft>A standing pair, until 30 October</W></Box><Round id="pair-care" name="ellipsis" label="Report something or end the pair" onPress={() => setCare(true)} /></Box>}
    foot={<Box row center gap={10}><Field id="message" f={1} value={text} onChange={setText} hint="Write to Ruth" onSend={send} /><Round id="send" name="send" solid={!!text.trim()} label="Send" onPress={send} /></Box>}>
    <Box f={1} pt={6}>{big ? null : <Box at={{ t: 0, b: 0, l: 0, r: 0 }} center><Box w={1} f={1} bg={look.line} /></Box>}
      {big ? null : half(<Box row center gap={10} mb={6}><Letter who="ruth" s={36} /><W k="strong">{ruth.name}</W></Box>, <Box row center gap={10} mb={6}><Letter who="you" on s={36} /><W k="strong">You</W></Box>)}
      <Box f={1} between gap={tight ? 8 : 14}>{pairDays.map((d) => <Box key={d.id} gap={6}><DayMark name={d.name} now={d.id === 'wed'} />{half(<W>{big ? `Ruth: ${d.hers.toLowerCase()}` : d.hers}</W>, <W>{big ? `You: ${d.yours.toLowerCase()}` : d.yours}</W>)}
        {d.id === 'wed' ? <Box gap={10} pt={6}>{at ? s.change?.where === 'day-wed' ? <Box bg={look.page}><Changed where="day-wed" mid /></Box> : <Box bg={look.page} center><Plain id="step-back" text="You begin together. Step back" onPress={() => join(wed)} /></Box> : <Button id="join" text="Begin together at nine" onPress={() => join(wed)} />}
          {half(<Box p={14} r={20} bg={look.pale}><W>{pairWords.from}</W></Box>, s.asked ? <Enter id={s.asked}><Box p={14} r={20} bg={look.tone} mt={big ? 0 : 24}><W>{s.asked}</W></Box></Enter> : <Box gap={8}>{pairWords.replies.map((t, i) => <Tap key={t} id={`reply-${i}`} label={`Answer: ${t}`} onPress={() => say(t)} px={14} py={8} r={20} bg={look.panel} edge={look.accent}><W c={look.accent}>{t}</W></Tap>)}</Box>)}
          {s.asked && !s.answered ? <Box bg={look.page}><Changed where="said" mid /></Box> : null}{s.answered ? half(<Enter id="later"><Box p={14} r={20} bg={look.pale}><W>{pairWords.later}</W></Box></Enter>, null) : null}</Box> : null}</Box>)}
        <Box gap={6}><DayMark name="Saturday" /><Box bg={look.page} center py={2}><W mid>{walk ? 'You are both walking, at ten.' : 'A walk by the river, at ten. Ruth is going.'}</W>{walk && s.change?.where === 'day-sat' ? <Changed where="day-sat" mid /> : <Plain id="walk" text={walk ? 'I cannot come after all' : 'I will come along'} onPress={() => join(sat)} />}</Box></Box></Box></Box>
  </Screen>{care ? <CareSheet about="ruth" onClose={() => setCare(false)} /> : null}</>;
}
