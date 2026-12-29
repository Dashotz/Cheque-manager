/**
 * LAN Sync Client
 * Manages connection state, Host URL configuration, HTTP API requests,
 * and real-time Server-Sent Events (SSE) synchronization with the LAN server.
 */

const SERVER_URL_KEY = 'cheque_manager_server_url';

let serverState = {
  connected: false,
  isRemote: false,
  serverUrl: '',
  displayUrl: '',
  lanIps: [],
  port: 3456,
  error: ''
};
let eventSource = null;
let syncCallback = null;
let onDataSyncedHandler = null;

export function registerDataSyncHandler(handler) {
  onDataSyncedHandler = handler;
}

export function normalizeServerUrl(input) {
  let clean = (input || '').trim();
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) {
    clean = 'http://' + clean;
  }
  clean = clean.replace(/\/+$/, '');
  try {
    const u = new URL(clean);
    if (!u.port) {
      u.port = '3456';
    }
    return u.origin;
  } catch {
    return clean;
  }
}

export function getConfiguredServerUrl() {
  try {
    return localStorage.getItem(SERVER_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function setConfiguredServerUrl(url) {
  const normalized = normalizeServerUrl(url);
  try {
    if (normalized) {
      localStorage.setItem(SERVER_URL_KEY, normalized);
    } else {
      localStorage.removeItem(SERVER_URL_KEY);
    }
  } catch {
    // ignore
  }
  return normalized;
}

export function getServerStatus() {
  return { ...serverState };
}

function getApiBase() {
  return serverState.serverUrl || '';
}

export async function apiRequest(url, options = {}) {
  if (!serverState.connected) return null;
  try {
    const res = await fetch(`${getApiBase()}${url}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function syncFromServer() {
  try {
    const res = await fetch(`${getApiBase()}/api/data`, { cache: 'no-store' });
    if (!res.ok) return false;
    const data = await res.json();
    if (typeof onDataSyncedHandler === 'function') {
      onDataSyncedHandler(data);
    }
    return true;
  } catch {
    return false;
  }
}

function disconnectEventStream() {
  if (eventSource) {
    try { eventSource.close(); } catch {}
    eventSource = null;
  }
}

function connectEventStream() {
  if (typeof EventSource === 'undefined') return;
  disconnectEventStream();
  try {
    eventSource = new EventSource(`${getApiBase()}/api/events`);
    eventSource.addEventListener('sync', async () => {
      const ok = await syncFromServer();
      if (ok && typeof syncCallback === 'function') {
        syncCallback();
      }
    });
    eventSource.onerror = () => {
      // EventSource automatically reconnects
    };
  } catch {
    // Fallback if SSE unavailable
  }
}

/**
 * Initialize or reconnect to the shared localhost/LAN server (This PC or remote Host PC URL).
 */
export async function initSharedStorage(onRemoteSync) {
  if (onRemoteSync) syncCallback = onRemoteSync;
  disconnectEventStream();

  let configuredUrl = getConfiguredServerUrl();
  if (!configuredUrl && typeof window !== 'undefined' && window.electronAPI?.getDiscoveredHostUrl) {
    try {
      const autoUrl = await window.electronAPI.getDiscoveredHostUrl();
      if (autoUrl) configuredUrl = normalizeServerUrl(autoUrl);
    } catch {
      // ignore
    }
  }
  const pageHost = (typeof window !== 'undefined' && window.location && window.location.hostname) || '';
  const isLoadedFromRemoteHost = Boolean(pageHost && pageHost !== 'localhost' && pageHost !== '127.0.0.1');
  const isRemote = Boolean(configuredUrl) || isLoadedFromRemoteHost;
  const targetBase = configuredUrl || '';
  const displayUrl = configuredUrl || (isLoadedFromRemoteHost ? window.location.origin : '');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${targetBase}/api/health`, {
      cache: 'no-store',
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const health = await res.json();
      if (health && health.ok) {
        serverState = {
          connected: true,
          isRemote,
          serverUrl: targetBase,
          displayUrl,
          lanIps: Array.isArray(health.lanIps) ? health.lanIps : [],
          port: health.port || Number(window.location.port) || 3456,
          error: ''
        };
        await syncFromServer();
        connectEventStream();
        if (typeof syncCallback === 'function') syncCallback();
        return getServerStatus();
      }
    }
    serverState = {
      connected: false,
      isRemote,
      serverUrl: targetBase,
      displayUrl,
      lanIps: [],
      port: 3456,
      error: `Server responded with HTTP ${res.status}`
    };
  } catch {
    serverState = {
      connected: false,
      isRemote,
      serverUrl: targetBase,
      displayUrl,
      lanIps: [],
      port: 3456,
      error: isRemote
        ? `Cannot reach Host PC at ${targetBase}. Check Wi-Fi/LAN & Windows Firewall.`
        : 'Local sync server not running'
    };
  }
  return getServerStatus();
}

