import { useEffect, useRef, useState } from 'react';
import { Dimensions, type View } from 'react-native';

/** True once the piece has come into view. Checks a few times a second and stops as soon as it is seen. */
export function useSeen(skip: boolean) {
  const ref = useRef<View>(null);
  const [seen, setSeen] = useState(skip);
  useEffect(() => {
    if (seen) return;
    const look = () => ref.current?.measureInWindow((_x, y, _w, h) => {
      if (h > 0 && y < Dimensions.get('window').height * 0.94 && y + h > 0) setSeen(true);
    });
    const timer = setInterval(look, 180);
    look();
    return () => clearInterval(timer);
  }, [seen]);
  return { ref, seen };
}
