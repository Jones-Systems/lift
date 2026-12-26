export const clinical = { page: '#F2F6FA', steel: '#3F617F' };
export const choose = {
  intro: { marginTop: 6, marginBottom: 16 },
  pair: { flexDirection: 'row', gap: 16 },
  frame: { height: 286, borderWidth: 1.5, overflow: 'hidden' }, frameOn: { borderWidth: 3 },
  page: { width: 390, height: 900, transformOrigin: 'left top' },
  tick: { position: 'absolute', right: 9, bottom: 9, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  name: { marginTop: 10 }, more: { marginTop: 12, marginBottom: 14 },
  other: { flexDirection: 'row', alignItems: 'center', gap: 16, opacity: 1 },
  plate: { width: 76, height: 72, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 9, borderRadius: 12, overflow: 'hidden' },
  plateTop: { position: 'absolute', left: 0, right: 0, top: 0, height: 20 },
} as const;
