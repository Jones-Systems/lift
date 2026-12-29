import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { answer, openers, type Reply } from '../data/coach';
import { movementById } from '../data/movements';
import { swapMove, swapped } from '../data/swap';
import { useHost, useNav } from '../nav';
import { Button, Round, TextLink } from '../paper/controls';
import { Icon } from '../paper/Icon';
import { Tap } from '../paper/motion';
import { Person } from '../paper/Person';
import { useCalm, useSkin, useTextScale, Words } from '../theme';
import { type } from '../theme.tokens';
import { h } from './home.tokens';
import { Sheet } from './Sheet';
import { useStop } from './sessionStop';

/** The coach belongs to the host app. This stand-in has its suggestions and text box, and points into the library. */
export function CoachSheet({ about }: { about?: string }) {
  const nav = useNav();
  const host = useHost();
  const { stop, sets } = useStop();
  const skin = useSkin();
  const calm = useCalm();
  const scale = useTextScale();
  // Opened from a pause with one of the suggestions, the answer is already there.
  const known = openers.find(([words]) => words === about);
  const [text, setText] = useState(known ? '' : about ?? '');
  const [asked, ask] = useState<{ words: string; reply: Reply } | null>(known ? { words: known[0], reply: known[1] } : null);
  // Asked in the middle of a workout, the answer acts on that workout.
  const plan = nav.route.screen === 'session' ? host.workouts.find(w => w.id === (nav.route.id ?? 'w1')) : undefined;
  const move = plan?.moves[Math.min(host.live?.workoutId === plan.id ? host.live.at : 0, plan.moves.length - 1)];
  const trade = (id: string) => { if (plan && move) { const undo = swapMove(host, plan.id, move.key, id); nav.close(); nav.say(swapped(id, host.prefs.unit), undo); } };
  const easier = move && movementById[move.id].easier;
  const act = plan && move ? asked?.reply.act : undefined;
  const ending = act === 'stop' || act === 'urgent';
  const rest = () => { if (host.live) host.setLive({ ...host.live, rest: 5 * 60000 }); nav.close(); };
  const skip = plan && host.live && host.live.at < plan.moves.length - 1 ? () => { host.setLive({ ...host.live!, at: host.live!.at + 1 }); nav.close(); } : undefined;
  const here = act === 'stop' ? <>
      <TextLink label="Rest for 5 minutes" icon="history" onPress={rest} />
      <TextLink label="Keep going" icon="play" onPress={nav.close} />
    </> : act === 'change' ? <>
      {easier && <TextLink label={`Easier: ${movementById[easier.id].name}`} icon="turn" onPress={() => trade(easier.id)} />}
      <TextLink label="Change the weight or the reps" icon="workout" onPress={nav.close} />
      <TextLink label="Choose something else" icon="search" onPress={() => nav.go({ screen: 'library', swap: { workoutId: plan!.id, key: move!.key } })} />
      {skip && <TextLink label="Go to the next movement" icon="next" onPress={skip} />}
    </> : act === 'show' ? <TextLink label={`See ${movementById[move!.id].name.toLowerCase()} step by step`} icon="library" onPress={() => nav.go({ screen: 'movement', id: move!.id })} /> : null;
  const said = !asked ? '' : act === 'change' ? `We can change ${movementById[move!.id].name.toLowerCase()} right now.`
    : act === 'stop' ? `${asked.reply.during ?? asked.reply.text}${sets ? ' Your sets are kept.' : ''}` : asked.reply.text;
  const send = (words: string, reply = answer(words)) => { if (words.trim()) { ask({ words, reply }); setText(''); } };
  const field = <View style={[h.field, { backgroundColor: skin.quiet }]}>
    <TextInput value={text} onChangeText={setText} onSubmitEditing={() => send(text)} accessibilityLabel="Your message" placeholder="Type your question" placeholderTextColor={skin.soft} returnKeyType="send"
      style={[h.input, { color: skin.ink, fontFamily: skin.book, fontSize: type.body.size * scale }]} />
    <Round label="Send" icon="up" color={skin.action} ink={skin.onAction} onPress={() => send(text)} />
  </View>;
  // When someone may need to stop, that button is always in reach, and the text box moves up into the page.
  return <Sheet title="Ask the coach" foot={ending ? <Button label={sets ? 'Finish here and save my sets' : 'Leave it for today'} icon="check" onPress={stop} /> : field}>
    {asked ? <>
      <View style={[h.bubble, h.mine, { backgroundColor: skin.sunPale }]}><Words>{asked.words}</Words></View>
      <View style={[h.bubble, { backgroundColor: skin.quiet }]}><Words live>{said}</Words></View>
      {here && <View>{here}</View>}
      {!act && !!asked.reply.ways?.length && <View>{asked.reply.ways.map(way => <TextLink key={way.label} label={way.label} icon={way.icon} onPress={() => nav.go(way.route)} />)}</View>}
      {!act && asked.reply.found?.map(hit => <Tap key={hit.key} label={hit.title} onPress={() => nav.go(hit.route)}>
        <View style={h.hit}>
          {hit.item ? <Person item={hit.item} playing={!calm} style={h.hitArt} /> : <View style={h.hitArt}><Icon name={hit.icon} color={skin.action} size={28} /></View>}
          <Words as="label" style={h.shrink}>{hit.title}</Words>
        </View>
      </Tap>)}
      <TextLink label="Ask something else" icon="back" onPress={() => ask(null)} />
      {ending && field}
    </> : <>
      <Words soft>Ask in your own words, or start with one of these.</Words>
      {openers.map(([words, reply]) => <Tap key={words} label={words} onPress={() => send(words, reply)}>
        <View style={[h.opener, { backgroundColor: skin.quiet }]}><Words as="label">{words}</Words></View>
      </Tap>)}
    </>}
  </Sheet>;
}
