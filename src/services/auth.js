/**
 * Authentication & Security Vault
 * Provides salted password hashing, user session management,
 * idle timeout auto-lock with Admin disable option,
 * and Crucial Action Password Confirmation Gate.
 */

const SALT = 'CHEQUE_VAULT_2026_SECURE_SALT';
const AUTH_KEY = 'cheque_manager_auth_session';
const USERS_KEY = 'cheque_manager_users';
const SETTINGS_KEY = 'cheque_manager_settings';

// Hash password with SHA-256 and salt
export async function hashPassword(plainText) {
  const enc = new TextEncoder();
  const data = enc.encode(plainText + SALT);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Initial default users
export async function initUsers() {
  const existing = localStorage.getItem(USERS_KEY);
  if (!existing) {
    const adminHash = await hashPassword('admin123');
    const clerkHash = await hashPassword('issuer123');
    const user2Hash = await hashPassword('user2123');
    const defaultUsers = [
      {
        id: 'user_admin',
        username: 'admin',
        passwordHash: adminHash,
        fullName: 'System Administrator',
        role: 'admin',
        createdAt: new Date().toISOString()
      },
      {
        id: 'user_clerk',
        username: 'issuer',
        passwordHash: clerkHash,
        fullName: 'Cheque Officer 1',
        role: 'clerk',
        createdAt: new Date().toISOString()
      },
      {
        id: 'user_user2',
        username: 'user2',
        passwordHash: user2Hash,
        fullName: 'Cheque Officer 2',
        role: 'clerk',
        createdAt: new Date().toISOString()
      }
    ];
    localStorage.setItem(USERS_KEY, JSON.stringify(defaultUsers));
  } else {
    // If existing users exist but user2 is missing, add user2 for instant testing convenience
    try {
      const users = JSON.parse(existing);
      if (Array.isArray(users) && !users.some(u => u.username.toLowerCase() === 'user2')) {
        const user2Hash = await hashPassword('user2123');
        users.push({
          id: 'user_user2',
          username: 'user2',
          passwordHash: user2Hash,
          fullName: 'Cheque Officer 2',
          role: 'clerk',
          createdAt: new Date().toISOString()
        });
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
      }
    } catch {
      // Ignore parse error
    }
  }
}

export function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getCurrentSession() {
  try {
    const raw = sessionStorage.getItem(AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession(user) {
  const sessionData = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    loginTime: new Date().toISOString()
  };
  sessionStorage.setItem(AUTH_KEY, JSON.stringify(sessionData));
}

export function clearSession() {
  sessionStorage.removeItem(AUTH_KEY);
}

/**
 * Authenticates user credentials
 */
export async function loginUser(username, password) {
  await initUsers();
  const users = getUsers();
  const inputHash = await hashPassword(password);
  const matched = users.find(u => u.username.toLowerCase() === username.trim().toLowerCase());

  if (matched && matched.passwordHash === inputHash) {
    setSession(matched);
    return { success: true, user: matched };
  }
  return { success: false, message: 'Invalid username or password' };
}

/**
 * Crucial Action Password Confirmation Gate
 * Verifies that the provided password matches the currently logged-in user (or admin)
 */
export async function verifyCurrentPassword(password) {
  const session = getCurrentSession();
  if (!session) return false;

  const users = getUsers();
  // Find currently active session user (e.g., user2, issuer, or admin)
  const user = users.find(u => u.id === session.id || (session.username && u.username.toLowerCase() === session.username.toLowerCase()));
  if (!user) return false;

  const inputHash = await hashPassword(password);
  
  // Strictly verify the currently active logged-in user's own password
  // (e.g. if user2 is logged in and printing a cheque, user2's own password must be entered)
  return user.passwordHash === inputHash;
}

/**
 * Idle Auto-Lock Manager
 */
export class IdleLockManager {
  constructor(onLockCallback) {
    this.onLock = onLockCallback;
    this.timer = null;
    this.isLocked = false;
    this.activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    this.boundReset = this.resetTimer.bind(this);
  }

  start() {
    this.activityEvents.forEach(evt => window.addEventListener(evt, this.boundReset, { passive: true }));
    this.resetTimer();
  }

  stop() {
    this.activityEvents.forEach(evt => window.removeEventListener(evt, this.boundReset));
    if (this.timer) clearTimeout(this.timer);
  }

  resetTimer() {
    if (this.isLocked) return;
    if (this.timer) clearTimeout(this.timer);

    const settings = this.getSettings();
    if (settings.autoLockDisabled) {
      // Auto-lock disabled by Admin
      return;
    }

    const minutes = Number(settings.autoLockMinutes) || 5;
    const ms = minutes * 60 * 1000;

    this.timer = setTimeout(() => {
      this.lock();
    }, ms);
  }

  lock() {
    this.isLocked = true;
    if (this.onLock) this.onLock();
  }

  unlock() {
    this.isLocked = false;
    this.resetTimer();
  }

  getSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? JSON.parse(raw) : { autoLockMinutes: 5, autoLockDisabled: false };
    } catch {
      return { autoLockMinutes: 5, autoLockDisabled: false };
    }
  }
}
