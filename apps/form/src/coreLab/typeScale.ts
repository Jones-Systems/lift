import { Platform, useWindowDimensions } from 'react-native';

// The offline comparison scales type inside each sandbox. Native screens use Dynamic Type.
function comparisonScale(): number | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.location.href !== 'about:srcdoc') return null;
  const query = document.getElementById('root')?.getAttribute('data-form-preview');
  if (!query) return null;
  const percent = new URLSearchParams(query).get('text');
  return percent === '200' ? 2 : percent === '150' ? 1.5 : 1;
}
const previewScale = comparisonScale();

export function useStudioFontScale(): number {
  const { fontScale } = useWindowDimensions();
  return previewScale ?? fontScale ?? 1;
}
