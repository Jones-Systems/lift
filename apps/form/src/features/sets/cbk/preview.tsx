// The real page, drawn smaller. Previews are never pictures or invented screens: they are the same pieces with the same numbers.
import { View } from 'react-native';
import type { PieceId } from './data';
import { KitProvider, useKit } from './kit';
import { leads, type Arrangement } from './model';
import { Pieces } from './pieces';
import { gaps } from './tokens';

export function Mini({ arr, scale, height, from = 402, skip = 0, label, ring, onPiece, plain, bare }: {
  arr: Arrangement; scale: number; height: number; /** The width the page is laid out at. */ from?: number; /** How much of the top to leave out, so the part that matters shows. */ skip?: number; label: string; ring?: readonly PieceId[];
  /** Lets a single piece be pressed. */ onPiece?: (id: PieceId) => void; /** Standard text whatever the reader's size, so a whole page can be compared. */ plain?: boolean; /** The same page without anyone's numbers. */ bare?: boolean;
}) {
  const { style, skin, empty, look } = useKit(), tinted = leads(arr);
  return (
    <View {...({ dataSet: { preview: '1' } } as object)} accessible={!onPiece} accessibilityRole={onPiece ? undefined : 'image'} accessibilityLabel={onPiece ? undefined : label} style={{ width: from * scale, height, overflow: 'hidden', borderRadius: Math.min(26, from * scale * 0.13), backgroundColor: skin.bg, boxShadow: `0 0 0 1.5px ${skin.tint2}, ${skin.shadow}` }}>
      <View style={{ width: from, transform: [{ scale }], transformOrigin: 'top left', marginTop: -skip * scale }}>
        <KitProvider style={style} look={{ text: plain ? 'standard' : look.text }} empty={empty || !!bare} width={from}><View style={{ paddingTop: gaps.s26, backgroundColor: tinted ? skin.calm : undefined }} /><Pieces screen="today" arr={arr} still={!onPiece} onPiece={onPiece} ring={ring} /></KitProvider>
      </View>
    </View>
  );
}
