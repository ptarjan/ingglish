/** A saved setting, or null where there is none or storage is blocked (private browsing). */
export function readSetting(key: string): null | string {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Saves a setting, or removes it when null. Does nothing where storage is blocked or full. */
export function writeSetting(key: string, value: null | string): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // The setting lasts until the page is closed
  }
}
