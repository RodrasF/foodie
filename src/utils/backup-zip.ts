import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  createBackupArchive,
  inspectBackupArchive,
  normalizeSafePhotoPath,
  restoreBackupArchive,
  type BackupArchiveStats,
  type BackupRestoreMode,
  type PhotoBinaryStore,
  type RestoreBackupResult,
  type SqlDriver,
} from '@/db';
import { getPhotosDirectory } from '@/utils/photo-storage';

export function createExpoPhotoBinaryStore(): PhotoBinaryStore {
  return {
    async readPhotoBytes(relativePath: string): Promise<Uint8Array | null> {
      const safePath = normalizeSafePhotoPath(relativePath);
      const segments = safePath.split('/').filter(Boolean);
      const file = new File(Paths.document, ...segments);
      if (!file.exists) {
        return null;
      }
      return file.bytes();
    },

    async writePhotoBytes(
      relativePath: string,
      bytes: Uint8Array,
    ): Promise<void> {
      const safePath = normalizeSafePhotoPath(relativePath);
      getPhotosDirectory();
      const segments = safePath.split('/').filter(Boolean);
      const file = new File(Paths.document, ...segments);
      file.create({ intermediates: true, overwrite: true });
      await file.write(bytes);
    },

    async deletePhoto(relativePath: string): Promise<void> {
      try {
        const safePath = normalizeSafePhotoPath(relativePath);
        const segments = safePath.split('/').filter(Boolean);
        const file = new File(Paths.document, ...segments);
        if (file.exists) {
          file.delete();
        }
      } catch {
        // Ignore already-deleted or invalid paths
      }
    },
  };
}

export interface SaveToDeviceResult {
  fileName: string;
  folderName: string;
  fileUri: string;
  stats: BackupArchiveStats;
}

function formatFolderDisplayName(rawName: string): string {
  try {
    const decoded = decodeURIComponent(rawName);
    const afterColon = decoded.includes(':')
      ? decoded.slice(decoded.lastIndexOf(':') + 1)
      : decoded;
    return afterColon.trim() || 'selected folder';
  } catch {
    return rawName || 'selected folder';
  }
}

function isPickerCanceledError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return /cancel/i.test(error.message);
}

/**
 * Prompts the user to pick a device folder via Android Storage Access Framework
 * and writes `foodie-backup-YYYY-MM-DD.zip` directly into that folder.
 * Returns null if the user cancels the folder picker.
 */
export async function saveBackupZipToDevice(
  driver: SqlDriver,
): Promise<SaveToDeviceResult | null> {
  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (err) {
    if (isPickerCanceledError(err)) {
      return null;
    }
    throw err;
  }

  const archive = await createBackupArchive(
    driver,
    createExpoPhotoBinaryStore(),
  );
  const destinationFile = directory.createFile(
    archive.fileName,
    'application/zip',
  );
  await destinationFile.write(archive.zipBytes);

  return {
    fileName: destinationFile.name || archive.fileName,
    folderName: formatFolderDisplayName(directory.name),
    fileUri: destinationFile.uri,
    stats: archive.stats,
  };
}

export interface ExportShareResult {
  fileName: string;
  fileUri: string;
  stats: BackupArchiveStats;
  shared: boolean;
}

export async function exportBackupZipToShare(
  driver: SqlDriver,
): Promise<ExportShareResult> {
  const archive = await createBackupArchive(
    driver,
    createExpoPhotoBinaryStore(),
  );
  const outFile = new File(Paths.cache, archive.fileName);
  outFile.create({ intermediates: true, overwrite: true });
  await outFile.write(archive.zipBytes);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(outFile.uri, {
      mimeType: 'application/zip',
      dialogTitle: 'Share Foodie Backup',
      UTI: 'public.zip-archive',
    });
  }

  return {
    fileName: archive.fileName,
    fileUri: outFile.uri,
    stats: archive.stats,
    shared: canShare,
  };
}

export interface PickedBackupArchive {
  fileName: string;
  zipBytes: Uint8Array;
  stats: BackupArchiveStats;
}

export async function pickBackupZipArchive(): Promise<PickedBackupArchive | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/zip',
      'application/x-zip-compressed',
      'application/octet-stream',
      '*/*',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];
  const file = new File(asset.uri);
  const zipBytes = await file.bytes();
  const stats = inspectBackupArchive(zipBytes);

  return {
    fileName: asset.name ?? 'foodie-backup.zip',
    zipBytes,
    stats,
  };
}

export async function applyPickedBackupArchive(
  driver: SqlDriver,
  zipBytes: Uint8Array,
  mode: BackupRestoreMode,
): Promise<RestoreBackupResult> {
  return restoreBackupArchive(
    driver,
    zipBytes,
    mode,
    createExpoPhotoBinaryStore(),
  );
}
