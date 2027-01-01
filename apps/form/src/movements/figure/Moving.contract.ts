export type MovingProps = {
  /** The movement's id. */ id: string;
  /** Width and height of the picture. */ size: number;
  /** Off shows the clearest moment and does no work. A picture that is scrolled away stops by itself. */ playing: boolean;
};
/** Above this size a picture uses the sharper sheet. */
export const SMALL = 84;
