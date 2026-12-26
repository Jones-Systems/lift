import React from 'react';
import { View } from 'react-native';
import { Words } from '../theme';
export function ArticleScreen({ slug, site }: { slug: string; site: boolean }) { return <View><Words>{slug}{String(site)}</Words></View>; }
