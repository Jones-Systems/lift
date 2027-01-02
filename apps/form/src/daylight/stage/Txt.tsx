// Words that sit inside a shape stop growing where the shape ends. The same words are always there at full size further up the panel.
import { TextScaleOverride } from '../../variants/a/theme';
import { Txt as Words, type TxtProps } from '../../whole/kit';
import { useLook } from '../../whole/look';

export function Txt({ maxFontSizeMultiplier: most, ...rest }: TxtProps) {
  const { scale } = useLook();
  return typeof most === 'number' && scale > most ? <TextScaleOverride fontScale={most}><Words {...rest} /></TextScaleOverride> : <Words {...rest} maxFontSizeMultiplier={most ?? undefined} />;
}
