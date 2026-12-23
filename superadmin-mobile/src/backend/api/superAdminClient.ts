import { create, isAxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  SuperAdminAuthResponse,
  SuperAdminLoginInput,
  SuperAdminMeResponse,
} from '../types/superAdmin';
import type {
  CreateOrganisationInput,
  CreateOrganisationResponse,
  GetOrganisationResponse,
  ListOrganisationsResponse,
  OrgStatsResponse,
  SuggestShortNameResponse,
  UpdateOrganisationInput,
  UpdateOrganisationResponse,
} from '../types/organisation';

export const SUPER_ADMIN_TOKEN_KEY = '@vidya_super_admin_token';
export const SUPER_ADMIN_USER_KEY = '@vidya_super_admin_user';

export const getSuperAdminErrorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string => {
  if (isAxiosError(error)) {
    const data = error.response?.data as { error?: string; message?: string } | undefined;
    return data?.error ?? data?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
};

/**
 * Dedicated client for the platform console.
 *
 * It deliberately has **no** refresh-token interceptor: the super admin token
 * is long-lived and stateless, so a 401 simply sends the operator back to the
 * sign-in screen instead of trying to rotate an admin session.
 */
export const superAdminApi = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://localhost:4101',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

let inMemorySuperAdminToken: string | null = null;

export const setSuperAdminAccessToken = (token: string | null) => {
  inMemorySuperAdminToken = token;
  if (token) {
    superAdminApi.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete superAdminApi.defaults.headers.common.Authorization;
  }
};

superAdminApi.interceptors.request.use(async (config) => {
  let token = inMemorySuperAdminToken;
  if (!token) {
    try {
      token = await AsyncStorage.getItem(SUPER_ADMIN_TOKEN_KEY);
      if (token) inMemorySuperAdminToken = token;
    } catch {
      // ignore storage read failure
    }
  }
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});



export const superAdminAuthApi = {
  login: async (input: SuperAdminLoginInput): Promise<SuperAdminAuthResponse> => {
    const res = await superAdminApi.post<SuperAdminAuthResponse>(
      '/api/v1/super-admin/auth/login',
      input
    );
    return res.data;
  },
  me: async (): Promise<SuperAdminMeResponse> => {
    const res = await superAdminApi.get<SuperAdminMeResponse>(
      '/api/v1/super-admin/auth/me'
    );
    return res.data;
  },
};

export const superAdminOrgsApi = {
  list: async (): Promise<ListOrganisationsResponse> => {
    const res = await superAdminApi.get<ListOrganisationsResponse>(
      '/api/v1/super-admin/organisations'
    );
    return res.data;
  },
  stats: async (): Promise<OrgStatsResponse> => {
    const res = await superAdminApi.get<OrgStatsResponse>('/api/v1/super-admin/organisations/stats');
    return res.data;
  },
  getById: async (id: string): Promise<GetOrganisationResponse> => {
    const res = await superAdminApi.get<GetOrganisationResponse>(
      `/api/v1/super-admin/organisations/${encodeURIComponent(id)}`
    );
    return res.data;
  },
  suggestShortName: async (schoolName: string, shortName?: string): Promise<SuggestShortNameResponse> => {
    const res = await superAdminApi.get<SuggestShortNameResponse>(
      '/api/v1/super-admin/organisations/suggest-short-name',
      { params: { schoolName, ...(shortName ? { shortName } : {}) } }
    );
    return res.data;
  },
  create: async (
    input: CreateOrganisationInput
  ): Promise<CreateOrganisationResponse> => {
    const res = await superAdminApi.post<CreateOrganisationResponse>(
      '/api/v1/super-admin/organisations',
      input
    );
    return res.data;
  },
  update: async (
    id: string,
    input: UpdateOrganisationInput
  ): Promise<UpdateOrganisationResponse> => {
    const res = await superAdminApi.patch<UpdateOrganisationResponse>(
      `/api/v1/super-admin/organisations/${encodeURIComponent(id)}`,
      input
    );
    return res.data;
  },
  setActive: async (id: string, active: boolean): Promise<{ id: string; isActive: boolean }> => {
    const res = await superAdminApi.post<{ id: string; isActive: boolean }>(
      `/api/v1/super-admin/organisations/${encodeURIComponent(id)}/deactivate`,
      { active }
    );
    return res.data;
  },
};

export default superAdminApi;
