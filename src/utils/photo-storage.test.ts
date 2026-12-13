import { resolvePhotoUri, saveImageLocally } from './photo-storage';

interface MockFsState {
  events: string[];
  existingFiles: Set<string>;
  existingDirs: Set<string>;
  copyDelayResolve: (() => void) | null;
  skipCreateDestOnCopy: boolean;
}

interface MockManipulatorState {
  releaseContext: jest.Mock;
  releaseRendered: jest.Mock;
  saveAsync: jest.Mock;
  renderAsync: jest.Mock;
  manipulate: jest.Mock;
}

jest.mock('expo-file-system', () => {
  const state: MockFsState = {
    events: [],
    existingFiles: new Set<string>(),
    existingDirs: new Set<string>(),
    copyDelayResolve: null,
    skipCreateDestOnCopy: false,
  };

  function joinUri(parts: (string | { uri: string })[]): string {
    return parts
      .map((part) => (typeof part === 'string' ? part : part.uri))
      .map((segment, index) =>
        index === 0
          ? segment.replace(/\/+$/, '')
          : segment.replace(/^\/+|\/+$/g, ''),
      )
      .filter(Boolean)
      .join('/');
  }

  class MockDirectory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = joinUri(parts);
    }
    get exists(): boolean {
      return state.existingDirs.has(this.uri);
    }
    create(): void {
      state.existingDirs.add(this.uri);
    }
  }

  class MockFile {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = joinUri(parts);
    }
    get exists(): boolean {
      return state.existingFiles.has(this.uri);
    }
    async copy(destination: MockFile): Promise<void> {
      state.events.push(`copy:start:${this.uri}->${destination.uri}`);
      await new Promise<void>((resolve) => {
        state.copyDelayResolve = resolve;
      });
      if (!state.existingFiles.has(this.uri)) {
        throw new Error(`Source file already deleted: ${this.uri}`);
      }
      if (!state.skipCreateDestOnCopy) {
        state.existingFiles.add(destination.uri);
      }
      state.events.push(`copy:done:${destination.uri}`);
    }
    delete(): void {
      state.events.push(`delete:${this.uri}`);
      state.existingFiles.delete(this.uri);
    }
  }

  return {
    __state: state,
    Directory: MockDirectory,
    File: MockFile,
    Paths: {
      get document() {
        return new MockDirectory('file:///app/files');
      },
    },
  };
});

jest.mock('expo-image-manipulator', () => {
  const releaseContext = jest.fn();
  const releaseRendered = jest.fn();
  const saveAsync = jest.fn();
  const renderAsync = jest.fn();
  const manipulate = jest.fn();

  return {
    __state: {
      releaseContext,
      releaseRendered,
      saveAsync,
      renderAsync,
      manipulate,
    } satisfies MockManipulatorState,
    ImageManipulator: {
      manipulate: (...args: unknown[]) => manipulate(...args),
    },
    SaveFormat: {
      JPEG: 'jpeg',
    },
  };
});

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('@/db/id', () => ({
  generateId: () => 'photo-123',
}));

const fsState = (jest.requireMock('expo-file-system') as { __state: MockFsState })
  .__state;
const manipState = (
  jest.requireMock('expo-image-manipulator') as { __state: MockManipulatorState }
).__state;

describe('photo-storage', () => {
  beforeEach(() => {
    fsState.events.length = 0;
    fsState.existingFiles.clear();
    fsState.existingDirs.clear();
    fsState.copyDelayResolve = null;
    fsState.skipCreateDestOnCopy = false;

    manipState.releaseContext.mockReset();
    manipState.releaseRendered.mockReset();
    manipState.saveAsync.mockReset();
    manipState.renderAsync.mockReset();
    manipState.manipulate.mockReset();

    manipState.saveAsync.mockImplementation(async () => {
      const tempUri = 'file:///app/cache/temp-1.jpg';
      fsState.existingFiles.add(tempUri);
      return {
        uri: tempUri,
        width: 1440,
        height: 1080,
      };
    });

    manipState.renderAsync.mockResolvedValue({
      saveAsync: manipState.saveAsync,
      release: manipState.releaseRendered,
    });

    manipState.manipulate.mockReturnValue({
      renderAsync: manipState.renderAsync,
      release: manipState.releaseContext,
    });
  });

  it('awaits tempFile.copy before deleting the temp file', async () => {
    const savePromise = saveImageLocally('file:///camera/capture.jpg');

    // Let renderAsync and saveAsync settle so copy starts
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(manipState.manipulate).toHaveBeenCalledWith(
      'file:///camera/capture.jpg',
      { maxWidth: 1440, maxHeight: 1440 },
    );
    expect(fsState.events).toEqual([
      'copy:start:file:///app/cache/temp-1.jpg->file:///app/files/photos/photo-123.jpg',
    ]);
    // Temp file must still exist while copy is in progress
    expect(fsState.existingFiles.has('file:///app/cache/temp-1.jpg')).toBe(true);

    fsState.copyDelayResolve?.();
    const result = await savePromise;

    expect(result).toEqual({
      relativePath: 'photos/photo-123.jpg',
      width: 1440,
      height: 1080,
    });
    expect(fsState.events).toEqual([
      'copy:start:file:///app/cache/temp-1.jpg->file:///app/files/photos/photo-123.jpg',
      'copy:done:file:///app/files/photos/photo-123.jpg',
      'delete:file:///app/cache/temp-1.jpg',
    ]);
    expect(fsState.existingFiles.has('file:///app/files/photos/photo-123.jpg')).toBe(
      true,
    );
    expect(fsState.existingFiles.has('file:///app/cache/temp-1.jpg')).toBe(false);
    expect(manipState.releaseRendered).toHaveBeenCalledTimes(1);
    expect(manipState.releaseContext).toHaveBeenCalledTimes(1);
  });

  it('throws if the destination file does not exist after copy', async () => {
    fsState.skipCreateDestOnCopy = true;
    const savePromise = saveImageLocally('file:///camera/capture.jpg');

    await new Promise((resolve) => setTimeout(resolve, 0));
    fsState.copyDelayResolve?.();

    await expect(savePromise).rejects.toThrow(
      'Could not save photo to local storage.',
    );
  });

  it('releases manipulator resources even when saveAsync fails', async () => {
    manipState.saveAsync.mockRejectedValueOnce(new Error('disk full'));

    await expect(saveImageLocally('file:///camera/capture.jpg')).rejects.toThrow(
      'disk full',
    );
    expect(manipState.releaseRendered).toHaveBeenCalledTimes(1);
    expect(manipState.releaseContext).toHaveBeenCalledTimes(1);
  });

  it('resolves relative photo paths under Paths.document and keeps full URIs intact', () => {
    expect(resolvePhotoUri('photos/photo-123.jpg')).toBe(
      'file:///app/files/photos/photo-123.jpg',
    );
    expect(resolvePhotoUri('file:///custom/a.jpg')).toBe('file:///custom/a.jpg');
    expect(resolvePhotoUri('content://media/external/1')).toBe(
      'content://media/external/1',
    );
  });
});
