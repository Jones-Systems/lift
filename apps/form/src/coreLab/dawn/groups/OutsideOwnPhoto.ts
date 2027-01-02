// Someone's own photo, for as long as this page is open. It is read from their device by the browser and goes nowhere else.
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export function useOwnPhoto() {
  const [photo, setPhoto] = useState<string>();
  const held = useRef<string>(undefined);
  const able = Platform.OS === 'web' && typeof document !== 'undefined' && typeof URL !== 'undefined' && !!URL.createObjectURL;
  const keep = (next?: string) => {
    if (held.current) URL.revokeObjectURL(held.current);
    held.current = next;
    setPhoto(next);
  };
  // Leaving the page lets go of it.
  useEffect(() => () => { if (held.current) URL.revokeObjectURL(held.current); }, []);
  const pick = () => {
    if (!able) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => { const file = input.files?.[0]; if (file?.type.startsWith('image/')) keep(URL.createObjectURL(file)); };
    input.click();
  };
  return { photo, able, pick, clear: () => keep() };
}
