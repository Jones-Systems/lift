// Gallery chrome tokens. The review bar, drawer and hub are development chrome around the product canvas, so they
// use one neutral studio palette that no direction uses: reviewers can always tell chrome from product.
export const galleryColor = {
  bar: '#15201d',
  barRaised: '#22302c',
  barBorder: '#34443f',
  barText: '#f4f7f5',
  barMuted: '#b9c6c1',
  selected: '#f4f7f5',
  onSelected: '#15201d',
  focus: '#9fd8c6',
  page: '#f6f6f4',
  card: '#ffffff',
  ink: '#1a1a1a',
  muted: '#4a4a4a',
  border: '#c9c9c4',
  pressed: '#edede9',
  notice: '#fff1cf',
  noticeText: '#5e3f0e',
  noticeBorder: '#e8cf8f',
  scrim: '#15201d66',
  transparent: '#00000000',
} as const;

export const galleryFont = {
  regular: 'AtkinsonNext400',
  semibold: 'AtkinsonNext600',
  bold: 'AtkinsonNext700',
} as const;

export const galleryType = {
  hubTitle: { fontSize: 28, lineHeight: 34 },
  section: { fontSize: 20, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 22 },
  small: { fontSize: 15, lineHeight: 21 },
  label: { fontSize: 13, lineHeight: 16 },
  tiny: { fontSize: 11, lineHeight: 14 },
  page: { fontSize: 18, lineHeight: 24 },
} as const;

export const galleryLayout = {
  gutter: 8,
  rowGap: 6,
  barRow: 44,
  segment: 36,
  iconButton: 40,
  radius: 10,
  innerRadius: 7,
  hairline: 1,
  focus: 2,
  drawerMaxWidth: 560,
  drawerMaxHeight: '88%',
  drawerPadding: 16,
  noticeMinHeight: 36,
  hubPadding: 24,
  hubGap: 20,
  hubCardPadding: 16,
  hubCardGap: 12,
  hubRadius: 12,
  choiceRadius: 8,
  choiceMinHeight: 44,
  choicePaddingX: 16,
  choicePaddingY: 12,
  hubMaxWidth: 720,
  /** Below this window width the review bar uses letters and short labels. */
  compactBelow: 560,
  /** Below this window width (320-class phones) the toggles and the notice use their shortest wording. */
  tinyBelow: 375,
  chromeMaxScale: 1.3,
  pill: 36,
  drawerLayer: 20,
  pillLayer: 30,
} as const;
