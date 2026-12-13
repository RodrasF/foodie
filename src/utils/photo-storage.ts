import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { generateId } from '@/db/id';

const PHOTOS_DIR_NAME = 'photos';
const MAX_PHOTO_EDGE = 1440;
const PHOTO_COMPRESS_QUALITY = 0.82;

export interface SavedLocalPhoto {
  relativePath: string;
  width: number;
  height: number;
}

export function getPhotosDirectory(): Directory {
  const dir = new Directory(Paths.document, PHOTOS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function resolvePhotoUri(relativePath: string): string {
  if (/^(file|content|https?):\/\//i.test(relativePath)) {
    return relativePath;
  }
  const segments = relativePath.split('/').filter(Boolean);
  return new File(Paths.document, ...segments).uri;
}

export async function saveImageLocally(
  sourceUri: string,
): Promise<SavedLocalPhoto> {
  const context = ImageManipulator.manipulate(sourceUri, {
    maxWidth: MAX_PHOTO_EDGE,
    maxHeight: MAX_PHOTO_EDGE,
  });
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | null = null;
  let saved: Awaited<
    ReturnType<Awaited<ReturnType<typeof context.renderAsync>>['saveAsync']>
  >;

  try {
    rendered = await context.renderAsync();
    saved = await rendered.saveAsync({
      compress: PHOTO_COMPRESS_QUALITY,
      format: SaveFormat.JPEG,
    });
  } finally {
    rendered?.release();
    context.release();
  }

  const fileName = `${generateId()}.jpg`;
  const photosDir = getPhotosDirectory();
  const destination = new File(photosDir, fileName);
  const tempFile = new File(saved.uri);

  await tempFile.copy(destination, { overwrite: true });

  if (!destination.exists) {
    throw new Error('Could not save photo to local storage.');
  }

  try {
    tempFile.delete();
  } catch {
    // Non-fatal: temp cache file can be reclaimed by OS
  }

  return {
    relativePath: `${PHOTOS_DIR_NAME}/${fileName}`,
    width: saved.width,
    height: saved.height,
  };
}

export async function pickAndSavePhotos(
  mode: 'library' | 'camera',
): Promise<SavedLocalPhoto[]> {
  if (mode === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Camera permission was not granted');
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (result.canceled || !result.assets?.length) {
      return [];
    }
    const asset = result.assets[0];
    const saved = await saveImageLocally(asset.uri);
    return [saved];
  }

  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo library permission was not granted');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: 8,
    quality: 0.9,
  });
  if (result.canceled || !result.assets?.length) {
    return [];
  }

  const savedPhotos: SavedLocalPhoto[] = [];
  for (const asset of result.assets) {
    const saved = await saveImageLocally(asset.uri);
    savedPhotos.push(saved);
  }
  return savedPhotos;
}

export function deleteLocalPhoto(relativePath: string): void {
  try {
    const segments = relativePath.split('/').filter(Boolean);
    const file = new File(Paths.document, ...segments);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore missing or already-removed files
  }
}
