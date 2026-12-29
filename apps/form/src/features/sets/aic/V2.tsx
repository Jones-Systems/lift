// 2. Standard: choose who you're writing to. Borrowed from email: a To line above the message. The guide on the phone is always
// the first name in it. AI in writing and AI out loud are two other addresses, each with its own question the first time.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { aiFor, ASK, ASK_WARM, dateOf, guideFor, mayLeave, NO_GUIDE, USE, type Kind } from './model';
import { App, Btn, Composer, From, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useScreen, useSkin, Who } from './kit';
import { k, rad, sp } from './tokens';

type To = 'guide' | 'typed' | 'live';
const NAME: Record<To, string> = { guide: 'Form’s guide', typed: 'AI, in writing', live: 'AI, out loud' };
const ICON: Record<To, IconName> = { guide: 'bookmark', typed: 'arrow-up-right', live: 'mic' };
const GOES: Record<'typed' | 'live', string> = { typed: 'the words you type and today’s workout', live: 'your voice while you talk, and today’s workout' };
type Letter = { to: To; q: string; bounced?: boolean };

export function V2({ start }: { start: string }) {
  const yes = { type: 'answer' as const, kind: 'typed' as Kind, answer: 'yes' as const }, [state, act] = useAic(...(start === 'later' ? [yes, { type: 'days' as const, days: 30 }] : ['offline', 'ready'].includes(start) ? [yes] : start === 'talking' ? [{ ...yes, kind: 'live' as const }] : []));
  const [to, setTo] = useState<To>(['offline', 'ready'].includes(start) ? 'typed' : start === 'talking' ? 'live' : 'guide'), [choosing, setChoosing] = useState(['start', 'choose'].includes(start)), [asking, setAsking] = useState<'typed' | 'live' | null>(start === 'ask' ? 'typed' : null);
  const [text, setText] = useState(start === 'offline' ? '' : start === 'later' ? '' : ASK), [letter, setLetter] = useState<Letter | null>(start === 'offline' ? { to: 'typed', q: ASK, bounced: true } : null), [said, setSaid] = useState<string | null>(null), [talking, setTalking] = useState(start === 'talking'), skin = useSkin();
  const out = to !== 'guide' || asking !== null; useScreen(`${to}${choosing}${asking}${letter?.q}${talking}`);
  const pick = (t: To) => { setChoosing(false); setTalking(false); setSaid(null); if (t === 'guide' || mayLeave(state, t)) { setTo(t); setAsking(null); } else setAsking(t); };
  const answer = (a: 'yes' | 'no') => { if (!asking) return; act({ type: 'answer', kind: asking, answer: a }); setTo(a === 'yes' ? asking : 'guide'); setSaid(a === 'no' ? `${NAME[asking]} stays off.` : null); setAsking(null); };
  const send = (q = text, t = to) => { if (t !== 'guide') act({ type: 'send', pack: { kind: t, title: q, lines: [q, 'Today’s workout'], use: 'one answer' } }); setLetter({ to: t, q }); setText(''); setTo('guide'); setChoosing(false); setAsking(null); setTalking(false); };

  return (
    <App home="coach">
      <Screen testID="v2" tone={out ? skin.quiet : skin.paper} follow={letter?.q} head={<Nav title="Coach" right={letter ? <Btn kind="link" label="New message" onPress={() => { setLetter(null); setText(''); setTo('guide'); }} testID="new" /> : null} />}
        footer={asking ? <Pair no={{ label: 'No, keep to the guide', onPress: () => answer('no'), testID: 'no' }} yes={{ label: asking === 'typed' ? 'Yes, for typed messages' : 'Yes, for talking', onPress: () => answer('yes'), testID: 'yes' }} />
          : letter?.bounced ? undefined
          : talking ? <Btn label="Stop talking" onPress={() => send(ASK, 'live')} testID="stop" />
          : to === 'live' && !choosing ? <Btn label="Start talking" icon="mic" onPress={() => { setLetter(null); setTalking(true); }} testID="talk" />
          : <Composer value={text} onChange={setText} onSend={() => send()} placeholder="Write your message" label={to === 'guide' ? 'Ask the guide' : 'Send to AI'} chips={text || choosing ? [] : [ASK_WARM, 'How do I make today shorter?']} />}>
        <Pressable testID="to" accessibilityRole="button" accessibilityLabel={`To: ${NAME[asking ?? to]}. Change`} accessibilityState={{ expanded: choosing }} onPress={() => { setChoosing(!choosing); setAsking(null); }} style={v.to}>
          <T c="soft">To</T>
          <View style={v.toRow}><Title style={s.shrink}>{NAME[asking ?? to]}</Title><Icon name={choosing ? 'chevron-up' : 'chevron-down'} size={k.icon} color={skin.ink} /></View>
        </Pressable>
        {choosing ? (
          <Show style={v.names}>
            {(['guide', 'typed', 'live'] as const).map((t) => (
              <Pressable key={t} testID={`to-${t}`} accessibilityRole="radio" accessibilityState={{ checked: t === to }} onPress={() => pick(t)} style={({ pressed }) => [v.name, { backgroundColor: t === to ? skin.tint : undefined }, pressed && s.dim]}>
                <Icon name={ICON[t]} size={k.icon} color={skin.accent} />
                <View style={s.fill}><T r="strong">{NAME[t]}</T><T c="soft">{t === 'guide' ? 'Written advice, kept on this phone. Your question stays here.' : <>Goes to <Who kind={t} />.</>}</T>{t !== 'guide' && mayLeave(state, t) ? <T c="soft">You said yes on {dateOf(0)}.</T> : null}</View>
              </Pressable>
            ))}
            {(['typed', 'live'] as const).filter((t) => mayLeave(state, t)).map((t) => <Btn key={t} kind="link" label={`Take back my yes to ${NAME[t]}`} testID={`revoke-${t}`} onPress={() => { act({ type: 'answer', kind: t, answer: 'no' }); setTo('guide'); setSaid(`${NAME[t]} is off.`); setChoosing(false); }} />)}
          </Show>
        ) : asking ? (
          <Show style={v.ask} key={asking}>
            <T r="lead">May {GOES[asking]} go to <Who kind={asking} />?</T>
            <Note icon="target" c="ink">Only {USE[asking]}.</Note>
            <Note icon="undo-2" c="ink">To stop, change the To line. It goes back to the guide after every message.</Note>
            <Note icon="dumbbell" c="ink">Your workouts, logging and history don’t need this.</Note>
          </Show>
        ) : talking ? (
          <Show style={v.ask} key="talking">
            <T r="lead">Your voice is leaving this phone now.</T>
            <T>It goes to <Who kind="live" /> until you tap Stop talking. Nothing is heard before or after.</T>
          </Show>
        ) : letter ? <Reply letter={letter} onGuide={() => setLetter({ to: 'guide', q: letter.q })} onAgain={() => { setLetter(null); send(letter.q, 'typed'); }} />
          : <T c="soft" style={s.m8}>{to === 'guide' ? 'It’s on this phone. Your question stays here.' : to === 'live' ? <>Nothing is heard until you tap Start talking. Then your voice goes to <Who kind={to} />, with today’s workout.</> : <>This one leaves. It goes to <Who kind={to} />, with today’s workout.</>}{state.day > 0 ? ` You last wrote to AI on ${dateOf(5)}.` : ''}</T>}
        {said ? <View style={s.m16}><Undone text={said} onUndo={state.before ? () => { act({ type: 'undo' }); setSaid(null); } : undefined} /></View> : null}
      </Screen>
    </App>
  );
}

function Reply({ letter, onGuide, onAgain }: { letter: Letter; onGuide: () => void; onAgain: () => void }) {
  const ai = letter.to !== 'guide', guide = guideFor(letter.q);
  if (letter.bounced) {
    return (
      <Show style={v.ask}>
        <Mine>{letter.q}</Mine>
        <T r="lead">This came back. There was no connection, so it never left your phone.</T>
        <View style={s.col}><Btn kind="soft" label="Ask the guide instead" onPress={onGuide} testID="guide-instead" /><Btn kind="soft" label="Try AI again" onPress={onAgain} testID="again" /></View>
      </Show>
    );
  }
  return (
    <Show key={`${letter.to}${letter.q}`} style={v.ask}>
      <Mine>{letter.q}</Mine>
      <T>{ai ? aiFor(letter.q) : guide ?? NO_GUIDE}</T>
      <From ai={ai} note={ai ? `Written by AI, from ${letter.to === 'live' ? 'what you said' : 'your message'} and today’s workout` : undefined} />
      {ai ? <><T c="soft">Your next message starts with the guide again.</T><Btn kind="line" label="What does the guide say?" onPress={onGuide} testID="compare" /></> : null}
    </Show>
  );
}

const v = StyleSheet.create({
  to: { minHeight: k.button }, toRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, names: { marginTop: sp.s16, gap: sp.s4, marginHorizontal: -sp.s12 }, name: { flexDirection: 'row', gap: sp.s12, padding: sp.s12, borderRadius: rad.field },
  ask: { marginTop: sp.s16, gap: sp.s16 },
});
