import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { WelcomeProps } from '../contract';
import { Button, Page, Txt, useLarge } from './kit';
import { p } from './pace.tokens';
import { Masthead } from './print';
import { previewText } from './textSize';
import { w } from './welcome.tokens';
import { SunriseLap } from './welcomeLap';

/** First hello: a morning stroll round the lap, a warm line and a way in. */
export function Welcome({ reduced, onStart, onQuick, onSignIn }: WelcomeProps) {
  const screen = useWindowDimensions();
  const [room, setRoom] = useState({ width: Math.min(screen.width, 440), height: screen.height });
  const large = useLarge();
  const small = room.height < 720;
  const narrow = room.width < w.narrow;
  const height = Math.round(room.height * (large ? w.scene.large : small ? w.scene.small : w.scene.share)) - (small ? 0 : w.scene.topBar / 2);
  const figure = Math.min(room.width * 0.66, height * (small ? w.athlete.small : w.athlete.share));
  const [fontSize, lineHeight] = (small || large ? w.type.small : narrow ? w.type.narrow : w.type.headline).map(size => size * previewText);
  return (
    <View style={s.fill} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height) setRoom({ width: layout.width, height: layout.height });
    }}>
      <Page style={s.page} foot={(
        <View style={s.foot}>
          <Button label="Get started" onPress={onStart} testID="pace-start" />
          <Button kind="plain" label="Have a look around" onPress={onQuick} testID="pace-quick" />
        </View>
      )}>
        <View style={s.top}>
          <Masthead title="Form" />
          <Button kind="plain" label="Sign in" onPress={onSignIn} testID="pace-sign-in" style={s.sign} />
        </View>
        <View style={[s.scene, { marginTop: -w.scene.topBar }]}>
          <SunriseLap key={`${room.width}-${Math.round(height / 40)}`} width={room.width} height={height + w.scene.topBar} figure={figure} reduced={reduced} />
        </View>
        <View style={s.words}>
          <Txt role="hero" header center style={{ fontSize, lineHeight }}>{'Get stronger\nat your own pace'}</Txt>
          <Txt role={small || narrow ? 'detail' : 'body'} center color={p.theme.muted}>Short, friendly workouts that fit your week.</Txt>
        </View>
      </Page>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, gap: 0, paddingBottom: p.space.s },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: p.size.touch, zIndex: 1 },
  sign: { marginRight: -p.space.ml },
  scene: { marginHorizontal: -p.space.l },
  words: { flexGrow: 1, justifyContent: 'center', gap: p.space.s, marginTop: -w.scene.tuck },
  foot: { gap: p.space.xxs },
});
