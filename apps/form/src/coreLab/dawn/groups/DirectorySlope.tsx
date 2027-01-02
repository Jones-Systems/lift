import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';

/** A sunlit slope from edge to edge, for the part of a page that belongs to someone. */
export function Slope({ children }: { children: ReactNode }) {
  const { gutter } = useRoom();
  return (
    <View style={{ marginHorizontal: -gutter }}>
      <Svg style={styles.crest} width="100%" height={door.slope} viewBox="0 0 360 30" preserveAspectRatio="none">
        <Path d="M0 26C52 8 110 0 176 4S292 27 360 9V31H0Z" fill={crew.color.warmSoft} />
      </Svg>
      <View style={[styles.slope, { paddingHorizontal: gutter }]}>{children}</View>
      <Svg style={styles.foot} width="100%" height={door.slope} viewBox="0 0 360 30" preserveAspectRatio="none">
        <Path d="M0 -1H360V12C300 34 236 27 172 16S52 6 0 22Z" fill={crew.color.warmSoft} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  crest: { marginBottom: -door.crestDrop },
  slope: { backgroundColor: crew.color.warmSoft, gap: v3.space.s8, paddingTop: v3.space.s4 },
  foot: { marginTop: -door.crestDrop },
});
