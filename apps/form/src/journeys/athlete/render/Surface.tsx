import React, { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import type { SurfaceProps } from './playback';

// The Expo entry point resolves its native module during import. Keep clients
// built without the view manager on the same still path as a lost GL context.
function nativeView() {
  try {
    return (require('expo-gl') as typeof import('expo-gl')).GLView;
  } catch {
    return null;
  }
}
const GLView = nativeView();

export function Surface({ ready, fail }: SurfaceProps) {
  const started = useRef(false);
  useEffect(() => {
    if (!GLView) return fail();
    const timer = setTimeout(() => { if (!started.current) fail(); }, 3000);
    return () => clearTimeout(timer);
  }, [fail]);

  function created(gl: ExpoWebGLRenderingContext) {
    started.current = true;
    ready({ gl, present: () => gl.endFrameEXP() });
  }
  return GLView ? <GLView style={StyleSheet.absoluteFill} msaaSamples={4} onContextCreate={created} /> : null;
}
