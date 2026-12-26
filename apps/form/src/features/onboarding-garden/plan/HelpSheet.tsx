// Quiet help before a first workout. One light sheet: feeling unwell, or this workout isn't right. A local preview:
// nothing typed here is sent anywhere.
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { PartMark } from '../garden/FlowerMark';
import { leavesFor, MINUTES, URGENT_SIGNS } from '../model';
import type { StepProps } from '../steps/types';
import { font, layout as L, space, type as T } from '../tokens';
import { ActButton, QuietButton, Seed, Sheet, Txt, useGardenUi } from '../ui';
import { plan as P } from './plantokens';
import { movements } from './words';

type View_ = 'choose' | 'unwell' | 'change';
const TITLE: Record<View_, string> = { choose: 'That’s all right', unwell: 'Then rest today', change: 'Let’s make it fit you' };
const OPENERS = ['Is this too much for a first week?', 'Can we leave out one movement?', 'What if I only have ten minutes?', 'I’m nervous about starting'] as const;

export function HelpSheet({ visible, onClose, answers, update, go }: { visible: boolean; onClose: () => void } & Pick<StepProps, 'answers' | 'update' | 'go'>) {
  const { clear } = useGardenUi();
  const [view, setView] = useState<View_>('choose');
  const [shorter, setShorter] = useState(false);
  const close = () => { onClose(); setView('choose'); };
  const short = MINUTES[0];
  // Turning it off again brings back the length they had chosen.
  const before = useRef(answers.minutes === short.minutes ? MINUTES[1].minutes : answers.minutes);
  return (
    <Sheet visible={visible} title={TITLE[view]} onClose={close} testID="garden-help">
      {view === 'choose' ? (
        <>
          <Txt>What would help most right now? Nothing is lost while you decide.</Txt>
          <Seed index={0} title="I’m not feeling well" detail="Or something hurts" chosen={false} mark={<PartMark part="rain" size={L.seed.glyph} clear={clear} />} onPress={() => setView('unwell')} testID="garden-help-unwell" />
          <Seed index={1} title="This isn’t right for me" detail="Make it shorter, swap something, or ask" chosen={false} mark={<PartMark part="sprout" size={L.seed.glyph} clear={clear} />} onPress={() => setView('change')} testID="garden-help-change" />
        </>
      ) : null}
      {view === 'unwell' ? <Unwell onRest={() => { close(); go('save'); }} onBack={() => setView('choose')} /> : null}
      {view === 'change' ? (
        <>
          <View style={s.scatter}>
            <Seed kind="checkbox" compact style={s.fits} index={2} title={answers.minutes === short.minutes ? `Shorter: ${short.minutes} minutes` : `Make it ${short.minutes} minutes`} chosen={answers.minutes === short.minutes}
              onPress={() => { update({ minutes: answers.minutes === short.minutes ? before.current : short.minutes }); setShorter(true); }} testID="garden-help-shorter" />
            <Seed kind="checkbox" compact style={s.fits} index={3} title="Swap a movement" chosen={false} onPress={() => { close(); go('plan'); }} testID="garden-help-swap" />
          </View>
          {shorter ? <Txt role="small" tone="soft" accessibilityLiveRegion="polite">{answers.minutes === short.minutes ? `Done. Every workout is now ${short.minutes} minutes, with ${leavesFor(answers) === 1 ? 'one movement' : `up to ${movements(leavesFor(answers))}`}.` : `Back to ${answers.minutes} minutes.`}</Txt> : null}
          <AskCoach />
          <QuietButton on="paper" plain label="Go back" onPress={() => setView('choose')} />
        </>
      ) : null}
    </Sheet>
  );
}

function Unwell({ onRest, onBack }: { onRest: () => void; onBack: () => void }) {
  const { color } = useGardenUi();
  return (
    <>
      <Txt>Stop here and take it easy. Your plan will be just as you left it, and there is nothing to catch up on.</Txt>
      <Txt role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
      {URGENT_SIGNS.map((sign) => (
        <View key={sign} style={s.sign}>
          <View style={s.signMark}><Icon name="octagon-alert" size="inline" color={color.care} /></View>
          <Txt style={s.fill}>{sign}</Txt>
        </View>
      ))}
      <Txt role="small" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
      <ActButton label="Rest, and save my plan" onPress={onRest} testID="garden-help-rest" />
      <QuietButton on="paper" plain label="Go back" onPress={onBack} />
    </>
  );
}

/** Suggested openers and a text box. Its text stays here, so typing never re-renders the sheet around it. */
function AskCoach() {
  const { color, clear, scale, forced } = useGardenUi();
  const [text, setText] = useState('');
  const [said, setSaid] = useState(false);
  const k = forced ? scale : 1;
  return (
    <View style={s.coach}>
      <Txt role="heading" accessibilityRole="header">Ask the coach</Txt>
      <View style={s.scatter}>
        {OPENERS.map((opener, i) => <Seed key={opener} compact style={s.fits} index={i + 1} title={opener} chosen={text === opener} onPress={() => { setText(opener); setSaid(false); }} testID={`garden-opener-${i}`} />)}
      </View>
      <TextInput testID="garden-coach-text" accessibilityLabel="Your question for the coach" placeholder="Or say it in your own words" placeholderTextColor={color.inkSoft}
        value={text} onChangeText={(next) => { setText(next); setSaid(false); }} multiline allowFontScaling={!forced}
        style={[s.input, { fontFamily: font[T.body.face], fontSize: (clear ? T.body.clearSize : T.body.size) * k, lineHeight: (clear ? T.body.clearLine : T.body.line) * k, color: color.ink, backgroundColor: color.paperDeep, borderColor: clear ? color.ink : color.paperEdge }]} />
      <ActButton label="Ask" icon="send" disabled={!text.trim()} reason="Pick a question or type one" onPress={() => setSaid(true)} testID="garden-coach-send" />
      {said ? <Txt role="small" tone="soft" accessibilityLiveRegion="polite" testID="garden-coach-said">In the app, your coach would answer here. This is a preview, so nothing was sent.</Txt> : null}
    </View>
  );
}

const s = StyleSheet.create({
  /** Long words wrap inside the seed instead of running off the edge. */
  fits: { flexShrink: 1 },
  fill: { flex: 1 },
  scatter: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  sign: { flexDirection: 'row', gap: space.s10 },
  signMark: { paddingTop: space.s2 },
  coach: { gap: space.s10, marginTop: space.s4 },
  input: { minHeight: P.help.input, borderRadius: P.help.inputRadius, borderTopLeftRadius: space.s8, padding: P.help.inputPad, borderWidth: P.hair, textAlignVertical: 'top' },
});
