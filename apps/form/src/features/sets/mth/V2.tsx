// 2. Standard. Show one set. You film it after training, mark the moment you are unsure about, and a trainer puts notes on
// those same moments. Everything happens on one player: marking, reading and keeping.
// Learned from film editing, where people comment on a moment of the clip and not in a long message.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ADVICE, example, MOVE, planNow, trainerOf, useAsk, wayOf, WAYS, type Ask, type Need } from './data';
import { Btn, By, Checks, Chip, Credit, Disc, Enter, Fold, Grow, H, Hurts, Icon, Later, Line, Lnk, Screen, Sheet, Switch, T, Tag, Top, Undo, useNav, usePhone, useStage, V } from './kit';
import { Person } from './Person';
import { useSkin } from './skin';
import { camera, px, sp } from './tokens';

export const states = ['move', 'film', 'mark', 'who', 'sent', 'unclear', 'notes', 'kept', 'hurts'] as const;
type At = (typeof states)[number];
type Mark = { at: number; need: Need };
/** Seven moments, so each is wide enough for a finger. */
const TICKS = [0, 0.16, 0.28, 0.4, 0.56, 0.72, 0.88];
const WORDS: readonly { need: Need; label: string }[] = [{ need: 'back', label: 'My back?' }, { need: 'depth', label: 'Low enough?' }, { need: 'feel', label: 'I don’t feel it here' }];
const begin = (at?: string): Partial<Ask> => ({ way: 'video', shares: ['camera', 'note'], ...(at && !['move', 'film', 'mark', 'hurts'].includes(at) ? { need: 'back' as const, who: 'b' as const } : {}), ...(at === 'notes' ? { agreed: 12, status: 'answered' as const } : at === 'kept' ? { agreed: 12, status: 'answered' as const, kept: ['cue', 'pace'] as const } : at === 'sent' || at === 'unclear' ? { agreed: 12, status: 'booked' as const } : {}) });

export function V2({ start }: { start?: string }) {
  const nav = useNav<At>('move', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { calm, tall } = usePhone(), high = useStage(tall ? 0.46 : 0.36);
  const later = !!start && !['move', 'film', 'mark', 'hurts'].includes(start);
  const [at, setAt] = useState(later ? 0.4 : 0), [marks, setMarks] = useState<readonly Mark[]>(later ? [{ at: 0.4, need: 'back' }] : []), [face, setFace] = useState(true), [sound, setSound] = useState(true), [count, setCount] = useState(0), [ways, setWays] = useState(false), [note, setNote] = useState(0);
  const filming = nav.at === 'film' && count > 0 && count < 5;
  useEffect(() => { if (!filming) return undefined; const id = setTimeout(() => setCount((n) => Math.min(5, n + 1)), px.repMs); return () => clearTimeout(id); }, [filming, count]);
  const who = trainerOf(a.who), plan = planNow(a), here = marks.find((m) => m.at === at);
  const mark = (need: Need) => { setMarks([...marks.filter((m) => m.at !== at), { at, need }].sort((x, y) => x.at - y.at)); act({ type: 'set', patch: { need: marks[0]?.need ?? need } }); };
  const advice = ADVICE[a.need ?? 'back'];
  const notes = [
    { at: 0.16, piece: null, text: 'Good start. Your knees soften and your hips go first. Keep that.' },
    { at: 0.4, piece: 'cue' as const, text: advice.say },
    { at: 0.72, piece: 'pace' as const, text: 'You came up faster than you went down. Try three seconds on the way down, then stand up at your own speed.' },
  ];

  /** The clip with its moments under it. The person stands in for the film in this preview. */
  const player = (pins: readonly { at: number; label: string }[], onPin: (i: number) => void, moment: number) => (
    <View>
      <View style={[s.clip, { height: high, backgroundColor: skin.quiet }]}>
        <Person room={skin.quiet} label="Your filmed set, seen from the side" yaw={camera.side} at={moment} style={s.fill} />
        <View style={s.clipTag}><Tag fill={skin.raised}>Sample clip</Tag></View>
      </View>
      <View style={[s.track, { paddingHorizontal: skin.gutter }]} accessibilityRole="adjustable" accessibilityLabel="Moments of the set">
        <View style={[s.rail, { backgroundColor: skin.deep, left: skin.gutter, right: skin.gutter }]} />
        {TICKS.map((x) => {
          const pin = pins.findIndex((p) => p.at === x), on = moment === x;
          return (
            <Pressable key={x} testID={`tick-${Math.round(x * 100)}`} accessibilityRole="button" accessibilityLabel={pin >= 0 ? `Note ${pin + 1}` : `Moment ${Math.round(x * 100)} percent`} onPress={() => { if (pin >= 0) onPin(pin); else setAt(x); }} style={s.tick}>
              {pin >= 0 ? <View style={[s.pin, { backgroundColor: on ? skin.ink : skin.raised, borderColor: skin.ink }]}><T k="tag" c={on ? 'on' : 'ink'}>{pins[pin].label}</T></View>
                : <View style={[on ? s.now : s.dot, { backgroundColor: on ? skin.go : skin.soft }]} />}
            </Pressable>
          );
        })}
      </View>
      <H between style={{ paddingHorizontal: skin.gutter }}><T k="tag" c="soft">Standing</T><T k="tag" c="soft">Lowest</T><T k="tag" c="soft">Standing</T></H>
    </View>
  );

  switch (nav.at) {
    case 'move': case 'kept': {
      const kept = nav.at === 'kept';
      return (
        <Screen name={nav.at} pad={false} crown={skin.quiet} tabs="workout" foot={kept ? undefined : <Btn label="Show a trainer one set" icon="circle-play" onPress={() => nav.go('film')} id="show" />}>
          <Person room={skin.quiet} label="A 3D person doing a Romanian deadlift" playing={!calm} at={0.5} style={[s.hero, { height: high }]} />
          <V g={3} style={[s.under, { paddingHorizontal: skin.gutter }]}>
            <V><T k="title" head>{MOVE.name}</T><T k="small" c="soft">{MOVE.plain}</T></V>
            {kept ? (
              <V g={2}>
                <By who={who.id} note="A person. Notes on your set from Tuesday" />
                {a.kept.includes('cue') ? <T k="lead" testID="cue">{plan.cue}</T> : null}{plan.pace ? <T k="strong">{plan.pace}</T> : null}
                <Undo api={api} onUndo={() => { if (a.kept.length <= 1) nav.land('notes'); }} />
                <T k="small" c="soft">These show on your set screen. The app’s own cues are still below.</T>
                <H wrap g={4}><Lnk label="Watch the notes again" onPress={() => nav.go('notes')} /><Lnk label="Film another set" onPress={() => nav.go('film')} /></H>
              </V>
            ) : a.status === 'cancelled' && a.undo ? <Undo api={api} onUndo={() => nav.land('sent')} /> : <T k="small" c="soft">New to you. You logged your first sets today.</T>}
            <By who="app" note="The app. General cues for everyone" size={px.discSmall} />
            <V g={1}><T>{MOVE.appCue}</T><T>Keep the bar close to your legs.</T><T>Stand up by pushing the floor away.</T></V>
          </V>
          <View style={{ paddingHorizontal: skin.gutter }}><Credit /></View>
        </Screen>
      );
    }
    case 'film': return (
      <Screen name="film" pad={false} top={<Top onBack={nav.back} title="Film one set" />} foot={count === 0 ? <Btn label="Start filming" onPress={() => setCount(1)} id="record" /> : <Btn label={count < 5 ? `Filming, rep ${count} of 5` : 'Use this clip'} disabled={count < 5} onPress={() => { setAt(0.4); nav.go('mark'); }} id="record" />}>
        <View style={[s.clip, { height: high, backgroundColor: skin.quiet }]}>
          <Person room={skin.quiet} label="Where to stand: side on, feet to head in view" yaw={camera.side} zoom={0.9} playing={count > 0 && !calm} at={0} style={s.fill} />
          {([['tl', s.tl], ['tr', s.tr], ['bl', s.bl], ['br', s.br]] as const).map(([id, corner]) => <View key={id} style={[s.corner, corner, { borderColor: skin.ink }]} />)}
        </View>
        <V g={2} style={[s.under, { paddingHorizontal: skin.gutter }]}>
          <T k="title" head>{count ? 'Five easy reps' : 'Stand side on'}</T>
          {count ? <T>No need to hold a perfect one. Film it the way it feels.</T> : <V g={1}><T>Phone at hip height, about four steps away.</T><T>Feet and head both inside the corners.</T><T>Your usual weight, or lighter.</T></V>}
          {count ? <Lnk label="Start over" onPress={() => setCount(0)} id="restart" /> : <Lnk label="Something hurts" onPress={() => nav.go('hurts')} />}
        </V>
      </Screen>
    );
    case 'hurts': return <Screen name="hurts" top={<Top onBack={nav.back} />}><Hurts onBack={() => (nav.back ?? (() => nav.land('move')))()} /></Screen>;
    case 'mark': return (
      <Screen name="mark" pad={false} top={<Top onBack={nav.back} title="Your clip" />} foot={<Btn label={marks.length ? 'Choose who looks at it' : 'Mark one moment first'} disabled={!marks.length} onPress={() => { if (!a.who) act({ type: 'set', patch: { who: 'b' } }); nav.go('who'); }} id="to-who" />}>
        {player(marks.map((m, i) => ({ at: m.at, label: String(i + 1) })), (i) => setAt(marks[i].at), at)}
        <V g={3} style={[s.under, { paddingHorizontal: skin.gutter }]}>
          <V><T k="head" head>Where are you unsure?</T><T k="small" c="soft">Slide along your set and mark the moment.</T></V>
          <H g={2} wrap>{WORDS.map((w) => <Chip key={w.need} label={w.label} on={here?.need === w.need} onPress={() => mark(w.need)} id={`mark-${w.need}`} />)}</H>
          {here ? <Lnk label="Remove this mark" onPress={() => setMarks(marks.filter((m) => m !== here))} id="unmark" /> : null}
          <V><Switch label="Blur my face" on={face} onPress={() => setFace(!face)} /><Switch label="Leave out the sound" on={sound} onPress={() => setSound(!sound)} /></V>
        </V>
      </Screen>
    );
    case 'who': return (
      <Screen name="who" pad={false} top={<Top onBack={nav.back} title="Who looks at it" />} foot={<><H between><T k="strong">{wayOf(a.way).name}</T><T k="small" c="soft">{wayOf(a.way).when}</T></H><Btn label={`Send for ${example(wayOf(a.way).price)}`} onPress={() => { act({ type: 'agree' }); act({ type: 'book' }); nav.land('sent'); }} id="send" /></>}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: skin.gutter, gap: sp(5) }} style={s.people}>
          {(['b', 'a', 'c'] as const).map((id) => {
            const x = trainerOf(id), on = a.who === x.id;
            return (
              <Pressable key={x.id} testID={`who-${x.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => act({ type: 'set', patch: { who: id } })} style={[s.who, { backgroundColor: on ? skin.person : skin.paper, borderRadius: skin.radius, minHeight: tall ? px.clip * 0.8 : px.stageLeast }]}>
                <H between><Disc who={x.id} size={px.discBig} />{on ? <Icon name="circle-check" size={px.icon} color={skin.go} /> : null}</H>
                <T k="head">{x.name}</T><T>{x.works}</T><T k="small" c="soft">{x.style}</T><Grow /><View style={s.left}><Tag fill={on ? skin.raised : undefined}>Sample trainer</Tag></View>
              </Pressable>
            );
          })}
        </ScrollView>
        <V g={1} style={[s.under, { paddingHorizontal: skin.gutter }]}>
          <T k="strong">{`${trainerOf(a.who).name} will see`}</T>
          <T>{`This clip${face ? ' with your face blurred' : ''}${sound ? ' and no sound' : ''}, your ${marks.length === 1 ? 'mark' : `${marks.length} marks`} and the weight. Nothing else.`}</T>
          <T k="small" c="soft">They can’t save it. It is deleted 30 days after their notes.</T>
          <Fold label="How trainers are checked"><Checks version={2} /></Fold>
          <Lnk label="I’d rather talk or write" onPress={() => setWays(true)} id="ways" />
        </V>
        <Sheet open={ways} onClose={() => setWays(false)} title="Other ways to get help">
          {WAYS.map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} on={a.way === w.id} onPress={() => { act({ type: 'set', patch: { way: w.id } }); setWays(false); }} id={`way-${w.id}`} />)}
        </Sheet>
      </Screen>
    );
    case 'sent': case 'unclear': return (
      <Screen name={nav.at} tabs="today" room={skin.person} foot={nav.at === 'sent' ? <Later label="the notes arrive" onPress={() => { act({ type: 'answer' }); nav.land('notes'); }} /> : <Btn label="Film it again, free" onPress={() => { setCount(0); nav.go('film'); }} id="refilm" />}>
        <V g={4} style={s.calm}>
          <Disc who={who.id} size={px.discBig} />
          {nav.at === 'sent' ? (
            <><T k="title" head>{`${who.name} has your set`}</T><T>Notes by tomorrow evening. You’ll find them on the movement and on Today.</T><T>Your next workout stays as it is until you decide.</T>
              {a.undo ? <Undo api={api} onUndo={() => nav.land('sent')} /> : null}
              <H wrap g={4}><Lnk label="Cancel, nothing to pay" onPress={() => { act({ type: 'cancel' }); nav.land('move'); }} id="cancel" /><Lnk label="What if the clip is no good?" onPress={() => nav.go('unclear')} id="to-unclear" /></H></>
          ) : (
            <><T k="title" head>{`${who.name} can’t see your feet`}</T><T>“The clip starts at your knees, so I can’t tell where your weight is. Could you put the phone a step further back?”</T><T k="small" c="soft">You haven’t paid. Your marks are kept, or you can send it as a message instead.</T><Lnk label="Send my question as a message" onPress={() => { act({ type: 'set', patch: { way: 'message' } }); nav.go('who'); }} id="as-message" /></>
          )}
        </V>
      </Screen>
    );
    case 'notes': {
      const n = notes[note], kept = n.piece ? a.kept.includes(n.piece) : false;
      return (
        <Screen name="notes" pad={false} top={<Top onBack={nav.back ?? (() => nav.land('move'))} title={`${who.name}’s notes`} />} foot={<Btn label={note < 2 ? 'Next note' : 'Done'} kind={note < 2 ? 'quiet' : 'go'} onPress={() => { if (note < 2) setNote(note + 1); else nav.land('kept'); }} id="next-note" />}>
          {player(notes.map((x, i) => ({ at: x.at, label: String(i + 1) })), setNote, n.at)}
          <Enter key={note} style={[s.under, { paddingHorizontal: skin.gutter }]}>
            <V g={3}>
              <By who={who.id} right={<Tag>Sample</Tag>} />
              <T>{n.text}</T>
              {kept && a.undo ? <Undo api={api} /> : n.piece ? <Btn small kind={kept ? 'plain' : 'go'} disabled={kept} icon={kept ? 'check' : undefined} label={kept ? 'On your set screen' : n.piece === 'cue' ? `Use “${advice.cue}”` : `Use “${advice.pace}”`} onPress={() => act({ type: 'keep', id: n.piece as 'cue' | 'pace' })} id="use-note" /> : null}
              <Fold label="Something isn’t right"><V><Line title="Ask about this note" detail="One reply is included" onPress={() => nav.land('sent')} id="ask-note" /><Line title="Have someone else look" detail="Free, with the same clip and marks" onPress={() => { act({ type: 'swap', who: 'c' }); nav.land('who'); }} id="other-eyes" /><Line title="Delete my clip now" detail="The notes stay as text" onPress={() => nav.land('kept')} id="delete-clip" /></V></Fold>
            </V>
          </Enter>
        </Screen>
      );
    }
  }
}
const s = StyleSheet.create({
  fill: { flex: 1 }, left: { alignSelf: 'flex-start' }, hero: { borderBottomLeftRadius: px.corner, borderBottomRightRadius: px.corner }, clip: { overflow: 'hidden' }, clipTag: { position: 'absolute', left: sp(4), top: sp(3) }, under: { paddingTop: sp(4) },
  track: { flexDirection: 'row', height: px.target + sp(1), alignItems: 'center' }, rail: { position: 'absolute', height: px.track, borderRadius: px.track }, tick: { flex: 1, height: px.target, alignItems: 'center', justifyContent: 'center' }, dot: { width: px.bar, height: px.bar, borderRadius: px.bar }, now: { width: px.playhead * 2, height: px.icon, borderRadius: px.playhead },
  pin: { width: px.discSmall, height: px.discSmall, borderRadius: px.discSmall, borderWidth: px.ring, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: px.corner, height: px.corner }, tl: { left: sp(8), top: sp(4), borderLeftWidth: px.ringOut, borderTopWidth: px.ringOut, borderTopLeftRadius: sp(2) }, tr: { right: sp(8), top: sp(4), borderRightWidth: px.ringOut, borderTopWidth: px.ringOut, borderTopRightRadius: sp(2) }, bl: { left: sp(8), bottom: sp(4), borderLeftWidth: px.ringOut, borderBottomWidth: px.ringOut, borderBottomLeftRadius: sp(2) }, br: { right: sp(8), bottom: sp(4), borderRightWidth: px.ringOut, borderBottomWidth: px.ringOut, borderBottomRightRadius: sp(2) },
  people: { flexGrow: 0 }, who: { width: px.clip * 0.8, padding: sp(5), gap: sp(2), alignItems: 'stretch' }, calm: { paddingTop: sp(16), alignItems: 'flex-start' },
});
