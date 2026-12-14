import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';

import { store } from '../src/backend/store';
import {
  checkSuperAdminSessionThunk,
  forceSuperAdminLogout,
  loginSuperAdminThunk,
  logoutSuperAdminThunk,
} from '../src/backend/store/slices/superAdminAuthSlice';
import {
  SUPER_ADMIN_TOKEN_KEY,
  SUPER_ADMIN_USER_KEY,
  setSuperAdminAccessToken,
  superAdminApi,
} from '../src/backend/api/superAdminClient';
import type { SuperAdminUser } from '../src/backend/types/superAdmin';

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      storage.set(key, value);
    }),
    multiRemove: vi.fn(async (keys: string[]) => {
      keys.forEach((key) => storage.delete(key));
    }),
  },
}));

const user: SuperAdminUser = {
  id: 'super-admin',
  email: 'superadmin@vidya.app',
  name: 'Vidya Super Admin',
  role: 'SUPER_ADMIN',
  designation: 'Platform Super Administrator',
  school: null,
  permissions: ['organisations:create', 'app:settings', 'security:events'],
};
const response = {
  accessToken: 'super-admin-access',
  tokenType: 'Bearer' as const,
  expiresIn: '12h',
  user,
};
const originalAdapter = superAdminApi.defaults.adapter;

describe('super admin session', () => {
  beforeEach(() => {
    storage.clear();
    store.dispatch(forceSuperAdminLogout());
    setSuperAdminAccessToken(null);
    superAdminApi.defaults.adapter = async (config) => {
      const ok = (data: unknown) => ({
        data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
      if (config.url?.endsWith('/login')) return ok(response);
      if (config.headers.Authorization === `Bearer ${response.accessToken}`) {
        return ok({ user });
      }
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, undefined, {
        ...ok({ error: 'Unauthorized' }),
        status: 401,
      });
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    superAdminApi.defaults.adapter = originalAdapter;
  });

  it('signs in the platform owner and persists the console session', async () => {
    await store
      .dispatch(
        loginSuperAdminThunk({ email: user.email, password: 'SuperAdmin@123' })
      )
      .unwrap();

    expect(store.getState().superAdminAuth).toMatchObject({
      isAuthenticated: true,
      token: response.accessToken,
      user: { role: 'SUPER_ADMIN', email: user.email },
    });
    expect(storage.get(SUPER_ADMIN_TOKEN_KEY)).toBe(response.accessToken);
    expect(JSON.parse(storage.get(SUPER_ADMIN_USER_KEY)!)).toMatchObject({
      role: 'SUPER_ADMIN',
    });
    expect(store.getState().adminAuth.isAuthenticated).toBe(false);
  });

  it('restores an existing super admin session from storage', async () => {
    storage.set(SUPER_ADMIN_TOKEN_KEY, response.accessToken);
    storage.set(SUPER_ADMIN_USER_KEY, JSON.stringify(user));

    await store.dispatch(checkSuperAdminSessionThunk()).unwrap();

    expect(store.getState().superAdminAuth).toMatchObject({
      isAuthenticated: true,
      token: response.accessToken,
    });
  });

  it('clears an expired token instead of opening the console', async () => {
    storage.set(SUPER_ADMIN_TOKEN_KEY, 'expired-token');
    storage.set(SUPER_ADMIN_USER_KEY, JSON.stringify(user));

    await store.dispatch(checkSuperAdminSessionThunk());

    expect(store.getState().superAdminAuth.isAuthenticated).toBe(false);
    expect(storage.size).toBe(0);
  });

  it('clears the session on sign out', async () => {
    await store
      .dispatch(
        loginSuperAdminThunk({ email: user.email, password: 'SuperAdmin@123' })
      )
      .unwrap();
    await store.dispatch(logoutSuperAdminThunk()).unwrap();

    expect(store.getState().superAdminAuth.isAuthenticated).toBe(false);
    expect(storage.size).toBe(0);
  });
});
