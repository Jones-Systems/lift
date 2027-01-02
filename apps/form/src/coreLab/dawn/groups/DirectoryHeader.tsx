import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Theme } from '../../contract';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';
import { DoorOpening } from './DirectoryOpening';
import { Scene } from './DirectoryScene';
import type { Landscape, Room } from './model';

/** A group's landscape across the whole width. The page below is its nearest hill. */
export function Header({ theme, art, faces, height, light, opening, aside, turned, children }: {
  theme: Theme; art: Landscape; faces?: Room['roster']; height: number; light?: number;
  /** Arrives through a door. */
  opening?: boolean; aside?: boolean; turned?: boolean; children?: ReactNode;
}) {
  const { short } = useRoom();
  return (
    <View style={styles.header}>
      <Scene theme={theme} art={art} ground={theme.paper} faces={faces} face={short ? door.face.headerShort : door.face.header}
        height={height} light={light} aside={aside} turned={turned}>{children}</Scene>
      {opening && <DoorOpening theme={theme} height={height} />}
    </View>
  );
}

const styles = StyleSheet.create({ header: { overflow: 'hidden' } });
