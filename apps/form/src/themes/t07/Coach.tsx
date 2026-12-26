// Coach: a warm, plain talk. The coach's mark and the paused workout stay on top, the text box stays at the bottom, and the
// words follow the newest message between them. After advice to stop, nothing here invites the person back but one quiet line.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { InViewScroll } from '../core/inview';
import { EXERCISES } from '../core/library';
import { currentItem, OPENERS, toldToStop, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Pill, Swing, Txt, useCalm, useShell, useShellLook } from './kit';
import { Box } from './CoachBox';
import { Bubble, CoachMark, Openers } from './CoachTalk';
import { c, hue, hueOf, sp } from './tokens';

export function Coach({ app }: { app: FormApp }) {
  const { chat, coachReason, session } = app.state;
  const { top } = useShell();
  const calm = useCalm();
  const { large } = useThemeText();
  const roomy = useWindowDimensions().height >= 740 && !large;
  useShellLook({ status: c.ink, blob: hue.sun });
  const scroll = useRef<ScrollView | null>(null);
  // Messages already here when the screen opened do not roll in again.
  const arrived = useRef(chat[chat.length - 1].id);
  const newest = chat[chat.length - 1];
  const place = useRef(0);
  const asked = chat.length > 1 && chat[chat.length - 2].from === 'you';
  const lastMine = asked ? chat[chat.length - 2].id : newest.id;

  // Shows the last question at the top at most, so a long answer is read from its first word.
  const follow = () => scroll.current?.scrollTo({ y: Math.max(0, place.current - sp[8]), animated: !calm });
  useEffect(() => {
    if (newest.id === arrived.current) return undefined;
    const frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
    // Only something new moves the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest.id]);

  const say = (text: string) => app.act({ type: 'say', text, now: Date.now() });
  const stop = toldToStop(app.state);
  const openers = stop ? [] : OPENERS[coachReason].filter((text) => !chat.some((message) => message.from === 'you' && message.text === text));
  const live = session && session.phase !== 'finished' ? session : null;
  const back = () => app.act(live?.phase === 'paused' ? { type: 'resume', now: Date.now() } : { type: 'tab', to: 'workout' });
  const waiting = live ? <Waiting session={live} stop={stop} unwell={coachReason === 'unwell'} onBack={back} /> : null;
  const demo = 'A demo with sample answers';
  // Beside the text box when there is height for it, else at the end of the talk.
  const below = asked && roomy;
  return (
    <View style={s.fill}>
      <View style={[s.head, { paddingTop: top + sp[4] }]}>
        <CoachMark beat={newest.id} size={roomy && !asked && !live ? sp[96] : roomy ? sp[60] : sp[48]} />
        <View style={s.fill}>
          <Txt role={roomy ? 'title' : 'heading'} header>Coach</Txt>
          {large ? null : <Txt role="body">{demo}</Txt>}
        </View>
      </View>
      {large ? null : waiting}
      <InViewScroll innerRef={scroll} style={s.fill} contentContainerStyle={s.talk}>
        {large ? <Txt role="body" color={c.soft}>{`${demo}.`}</Txt> : null}
        {large ? waiting : null}
        {chat.map((message) => (
          <Bubble key={message.id} message={message} rolls={message.id > arrived.current} onOffer={() => app.act({ type: 'take-offer', id: message.id, now: Date.now() })}
            onLayout={message.id === lastMine ? (event) => { place.current = event.nativeEvent.layout.y; if (message.id > arrived.current) follow(); } : undefined} />
        ))}
        {stop && live ? <Pill small tone="clear" label="I feel fine now" hint="Goes back to your workout" onPress={back} /> : null}
        {below || !openers.length ? null : <View style={s.openers}><Openers openers={openers} onSay={say} /></View>}
      </InViewScroll>
      {below && openers.length ? (
        <View><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.row}><Openers openers={openers} onSay={say} /></ScrollView></View>
      ) : null}
      <Box onSay={say} lift={app.state.notice ? (large ? sp[140] : sp[72]) : 0} />
    </View>
  );
}

/** The workout that is waiting while they talk, in the colour of the movement it stopped at. Quiet when the person is unwell. */
function Waiting({ session, stop, unwell, onBack }: { session: Session; stop: boolean; unwell: boolean; onBack: () => void }) {
  const { large } = useThemeText();
  const item = currentItem(session);
  const tone = stop || unwell ? { base: c.mist, on: c.ink } : hueOf(item.exerciseId);
  const paused = session.phase === 'paused';
  const where = `Set ${session.at.set + 1} of ${item.sets.length}, ${EXERCISES[item.exerciseId].name.toLowerCase()}`;
  return (
    <Swing from="right" distance={sp[10]} style={large ? null : s.waitingOut}>
      <View style={[s.waiting, { backgroundColor: tone.base }, large && s.waitingLarge]}>
        {stop ? <Txt role="strong" style={s.saved}>{paused ? 'Workout paused, your place is saved' : 'Your place in the workout is saved'}</Txt> : (
          <>
            <View style={large ? null : s.fill}>
              <Txt role="strong" color={tone.on}>{paused ? 'Workout paused' : 'Workout going'}</Txt>
              <Txt role="small" color={tone.on}>{where}</Txt>
            </View>
            <Pill small tone={unwell ? 'clear' : 'white'} icon="play" label={paused ? 'Resume' : 'Go back'} onPress={onBack} style={large ? null : s.middle} />
          </>
        )}
      </View>
    </Swing>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: {
    flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingHorizontal: sp[20], paddingBottom: sp[14], backgroundColor: hue.sun.base,
    borderBottomLeftRadius: sp[40], borderBottomRightRadius: sp[40],
  },
  waitingOut: { paddingHorizontal: sp[12], paddingTop: sp[8] },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingLeft: sp[22], paddingRight: sp[6], paddingVertical: sp[6], borderRadius: sp[32] },
  waitingLarge: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: sp[14], paddingRight: sp[22] },
  middle: { alignSelf: 'center' },
  saved: { flexShrink: 1, paddingVertical: sp[10] },
  talk: { paddingHorizontal: sp[16], paddingTop: sp[18], paddingBottom: sp[8], gap: sp[14] },
  openers: { alignItems: 'flex-end', gap: sp[8] },
  row: { paddingHorizontal: sp[16], paddingVertical: sp[4], gap: sp[8] },
});
