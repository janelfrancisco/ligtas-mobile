import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { readWithTimeout } from '@/services/readTimeout';

type QrImage = { toDataURL: (callback: (base64: string) => void, options?: object) => void };
function qrFilename(reference: string) {
  const filename = reference.replace(/[^a-zA-Z0-9-]/g, '');
  if (!filename) throw new Error('Unable to create the household QR image.');
  return 'LigTAS-' + filename + '.png';
}
async function qrImageData(image: QrImage | null) {
  if (!image) throw new Error('The QR image is not ready yet. Please try again.');
  return readWithTimeout(new Promise<string>((resolve, reject) => {
    image.toDataURL(base64 => base64 ? resolve(base64) : reject(new Error('Unable to create the household QR image.')), { width: 1024, height: 1024 });
  }));
}
async function qrImageFile(image: QrImage | null, reference: string) {
  if (!FileSystem.cacheDirectory) throw new Error('QR image saving is unavailable on this device.');
  const filename = qrFilename(reference), data = await qrImageData(image);
  const directory = FileSystem.cacheDirectory + 'household-qr/';
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const uri = directory + filename;
  await FileSystem.writeAsStringAsync(uri, data, { encoding: FileSystem.EncodingType.Base64 });
  return uri;
}
export async function shareHouseholdQr(image: QrImage | null, reference: string, title: string) {
  if (!image || !FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) throw new Error('QR image sharing is unavailable on this device.');
  const uri = await qrImageFile(image, reference);
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title + ' - ' + reference });
}
export async function downloadHouseholdQr(image: QrImage | null, reference: string) {
  if (Platform.OS === 'web') {
    const data = await qrImageData(image);
    const link = document.createElement('a');
    link.href = 'data:image/png;base64,' + data; link.download = qrFilename(reference);
    document.body.appendChild(link); link.click(); link.remove();
    return true;
  }
  const MediaLibrary = await import('expo-media-library');
  const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
  if (!permission.granted) throw new Error('Allow photo saving in Settings to download your household QR.');
  const { File, Paths } = await import('expo-file-system');
  const data = await qrImageData(image);
  const file = new File(Paths.cache, qrFilename(reference));
  try {
    file.create({ overwrite: true });
    file.write(data, { encoding: 'base64' });
    await MediaLibrary.Asset.create(file.uri);
    return true;
  } finally {
    try { if (file.exists) file.delete(); } catch { /* Cache cleanup must not change the save result. */ }
  }
}
