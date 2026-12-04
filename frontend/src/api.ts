/**
 * Единый API-слой приложения.
 *
 * Базовый URL берётся из localStorage (ключ "apiBaseUrl"), иначе — из
 * переменной окружения VITE_API_URL, иначе — локальный дефолт.
 *
 * Так один и тот же билд работает:
 *  - в браузере на ПК (http://127.0.0.1:8000)
 *  - в Electron (.exe) — указывается пользователем в настройках
 *  - в APK (Capacitor) — указывается при первом запуске
 */

const DEFAULT_BASE = "http://127.0.0.1:8000";
const STORAGE_KEY = "apiBaseUrl";

class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getBaseUrl(): string {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && stored.trim()) {
    return stored.trim().replace(/\/+$/, "");
  }

  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, "");
  }

  return DEFAULT_BASE;
}

export function setBaseUrl(url: string) {
  localStorage.setItem(STORAGE_KEY, url.trim().replace(/\/+$/, ""));
}

export function getAuthToken(): string | null {
  return localStorage.getItem("token");
}

export function authHeaders(): HeadersInit {
  const headers: HeadersInit = {};
  const token = getAuthToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export function jsonHeaders(): HeadersInit {
  return { ...authHeaders(), "Content-Type": "application/json" };
}

/** URL для загрузки файла (фото и т.п.) */
export function fileUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  if (path.startsWith("/uploads/")) return `${getBaseUrl()}${path}`;
  if (path) return `${getBaseUrl()}/uploads/${path}`;
  return "";
}

export function removeFromAllSearchHistories(id: number, type: "athlete" | "coach") {
  // Удаляем элемент из историй поиска всех пользователей
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith("searchHistory_")) {
      try {
        const history = JSON.parse(localStorage.getItem(key) || "[]");
        const updated = history.filter((item: any) => !(item.type === type && Number(item.id) === Number(id)));
        if (updated.length !== history.length) {
          localStorage.setItem(key, JSON.stringify(updated));
        }
      } catch {}
    }
  }
}

/** Универсальный GET с авторизацией */
export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${getBaseUrl()}${path}`, {
    headers: authHeaders(),
  });

  if (!response.ok) {
    let detail = `Ошибка запроса (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) detail = body.detail;
    } catch {
      /* тело не JSON — оставляем стандартный текст */
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

/** Универсальный POST/PUT с JSON-телом */
export async function apiSend<T>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${getBaseUrl()}${path}`, {
    method,
    headers: jsonHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    let detail = `Ошибка запроса (${response.status})`;
    try {
      const parsed = await response.json();
      if (parsed?.detail) detail = parsed.detail;
    } catch {
      /* игнорируем */
    }
    throw new ApiError(detail, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/** POST с FormData (загрузка фото) */
export async function apiUpload<T>(
  path: string,
  formData: FormData,
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  const response = await fetch(`${getBaseUrl()}${path}`, {
    method,
    headers: authHeaders(),
    body: formData,
  });

  if (!response.ok) {
    let detail = `Ошибка запроса (${response.status})`;
    try {
      const parsed = await response.json();
      if (parsed?.detail) detail = parsed.detail;
    } catch {
      /* игнорируем */
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

/** Проверка доступности сервера */
export async function pingServer(url: string): Promise<boolean> {
  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/api/v1/clubs`, {
      method: "GET",
      headers: authHeaders(),
    });
    // 200 или 401 — сервер отвечает, всё хорошо
    return response.status === 200 || response.status === 401;
  } catch {
    return false;
  }
}

export { ApiError };
