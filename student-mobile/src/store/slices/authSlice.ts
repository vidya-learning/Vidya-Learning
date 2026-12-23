import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  authApi,
  getApiErrorMessage,
  setApiAccessToken,
  AUTH_TOKEN_KEY,
  AUTH_REFRESH_TOKEN_KEY,
  AUTH_USER_KEY,
} from '../../services/apiClient';
import { clearBookmarkCaches } from '../../services/bookmarkCache';
import type { SiblingProfile, SwitchSiblingResponse } from '../../types/auth';

export interface AuthUserState {
  id: string;
  email: string;
  name?: string;
  role: string;
}

export interface AuthState {
  user: AuthUserState | null;
  token: string | null;
  refreshToken: string | null;
  siblings: SiblingProfile[];
  switchingSibling: boolean;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  token: null,
  refreshToken: null,
  siblings: [],
  switchingSibling: false,
  isAuthenticated: false,
  isOnboarded: false,
  loading: true,
  error: null,
};

type StoredAuthUser = AuthUserState & { isOnboarded?: boolean };

export const loginUserThunk = createAsyncThunk(
  'auth/loginUser',
  async ({ email, pass }: { email: string; pass: string }, { rejectWithValue }) => {
    try {
      const loginRes = await authApi.login(email, pass);
      const { accessToken, refreshToken } = loginRes;

      await AsyncStorage.setItem(AUTH_TOKEN_KEY, accessToken);
      if (refreshToken) {
        await AsyncStorage.setItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
      }
      setApiAccessToken(accessToken);

      const meRes = await authApi.me();
      const stored: StoredAuthUser = {
        ...meRes.user,
        isOnboarded: !!meRes.isOnboarded,
      };
      await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(stored));

      return {
        accessToken,
        refreshToken,
        user: meRes.user,
        isOnboarded: !!meRes.isOnboarded,
      };
    } catch (err: any) {
      // Login wrote tokens before /me — clear orphans on any failure.
      await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, AUTH_REFRESH_TOKEN_KEY, AUTH_USER_KEY]);
      const status = err.response?.status || err.status;
      const rawMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        '';

      if (
        status === 401 ||
        rawMsg === 'Unauthorized' ||
        (typeof rawMsg === 'string' &&
          (rawMsg.toLowerCase().includes('credential') ||
            rawMsg.toLowerCase().includes('invalid email') ||
            rawMsg.toLowerCase().includes('invalid password') ||
            rawMsg.toLowerCase().includes('unauthorized')))
      ) {
        return rejectWithValue(
          err.response?.data?.error ||
          err.response?.data?.message ||
          'Invalid email or password'
        );
      }

      if (status === 403) {
        return rejectWithValue('Account is not active. Please contact your school administrator.');
      }

      const msg = rawMsg || 'Login failed. Please check your network and try again.';
      return rejectWithValue(typeof msg === 'string' ? msg : 'Login failed');
    }
  }
);

export const checkSessionThunk = createAsyncThunk(
  'auth/checkSession',
  async (_, { rejectWithValue }) => {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setApiAccessToken(null);
      return null;
    }
    setApiAccessToken(token);

    const refresh = await AsyncStorage.getItem(AUTH_REFRESH_TOKEN_KEY);
    const storedRaw = await AsyncStorage.getItem(AUTH_USER_KEY);
    let stored: StoredAuthUser | null = null;
    try {
      stored = storedRaw ? (JSON.parse(storedRaw) as StoredAuthUser) : null;
    } catch {
      stored = null;
    }

    try {
      const meRes = await authApi.me();
      const user = meRes.user || stored;
      const isOnboarded = !!meRes.isOnboarded;
      if (user) {
        await AsyncStorage.setItem(
          AUTH_USER_KEY,
          JSON.stringify({ ...user, isOnboarded })
        );
      }

      return {
        token,
        refreshToken: refresh,
        user,
        isOnboarded,
      };
    } catch (err: any) {
      const status = err?.response?.status as number | undefined;
      // Only clear credentials on definitive auth failures — not flaky network.
      if (status === 401 || status === 403) {
        setApiAccessToken(null);
        await AsyncStorage.multiRemove([
          AUTH_TOKEN_KEY,
          AUTH_REFRESH_TOKEN_KEY,
          AUTH_USER_KEY,
        ]);
        return rejectWithValue('Session expired');
      }
      if (stored) {
        return {
          token,
          refreshToken: refresh,
          user: stored,
          isOnboarded: !!stored.isOnboarded,
        };
      }
      return rejectWithValue('Session unavailable');
    }
  }
);

async function persistSwitchedSession(res: SwitchSiblingResponse) {
  const stored: StoredAuthUser = {
    id: res.user.id,
    email: res.user.email,
    role: 'STUDENT',
    isOnboarded: !!res.isOnboarded,
  };
  await AsyncStorage.multiRemove([
    '@vidya_user_profile',
    '@vidya_chapter_progress',
    '@vidya_study_goal',
  ]);
  await clearBookmarkCaches();
  await AsyncStorage.setItem(AUTH_TOKEN_KEY, res.accessToken);
  if (res.refreshToken) {
    await AsyncStorage.setItem(AUTH_REFRESH_TOKEN_KEY, res.refreshToken);
  }
  await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(stored));
  setApiAccessToken(res.accessToken);
  return {
    accessToken: res.accessToken,
    refreshToken: res.refreshToken,
    user: stored,
    isOnboarded: !!res.isOnboarded,
    siblings: res.siblings || [],
  };
}

export const fetchSiblingsThunk = createAsyncThunk<SiblingProfile[]>(
  'auth/fetchSiblings',
  async () => {
    const res = await authApi.siblings();
    return Array.isArray(res?.siblings) ? res.siblings : [];
  }
);

export const switchSiblingThunk = createAsyncThunk(
  'auth/switchSibling',
  async (studentId: string, { rejectWithValue }) => {
    try {
      const currentRefresh = await AsyncStorage.getItem(AUTH_REFRESH_TOKEN_KEY);
      const res = (await authApi.switchSibling(
        studentId,
        currentRefresh || undefined
      )) as SwitchSiblingResponse;
      return await persistSwitchedSession(res);
    } catch (err) {
      return rejectWithValue(getApiErrorMessage(err, 'Could not switch child account.'));
    }
  }
);

export const linkSiblingThunk = createAsyncThunk(
  'auth/linkSibling',
  async ({ email, pass }: { email: string; pass: string }, { rejectWithValue }) => {
    try {
      const res = (await authApi.linkSibling(email, pass)) as SwitchSiblingResponse;
      return await persistSwitchedSession(res);
    } catch (err) {
      return rejectWithValue(getApiErrorMessage(err, 'Could not link child account.'));
    }
  }
);

export const unlinkSiblingThunk = createAsyncThunk<SiblingProfile[], string>(
  'auth/unlinkSibling',
  async (studentId: string, { rejectWithValue }) => {
    try {
      const res = await authApi.unlinkSibling(studentId);
      return Array.isArray(res?.siblings) ? res.siblings : [];
    } catch (err) {
      return rejectWithValue(getApiErrorMessage(err, 'Could not remove child from list.'));
    }
  }
);

export const logoutUserThunk = createAsyncThunk('auth/logoutUser', async () => {
  try {
    const refreshToken = await AsyncStorage.getItem(AUTH_REFRESH_TOKEN_KEY);
    if (refreshToken) {
      await authApi.logout(refreshToken);
    }
  } catch (e) {
    console.warn('Backend logout failed, continuing with local cleanup:', e);
  } finally {
    setApiAccessToken(null);
    await AsyncStorage.multiRemove([
      AUTH_TOKEN_KEY,
      AUTH_REFRESH_TOKEN_KEY,
      AUTH_USER_KEY,
      '@vidya_user_profile',
      '@vidya_chapter_progress',
    ]);
    // Bookmarks are cached per user; remove every scoped cache (and the old
    // unscoped key) so the next account cannot see this user's list.
    await clearBookmarkCaches();
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setIsOnboarded: (state, action: PayloadAction<boolean>) => {
      state.isOnboarded = action.payload;
    },
    clearAuthError: (state) => {
      state.error = null;
    },
    /** Sync Redux after the Axios interceptor clears storage on refresh failure. */
    forceLogout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.siblings = [];
      state.switchingSibling = false;
      state.isOnboarded = false;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // login - keep state.loading false so LoginScreen stays mounted during login attempts
    builder.addCase(loginUserThunk.pending, (state) => {
      state.error = null;
    });
    builder.addCase(loginUserThunk.fulfilled, (state, action) => {
      state.loading = false;
      state.isAuthenticated = true;
      state.token = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      state.isOnboarded = action.payload.isOnboarded;
      state.error = null;
    });
    builder.addCase(loginUserThunk.rejected, (state, action) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.token = null;
      state.user = null;
      state.error = action.payload as string;
    });

    // check session
    builder.addCase(checkSessionThunk.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(checkSessionThunk.fulfilled, (state, action) => {
      state.loading = false;
      if (action.payload) {
        state.isAuthenticated = true;
        state.token = action.payload.token;
        state.refreshToken = action.payload.refreshToken;
        state.user = action.payload.user;
        state.isOnboarded = action.payload.isOnboarded;
      } else {
        state.isAuthenticated = false;
        state.token = null;
        state.user = null;
      }
    });
    builder.addCase(checkSessionThunk.rejected, (state) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.token = null;
      state.user = null;
    });

    builder.addCase(fetchSiblingsThunk.fulfilled, (state, action) => {
      state.siblings = action.payload;
    });

    builder.addCase(unlinkSiblingThunk.fulfilled, (state, action) => {
      state.siblings = action.payload;
    });

    builder.addCase(switchSiblingThunk.pending, (state) => {
      state.switchingSibling = true;
      state.error = null;
    });
    builder.addCase(switchSiblingThunk.fulfilled, (state, action) => {
      state.switchingSibling = false;
      state.isAuthenticated = true;
      state.token = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      state.isOnboarded = action.payload.isOnboarded;
      state.siblings = action.payload.siblings;
      state.error = null;
    });
    builder.addCase(switchSiblingThunk.rejected, (state, action) => {
      state.switchingSibling = false;
      state.error = (action.payload as string) || 'Could not switch child';
    });

    builder.addCase(linkSiblingThunk.pending, (state) => {
      state.switchingSibling = true;
      state.error = null;
    });
    builder.addCase(linkSiblingThunk.fulfilled, (state, action) => {
      state.switchingSibling = false;
      state.isAuthenticated = true;
      state.token = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      state.isOnboarded = action.payload.isOnboarded;
      state.siblings = action.payload.siblings;
      state.error = null;
    });
    builder.addCase(linkSiblingThunk.rejected, (state, action) => {
      state.switchingSibling = false;
      state.error = (action.payload as string) || 'Could not link child';
    });

    // logout
    builder.addCase(logoutUserThunk.pending, (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.siblings = [];
      state.switchingSibling = false;
      state.isOnboarded = false;
      state.loading = false;
      state.error = null;
    });
    builder.addCase(logoutUserThunk.fulfilled, (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.siblings = [];
      state.switchingSibling = false;
      state.isOnboarded = false;
      state.loading = false;
      state.error = null;
    });
    builder.addCase(logoutUserThunk.rejected, (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.siblings = [];
      state.switchingSibling = false;
      state.isOnboarded = false;
      state.loading = false;
      state.error = null;
    });
  },
});

export const { setIsOnboarded, clearAuthError, forceLogout } = authSlice.actions;
export default authSlice.reducer;
