export const DEFAULT_STATIC_API_BASE = 'https://kidol.onrender.com';

const RAW_API_BASE =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL
    ? String(
        (import.meta as unknown as { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL
      ).trim()
    : '';

const RAW_BASE_PATH =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
    ? String((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL).trim()
    : '/';

export function normalizeApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return trimmed;
  } catch {
    return '';
  }
}

export function resolveApiBaseUrl(
  raw: string,
  hostname = '',
  basePath = '/'
): string {
  const explicit = normalizeApiBaseUrl(raw);
  if (explicit) return explicit;

  const host = hostname.trim().toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.run.app')) {
    return '';
  }
  if (host.endsWith('github.io') || (basePath && basePath !== '/' && basePath !== './')) {
    return DEFAULT_STATIC_API_BASE;
  }
  return '';
}

export const API_BASE_URL = resolveApiBaseUrl(
  RAW_API_BASE,
  typeof window !== 'undefined' ? window.location.hostname : '',
  RAW_BASE_PATH
);

export function apiUrl(path: string, base: string = API_BASE_URL): string {
  const normalizedBase = base ? normalizeApiBaseUrl(base) : '';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return normalizedBase ? `${normalizedBase}${normalizedPath}` : normalizedPath;
}

