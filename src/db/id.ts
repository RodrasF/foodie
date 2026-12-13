import * as Crypto from 'expo-crypto';

export function generateId(): string {
  if (typeof Crypto.randomUUID === 'function') {
    const expoId = Crypto.randomUUID();
    if (typeof expoId === 'string' && expoId.length > 0) {
      return expoId;
    }
  }
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}
