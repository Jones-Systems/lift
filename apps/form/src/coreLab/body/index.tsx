import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useState } from 'react';
import { AppState, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { BodyProps } from '../contract';
import { Type } from '../pace/shared';
import { useBackStep } from '../pace/web';
import { Tape } from './Artwork';
import { Manual } from './Manual';
import { Check, LinkRow, Page, type Navigation } from './Page';
import { Photo } from './Photo';

type Method = 'manual' | 'photo';

function Consent({ theme, back, done, method, accept }: Navigation & { method: Method; accept(): void }) {
  const [illustrations, setIllustrations] = useState(false);
  const [lengths, setLengths] = useState(false);
  const photo = method === 'photo';
  const ready = lengths && (!photo || illustrations);
  const reason = photo ? 'Choose both to try the demo, or skip.' : 'Select the session option to continue, or skip.';

  return (
    <Page theme={theme} back={back} done={done} id={`consent-${method}`} context="Private preview"
      title={photo ? 'Before the photo demo' : 'Before you enter lengths'}
      detail={photo
        ? `Two ${theme.id === 'pace' ? 'pictures' : 'drawings'} stand in for photos. The demo never opens your camera or photo library.`
        : 'Use made-up numbers to try this out. Your phone’s keyboard may remember what you type.'}
      actions={
        <>
          <Pressable accessibilityRole="button" accessibilityLabel="Continue" testID="body-consent-continue"
            accessibilityState={{ disabled: !ready }} accessibilityHint={ready ? undefined : reason}
            onPress={() => { if (ready) accept(); }}
            style={({ pressed }) => [s.continue, {
              borderRadius: 36,
              backgroundColor: ready ? theme.action : theme.soft,
              opacity: ready && pressed ? 0.75 : 1,
            }]}>
            <Type theme={theme} role="strong" color={ready ? theme.onAction : theme.muted}>Continue</Type>
          </Pressable>
          {!ready && <Type theme={theme} role="caption" color={theme.muted} style={s.center}>{reason}</Type>}
        </>
      }>
      <View style={s.stack}>
        {photo && <Check theme={theme} id="consent-illustrations" label="Use the sample views"
          hint="Front and right side, just for this demo."
          checked={illustrations} toggle={() => setIllustrations(value => !value)} />}
        <Check theme={theme} id="consent-lengths" label={photo ? 'Show sample lengths' : 'Use my entries for this session only'}
          hint={photo ? 'Fictional ranges for this session only.' : undefined}
          checked={lengths} toggle={() => setLengths(value => !value)} />
      </View>
      <View style={s.note}>
        <Icon name="lock" color={theme.ink} size={20} />
        <Type theme={theme} style={s.fill}>
          Form clears these entries when you leave or switch apps. It won’t save or send them. Your plan stays the same.
        </Type>
      </View>
    </Page>
  );
}

function Session({ design: { theme }, back, done, cleared }: BodyProps & { cleared: boolean }) {
  const [method, select] = useState<Method | null>(null);
  const [consented, setConsented] = useState(false);
  const choose = (next: Method | null) => {
    setConsented(false);
    select(next);
  };

  useBackStep(method ? consented ? 2 : 1 : 0, () => { if (consented) setConsented(false); else choose(null); });

  if (!method) return (
    <Page theme={theme} id="choices" title="Body proportions" back={back} done={done}
      context="Private preview" art={<Tape theme={theme} />}
      detail="This step is optional. Your workout stays the same either way."
      actions={null}>
      {cleared && <Type theme={theme} role="strong">Your previous session was cleared.</Type>}
      <View style={[s.choices, { borderColor: theme.line }, theme.id === 'pace' && [s.open, { backgroundColor: theme.soft, borderRadius: theme.radius }]]}>
        <LinkRow theme={theme} id="manual" icon="ruler" label="Enter measurements"
          detail="Compare height and reach, or two arm lengths." onPress={() => choose('manual')} />
        <LinkRow theme={theme} id="photo" icon="person-standing" label="Try the photo demo"
          detail="Illustrations only. No camera needed." onPress={() => choose('photo')} />
      </View>
      <Type theme={theme} role="caption" color={theme.muted} style={s.center}>
        This preview doesn’t save or share measurements.
      </Type>
    </Page>
  );
  if (!consented) return (
    <Consent theme={theme} key={method} method={method} done={done} back={() => choose(null)}
      accept={() => setConsented(true)} />
  );

  const nav = { theme, done, back: () => setConsented(false) };
  return method === 'manual'
    ? <Manual {...nav} />
    : <Photo {...nav} switchToManual={() => choose('manual')} />;
}

// All drafts, choices, results and undo live below this boundary. A fresh key
// drops the whole session, including when background and resume are batched.
export function Body(props: BodyProps) {
  const [generation, reset] = useState(0);
  const [visibility, setVisibility] = useState(AppState.currentState);
  useEffect(() => {
    const listener = AppState.addEventListener('change', next => {
      setVisibility(next);
      if (next === 'background') {
        Keyboard.dismiss();
        reset(key => key + 1);
      }
    });
    return () => listener?.remove();
  }, []);

  const leave = (exit: () => void) => {
    Keyboard.dismiss();
    reset(key => key + 1);
    exit();
  };

  const hidden = visibility === 'inactive' || visibility === 'background';
  return (
    <View style={[s.fill, props.design.theme.id !== 'pace' && { backgroundColor: props.design.theme.paper }]}>
      <View style={[s.fill, hidden && s.hidden]}>
        {visibility !== 'background' && (
          <Session {...props} key={`${props.design.theme.id}-${generation}`} cleared={generation > 0}
            back={() => leave(props.back)} done={() => leave(props.done)} />
        )}
      </View>
      {hidden && <Type theme={props.design.theme} style={s.center}>Private preview paused</Type>}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  choices: { borderBottomWidth: v3.stroke.line },
  open: { borderBottomWidth: 0 },
  center: { textAlign: 'center' },
  stack: { gap: v3.space.s12 },
  continue: { minHeight: v3.size.pt55, justifyContent: 'center', alignItems: 'center', paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s11 },
  note: { flexDirection: 'row', gap: v3.space.s12, alignItems: 'flex-start' },
});
