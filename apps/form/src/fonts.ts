import { useFonts } from 'expo-font';

/** Every family the shipped design (direction A) names. The app's first render waits for these. */
export const appFonts = {
  Bricolage700: require('../assets/fonts/Bricolage700.ttf'),
  AtkinsonNext400: require('../assets/fonts/AtkinsonNext400.ttf'),
  AtkinsonNext600: require('../assets/fonts/AtkinsonNext600.ttf'),
  AtkinsonNext700: require('../assets/fonts/AtkinsonNext700.ttf'),
};

/** Families named only by gallery directions B and C, loaded when the gallery opens. */
export const galleryFonts = {
  BarlowSemiCondensed600: require('../assets/fonts/BarlowSemiCondensed600.ttf'),
  BarlowSemiCondensed700: require('../assets/fonts/BarlowSemiCondensed700.ttf'),
  Atkinson400: require('../assets/fonts/Atkinson400.ttf'),
  Atkinson700: require('../assets/fonts/Atkinson700.ttf'),
  SchibstedGrotesk_400Regular: require('../assets/fonts/SchibstedGrotesk_400Regular.ttf'),
  SchibstedGrotesk_500Medium: require('../assets/fonts/SchibstedGrotesk_500Medium.ttf'),
  SchibstedGrotesk_600SemiBold: require('../assets/fonts/SchibstedGrotesk_600SemiBold.ttf'),
  SchibstedGrotesk_700Bold: require('../assets/fonts/SchibstedGrotesk_700Bold.ttf'),
  SchibstedGrotesk_800ExtraBold: require('../assets/fonts/SchibstedGrotesk_800ExtraBold.ttf'),
  SchibstedGrotesk_900Black: require('../assets/fonts/SchibstedGrotesk_900Black.ttf'),
  SchibstedGrotesk_500Medium_Italic: require('../assets/fonts/SchibstedGrotesk_500Medium_Italic.ttf'),
  IBMPlexMono_400Regular: require('../assets/fonts/IBMPlexMono_400Regular.ttf'),
  IBMPlexMono_500Medium: require('../assets/fonts/IBMPlexMono_500Medium.ttf'),
  IBMPlexMono_600SemiBold: require('../assets/fonts/IBMPlexMono_600SemiBold.ttf'),
};

function useLoadedFonts(fonts: Parameters<typeof useFonts>[0]): boolean {
  const [loaded, error] = useFonts(fonts);
  if (error) throw error;
  return loaded;
}

export const useFormFonts = (): boolean => useLoadedFonts(appFonts);
export const useGalleryFonts = (): boolean => useLoadedFonts(galleryFonts);
