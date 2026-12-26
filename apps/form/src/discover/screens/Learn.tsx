import React from 'react';
import { View } from 'react-native';
import { Words } from '../theme';
export function Learn({ site }: { site: boolean }) { return <View><Words>{String(site)}</Words></View>; }
