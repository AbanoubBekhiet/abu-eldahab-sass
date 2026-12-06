import { Platform, TurboModuleRegistry } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

interface MmkvLike {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => boolean | void;
}

const memoryFallback = new Map<string, string>();

function loadMmkvInstance(): MmkvLike | null {
  if (Platform.OS === 'web') {
    return null;
  }

  try {
    // Only require react-native-mmkv when NitroModules native runtime is linked (custom dev/release builds).
    // Calling require() in Expo Go without NitroModules throws at module evaluation time.
    const hasNitro =
      typeof TurboModuleRegistry?.get === 'function' &&
      TurboModuleRegistry.get('NitroModules') != null;

    if (!hasNitro) {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mmkvModule = require('react-native-mmkv') as {
      createMMKV?: (config: { id: string }) => MmkvLike;
    };

    return mmkvModule.createMMKV ? mmkvModule.createMMKV({ id: 'tatbeky-storefront' }) : null;
  } catch {
    return null;
  }
}

const mmkvInstance: MmkvLike | null = loadMmkvInstance();

function readRaw(key: string): string | null {
  if (mmkvInstance) {
    return mmkvInstance.getString(key) ?? null;
  }
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  }
  return memoryFallback.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  if (mmkvInstance) {
    mmkvInstance.set(key, value);
    return;
  }
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    try {
      globalThis.localStorage.setItem(key, value);
      return;
    } catch {
      // ignore storage quota errors
    }
  }
  memoryFallback.set(key, value);
}

function removeRaw(key: string): void {
  if (mmkvInstance) {
    mmkvInstance.remove(key);
    return;
  }
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    try {
      globalThis.localStorage.removeItem(key);
      return;
    } catch {
      // ignore
    }
  }
  memoryFallback.delete(key);
}

export const zustandStorage: StateStorage = {
  getItem: (name) => readRaw(name),
  setItem: (name, value) => writeRaw(name, value),
  removeItem: (name) => removeRaw(name),
};

export const querySyncStorage = {
  getItem: (key: string): string | null => readRaw(key),
  setItem: (key: string, value: string): void => writeRaw(key, value),
  removeItem: (key: string): void => removeRaw(key),
};
