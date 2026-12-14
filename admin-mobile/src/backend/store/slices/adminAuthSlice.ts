import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ADMIN_REFRESH_TOKEN_KEY,
  ADMIN_TOKEN_KEY,
  ADMIN_USER_KEY,
  adminAuthApi,
  staffApi,
  getApiErrorMessage,
  setApiAccessToken,
} from '../../api/apiClient';
import type {
  AdminAuthResponse,
  AdminLoginInput,
  AdminRefreshResponse,
  AdminSignupInput,
  AdminUser,
  UpdateStaffProfileInput, UpdateStaffProfileResponse,
} from '../../types/auth';

export interface AdminAuthState {
  user: AdminUser | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AdminAuthState = {
  user: null,
  token: null,
  refreshToken: null,
  isAuthenticated: false,
  loading: true,
  error: null,
};

const persistSession = async (res: AdminAuthResponse) => {
  await AsyncStorage.setItem(ADMIN_TOKEN_KEY, res.accessToken);
  await AsyncStorage.setItem(ADMIN_REFRESH_TOKEN_KEY, res.refreshToken);
  await AsyncStorage.setItem(ADMIN_USER_KEY, JSON.stringify(res.user));
  setApiAccessToken(res.accessToken);
};

export const updateAdminProfileThunk = createAsyncThunk<
  UpdateStaffProfileResponse, UpdateStaffProfileInput, { rejectValue: string }
>('adminAuth/updateProfile', async (input, { rejectWithValue }) => {
  try {
    const result = await staffApi.updateProfile(input);
    if (result.requiresLogin) {
      setApiAccessToken(null);
      await AsyncStorage.multiRemove([ADMIN_TOKEN_KEY, ADMIN_REFRESH_TOKEN_KEY, ADMIN_USER_KEY]);
    } else {
      await AsyncStorage.setItem(ADMIN_USER_KEY, JSON.stringify(result.user));
    }
    return result;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, 'Could not save your profile.'));
  }
});

export const loginAdminThunk = createAsyncThunk<
  AdminAuthResponse,
  AdminLoginInput,
  { rejectValue: string }
>('adminAuth/login', async (input, { rejectWithValue }) => {
  try {
    const res = await adminAuthApi.login(input);
    await persistSession(res);
    return res;
  } catch (error) {
    return rejectWithValue(getApiErrorMessage(error, 'Login failed. Please try again.'));
  }
});

export const signupAdminThunk = createAsyncThunk<
  AdminAuthResponse,
  AdminSignupInput,
  { rejectValue: string }
>('adminAuth/signup', async (input, { rejectWithValue }) => {
  try {
    const res = await adminAuthApi.signup(input);
    await persistSession(res);
    return res;
  } catch (error) {
    return rejectWithValue(
      getApiErrorMessage(error, 'Could not create the account. Please try again.')
    );
  }
});

export const checkAdminSessionThunk = createAsyncThunk<
  AdminAuthResponse | null,
  void,
  { rejectValue: string }
>('adminAuth/checkSession', async (_, { rejectWithValue }) => {
  const token = await AsyncStorage.getItem(ADMIN_TOKEN_KEY);
  if (!token) {
    setApiAccessToken(null);
    return null;
  }

  setApiAccessToken(token);
  const refreshToken = (await AsyncStorage.getItem(ADMIN_REFRESH_TOKEN_KEY)) ?? '';
  const cachedRaw = await AsyncStorage.getItem(ADMIN_USER_KEY);
  let cachedUser: AdminUser | null = null;
  try {
    cachedUser = cachedRaw ? (JSON.parse(cachedRaw) as AdminUser) : null;
  } catch {
    cachedUser = null;
  }

  try {
    const me = await adminAuthApi.me();
    await AsyncStorage.setItem(ADMIN_USER_KEY, JSON.stringify(me.user));
    return {
      accessToken: (await AsyncStorage.getItem(ADMIN_TOKEN_KEY)) ?? token,
      refreshToken: (await AsyncStorage.getItem(ADMIN_REFRESH_TOKEN_KEY)) ?? refreshToken,
      user: me.user,
    };
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) {
      setApiAccessToken(null);
      await AsyncStorage.multiRemove([ADMIN_TOKEN_KEY, ADMIN_REFRESH_TOKEN_KEY, ADMIN_USER_KEY]);
      return rejectWithValue('Session expired');
    }
    // Refresh failure clears storage; do not resurrect that revoked session.
    if (cachedUser && await AsyncStorage.getItem(ADMIN_TOKEN_KEY)) {
      return { accessToken: token, refreshToken, user: cachedUser };
    }
    return rejectWithValue('Session unavailable');
  }
});

export const logoutAdminThunk = createAsyncThunk('adminAuth/logout', async () => {
  const refreshToken = await AsyncStorage.getItem(ADMIN_REFRESH_TOKEN_KEY);
  if (refreshToken) await adminAuthApi.logout(refreshToken);
  setApiAccessToken(null);
  await AsyncStorage.multiRemove([ADMIN_TOKEN_KEY, ADMIN_REFRESH_TOKEN_KEY, ADMIN_USER_KEY]);
});

const adminAuthSlice = createSlice({
  name: 'adminAuth',
  initialState,
  reducers: {
    updateAdminTokens: (state, action: PayloadAction<AdminRefreshResponse>) => {
      state.token = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
    },
    clearAdminAuthError: (state) => {
      state.error = null;
    },
    forceAdminLogout: (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(updateAdminProfileThunk.fulfilled, (state, action) => {
      if (action.payload.requiresLogin) {
        state.user = null;
        state.token = null;
        state.refreshToken = null;
        state.isAuthenticated = false;
      } else {
        state.user = action.payload.user;
      }
    });
    builder.addCase(loginAdminThunk.pending, (state) => {
      state.error = null;
    });
    builder.addCase(loginAdminThunk.fulfilled, (state, action) => {
      state.loading = false;
      state.isAuthenticated = true;
      state.token = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      state.error = null;
    });
    builder.addCase(loginAdminThunk.rejected, (state, action) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.error = action.payload ?? 'Login failed';
    });

    builder.addCase(signupAdminThunk.pending, (state) => {
      state.error = null;
    });
    builder.addCase(signupAdminThunk.fulfilled, (state, action) => {
      state.loading = false;
      state.isAuthenticated = true;
      state.token = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      state.error = null;
    });
    builder.addCase(signupAdminThunk.rejected, (state, action) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.error = action.payload ?? 'Sign up failed';
    });

    builder.addCase(checkAdminSessionThunk.pending, (state) => {
      state.loading = true;
    });
    builder.addCase(checkAdminSessionThunk.fulfilled, (state, action) => {
      state.loading = false;
      if (action.payload) {
        state.isAuthenticated = true;
        state.token = action.payload.accessToken;
        state.refreshToken = action.payload.refreshToken;
        state.user = action.payload.user;
      } else {
        state.isAuthenticated = false;
        state.user = null;
      }
    });
    builder.addCase(checkAdminSessionThunk.rejected, (state) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
    });

    builder.addCase(logoutAdminThunk.fulfilled, (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
    });
    builder.addCase(logoutAdminThunk.rejected, (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.loading = false;
    });
  },
});

export const { clearAdminAuthError, forceAdminLogout, updateAdminTokens } = adminAuthSlice.actions;
export default adminAuthSlice.reducer;
