// Colours and light of the 3D people. Clothes are quiet and light enough to stand out on a deep background.
export type Wear = {
  skin: string; /** Where blood shows: cheeks, nose, ears, knuckles. */ warm: string; lips: string; hair: string; /** Hair at the temples. */ temple: string; brow: string; iris: string;
  tee: string; trousers: string; shoe: string; sole: string;
};
export const wear = {
  first: { skin: '#c99a78', warm: '#b8694f', lips: '#a8664f', hair: '#4b433d', temple: '#a39c93', brow: '#4d4038', iris: '#3d2c20', tee: '#dccdb2', trousers: '#87929a', shoe: '#6b5546', sole: '#e9e2d4' },
  second: { skin: '#8d624a', warm: '#7e4a38', lips: '#764539', hair: '#a9a6a1', temple: '#cfccc6', brow: '#43362f', iris: '#23170f', tee: '#a2a88c', trousers: '#6f7c89', shoe: '#d5cec0', sole: '#f0ebe0' },
  third: { skin: '#e0b698', warm: '#cd7f68', lips: '#b9705f', hair: '#a29c93', temple: '#cdc8bf', brow: '#887c70', iris: '#4a5a5e', tee: '#b3765c', trousers: '#9a9d92', shoe: '#4f6070', sole: '#ece6da' },
} satisfies Record<string, Wear>;

export const kit = { grip: '#c9ccca', weight: '#767c7c', weightEdge: '#8d9392', rail: '#b7aa96', wall: '#c9c1b3', wallFoot: '#b5ac9d', wood: '#a88f70', woodEdge: '#8f7a60' } as const;

/** Linear light, as red, green and blue. */
export const studio = {
  key: [1.0, 0.96, 0.9], sky: [0.4, 0.42, 0.44], ground: [0.21, 0.18, 0.15], back: [0.5, 0.53, 0.55],
  ink: '#0a1413', shade: 0.62,
} as const;
