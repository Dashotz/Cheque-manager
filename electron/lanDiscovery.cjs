/**
 * Zero-Config UDP LAN Auto-Discovery for Cheque Manager
 * Allows multiple PCs on the same Wi-Fi/LAN to find each other automatically
 * with zero IP configuration.
 */

const dgram = require('node:dgram');
const http = require('node:http');
const os = require('node:os');

const DISCOVERY_PORT = 41234;
const MAGIC_DISCOVER = 'CHEQUE_MANAGER_DISCOVER_V1';
const MAGIC_ANNOUNCE = 'CHEQUE_MANAGER_HOST_V1';

const VIRTUAL_PATTERN = /vethernet|wsl|hyper-v|virtual|vmware|vbox|docker|loopback|tailscale|zerotier/i;

function isPrivateLanIp(ip) {
  if (typeof ip !== 'string') return false;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => isNaN(n) || n < 0 || n > 255)) return false;
  if (parts[0] === 10) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  return false;
}

function getNetworkDetails() {
  const interfaces = os.networkInterfaces();
  const ownIps = new Set();
  const realIps = [];
  const virtualIps = [];
  const broadcastAddrs = new Set(['255.255.255.255']);

  for (const name of Object.keys(interfaces)) {
    const isVirtual = VIRTUAL_PATTERN.test(name);
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ownIps.add(iface.address);
        if (isVirtual) {
          virtualIps.push(iface.address);
        } else {
          realIps.push(iface.address);
          // Calculate subnet broadcast address so multi-homed Windows PCs always broadcast on Wi-Fi/Ethernet
          if (iface.netmask) {
            const ipParts = iface.address.split('.').map(Number);
            const maskParts = iface.netmask.split('.').map(Number);
            if (ipParts.length === 4 && maskParts.length === 4) {
              const bcast = ipParts.map((p, i) => (p | (~maskParts[i] & 255))).join('.');
              broadcastAddrs.add(bcast);
            }
          }
        }
      }
    }
  }

  return {
    ownIps,
    lanIps: [...realIps, ...virtualIps],
    broadcastAddrs: Array.from(broadcastAddrs)
  };
}

function checkHealthHttp(ip, port, timeoutMs = 1200) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: ip, port, path: '/api/health', timeout: timeoutMs },
      (res) => {
        let body = '';
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => {
          try {
            const json = JSON.parse(body);
            resolve(Boolean(json && json.ok));
          } catch {
            resolve(false);
          }
        });
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Broadcast a UDP discovery probe on the local network to find an already-running Cheque Manager Host PC.
 * Resolves to `{ ip, port, url, chequeCount }` or `null` if no host is found within timeoutMs.
 */
function discoverLanHost(timeoutMs = 900) {
  return new Promise((resolve) => {
    const { ownIps, broadcastAddrs } = getNetworkDetails();
    const candidates = new Map();
    let settled = false;

    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });

    const finish = async () => {
      if (settled) return;
      settled = true;
      try { sock.close(); } catch {}

      // Sort candidates: prefer host with more cheques, then earliest reply
      const list = Array.from(candidates.values()).sort((a, b) => (b.chequeCount || 0) - (a.chequeCount || 0));
      for (const peer of list) {
        const ok = await checkHealthHttp(peer.ip, peer.port);
        if (ok) {
          return resolve({
            ip: peer.ip,
            port: peer.port,
            url: `http://${peer.ip}:${peer.port}`,
            chequeCount: peer.chequeCount || 0
          });
        }
      }
      resolve(null);
    };

    sock.on('error', () => finish());

    sock.on('message', (msg, rinfo) => {
      if (ownIps.has(rinfo.address) || !isPrivateLanIp(rinfo.address)) return;
      try {
        const data = JSON.parse(msg.toString('utf-8'));
        if (data && data.type === MAGIC_ANNOUNCE && data.port) {
          const ip = rinfo.address;
          candidates.set(ip, {
            ip,
            port: Number(data.port) || 3456,
            chequeCount: Number(data.chequeCount) || 0
          });
        }
      } catch {
        // ignore non-JSON packets
      }
    });

    sock.bind(0, () => {
      try {
        sock.setBroadcast(true);
        const probe = Buffer.from(JSON.stringify({ type: MAGIC_DISCOVER }));
        // Send twice (0ms and 250ms) for reliability on Wi-Fi
        const sendAll = () => {
          for (const addr of broadcastAddrs) {
            try {
              sock.send(probe, 0, probe.length, DISCOVERY_PORT, addr);
            } catch {}
          }
        };
        sendAll();
        setTimeout(() => { if (!settled) sendAll(); }, 250);
      } catch {
        // ignore
      }
      setTimeout(finish, timeoutMs);
    });
  });
}

/**
 * Start a UDP discovery responder on the Host PC so other PCs on the LAN automatically find it.
 */
function startDiscoveryResponder({ port = 3456, getChequeCount = () => 0 }) {
  const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  sock.on('error', () => {
    try { sock.close(); } catch {}
  });

  sock.on('message', (msg, rinfo) => {
    const { ownIps } = getNetworkDetails();
    if (ownIps.has(rinfo.address) || !isPrivateLanIp(rinfo.address)) return;
    try {
      const data = JSON.parse(msg.toString('utf-8'));
      if (data && data.type === MAGIC_DISCOVER) {
        const reply = Buffer.from(JSON.stringify({
          type: MAGIC_ANNOUNCE,
          port,
          chequeCount: getChequeCount()
        }));
        sock.send(reply, 0, reply.length, rinfo.port, rinfo.address);
      }
    } catch {
      // ignore
    }
  });

  try {
    sock.bind(DISCOVERY_PORT);
  } catch {
    // Port already bound by another instance
  }

  return sock;
}

module.exports = {
  discoverLanHost,
  startDiscoveryResponder,
  getNetworkDetails,
  isPrivateLanIp
};

