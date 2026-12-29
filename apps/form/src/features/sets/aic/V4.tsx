// 4. Standard: Coach gets a copy. A body photo never goes itself. Asking about it makes a second, separate picture that starts
// with the face covered and can be cropped, and only that copy can be sent. Borrowed from covering things in a screenshot
// before sharing it. Form has no way to send a photo today; this shows what it would have to ask first.
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, type GestureResponderEvent, type ImageSourcePropType } from 'react-native';
import { dateOf, DELETE_NOTE, PHOTO_ANSWER, PHOTO_ASK } from './model';
import { App, Btn, Choice, Composer, From, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useEnv, useScreen, useSkin, Who } from './kit';
import { crops, k, rad, sp } from './tokens';

const FRONT: ImageSourcePropType = require('./assets/front.webp');
type Part = 'all' | 'upper' | 'legs';
type Spot = { x: number; y: number };
const FACE: Spot = { x: 0.5, y: 0.125 }, COVER = { w: 0.2, h: 0.17 };

/** A photo in a plain frame. The cover and the crop are part of the copy, not a layer over the original. */
function Photo({ width, part = 'all', cover, label, onSpot }: { width: number; part?: Part; cover?: Spot | null; label: string; onSpot?: (p: Spot) => void }) {
  const skin = useSkin(), { top, zoom } = crops[part], h = width / k.photoRatio, view = part === 'all' ? h : h * k.cropTall, W = width * zoom, H = h * zoom, left = (width - W) / 2, up = -top * H;
  const spot = (e: GestureResponderEvent) => onSpot?.({ x: (e.nativeEvent.locationX - left) / W, y: (e.nativeEvent.locationY - up) / H });
  return (
    <Pressable disabled={!onSpot} onPress={spot} accessible accessibilityRole={onSpot ? 'button' : 'image'} accessibilityLabel={label} testID={onSpot ? 'photo-tap' : undefined} style={[v.frame, { width, height: view, backgroundColor: skin.quiet }]}>
      <Image source={FRONT} accessible={false} style={[v.image, { width: W, height: H, left, top: up }]} />
      {cover ? <View pointerEvents="none" style={[v.cover, { backgroundColor: skin.cover, width: COVER.w * W, height: COVER.h * H, left: left + (cover.x - COVER.w / 2) * W, top: up + (cover.y - COVER.h / 2) * H }]} /> : null}
    </Pressable>
  );
}

type Step = 'album' | 'copy' | 'answer';
export function V4({ start }: { start: string }) {
  const later = start === 'later', [state, act] = useAic(...(start === 'answer' ? [{ type: 'send' as const, approved: true, pack: { kind: 'photo' as const, title: PHOTO_ASK, lines: [PHOTO_ASK], use: 'one answer' } }] : later ? [{ type: 'days' as const, days: 30 }] : []));
  const [step, setStep] = useState<Step>(['copy', 'noface'].includes(start) ? 'copy' : start === 'answer' ? 'answer' : 'album'), [part, setPart] = useState<Part>(later || start === 'answer' ? 'upper' : 'all'), [lost, setLost] = useState(start === 'noface'), [cover, setCover] = useState<Spot | null>(start === 'noface' ? null : FACE);
  const [text, setText] = useState(''), [kept, setKept] = useState(false), [asked, setAsked] = useState(PHOTO_ASK), { width, height } = useEnv(), skin = useSkin(), room = width - 2 * k.gutter, low = height < k.tall;
  useScreen(step);
  const e = state.log[0], today = dateOf(state.day);

  if (step === 'album') {
    return (
      <App home="progress">
        <Screen testID="v4-album" head={<Nav title="Body photos" />} footer={<Pair no={{ label: 'Keep it to myself', onPress: () => setKept(true), testID: 'mine' }} yes={{ label: 'Ask Coach about it', onPress: () => { setKept(false); setStep('copy'); }, testID: 'ask' }} />}>
          <View style={v.center}><Photo width={low ? room * k.lowPhoto : room * (later ? k.midPhoto : k.bigPhoto)} label={`Your front photo from ${today}`} /></View>
          <Title r="section" style={s.m16}>{today}, front</Title>
          <Note icon="lock-keyhole">On this phone, and not sent anywhere. Coach can only see a copy you make.</Note>
          {kept ? <View style={s.m8}><Undone text="Kept to yourself." onUndo={() => setKept(false)} /></View> : null}
          {later ? <T c="soft" style={s.m12}>Last month you covered your face and sent only the upper half. A new copy would start the same way.</T> : null}
        </Screen>
      </App>
    );
  }
  if (step === 'copy') {
    const big = (low ? room * k.lowCopy : room * k.copy);
    return (
      <App home="progress">
        <Screen testID="v4-copy" tone={skin.quiet} tabs={false} head={<Nav back={{ label: 'Back to your photo', onPress: () => setStep('album') }} />}
          footer={<Pair no={{ label: 'Don’t send it', onPress: () => { setStep('album'); setKept(true); }, testID: 'no' }} yes={{ label: 'Send this copy', onPress: () => { act({ type: 'send', approved: true, pack: { kind: 'photo', title: asked, lines: [asked], use: 'one answer' } }); setStep('answer'); }, testID: 'yes', disabled: lost && !cover }} />}>
          <View style={v.two}>
            <Show style={v.own} order={1}><Photo width={k.thumb} label="Your photo. It stays here." /><T style={s.m8}>Yours. Stays here.</T></Show>
            <Show style={v.sent}><Photo width={big} part={part} cover={cover} label="Coach’s copy, as it would be sent" onSpot={lost || cover ? setCover : undefined} /></Show>
          </View>
          {lost && !cover ? <Note icon="circle-alert" c="ink">Form couldn’t find a face. Tap your face in the copy to cover it.</Note> : <Title r="section">Coach’s copy</Title>}
          <View style={[s.m12, v.tools]}>
            <Choice testID="part" label="What the copy shows" value={part} onChange={setPart} options={[{ value: 'all', label: 'All' }, { value: 'upper', label: 'Upper half' }, { value: 'legs', label: 'Legs' }]} />
            {part === 'legs' ? null : <Btn kind="link" icon={cover ? 'eye' : 'eye-off'} label={cover ? 'Uncover my face' : 'Cover my face'} onPress={() => { setLost(false); setCover(cover ? null : FACE); }} testID="cover" />}
          </View>
          <T style={s.m4}>This copy and “{asked}” would go to <Who kind="photo" />, for one answer. Saying yes here says nothing about your other photos or messages.</T>
        </Screen>
      </App>
    );
  }
  return (
    <App home="progress">
      <Screen testID="v4-answer" follow={asked} head={<Nav back={{ label: 'Body photos', onPress: () => setStep('album') }} />}
        footer={<Composer value={text} onChange={setText} placeholder="Ask about another photo" onSend={() => { setAsked(text); setText(''); setStep('copy'); }} chips={text ? [] : ['Is this a good photo to compare?']} />}>
        <Mine>{asked}</Mine>
        {e && e.status === 'deleted' ? (
          <View style={s.m16}><Undone text="Coach’s copy is deleted from Form." onUndo={state.before ? () => act({ type: 'undo' }) : undefined} /><T c="soft">Your own photo is untouched. {DELETE_NOTE}</T></View>
        ) : (
          <View style={v.copyRow}><Photo width={k.thumb} part={part} cover={part === 'legs' ? null : cover} label="The copy Coach saw" /><View style={s.fill}><T c="soft">The copy that went at {e?.time ?? '18:05'}</T><Btn kind="link" label="Delete the copy" icon="trash-2" onPress={() => e && act({ type: 'delete', id: e.id })} testID="delete" /></View></View>
        )}
        <T style={s.m16}>{asked === PHOTO_ASK ? PHOTO_ANSWER : 'It’s a good one. Your whole body is in view and the light is even. Stand in the same spot next month.'}</T>
        <View style={s.m12}><From ai note="Written by AI, from that copy only" /></View>
      </Screen>
    </App>
  );
}

const v = StyleSheet.create({
  frame: { borderRadius: rad.field, overflow: 'hidden' }, image: { position: 'absolute' }, cover: { position: 'absolute', borderRadius: rad.small }, center: { alignItems: 'center' },
  two: { flexDirection: 'row', gap: sp.s16, alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: sp.s16 }, own: { width: k.thumb }, sent: { alignItems: 'flex-end' }, tools: { gap: sp.s4 }, copyRow: { flexDirection: 'row', gap: sp.s16, alignItems: 'center', marginTop: sp.s16 },
});
