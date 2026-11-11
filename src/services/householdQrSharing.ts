import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { readWithTimeout } from '@/services/readTimeout';

type QrImage = { toDataURL: (callback: (base64: string) => void, options?: object) => void };

export async function shareHouseholdQr(image: QrImage | null, reference: string, title: string) {
  if (!image || !FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) {
    throw new Error('QR image sharing is unavailable on this device.');
  }
  const data = await readWithTimeout(new Promise<string>((resolve, reject) => {
    image.toDataURL((base64) => {
      if (base64) resolve(base64);
      else reject(new Error('Unable to create the household QR image.'));
    }, { width: 1024, height: 1024 });
  }));
  const directory = `${FileSystem.cacheDirectory}household-qr/`;
  const filename = reference.replace(/[^a-zA-Z0-9-]/g, '');
  if (!filename) throw new Error('Unable to create the household QR image.');
  const uri = `${directory}LigTAS-${filename}.png`;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  await FileSystem.writeAsStringAsync(uri, data, { encoding: FileSystem.EncodingType.Base64 });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: `${title} · ${reference}` });
}
