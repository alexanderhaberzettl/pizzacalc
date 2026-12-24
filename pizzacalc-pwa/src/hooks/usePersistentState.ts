import { useEffect, useState } from 'react';

/** Reads a JSON value from localStorage; undefined if missing or unreadable. */
export function readStorage(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function writeStorage(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // quota / private mode
  }
}

/**
 * useState that survives tab switches and reloads. `parse` turns whatever was
 * stored (possibly by an older version) into a valid value.
 */
export function usePersistentState<T>(key: string, parse: (stored: unknown) => T) {
  const [value, setValue] = useState<T>(() => parse(readStorage(key)));
  useEffect(() => { writeStorage(key, value); }, [key, value]);
  return [value, setValue] as const;
}
