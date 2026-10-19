import { File } from 'expo-file-system';
/** Expo SDK 57 fetch accepts a File with bytes(), rather than an RN URI descriptor. */
export async function reportPhotoFile(uri: string): Promise<Blob> {
 const file = new File(uri);
 if (!file.exists) throw new Error('The selected photo is no longer available. Please select it again.');
 return file;
}
