// The notes that go back and forth: the coach's on white paper, yours by hand on a blue slip.
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import type { ChatMessage } from '../core/model';
import { BrushButton, c, Doodle, InkDraw, paint, PaperCard, Reveal, sp, Stamp, Txt } from './kit';

export function Note({ message, latest, onOffer }: { message: ChatMessage; /** The newest answer: its offer is the one to act on. */ latest: boolean; onOffer: () => void }) {
  const { offer } = message;
  if (message.from === 'you') {
    return (
      <Reveal tilt={4} rise={28} style={styles.mine}>
        <PaperCard seed={message.id + 2} tilt={0.8} tone="sky" style={styles.slip}>
          <Txt role="handSmall" accessibilityLabel={`You wrote: ${message.text}`}>{message.text}</Txt>
        </PaperCard>
      </Reveal>
    );
  }
  return (
    <Reveal index={message.id ? 4 : 0} tilt={-1.6} rise={14} style={styles.theirs}>
      <PaperCard seed={message.id + 2} tilt={-0.5} tape={message.id === 0 ? 'left' : false} style={styles.letter}>
        <Txt accessibilityLabel={`Coach wrote: ${message.text}`}>{message.text}</Txt>
        {offer ? (
          <View style={styles.offer}>
            {offer.done
              ? <Stamp on fresh={latest} tilt={-3} ring={paint.sage.mid} style={styles.hug}><View style={styles.done}><Doodle name="check" size={22} color={paint.sage.deep} /><Txt role="label" color={paint.sage.deep} style={styles.shrink}>{offer.label}: done</Txt></View></Stamp>
              : <BrushButton variant={latest ? 'primary' : 'soft'} tone="sky" label={offer.label} onPress={onOffer} style={styles.hug} />}
          </View>
        ) : null}
        <View style={styles.signed}>
          <Txt role="handSmall" color={c.pencil}>Your coach</Txt>
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={56} height={16}><InkDraw d="M2 9C10 3 15 4 13 9C11 14 6 12 10 8C18 1 28 5 26 10C24 14 20 11 24 8C32 2 42 8 54 5" color={c.pencil} width={1.6} delay={message.id ? 420 : 200} duration={620} /></Svg>
          </View>
        </View>
      </PaperCard>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  mine: { alignSelf: 'flex-end', marginLeft: sp[56] },
  theirs: { alignSelf: 'flex-start', marginRight: sp[20] },
  slip: { paddingHorizontal: sp[16], paddingVertical: sp[10] },
  letter: { paddingHorizontal: sp[18], paddingTop: sp[18], paddingBottom: sp[10] },
  offer: { marginTop: sp[12] },
  hug: { alignSelf: 'flex-start' },
  done: { flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingVertical: sp[10], paddingRight: sp[8] },
  shrink: { flexShrink: 1 },
  signed: { flexDirection: 'row', alignItems: 'center', gap: sp[6], marginTop: sp[4] },
});
