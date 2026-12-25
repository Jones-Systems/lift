import { Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import type { ExportReceipt } from './contracts';

const folder = () => new Directory(Paths.cache, 'account-export');
/** Removes a file that is still here because Form closed while it was being shared. */
export function clearExportFiles(): void {
  const held = folder();
  if (held.exists) held.delete();
}
/** Offers the export in the share sheet, which includes Save to Files. Form's own copy is gone afterwards. */
export async function shareExport(receipt: ExportReceipt): Promise<'delivered' | 'cancelled'> {
  clearExportFiles();
  try {
    folder().create();
    const file = new File(folder(), `form-export-${new Date(receipt.manifest.snapshotAtMs).toISOString().slice(0, 10)}.json`);
    file.create();
    file.write(JSON.stringify(receipt));
    return (await Share.share({ url: file.uri })).action === Share.dismissedAction ? 'cancelled' : 'delivered';
  } finally {
    // What is left is removed at the next start.
    try { clearExportFiles(); } catch { /* The person already has their answer. */ }
  }
}
