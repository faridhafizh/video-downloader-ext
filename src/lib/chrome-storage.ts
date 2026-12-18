/**
 * Thin promise wrappers around `chrome.storage.local`.
 * This module is the single place that touches the storage API, so the rest
 * of the codebase stays free of callback-era Chrome plumbing.
 */

export async function getLocalValue<T>(key: string): Promise<T | undefined> {
  const result = await chrome.storage.local.get(key);
  return result[key] as T | undefined;
}

export async function setLocalValue(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

export async function removeLocalValue(key: string): Promise<void> {
  await chrome.storage.local.remove(key);
}

type StorageChangeListener = (changes: Record<string, chrome.storage.StorageChange>) => void;

/**
 * Subscribe to local-storage changes. Returns an unsubscribe function.
 * The listener receives only changes whose keys the caller cares about
 * via the `keys` filter inside their handler.
 */
export function subscribeToLocalChanges(listener: StorageChangeListener): () => void {
  chrome.storage.onChanged.addListener(listener);
  return () => {
    chrome.storage.onChanged.removeListener(listener);
  };
}

/** Whether the Chrome extension APIs are available (false in plain web pages). */
export function isExtensionContext(): boolean {
  return typeof chrome !== "undefined" && Boolean(chrome.runtime?.id);
}
