import type { ApiSuccess } from "@/lib/api/types";
import { clearSession, getSession, saveSession } from "@/lib/auth/session";

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details: { path: string; message: string }[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function baseUrl() {
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"
  ).replace(/\/$/, "");
}

let refreshTask: Promise<boolean> | null = null;

async function refreshTokens() {
  const session = getSession();
  if (!session) {
    return false;
  }
  const response = await fetch(`${baseUrl()}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  });
  if (!response.ok) {
    clearSession();
    return false;
  }
  const body = (await response.json()) as ApiSuccess<{
    user: StoredUser;
    tokens: { accessToken: string; refreshToken: string };
  }>;
  saveSession({
    accessToken: body.data.tokens.accessToken,
    refreshToken: body.data.tokens.refreshToken,
    user: body.data.user,
  });
  return true;
}

type StoredUser = {
  id: string;
  name: string;
  email: string;
  role: "AFFILIATE" | "AFFILIATE_MANAGER" | "FINANCE" | "ADMIN";
};

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
) {
  return request<T>(path, options, true);
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean },
  allowRefresh: boolean,
): Promise<ApiSuccess<T>> {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (options.auth !== false) {
    const token = getSession()?.accessToken;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method: options.method || "GET",
      headers,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiRequestError(
      0,
      "NETWORK_ERROR",
      "The API could not be reached. Check that the backend is running.",
    );
  }

  if (response.status === 401 && options.auth !== false && allowRefresh) {
    if (!refreshTask) {
      refreshTask = refreshTokens().finally(() => {
        refreshTask = null;
      });
    }
    const refreshed = await refreshTask;
    if (refreshed) {
      return request<T>(path, options, false);
    }
  }

  const text = await response.text();
  const payload = text ? safeJson(text) : null;
  if (!response.ok || !payload || payload.success !== true) {
    const error = payload && "error" in payload ? payload.error : undefined;
    throw new ApiRequestError(
      response.status,
      error?.code || "REQUEST_FAILED",
      error?.message || "The request failed.",
      error?.details || [],
    );
  }
  return payload as ApiSuccess<T>;
}

function safeJson(
  text: string,
): {
  success?: boolean;
  error?: {
    code: string;
    message: string;
    details?: { path: string; message: string }[];
  };
} | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
