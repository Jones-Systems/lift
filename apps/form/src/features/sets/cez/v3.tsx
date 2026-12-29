// 3. Form follows the phone by itself, and offers once, in place, when the same thing keeps being made larger by hand.
import { useContext, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { midWork, MOVES, SIZE_NAMES, stepForPhone, together, type Look, USUAL } from './model';
import { App, GrownContext, Line, todayLines, useNav } from './screens';
import { useLook } from './kept';
import { sp } from './tokens';
import { Aa, Btn, Note, RoomContext, Round, Row, Sheet, Sight, Title, Words } from './ui';

/** Twice is a sign. Once is curiosity. */
const SIGN = 2;
const CUES: Look = { ...together(3), things: 'few' };
type Told = 'phone' | 'offer' | 'kept' | 'no' | 'usual' | null;

export function V3({ state }: { state: string | null }) {
  const room = useContext(RoomContext), phoneLarge = state === 'phone' || state === 'why-phone', inSet = state === 'set' || state === 'offer-set' || state === 'kept-set';
  const nav = useNav(inSet ? 'workout' : 'today', inSet ? midWork() : null);
  const [follow, setFollow] = useState(true), phone = phoneLarge ? Math.max(room.phone, 1.45) : room.phone, asksLarge = phone > 1.15;
  const kept = useLook(state === 'kept' || state === 'later' ? together(2) : USUAL), setLook = useLook(state === 'kept-set' ? CUES : USUAL);
  const [grown, setGrown] = useState<readonly string[]>(state === 'offer' ? todayLines().slice(2, 4) : state === 'offer-set' ? [`${MOVES[nav.w.move].cues[0]}.`] : []), [times, setTimes] = useState(state === 'offer' || state === 'offer-set' ? SIGN : 0), [refused, setRefused] = useState(state === 'refused'), [told, setTold] = useState<Told>(state === 'offer' || state === 'offer-set' ? 'offer' : asksLarge ? 'phone' : state === 'kept' ? 'kept' : state === 'refused' ? 'no' : null), [why, setWhy] = useState(state === 'why' || state === 'why-phone');
  const working = nav.place === 'workout' && nav.going, one = working ? setLook : kept, inner = useMemo(() => ({ ...room, phone: follow ? phone : 1 }), [room, phone, follow]);
  const touch = (line: string) => {
    if (grown.includes(line)) { setGrown(grown.filter((l) => l !== line)); return; }
    setGrown([...grown, line]); const n = times + 1; setTimes(n);
    if (n >= SIGN && !refused && one.look.size === 0) setTold('offer');
  };
  const accept = () => { if (working) setLook.keep(CUES); else kept.keep(together(2)); setGrown([]); setTold('kept'); };
  const undo = () => { one.undo(); setTold(null); };
  const notice = told === 'phone' && !working ? <Note say={follow ? 'Your phone uses larger words, so Form does too.' : 'Form is at its own usual size.'} testID="v3-phone"><Btn label={follow ? 'Usual size' : 'Follow my phone'} tone="plain" onPress={() => setFollow(!follow)} testID="v3-follow" /><Btn label="Fine" tone="panel" onPress={() => setTold(null)} testID="v3-fine" /></Note>
    : told === 'offer' && !working ? <Offer say={`You made ${times === 2 ? 'two' : String(times)} things larger. All of Form like that?`} onYes={accept} onNo={() => { setRefused(true); setTold('no'); }} />
    : told === 'kept' ? <Note say={working ? 'Your sets stay like this. The rest of Form is unchanged.' : 'All of Form is larger now.'} testID="v3-kept"><Btn label="Undo" glyph="undo" tone="plain" onPress={undo} testID="v3-undo" /></Note>
    : told === 'no' ? <Note say="Fine. Form won't ask again. The Aa is here if you want it." testID="v3-no"><Btn label="OK" tone="plain" onPress={() => setTold(null)} testID="v3-ok" /></Note> : null;
  const m = MOVES[nav.w.move], cue = `${m.cues[0]}.`;
  return (
    <RoomContext.Provider value={inner}>
      <Sight skin="standard" look={one.look}>
        <GrownContext.Provider value={grown}>
          <App nav={nav} notice={notice} onEasier={() => setWhy(true)} corner={<Round spoken="Why Form looks like this" onPress={() => setWhy(true)} testID="cez-open"><Aa /></Round>} today={{ onRead: touch, art: 'rows' }}
            set={{ onRead: touch, onLog: () => setGrown([]), cue: <View style={s.cue}><Line say={cue} onRead={touch} testID="cez-cue"><Words bold size={22} lead={1.22}>{m.cues[0]}</Words>{grown.includes(cue) ? <Words size={18} soft>{`${m.cues[1]}.`}</Words> : null}</Line>{told === 'offer' && working ? <Offer say="Twice now. Keep cues this large?" onYes={accept} onNo={() => { setRefused(true); setTold('no'); }} /> : null}</View> }}>
            {why ? <Why follow={follow} phone={phone} all={kept.look} sets={setLook.look} refused={refused} onFollow={() => setFollow(!follow)} onAll={(l) => kept.keep(l)} onSets={(l) => setLook.keep(l)} onAsk={() => { setRefused(false); setTimes(0); }} onClose={() => { setWhy(false); setTold(null); }} /> : null}
          </App>
        </GrownContext.Provider>
      </Sight>
    </RoomContext.Provider>
  );
}
const Offer = ({ say, onYes, onNo }: { say: string; onYes: () => void; onNo: () => void }) => <Note say={say} testID="v3-offer"><Btn label="Yes" tone="main" onPress={onYes} testID="v3-yes" /><Btn label="No thanks" tone="plain" onPress={onNo} testID="v3-refuse" /></Note>;

/** Every reason Form looks the way it does, each with its own way back. */
function Why({ follow, phone, all, sets, refused, onFollow, onAll, onSets, onAsk, onClose }: { follow: boolean; phone: number; all: Look; sets: Look; refused: boolean; onFollow: () => void; onAll: (l: Look) => void; onSets: (l: Look) => void; onAsk: () => void; onClose: () => void }) {
  const asks = phone > 1.15;
  const reason = (title: string, detail: string, label: string, run: () => void, id: string) => <View key={id} style={s.reason}><Words bold size={18} grow="control">{title}</Words><Words size={17} grow="control" soft>{detail}</Words><Btn label={label} onPress={run} testID={id} style={s.start} /></View>;
  return (
    <Sheet testID="v3-why" foot={<Btn label="Done" tone="main" onPress={onClose} testID="v3-done" />}>
      <Title size={27}>Why Form looks like this</Title>
      {asks ? reason(follow ? 'Your phone asks for larger words' : 'Your phone asks for larger words, but Form is set to its own size', follow ? `Form follows it: ${SIZE_NAMES[stepForPhone(phone)].toLowerCase()}. If you change your phone, Form changes with it.` : 'Only Form is different. Your phone stays as it is.', follow ? 'Use the usual size' : 'Follow my phone', onFollow, 'v3-why-phone') : reason('Your phone uses its usual size', all.size ? 'So this comes from you, not from the phone.' : 'So Form does too. If you change your phone, Form changes with it.', all.size ? 'Back to normal' : 'Make all of Form larger', () => onAll(all.size ? USUAL : together(2)), 'v3-why-all')}
      {sets.size ? reason('You kept cues large during sets', 'Fewer things stand beside them, so they stay whole.', 'Back to normal', () => onSets(USUAL), 'v3-why-sets') : reason('Your sets are at their usual size', 'Touch a cue to make it large for that set.', 'Always large', () => onSets(CUES), 'v3-why-sets')}
      {refused ? <Row><Words size={17} grow="control" soft style={s.words}>You asked Form not to offer.</Words><Btn label="It may ask again" tone="plain" onPress={onAsk} testID="v3-ask-again" /></Row> : null}
    </Sheet>
  );
}
const s = StyleSheet.create({ cue: { gap: sp[8] }, reason: { gap: sp[4], paddingBottom: sp[12] }, start: { alignSelf: 'flex-start', marginTop: sp[6] }, words: { flexShrink: 1 } });
