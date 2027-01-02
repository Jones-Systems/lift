// One finished picture, exactly as it would leave Form. It is drawn the same at any size, so what is on screen is all of it.
import { StyleSheet, View } from 'react-native';
import { ClipPath, Defs, G, Rect, Svg } from 'react-native-svg';
import { useId } from 'react';
import type { Theme } from '../../contract';
import { out } from './outside.tokens';
import { listed, ListFigures, ListPicture } from './OutsideList';
import { describe, type Look, type Place, type Shape, type Shown } from './OutsideModel';
import { PhotoPicture } from './OutsidePhoto';
import { Sunrise } from './OutsideSunrise';

export const ratioOf = (shape: Shape) => out[shape] / out.wide;

export function Picture({ theme, look, shape, place, shown, photo, width, arriving = false, hidden = false }: {
  theme: Theme; look: Look; shape: Shape; place: Place; shown: Shown; photo?: string; width: number;
  /** Opens its rays once. */
  arriving?: boolean;
  /** Waiting at the side, where it is not read out. */
  hidden?: boolean;
}) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const height = width * ratioOf(shape);
  return (
    <View accessible={!hidden} accessibilityRole="image" accessibilityLabel={describe(shown, look, place, !!photo, listed(shown, shape))} testID={`outside-picture-${look}`}
      accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'yes'} aria-hidden={hidden || undefined}
      style={[styles.picture, { width, height }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${out.wide} ${out[shape]}`} aria-hidden>
        <Defs><ClipPath id={`picture${id}`}><Rect width={out.wide} height={out[shape]} /></ClipPath></Defs>
        <G clipPath={`url(#picture${id})`}>
          {look === 'sunrise' ? <Sunrise theme={theme} shown={shown} shape={shape} arriving={arriving} />
            : look === 'photo' ? <PhotoPicture theme={theme} shown={shown} shape={shape} place={place} photo={photo} />
              : <ListPicture theme={theme} shown={shown} shape={shape} />}
        </G>
      </Svg>
      {look === 'list' && <ListFigures theme={theme} shown={shown} shape={shape} scale={width / out.wide} />}
    </View>
  );
}

const styles = StyleSheet.create({ picture: { borderRadius: out.page.radius, overflow: 'hidden' } });
