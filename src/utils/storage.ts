import {
  FarmState,
  FarmUserAccount,
  SavedDeviceAccount,
  THIRTY_DAYS_MS,
  createInitialFarmState,
  ensureFarmDefaults,
} from './farmLogic';

const USERS_KEY = 'pak_poultry_users_v1';
const SAVED_ACCOUNTS_KEY = 'pak_poultry_saved_accounts_v1';
const SESSION_KEY = 'pak_poultry_session_v1';
const FARM_STATE_PREFIX = 'pak_poultry_farm_v1_';

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota/privacy failures gracefully.
  }
}

export function loadUsers(): Record<string, FarmUserAccount> {
  return safeReadJson<Record<string, FarmUserAccount>>(USERS_KEY, {});
}

export function saveUser(user: FarmUserAccount): void {
  const users = loadUsers();
  users[user.usernameKey] = user;
  safeWriteJson(USERS_KEY, users);
}

export function getActiveSessionUsername(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setActiveSessionUsername(usernameKey: string | null): void {
  try {
    if (!usernameKey) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, usernameKey);
    }
  } catch {
    // Ignore storage errors.
  }
}

export function loadSavedDeviceAccounts(now = Date.now()): SavedDeviceAccount[] {
  const list = safeReadJson<SavedDeviceAccount[]>(SAVED_ACCOUNTS_KEY, []);
  const active = list.filter((item) => item.expiresAt > now);
  if (active.length !== list.length) {
    safeWriteJson(SAVED_ACCOUNTS_KEY, active);
  }
  return active;
}

export function upsertSavedDeviceAccount(username: string, usernameKey: string, now = Date.now()): void {
  const current = loadSavedDeviceAccounts(now).filter((a) => a.usernameKey !== usernameKey);
  current.unshift({
    username,
    usernameKey,
    savedAt: now,
    expiresAt: now + THIRTY_DAYS_MS,
  });
  safeWriteJson(SAVED_ACCOUNTS_KEY, current.slice(0, 5));
}

export function removeSavedDeviceAccount(usernameKey: string): void {
  const current = loadSavedDeviceAccounts().filter((a) => a.usernameKey !== usernameKey);
  safeWriteJson(SAVED_ACCOUNTS_KEY, current);
}

export function loadFarmState(usernameKey: string): FarmState {
  const loaded = safeReadJson<FarmState | null>(`${FARM_STATE_PREFIX}${usernameKey}`, null);
  if (!loaded || !loaded.ownedHens) {
    const fresh = createInitialFarmState();
    saveFarmState(usernameKey, fresh);
    return fresh;
  }
  return ensureFarmDefaults(loaded);
}

export function saveFarmState(usernameKey: string, state: FarmState): void {
  safeWriteJson(`${FARM_STATE_PREFIX}${usernameKey}`, state);
}
