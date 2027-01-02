// The last look: the same picture once more, and the plain ways it could go. In this demo none of them does anything.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { crew } from './crew.tokens';
import { useRoom } from './DirectoryFrame';
import { Words } from './lettering';
import { out } from './outside.tokens';
import { OutsideGlyph } from './OutsideGlyph';
import type { Look, Place, Shape, Shown } from './OutsideModel';
import { Picture } from './OutsidePicture';
import { Framed, useStageSize } from './OutsideStage';

const { page } = out;
export const ways = ['messages', 'story', 'save', 'copy'] as const;
export type Way = typeof ways[number];
const named: Record<Way, { label: string; spoken: string; would: string }> = {
  messages: { label: 'Messages', spoken: 'Send it in a message', would: 'This is how it would look in a message.' },
  story: { label: 'A story', spoken: 'Post it as a story', would: 'Your story app would open with this picture.' },
  save: { label: 'Save', spoken: 'Save the picture', would: 'The picture would go to your photos.' },
  copy: { label: 'Copy', spoken: 'Copy the picture', would: 'You could then paste the picture anywhere.' },
};

/** The picture where it goes: small, in the middle of a conversation. */
function Thread({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  // With large text there is only room for what was asked and the picture.
  const { large, short } = useRoom();
  return (
    <View style={styles.thread}>
      <View style={[styles.bubble, { backgroundColor: theme.card }]} accessible accessibilityLabel="Sample message: Did you get your workout in?">
        <Words theme={theme}>Did you get your workout in?</Words>
      </View>
      <View style={styles.mine}>{children}</View>
      {!large && !short && (
        <View style={[styles.bubble, { backgroundColor: theme.card }]} accessible accessibilityLabel="Sample answer: Look at you!">
          <Words theme={theme}>Look at you!</Words>
        </View>
      )}
    </View>
  );
}

export function SendStage({ theme, way, look, shape, place, shown, photo }: {
  theme: Theme; way?: Way; look: Look; shape: Shape; place: Place; shown: Shown; photo?: string;
}) {
  const { area, picture, measure } = useStageSize(shape);
  const small = Math.min(page.thread.picture, Math.max(70, (area.height - 150) / (shape === 'tall' ? out.tall / out.wide : 1)));
  const width = way === 'messages' ? small : picture;
  const drawn = (
    <Framed width={width} shape={shape}>
      <Picture theme={theme} look={look} shape={shape} place={place} shown={shown} photo={photo} width={width} />
    </Framed>
  );
  return (
    <View style={styles.stage} onLayout={event => measure(event.nativeEvent.layout)}>
      {way === 'messages' ? <Thread theme={theme}>{drawn}</Thread> : drawn}
    </View>
  );
}

export function Ways({ theme, way, choose }: { theme: Theme; way?: Way; choose(way: Way): void }) {
  const { narrow } = useRoom();
  const size = narrow ? page.waySmall : page.way;
  return (
    <View style={styles.close}>
      <View style={styles.ways}>
        {ways.map(item => {
          const on = item === way;
          const color = on ? theme.onAction : theme.action;
          return (
            <PressFeedback key={item} accessibilityLabel={`${named[item].spoken}. Sample only.`} {...choiceProps('checkbox', on, () => choose(item))} style={[styles.way, { minWidth: narrow ? page.wayMinSmall : page.wayMin }]}>
              <View style={[styles.orb, { width: size, height: size, borderRadius: size / 2, backgroundColor: on ? theme.action : theme.soft }]}>
                {item === 'messages' ? <Icon name="message-circle" size={26} color={color} /> : item === 'copy' ? <Icon name="copy" size={25} color={color} />
                  : <OutsideGlyph name={item === 'story' ? 'story' : 'download'} size={26} color={color} />}
              </View>
              <Words theme={theme} role={on ? 'noteStrong' : 'note'} style={styles.center}>{named[item].label}</Words>
            </PressFeedback>
          );
        })}
      </View>
      <View accessibilityLiveRegion="polite" aria-live="polite">
        <Words theme={theme} role="strong" style={styles.center}>{way ? named[way].would : 'Pick a way to see what would happen.'}</Words>
        <Words theme={theme} role="note" color={theme.muted} style={styles.center}>This is a demo. Nothing is sent, posted, saved or copied.</Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center', justifyContent: 'center', paddingTop: page.top, paddingBottom: page.bottom, overflow: 'hidden' },
  close: { gap: page.gapRow },
  center: { textAlign: 'center' },
  ways: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', rowGap: page.gapSmall },
  way: { alignItems: 'center', gap: page.gapSmall },
  orb: { alignItems: 'center', justifyContent: 'center' },
  thread: { alignSelf: 'stretch', gap: page.thread.gap, paddingHorizontal: page.pill },
  bubble: { alignSelf: 'flex-start', borderRadius: page.thread.radius, borderBottomLeftRadius: page.thread.tail, paddingHorizontal: page.thread.pad, paddingVertical: page.gapRow,
    borderWidth: page.line, borderColor: crew.color.sandDeep },
  mine: { alignSelf: 'flex-end' },
});
