import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { generateId } from '@/db/id';

const PHOTOS_DIR_NAME = 'photos';
const MAX_PHOTO_WIDTH = 1440;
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
  originalWidth?: number,
): Promise<SavedLocalPhoto> {
  const context = ImageManipulator.manipulate(sourceUri);
  if (!originalWidth || originalWidth > MAX_PHOTO_WIDTH) {
    context.resize({ width: MAX_PHOTO_WIDTH });
  }

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    compress: PHOTO_COMPRESS_QUALITY,
    format: SaveFormat.JPEG,
  });

  const fileName = `${generateId()}.jpg`;
  const photosDir = getPhotosDirectory();
  const destination = new File(photosDir, fileName);
  const tempFile = new File(saved.uri);
  tempFile.copy(destination);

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
    const saved = await saveImageLocally(asset.uri, asset.width);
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
    const saved = await saveImageLocally(asset.uri, asset.width);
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
