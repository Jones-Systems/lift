import { Asset } from 'expo-asset';

export const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the preview as a browser without 3D drawing sees it. */
export const off = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return true; } };
