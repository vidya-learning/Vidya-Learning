import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosError, type AxiosResponse } from 'axios';

import { store } from '../src/backend/store';
import {
  checkAdminSessionThunk, forceAdminLogout, loginAdminThunk, logoutAdminThunk, signupAdminThunk,
  updateAdminProfileThunk,
} from '../src/backend/store/slices/adminAuthSlice';
import {
  api, adminAuthApi, ADMIN_TOKEN_KEY, ADMIN_REFRESH_TOKEN_KEY, ADMIN_USER_KEY, setApiAccessToken,
  staffApi,
} from '../src/backend/api/apiClient';

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => { storage.set(key, value); }),
    multiRemove: vi.fn(async (keys: string[]) => { keys.forEach(key => storage.delete(key)); }),
  },
}));

const user = { id: 'admin-1', email: 'principal@example.test', name: 'Principal', role: 'ADMIN', school: null };
const tokens = { accessToken: 'fresh-access', refreshToken: 'fresh-refresh' };
const originalAdapter = api.defaults.adapter;

describe('admin session integration', () => {
  beforeEach(() => {
    storage.clear();
    store.dispatch(forceAdminLogout());
    setApiAccessToken(null);
    api.defaults.adapter = async config => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
      if (config.url?.endsWith('/login') || config.url?.endsWith('/signup')) {
        return ok({ ...tokens, user });
      }
      if (config.url?.endsWith('/logout')) return ok({ success: true });
      if (config.headers.Authorization === `Bearer ${tokens.accessToken}`) return ok({ user });
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
        ...ok({ error: 'Unauthorized' }), status: 401,
      });
    };
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    api.defaults.adapter = originalAdapter;
  });

  function expiredSession() {
    storage.set(ADMIN_TOKEN_KEY, 'expired-access');
    storage.set(ADMIN_REFRESH_TOKEN_KEY, 'old-refresh');
    storage.set(ADMIN_USER_KEY, JSON.stringify(user));
  }

  it('restores an expired session with the rotated pair in storage AND Redux', async () => {
    expiredSession();
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: tokens });
    await store.dispatch(checkAdminSessionThunk()).unwrap();
    expect(refresh).toHaveBeenCalledWith(expect.stringContaining('/refresh'),
      { refreshToken: 'old-refresh' }, { timeout: 15000 });
    expect(store.getState().adminAuth).toMatchObject({
      token: tokens.accessToken, refreshToken: tokens.refreshToken, isAuthenticated: true,
    });
    expect(storage.get(ADMIN_TOKEN_KEY)).toBe(tokens.accessToken);
    expect(storage.get(ADMIN_REFRESH_TOKEN_KEY)).toBe(tokens.refreshToken);
  });

  it('shares a single refresh across simultaneous unauthorized requests', async () => {
    expiredSession();
    let complete!: (value: AxiosResponse) => void;
    const refresh = vi.spyOn(axios, 'post').mockImplementation(() =>
      new Promise(resolve => { complete = resolve; }));
    const requests = Promise.all([adminAuthApi.me(), adminAuthApi.me()]);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    complete({ data: tokens } as AxiosResponse);
    await expect(requests).resolves.toEqual([{ user }, { user }]);
    expect(refresh).toHaveBeenCalledOnce();
    expect(store.getState().adminAuth.token).toBe(tokens.accessToken);
  });

  it('settles refresh timeout and does not restore a cleared cached session', async () => {
    expiredSession();
    vi.useFakeTimers();
    vi.spyOn(axios, 'post').mockImplementation((_url, _data, config) =>
      new Promise((_resolve, reject) => {
        setTimeout(() => reject(new AxiosError('timeout', 'ECONNABORTED')), config?.timeout);
      }));
    const pending = store.dispatch(checkAdminSessionThunk());
    await vi.advanceTimersByTimeAsync(15000);
    const result = await pending;
    expect(checkAdminSessionThunk.rejected.match(result)).toBe(true);
    expect(store.getState().adminAuth.isAuthenticated).toBe(false);
    expect(storage.size).toBe(0);
  });

  it('clears an invalid refresh session', async () => {
    expiredSession();
    vi.spyOn(axios, 'post').mockRejectedValue(new AxiosError('invalid refresh', 'ERR_BAD_REQUEST',
      undefined, undefined, { status: 401 } as AxiosResponse));
    await store.dispatch(checkAdminSessionThunk());
    expect(storage.size).toBe(0);
    expect(store.getState().adminAuth.user).toBeNull();
  });

  it.each(['login', 'signup'])('persists %s then clears the session on logout', async mode => {
    const input = { email: user.email, password: 'TestPassword1!', name: user.name,
      schoolName: 'Test School', district: 'Vizag' };
    if (mode === 'login') await store.dispatch(loginAdminThunk(input)).unwrap();
    else await store.dispatch(signupAdminThunk(input)).unwrap();
    expect(store.getState().adminAuth.isAuthenticated).toBe(true);
    expect(storage.get(ADMIN_TOKEN_KEY)).toBe(tokens.accessToken);
    await store.dispatch(logoutAdminThunk()).unwrap();
    expect(store.getState().adminAuth.isAuthenticated).toBe(false);
    expect(storage.size).toBe(0);
  });

  it('saving profile updates Redux and the persisted user without replacing the session', async () => {
    await store.dispatch(loginAdminThunk({ email: user.email, password: 'TestPassword1!' })).unwrap();
    const updated = { ...store.getState().adminAuth.user!, name: 'Updated Principal', phone: '9876543210' };
    vi.spyOn(staffApi, 'updateProfile').mockResolvedValue({ user: updated, requiresLogin: false });
    await store.dispatch(updateAdminProfileThunk({ name: updated.name, email: updated.email, phone: updated.phone, designation: 'Principal' })).unwrap();
    expect(store.getState().adminAuth.user?.name).toBe(updated.name);
    expect(JSON.parse(storage.get(ADMIN_USER_KEY)!)).toMatchObject({ name: updated.name });
    expect(storage.get(ADMIN_TOKEN_KEY)).toBe(tokens.accessToken);
  });

  it('password changes clear both persisted tokens and the Redux session', async () => {
    await store.dispatch(loginAdminThunk({ email: user.email, password: 'TestPassword1!' })).unwrap();
    vi.spyOn(staffApi, 'updateProfile').mockResolvedValue({ user: store.getState().adminAuth.user!, requiresLogin: true });
    await store.dispatch(updateAdminProfileThunk({ name: user.name, email: user.email, phone: '', designation: 'Principal',
      currentPassword: 'TestPassword1!', newPassword: 'ChangedPassword1!' })).unwrap();
    expect(store.getState().adminAuth.isAuthenticated).toBe(false);
    expect(storage.size).toBe(0);
  });
});
