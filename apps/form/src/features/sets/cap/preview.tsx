// The real page, drawn smaller. Previews are never pictures or invented screens: they are the same pieces with the same numbers.
import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import { KitProvider, useKit } from './kit';
import { leads, type Arrangement, type ScreenId } from './model';
import type { PieceId } from './data';
import { Pieces } from './pieces';
import { gaps, radii } from './tokens';

export function Mini({ arr, screen = 'today', scale, height, from = 402, label, ring, onHeight, children, onPiece, plain, around, numbers }: { /** Sample numbers even for a new account. */ numbers?: boolean; around?: ComponentProps<typeof Pieces>['around']; /** Standard text whatever the reader's size, so a whole page can be compared. */ plain?: boolean; arr: Arrangement; screen?: ScreenId; scale: number; height: number; /** The width the page is laid out at. */ from?: number; label: string; ring?: readonly PieceId[]; onHeight?: (id: PieceId, h: number) => void; children?: ReactNode; onPiece?: (id: PieceId) => void }) {
  const { style, skin, empty, look } = useKit(), tinted = screen === 'today' && leads(arr);
  return (
    <View {...({ dataSet: { preview: '1' } } as object)} accessible={!onPiece} accessibilityRole={onPiece ? undefined : 'image'} accessibilityLabel={onPiece ? undefined : label} style={{ width: from * scale, height, overflow: 'hidden', borderRadius: radii.s26, backgroundColor: skin.bg, boxShadow: `0 0 0 1.5px ${skin.tint2}, ${skin.shadow}` }}>
      <View style={{ width: from, transform: [{ scale }], transformOrigin: 'top left' }}>
        <KitProvider style={style} look={{ ...arr.look, text: plain ? 'standard' : look.text }} empty={empty && !numbers} width={from}><View style={{ paddingTop: gaps.s26, backgroundColor: tinted ? skin.calm : undefined }} /><Pieces screen={screen} arr={arr} still={!onPiece} onPiece={onPiece} ring={ring} onHeight={onHeight} around={around} /></KitProvider>
      </View>
      {children}
    </View>
  );
}
