import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { s } from '../../groups/ui';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import type { News } from './model';
import { Rise } from './motion';

/** Crew news as stops along a small winding path. */
export function TogetherNews({ theme, news }: { theme: Theme; news: News[] }) {
  return (
    <View style={styles.trail}>
      {news.map((item, i) => (
        <Rise key={item.id} index={i} tilt={-2} style={i % 2 === 1 && styles.aside}>
          <View style={styles.stop}>
            {i > 0 && (
              <View style={[styles.path, { left: i % 2 ? -together.news.step + 10 : 10 }]} pointerEvents="none">
                <Svg width={34} height={26} viewBox="0 0 34 26">
                  <Path d={i % 2 ? 'M6 0C6 14 24 10 26 26' : 'M28 0C28 14 10 10 8 26'} stroke={crew.color.sunDeep} strokeWidth={3} strokeDasharray="1 7" strokeLinecap="round" fill="none" />
                </Svg>
              </View>
            )}
            <View style={[styles.mark, { backgroundColor: crew.color.warm }]}><Icon name={item.icon} size={21} color={theme.ink} /></View>
            <View style={s.shrink}>
              <Words theme={theme}>{item.text}</Words>
              <Words theme={theme} role="note" color={theme.muted}>{item.when}</Words>
            </View>
          </View>
        </Rise>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  trail: { gap: v3.space.s24, alignSelf: 'center', width: '100%', maxWidth: together.max },
  aside: { marginLeft: together.news.step },
  stop: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12 },
  path: { position: 'absolute', bottom: '100%' },
  mark: { width: together.news.mark, height: together.news.mark, borderRadius: together.news.mark, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
