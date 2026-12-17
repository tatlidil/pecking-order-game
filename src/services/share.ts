// Share a result card: native share sheet (image + text) on iOS, Web Share / clipboard on the web.
// Nothing leaves the device unless the player picks a destination in the system share sheet.
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Directory, Filesystem } from '@capacitor/filesystem';

const native = Capacitor.isNativePlatform();

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export async function shareResult(textBody: string, image?: HTMLCanvasElement): Promise<ShareOutcome> {
  try {
    if (native) {
      const files: string[] = [];
      if (image) {
        const data = image.toDataURL('image/png').split(',')[1];
        const w = await Filesystem.writeFile({ path: 'pecking-order.png', data, directory: Directory.Cache });
        files.push(w.uri);
      }
      try {
        await Share.share({ text: textBody, files: files.length ? files : undefined, dialogTitle: 'Share your flock' });
      } finally {
        // The card shows player names: do not leave it lying in Caches.
        if (files.length) await Filesystem.deleteFile({ path: 'pecking-order.png', directory: Directory.Cache }).catch(() => {});
      }
      return 'shared';
    }
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share) {
      const data: ShareData = { text: textBody };
      if (image) {
        const blob = await new Promise<Blob | null>((r) => image.toBlob(r, 'image/png'));
        if (blob) {
          const file = new File([blob], 'pecking-order.png', { type: 'image/png' });
          if (nav.canShare?.({ files: [file] })) data.files = [file];
        }
      }
      await nav.share(data);
      return 'shared';
    }
    await navigator.clipboard.writeText(textBody);
    return 'copied';
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (/cancel|abort/i.test(msg)) return 'cancelled';
    try {
      await navigator.clipboard.writeText(textBody);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
}
