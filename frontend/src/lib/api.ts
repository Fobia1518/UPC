/**
 * Cliente HTTP centralizado (prompt 02 §5).
 *
 * - TODAS las peticiones llevan el header `X-Jwt-Secret` (D-02: valor de
 *   NEXT_PUBLIC_JWT_SECRET; secreto compartido con el navegador — riesgo
 *   documentado, no usar valores reales en producción).
 * - GET y DELETE: token en `Authorization: Bearer`.
 * - POST, PUT y PATCH: token en el body (campo `token`).
 * - 401 con sesión activa → limpiar token y volver al login.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const JWT_SECRET = process.env.NEXT_PUBLIC_JWT_SECRET ?? 'cambia-este-secreto';

const TOKEN_KEY = 'accessToken';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

// --- Sesión ---

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

function decodeToken(token: string): Record<string, unknown> {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Sesión actual decodificando el JWT guardado (sin verificar: el backend lo hace). */
export function getSession(): { username: string; role: string } | null {
  const token = getToken();
  if (!token) return null;
  const payload = decodeToken(token);
  const username = typeof payload.username === 'string' ? payload.username : '';
  if (!username) return null;
  return { username, role: typeof payload.role === 'string' ? payload.role : '' };
}

// --- Peticiones ---

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: Record<string, unknown>;
}

async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { 'X-Jwt-Secret': JWT_SECRET };
  let body: string | undefined;

  if (method === 'GET' || method === 'DELETE') {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  } else {
    // Escrituras: el token viaja en el body (PDF §7)
    body = JSON.stringify({ ...options.body, token: getToken() ?? '' });
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con la API. ¿Está levantada en ' + API_URL + '?');
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message: unknown }).message)
        : `Error ${response.status}`;
    // 401 con sesión activa: token inválido → volver al login
    if (response.status === 401 && getToken()) {
      clearToken();
      window.location.href = '/login';
    }
    throw new ApiError(response.status, message);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body: Record<string, unknown>) =>
    apiFetch<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body: Record<string, unknown>) =>
    apiFetch<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body: Record<string, unknown>) =>
    apiFetch<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
};

/** GET /auth/login con credenciales en query string (PDF §9). */
export async function loginRequest(
  username: string,
  password: string,
): Promise<{ accessToken: string }> {
  return apiFetch<{ accessToken: string }>(
    `/auth/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`,
  );
}

/** Fecha UTC con el formato exacto del contrato, sin milisegundos. */
export function nowUtcSeconds(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}
