// What the address asks for. Without `report=2` none of this exists and the app is exactly as it was.
import { Platform } from 'react-native';

export type Asked = { on: boolean; /** A moment to open straight away. */ step: string | null; /** Parts to mark in it, by their codes or names. */ mark: string[]; /** Ready-made words. */ words: string | null };
export function asked(): Asked {
  const query = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : '');
  return { on: query.get('report') === '2', step: query.get('step'), mark: (query.get('mark') ?? '').split(',').filter(Boolean), words: query.get('wrote') };
}
