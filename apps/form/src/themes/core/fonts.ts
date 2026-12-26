// Fonts only these two themes use, loaded with the app's own when one of them is showing. Both families are OFL; the
// licenses sit beside the files.
import { variantTheme } from '../../features/shared/tokens';

const FONTS: Record<string, Record<string, number>> = {
  '07': {
    Lexend400: require('../../../assets/theme-fonts/Lexend_400Regular.ttf'),
    Lexend600: require('../../../assets/theme-fonts/Lexend_600SemiBold.ttf'),
    Lexend800: require('../../../assets/theme-fonts/Lexend_800ExtraBold.ttf'),
  },
  '08': {
    Fraunces600: require('../../../assets/theme-fonts/Fraunces_600SemiBold.ttf'),
    Caveat700: require('../../../assets/theme-fonts/Caveat_700Bold.ttf'),
  },
};
export const themeFonts: Record<string, number> = (variantTheme && FONTS[variantTheme.id]) || {};
