import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SUPER_ADMIN_TOKEN_KEY,
  SUPER_ADMIN_USER_KEY,
  getSuperAdminErrorMessage,
  setSuperAdminAccessToken,
  superAdminAuthApi,
} from '../../api/superAdminClient';
import type {
  SuperAdminAuthResponse,
  SuperAdminLoginInput,
  SuperAdminSession,
  SuperAdminUser,
} from '../../types/superAdmin';

export interface SuperAdminAuthState {
  user: SuperAdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: SuperAdminAuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  loading: true,
  error: null,
};

const clearStoredSession = async () => {
  setSuperAdminAccessToken(null);
  await AsyncStorage.multiRemove([SUPER_ADMIN_TOKEN_KEY, SUPER_ADMIN_USER_KEY]);
};

const readCachedUser = async (): Promise<SuperAdminUser | null> => {
  const raw = await AsyncStorage.getItem(SUPER_ADMIN_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SuperAdminUser;
  } catch {
    return null;
  }
};

const persistSession = async (res: SuperAdminAuthResponse) => {
  await AsyncStorage.setItem(SUPER_ADMIN_TOKEN_KEY, res.accessToken);
  await AsyncStorage.setItem(SUPER_ADMIN_USER_KEY, JSON.stringify(res.user));
  setSuperAdminAccessToken(res.accessToken);
};

export const loginSuperAdminThunk = createAsyncThunk<
  SuperAdminAuthResponse,
  SuperAdminLoginInput,
  { rejectValue: string }
>('superAdminAuth/login', async (input, { rejectWithValue }) => {
  try {
    const res = await superAdminAuthApi.login(input);
    await persistSession(res);
    return res;
  } catch (error) {
    return rejectWithValue(
      getSuperAdminErrorMessage(error, 'Super admin sign in failed. Please try again.')
    );
  }
});

export const checkSuperAdminSessionThunk = createAsyncThunk<
  SuperAdminSession | null,
  void,
  { rejectValue: string }
>('superAdminAuth/checkSession', async (_, { rejectWithValue }) => {
  const token = await AsyncStorage.getItem(SUPER_ADMIN_TOKEN_KEY);
  if (!token) {
    setSuperAdminAccessToken(null);
    return null;
  }

  setSuperAdminAccessToken(token);
  try {
    const me = await superAdminAuthApi.me();
    if (me.user.role !== 'SUPER_ADMIN') {
      await clearStoredSession();
      return rejectWithValue('Session expired');
    }
    await AsyncStorage.setItem(SUPER_ADMIN_USER_KEY, JSON.stringify(me.user));
    return { accessToken: token, user: me.user };
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) {
      await clearStoredSession();
      return rejectWithValue('Session expired');
    }
    // Offline start: keep the cached operator so the console still opens.
    const cached = await readCachedUser();
    if (cached && (await AsyncStorage.getItem(SUPER_ADMIN_TOKEN_KEY))) {
      return { accessToken: token, user: cached };
    }
    return rejectWithValue('Session unavailable');
  }
});

export const logoutSuperAdminThunk = createAsyncThunk(
  'superAdminAuth/logout',
  async () => {
    await clearStoredSession();
  }
);

const superAdminAuthSlice = createSlice({
  name: 'superAdminAuth',
  initialState,
  reducers: {
    clearSuperAdminAuthError: (state) => {
      state.error = null;
    },
    forceSuperAdminLogout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loginSuperAdminThunk.pending, (state) => {
      state.error = null;
    });
    builder.addCase(loginSuperAdminThunk.fulfilled, (state, action) => {
      state.loading = false;
      state.isAuthenticated = true;
      state.token = action.payload.accessToken;
      state.user = action.payload.user;
      state.error = null;
    });
    builder.addCase(loginSuperAdminThunk.rejected, (state, action) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.error = action.payload ?? 'Super admin sign in failed';
    });

    builder.addCase(checkSuperAdminSessionThunk.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(checkSuperAdminSessionThunk.fulfilled, (state, action) => {
      state.loading = false;
      if (action.payload) {
        state.isAuthenticated = true;
        state.token = action.payload.accessToken;
        state.user = action.payload.user;
      } else {
        state.isAuthenticated = false;
        state.token = null;
        state.user = null;
      }
    });
    builder.addCase(checkSuperAdminSessionThunk.rejected, (state) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.token = null;
      state.user = null;
    });

    builder.addCase(logoutSuperAdminThunk.fulfilled, (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
    });
    builder.addCase(logoutSuperAdminThunk.rejected, (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.loading = false;
    });
  },
});

export const { clearSuperAdminAuthError, forceSuperAdminLogout } =
  superAdminAuthSlice.actions;
export default superAdminAuthSlice.reducer;
