import { apiClient, extractErrorMessage } from './apiClient';
import { storage } from '../utils/storage';

const STUDENT_CACHE_KEYS = [
  '@vidya_web_chapter_progress',
  '@vidya_web_bookmarks',
  '@vidya_web_notifications',
];

export function clearStudentCaches() {
  for (const key of STUDENT_CACHE_KEYS) {
    localStorage.removeItem(key);
  }
}

export async function loginStudent(email, password) {
  const res = await apiClient.post('/api/v1/auth/login', {
    email,
    password,
  });
  const { accessToken, refreshToken } = res.data;
  clearStudentCaches();
  storage.setAccessToken(accessToken);
  storage.setRefreshToken(refreshToken);

  // hydrate user + onboarding status
  const meRes = await apiClient.get('/api/v1/auth/me');
  storage.setUser(meRes.data.user);
  return { user: meRes.data.user, isOnboarded: meRes.data.isOnboarded };
}

export async function getSiblings() {
  const res = await apiClient.get('/api/v1/auth/siblings');
  return res.data;
}

export async function switchSibling(studentId) {
  const refreshToken = storage.getRefreshToken();
  const res = await apiClient.post('/api/v1/auth/switch-sibling', {
    studentId,
    ...(refreshToken ? { refreshToken } : {}),
  });
  const { accessToken, refreshToken: nextRefresh, user, isOnboarded, siblings } = res.data;
  clearStudentCaches();
  storage.setAccessToken(accessToken);
  storage.setRefreshToken(nextRefresh);
  storage.setUser(user);
  return { user, isOnboarded, siblings: siblings || [] };
}

export async function linkSibling(email, password) {
  const res = await apiClient.post('/api/v1/auth/link-sibling', {
    email,
    password,
  });
  const { accessToken, refreshToken: nextRefresh, user, isOnboarded, siblings } = res.data;
  clearStudentCaches();
  storage.setAccessToken(accessToken);
  storage.setRefreshToken(nextRefresh);
  storage.setUser(user);
  return { user, isOnboarded, siblings: siblings || [] };
}

export async function unlinkSibling(studentId) {
  const res = await apiClient.delete(
    `/api/v1/auth/siblings/${encodeURIComponent(studentId)}`
  );
  return res.data;
}

export async function validateSession() {
  const token = storage.getAccessToken();
  if (!token) return null;
  try {
    const meRes = await apiClient.get('/api/v1/auth/me');
    storage.setUser(meRes.data.user);
    return meRes.data.user;
  } catch {
    // try refresh once
    const refreshToken = storage.getRefreshToken();
    if (refreshToken) {
      try {
        const r = await apiClient.post('/api/v1/auth/refresh', {
          refreshToken,
        });
        storage.setAccessToken(r.data.accessToken);
        storage.setRefreshToken(r.data.refreshToken);
        const meRes = await apiClient.get('/api/v1/auth/me');
        storage.setUser(meRes.data.user);
        return meRes.data.user;
      } catch {
        clearStudentCaches();
        storage.clearAuth();
        return null;
      }
    }
    clearStudentCaches();
    storage.clearAuth();
    return null;
  }
}

export async function logoutStudent() {
  const refreshToken = storage.getRefreshToken();
  if (refreshToken) {
    try {
      await apiClient.post('/api/v1/auth/logout', { refreshToken });
    } catch {
      // best effort
    }
  }
  clearStudentCaches();
  storage.clearAuth();
}

export { extractErrorMessage };

