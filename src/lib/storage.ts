/**
 * Browsers may evict IndexedDB data when the device runs low on space unless
 * the site has "persistent" storage. All of this app's data lives there, so we
 * ask once the user has saved something worth keeping.
 */
let asked = false;

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    if (asked) return false;
    asked = true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** `null` when the browser cannot tell. */
export async function isStoragePersistent(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

const LAST_CURRENCY_KEY = 'te-last-currency';

/** Currency used for the previous entry, so repeat entries need fewer taps. */
export function getLastCurrency(): string | null {
  try {
    return localStorage.getItem(LAST_CURRENCY_KEY);
  } catch {
    return null;
  }
}

export function setLastCurrency(code: string): void {
  try {
    localStorage.setItem(LAST_CURRENCY_KEY, code);
  } catch {
    // Private mode / storage disabled: not worth surfacing.
  }
}

const lastCategoryKey = (type: string) => `te-last-category-${type}`;

/** Category picked for the previous entry of this type. */
export function getLastCategory(type: string): string | null {
  try {
    return localStorage.getItem(lastCategoryKey(type));
  } catch {
    return null;
  }
}

export function setLastCategory(type: string, name: string): void {
  try {
    localStorage.setItem(lastCategoryKey(type), name);
  } catch {
    // Private mode / storage disabled: not worth surfacing.
  }
}
