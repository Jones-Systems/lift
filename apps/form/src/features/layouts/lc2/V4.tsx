// 4. One conversation. There is one thread and nothing else: questions, answers and plans arrive in it, and you act on them in place.
import { useEffect, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { dayOf, group, person, questions, type PersonId } from './data';
import { useJoin } from './company';
import { CareSheet, LeftNote, PrivacySheet, Ready } from './shared';
import { sampleAnswer, toggle, useAsk } from './state';
import { Box, Button, Changed, Enter, Field, Letter, Plain, Round, Tabs, Tap, useFrame, useRoom, useScreen, useStoreNow, W } from './ui';
import type { ReactNode } from 'react';
import { size } from './tokens';

function Said({ who, when, children, onCare }: { who: PersonId; when: string; children: ReactNode; onCare?: () => void }) {
  return <Box row gap={12}><Letter who={who} s={40} /><Box f={1} gap={3}><Tap id={`about-${who}`} label={`${person(who).name}, ${when}. Report or stop seeing ${person(who).name}`} onPress={() => onCare?.()} row center gap={8} min={40}><W k="smallStrong">{person(who).name}</W><W k="small" soft>{when}</W></Tap>{children}</Box></Box>;
}
function Mine({ children }: { children: ReactNode }) { const { look } = useFrame(); return <Box ml={52} px={18} py={13} r={22} bg={look.tone} style={{ alignSelf: 'flex-end', borderBottomRightRadius: 6 }}><W>{children}</W></Box>; }

export function V4({ state }: { state: string }) {
  const { look, calm } = useFrame(), s = useStoreNow(), ask = useAsk(s, 'asked'), join = useJoin(), { short } = useRoom(), [mode, setMode] = useState<'' | 'ask' | 'reply'>(state === 'ask' ? 'ask' : ''), [text, setText] = useState(''), [sheet, setSheet] = useState<PersonId | 'privacy' | 'group' | ''>(state === 'privacy' ? 'privacy' : state === 'report' ? 'walter' : ''), thread = useRef<ScrollView>(null);
  useScreen(`thread-${mode}`);
  const sat = dayOf('sat'), coming = s.together.includes('sat'), down = () => thread.current?.scrollToEnd({ animated: !calm });
  useEffect(() => { const x = setTimeout(down, 60); return () => clearTimeout(x); }, [s.asked, s.answered, s.replied, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = () => { const t = text.trim(); if (!t) return; if (mode === 'reply') s.set({ replied: t }, { where: 'replied', text: 'Walter can read your answer.' }); else ask(t); setText(''); setMode(''); };
  return <Box f={1} pt={short ? size.topShort : size.topTall}>
    <Box row center between px={24} gap={8}><Box f={1}><W k="heading">{group.name}</W><W k="small" soft>Ruth, Walter, Ines and you</W></Box><Round id="open-privacy" name="eye" label="What others see of you" onPress={() => setSheet('privacy')} /><Round id="group-care" name="ellipsis" label="Report something or leave the group" onPress={() => setSheet('group')} /></Box>
    <ScrollView ref={thread} testID="thread" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: 24, gap: 22 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {s.left ? <LeftNote /> : <>
        {s.quiet.includes('ruth') ? null : <Said who="ruth" when="Monday" onCare={() => setSheet('ruth')}><W>Shall we walk on {sat.name}? {sat.line}</W>
          <Box pt={6}>{coming ? <W k="strong" c={look.accent}>You are coming, at {sat.at}.</W> : <Box row><Button id="join-walk" slim quiet text="I will come along" onPress={() => join(sat)} /></Box>}<Changed where="day-sat" /></Box></Said>}
        {s.quiet.includes('walter') ? null : <Said who="walter" when="This morning" onCare={() => setSheet('walter')}><W k="lead">{questions.open.text}</W></Said>}
        {s.replied ? <Enter id="replied"><Box gap={4}><Mine>{s.replied}</Mine><Box end row><Changed where="replied" /></Box></Box></Enter> : null}
        {s.asked ? <Enter id="asked"><Box gap={4}><Mine>{s.asked}</Mine>{s.answered ? null : <Box end row><Changed where="asked" /></Box>}</Box></Enter> : null}
        {s.asked && s.answered ? <Enter id="answer"><Said who={sampleAnswer.from} when="Just now" onCare={() => setSheet(sampleAnswer.from)}><W>{sampleAnswer.text}</W><Box row center>{s.thanked.includes('answer') ? <Changed where="thanked" /> : <Plain id="thank" text={`Thank ${person(sampleAnswer.from).name} privately`} onPress={() => s.set({ thanked: toggle(s.thanked, 'answer') }, { where: 'thanked', text: 'Only Ines sees your thanks.' })} />}</Box></Said></Enter> : null}
        <Changed where="care" /></>}
    </ScrollView>
    {s.left ? null : <Box px={24} pt={14} pb={14} gap={12} bg={look.panel} style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28, boxShadow: look.shadow }}>
      {mode ? <Enter id={mode}><Box gap={10}><Box row center between><W k="strong" f={1}>{mode === 'ask' ? 'What would you like to ask?' : 'How would you answer Walter?'}</W><Plain id="close-mode" text="Close" onPress={() => { setMode(''); setText(''); }} /></Box><Ready id="ready" lines={mode === 'ask' ? questions.yours : questions.replies} value={text} onPick={setText} /></Box></Enter>
        : <Box row wrap gap={10}><Button id="ask" slim quiet text="Ask the group" onPress={() => setMode('ask')} />{s.replied || s.quiet.includes('walter') ? null : <Button id="reply" slim quiet text="Answer Walter" onPress={() => setMode('reply')} />}</Box>}
      <Box row center gap={10}><Field id="message" f={1} value={text} onChange={setText} hint={mode === 'reply' ? 'Your answer' : 'Write to the group'} onSend={send} /><Round id="send" name="send" solid={!!text.trim()} label="Send" onPress={send} /></Box></Box>}
    <Tabs />
    {sheet === 'privacy' ? <PrivacySheet onClose={() => setSheet('')} /> : sheet ? <CareSheet about={sheet === 'group' ? undefined : sheet} onClose={() => setSheet('')} /> : null}
  </Box>;
}
