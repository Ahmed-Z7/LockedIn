/**
 * The running focus lock, kept in localStorage so that closing or reloading the
 * tab does not end it. One lock per browser: `owner` is the tab that runs it.
 */
export interface SavedLock {
  owner: string;
  userId: number;
  path: string;
  method: string;
  rounds: number;
  round: number;
  workMins: number;
  breakMins: number;
  left: number;
  worked: number;
  access: number;
  distractions: number;
  onBreak: boolean;
  examReady: boolean;
  content: string;
  savedAt: number;
}

export const LOCK_KEY = "lockedin:focus-lock";

/** A lock older than this is forgotten, so nobody comes back to it days later. */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function parseLock(raw: string | null): SavedLock | null {
  if (!raw) return null;
  try {
    const lock = JSON.parse(raw) as SavedLock;
    return Date.now() - lock.savedAt < MAX_AGE_MS ? lock : null;
  } catch {
    return null;
  }
}

export function readLock(userId: number | undefined): SavedLock | null {
  try {
    const lock = parseLock(localStorage.getItem(LOCK_KEY));
    return lock && lock.userId === userId ? lock : null;
  } catch {
    return null;
  }
}

export function saveLock(lock: SavedLock) {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(lock));
  } catch {
    // Storage is full or blocked: the lock still works, it just won't survive a reload.
  }
}

export function clearLock() {
  try {
    localStorage.removeItem(LOCK_KEY);
  } catch {
    // Nothing was stored.
  }
}
