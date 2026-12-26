import React from 'react';
import { View } from 'react-native';
import { Words } from '../theme';
export function MovementScreen({ id }: { id: string }) { return <View><Words>{id}</Words></View>; }
