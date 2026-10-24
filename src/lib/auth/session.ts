import type { SessionUser } from "@/lib/api/types";

const STORAGE_KEY = "affiliate-dashboard-session";

export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
};

export function getSession(): StoredSession | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession) {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  window.sessionStorage.removeItem(STORAGE_KEY);
}

export function canReviewCommissions(role: SessionUser["role"]) {
  return role === "AFFILIATE_MANAGER" || role === "ADMIN";
}

export function canProcessPayouts(role: SessionUser["role"]) {
  return role === "FINANCE" || role === "ADMIN";
}

export function canManageUsers(role: SessionUser["role"]) {
  return role === "ADMIN";
}
