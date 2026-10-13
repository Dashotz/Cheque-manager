/**
 * Single-User System Profile & Security Configuration
 * Configured for standalone single-user workstation:
 * - No password prompts
 * - No screen locks or timeouts
 * - Seamless offline operation
 */

export const SINGLE_USER = {
  id: 'user_operator',
  username: 'operator',
  fullName: 'Operator',
  role: 'admin',
  createdAt: '2026-01-01T00:00:00.000Z'
};

const SALT = 'CHEQUE_VAULT_2026_SECURE_SALT';

export async function hashPassword(plainText) {
  const enc = new TextEncoder();
  const data = enc.encode(plainText + SALT);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function initUsers() {
  return [SINGLE_USER];
}

export function getUsers() {
  return [SINGLE_USER];
}

export function saveUsers() {}

export function getCurrentSession() {
  return SINGLE_USER;
}

export function setSession() {}

export function clearSession() {}

export async function loginUser() {
  return { success: true, user: SINGLE_USER };
}

export async function verifyCurrentPassword() {
  return true;
}

/**
 * Idle Lock Manager (No-op in single-user mode)
 */
export class IdleLockManager {
  constructor(onLockCallback) {
    this.onLock = onLockCallback;
    this.timer = null;
    this.isLocked = false;
  }
  start() {}
  stop() {}
  resetTimer() {}
  lock() {}
  unlock() {}
  getSettings() {
    return { autoLockMinutes: 0, autoLockDisabled: true };
  }
}

