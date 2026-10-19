export async function reportPhotoFile(uri: string): Promise<Blob> {
 const response = await fetch(uri);
 if (!response.ok) throw new Error('The selected photo could not be read. Please select it again.');
 return response.blob();
}
