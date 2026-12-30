export function readPref(key: string): string {
  try {
    return localStorage.getItem(`timinit:${key}`) ?? "";
  } catch {
    return "";
  }
}

export function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(`timinit:${key}`, value);
  } catch {
    // Storage unavailable.
  }
}

const ADDRESS_GUEST_KEY = "timinit:address:guest";
const addressUserKey = (userId: string) => `timinit:address:user:${userId}`;

export function readAddress(userId: string | null): string {
  try {
    if (!userId) return sessionStorage.getItem(ADDRESS_GUEST_KEY) ?? "";
    const own = localStorage.getItem(addressUserKey(userId));
    if (own !== null) return own;
    const guest = sessionStorage.getItem(ADDRESS_GUEST_KEY) ?? "";
    if (guest) {
      localStorage.setItem(addressUserKey(userId), guest);
      sessionStorage.removeItem(ADDRESS_GUEST_KEY);
    }
    return guest;
  } catch {
    return "";
  }
}

export function writeAddress(value: string, userId: string | null): void {
  try {
    if (userId) localStorage.setItem(addressUserKey(userId), value);
    else sessionStorage.setItem(ADDRESS_GUEST_KEY, value);
  } catch {
    // Storage unavailable.
  }
}
