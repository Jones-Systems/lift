// Talking, as its own clear view. It stays on from question to question until it is left with one tap. It always shows
// whether we can hear, the words as they arrive, and whether they were an answer. Tap the words to change them.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';
import type { Step } from './model';
import { makeStyles } from '../../look';
import { paint, round, see, size, sp, useColor } from './tokens';
import { Button, Chip, Mark, noOutline, Txt, useType, useUi, type Tone } from './ui';
import { ASKS, type Heard } from './understand';
import type { Mic, Voice } from './voice';

/** The newest sound is on the right. Each bar is as tall as the voice was loud. */
function Wave({ levels, live, on }: { levels: readonly number[]; live: boolean; on: boolean }) { const s = useS(), color = useColor();
  const d = levels.map((v, i) => { const h = Math.max(size.barMin, v * size.wave) / 2, x = i * size.pitch + size.pitch / 2; return `M${x} ${size.wave / 2 - h}V${size.wave / 2 + h}`; }).join('');
  return <View style={s.wave} accessible accessibilityRole="image" accessibilityLabel={live ? 'Sound level: we can hear a voice' : on ? 'Sound level: quiet' : 'Sound level: the microphone is off'}><Svg width="100%" height={size.wave} viewBox={`0 0 ${size.bars * size.pitch} ${size.wave}`} preserveAspectRatio="none"><Path d={d} stroke={live ? color.accent : on ? color.edge : color.line} strokeWidth={size.bar} strokeLinecap="round" /></Svg></View>;
}
type Say = { icon: IconName; tone: Tone; title: string; help?: string };
function status(v: Voice, got: boolean, large: boolean): Say {
  const words = v.text.trim().length > 0;
  const fixed: Partial<Record<Mic, Say>> = {
    ask: { icon: 'mic', tone: 'ink', title: 'Waiting for your OK to use the microphone' },
    refused: { icon: 'mic-off', tone: 'warn', title: 'The microphone is off for Form', help: 'You can turn it on in your phone’s Settings, under Form. Or type and tap instead: nothing is missing that way.' },
    muted: { icon: 'mic-off', tone: 'ink', title: 'Muted. We can’t hear you', help: 'Tap Unmute when you’re ready.' },
    editing: { icon: 'pause', tone: 'ink', title: 'We stopped listening while you edit', help: 'Tap “Listen” to add more by talking.' },
    stopped: { icon: 'circle-stop', tone: 'ink', title: words ? 'Stopped. Your words are saved below' : 'Stopped listening', help: 'Tap “Listen” to go on.' },
    offline: { icon: 'wifi-off', tone: 'warn', title: 'No connection', help: words ? 'Your words so far are safe. You can change them, type the rest, or try again.' : 'We can’t turn your voice into words right now. Type or tap instead, or try again.' },
  };
  if (fixed[v.mic]) return fixed[v.mic]!;
  if (v.hearing) return { icon: 'mic', tone: 'accent', title: 'We can hear you' };
  if (v.quiet) return { icon: 'mic', tone: 'warn', title: 'We’re not hearing anything', help: got ? 'If you’re done, press Next. To add more, hold the phone a little closer.' : 'Hold the phone a little closer, check that nothing covers the bottom edge, or speak a bit louder.' };
  return { icon: 'mic', tone: 'accent', title: words ? (large ? 'Still listening' : 'Listening. Say more, or press Next') : 'Listening. Go ahead' };
}
/** Whether the words were an answer, in words. The same lines serve typing. */
export function Understood({ heard, text, step, busy }: { heard: Heard; text: string; step: Step; busy?: boolean }) { const s = useS(), ui = useUi();
  const ask = ASKS[step]; if (!text.trim() || !ask) return null;
  if (heard.found.length) return <View style={s.got} accessibilityLiveRegion="polite" testID="on4-understood"><View style={s.gotHead}><Mark on round /><Txt role="smallStrong">{busy ? 'So far we understood' : ui.large ? 'We understood' : 'Got it. We understood'}</Txt></View><View style={s.chips}>{heard.found.map((x) => <View key={x} style={s.found}><Txt role="strong">{x}</Txt></View>)}</View></View>;
  return busy ? null : <View style={s.miss} accessibilityLiveRegion="polite" testID="on4-not-understood"><Txt role="smallStrong">We have your words, but couldn’t find an answer in them.</Txt><Txt role="small" tone="soft">{`Try something like “${ask.example}”.`}</Txt></View>;
}

export function TalkView({ step, voice, heard, answered, compact }: { step: Step; compact?: boolean; voice: Voice; heard: Heard; /** What was already answered here, before any words. */ answered: readonly string[] }) { const s = useS(), color = useColor();
  const ui = useUi(), ask = ASKS[step]!, got = heard.found.length > 0, now = status(voice, got, ui.large), field = useType('spoken'), [focus, setFocus] = useState(false), input = useRef<TextInput | null>(null), live = voice.mic === 'listening';
  const words = useMemo(() => ({ value: voice.text }), [voice.text]);
  useEffect(() => { setFocus(false); }, [step]);
  // With very large words, what was heard would sit below the fold, so the page moves to it as the first word arrives.
  const scroll = useRef<ScrollView | null>(null), card = useRef(0), spoke = voice.text.trim().length > 0;
  useEffect(() => { if (ui.large && spoke) scroll.current?.scrollTo({ y: card.current, animated: !ui.reduce }); }, [ui.large, ui.reduce, spoke]);
  return (
    <ScrollView key={step} ref={scroll} style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" testID="on4-talk">
      <View style={s.gap6}><Txt role="title" accessibilityRole="header">{ask.title}</Txt>{ui.large ? null : <Txt tone="soft">{`${ask.hint} For example, “${ask.example}”.`}</Txt>}</View>
      <View style={s.card} onLayout={(e) => { card.current = Math.max(0, e.nativeEvent.layout.y - sp.s8); }}>
        <View style={s.status} accessibilityLiveRegion="polite" testID={`on4-mic-${live ? (voice.hearing ? 'hearing' : voice.quiet ? 'quiet' : 'listening') : voice.mic}`}><Icon name={now.icon} color={now.tone === 'warn' ? color.warn : now.tone === 'accent' ? color.accent : color.ink} /><Txt role="heading" tone={now.tone} style={s.fill}>{now.title}</Txt></View>
        {now.help ? <Txt role="small">{now.help}</Txt> : null}
        {voice.mic === 'refused' ? null : <Wave levels={voice.levels} live={voice.hearing} on={live} />}
        {voice.mic === 'refused' ? null : (
          <View style={s.gap4}>
            <Txt role="tiny" tone="soft">{voice.text ? ui.large ? 'Tap your words to change them' : 'Your words. Tap them to change anything.' : 'Your words will show here'}</Txt>
            <View>
            <Txt role="spoken" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.words, s.sizer, { minHeight: field.lineHeight! * 2 + sp.s20 }]}>{`${voice.text} `}</Txt>
            <TextInput ref={input} testID="on4-words" accessibilityLabel="Your words" accessibilityHint="Edit them here. Listening stops while you do." multiline scrollEnabled={false} allowFontScaling={false} value={words.value} placeholder={answered.length ? `Now: ${answered.join(', ')}` : '…'} placeholderTextColor={color.soft}
              onFocus={() => { setFocus(true); if (voice.mic === 'listening' || voice.mic === 'muted') voice.turn('editing'); }} onBlur={() => setFocus(false)} onChangeText={voice.write} style={[s.words, s.over, field, noOutline, focus && s.editing]} />
            </View>
          </View>
        )}
        <Understood heard={heard} text={voice.text} step={step} busy={voice.hearing} />
      </View>
      <View style={s.preview} testID="on4-pretend">
        <Txt role="tiny" tone="soft">Preview only: a pretend voice speaks for you. No sound is recorded or played.</Txt>
        <View style={s.chips}>
          <Chip one label="Say an answer" on={false} onPress={() => voice.say(ask.samples[0])} testID="on4-say-0" /><Chip one label="Say another" on={false} onPress={() => voice.say(ask.samples[1])} testID="on4-say-1" /><Chip one label="Say something unclear" on={false} onPress={() => voice.say(ask.unclear)} testID="on4-say-unclear" />
          <Chip one label="Go quiet" on={false} onPress={voice.hush} testID="on4-say-nothing" /><Chip one label="Say “I’d rather not say”" on={false} onPress={() => voice.say('I’d rather not say')} testID="on4-say-decline" /><Chip one label="Lose connection" on={false} onPress={() => voice.turn('offline')} testID="on4-say-offline" />
        </View>
      </View>
      {compact ? null : <View style={s.end} />}
    </ScrollView>
  );
}
/** The row above Next: one control for the microphone, and one tap out of talking. */
export function TalkControls({ voice, onLeave }: { voice: Voice; onLeave: () => void }) { const s = useS();
  const ui = useUi(), { mic, turn } = voice;
  const main = mic === 'listening' ? { label: 'Mute', icon: 'mic-off' as IconName, go: () => turn('muted') } : mic === 'muted' ? { label: 'Unmute', icon: 'mic' as IconName, go: () => turn('listening') } : mic === 'offline' ? { label: 'Try again', icon: 'rotate-cw' as IconName, go: () => turn('listening') } : mic === 'refused' ? { label: ui.large ? 'Ask again' : 'Ask me again', icon: 'mic' as IconName, go: () => turn('ask') } : { label: 'Listen', icon: 'mic' as IconName, go: () => turn('listening') };
  return (
    <View style={s.controls}>
      <Button kind="soft" small icon={main.icon} label={main.label} onPress={main.go} testID="on4-mic" style={s.control} />
      {mic === 'listening' && !ui.large ? <Button kind="soft" small icon="circle-stop" label="Stop" onPress={() => turn('stopped')} testID="on4-stop" style={s.control} /> : null}
      <Button kind="soft" small icon="x" label={ui.large ? 'Leave' : 'Leave talking'} spoken="Leave talking" onPress={onLeave} testID="on4-leave-talking" style={s.controlWide} />
    </View>
  );
}
const useS = makeStyles(({ c }) => { const color = paint(c); return {
  fill: { flex: 1 }, gap4: { gap: sp.s4 }, gap6: { gap: sp.s6 }, page: { paddingHorizontal: size.gutter, paddingTop: sp.s8, paddingBottom: sp.s24, gap: sp.s16, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, end: { height: sp.s8 },
  card: { backgroundColor: color.card, borderRadius: round.l, borderWidth: size.line, borderColor: color.line, padding: sp.s16, gap: sp.s12 }, status: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 }, wave: { height: size.wave, overflow: 'hidden' },
  /** Hidden words of the same size make the box as tall as what was said. */
  sizer: { opacity: 0 }, over: { ...StyleSheet.absoluteFill }, words: { color: color.ink, borderRadius: round.s, borderWidth: size.edge, borderColor: color.line, paddingHorizontal: sp.s12, paddingVertical: sp.s8, backgroundColor: color.sunk, textAlignVertical: 'top' }, editing: { borderColor: color.accent, backgroundColor: color.card },
  got: { gap: sp.s8 }, gotHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, found: { maxWidth: '100%', backgroundColor: color.tint, borderRadius: round.s, paddingHorizontal: sp.s12, paddingVertical: sp.s6 }, miss: { backgroundColor: color.warnTint, borderRadius: round.s, padding: sp.s12, gap: sp.s2 },
  preview: { gap: sp.s8, borderTopWidth: size.line, borderTopColor: color.line, paddingTop: sp.s12 }, controls: { flexDirection: 'row', gap: sp.s8 }, control: { flexGrow: 1, paddingHorizontal: sp.s12 }, controlWide: { flexGrow: 1, paddingHorizontal: sp.s12 }, faint: { opacity: see.half },
}; });
