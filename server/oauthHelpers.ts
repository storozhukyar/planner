import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  nonceHash: string;
  codeVerifier: string;
  expiresAt: number;
}

export interface TeamsAccountInfo {
  displayName: string;
  email: string;
}

export interface TeamsSessionEntry {
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt: number;
  sessionExpiresAt: number;
  account?: TeamsAccountInfo;
}

const globalStore = globalThis as typeof globalThis & {
  __teamsOAuthPendingStates?: Map<string, PendingStateEntry>;
  __teamsOAuthSessions?: Map<string, TeamsSessionEntry>;
};

const pendingStates = (globalStore.__teamsOAuthPendingStates ??= new Map());
const sessions = (globalStore.__teamsOAuthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || 'http://localhost:3000').trim();
  const unquoted =
    (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) ||
    (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2)
      ? raw.slice(1, -1).trim()
      : raw;
  return unquoted.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  if (originHeader === getExpectedOrigin()) return true;
  if (!process.env['APP_URL'] && process.env['NODE_ENV'] !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1):3000$/i.test(originHeader);
  }
  return false;
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier, 'ascii').digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createOAuthState(codeVerifier: string): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: boolean; codeVerifier?: string } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const matches =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  return matches ? { valid: true, codeVerifier: entry.codeVerifier } : { valid: false };
}

export function saveTeamsSession(
  sessionId: string,
  data: {
    accessToken: string;
    refreshToken?: string;
    expiresInSec?: number;
    account?: TeamsAccountInfo;
  }
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.sessionExpiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const tokenTtlMs = Math.max(60, data.expiresInSec || 3600) * 1000;
  sessions.set(sessionId, {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    tokenExpiresAt: now + tokenTtlMs,
    sessionExpiresAt: now + SESSION_TTL_MS,
    account: data.account,
  });
}

export function getTeamsSession(sessionId: string | undefined): TeamsSessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.sessionExpiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteTeamsSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication successful. This window will close automatically.'
    : 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>OAuth Callback</title></head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

function isDisallowedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmark
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isDisallowedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const kind = net.isIP(normalized);
  if (kind === 4) return isDisallowedIpv4(normalized);
  if (kind === 6) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fe90:') || normalized.startsWith('fea0:') || normalized.startsWith('feb0:')) {
      return true; // Link-local fe80::/10
    }
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true; // Unique local fc00::/7
    }
    if (normalized.startsWith('ff')) return true; // Multicast
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) return isDisallowedIpv4(mapped);
    }
    return false;
  }
  return true;
}

export async function assertSafeExternalFeedUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Feed URL is required');
  }
  const normalizedUrl = trimmed.replace(/^webcals?:\/\//i, 'https://');
  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    throw new Error('Invalid feed URL format');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP, HTTPS, and WebCal feed URLs are supported');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in feed URL are not allowed');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.arpa')
  ) {
    throw new Error('Private or local network hostnames are not allowed');
  }

  const hostIpType = net.isIP(hostname);
  if (hostIpType !== 0) {
    if (isDisallowedIp(hostname)) {
      throw new Error('Private or loopback IP addresses are not allowed');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length) {
    throw new Error('Unable to resolve calendar feed host');
  }
  for (const record of records) {
    if (isDisallowedIp(record.address)) {
      throw new Error('Feed resolves to a disallowed private network address');
    }
  }
  return parsed;
}
