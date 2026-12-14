import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import {
  checkSuperAdminSessionThunk,
  clearSuperAdminAuthError,
  loginSuperAdminThunk,
  logoutSuperAdminThunk,
} from '../store/slices/superAdminAuthSlice';
import type { SuperAdminLoginInput, SuperAdminUser } from '../types/superAdmin';

interface SuperAdminAuthContextValue {
  user: SuperAdminUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  login: (input: SuperAdminLoginInput) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const SuperAdminAuthContext = createContext<SuperAdminAuthContextValue | undefined>(
  undefined
);

export const SuperAdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useAppDispatch();
  const { user, isAuthenticated, loading, error } = useAppSelector(
    (state) => state.superAdminAuth
  );

  useEffect(() => {
    void dispatch(checkSuperAdminSessionThunk());
  }, [dispatch]);

  const login = useCallback(
    async (input: SuperAdminLoginInput) => {
      const result = await dispatch(loginSuperAdminThunk(input));
      if (loginSuperAdminThunk.rejected.match(result)) {
        throw new Error((result.payload as string) || 'Super admin sign in failed');
      }
    },
    [dispatch]
  );

  const logout = useCallback(async () => {
    await dispatch(logoutSuperAdminThunk());
  }, [dispatch]);

  const clearError = useCallback(() => {
    dispatch(clearSuperAdminAuthError());
  }, [dispatch]);

  const value: SuperAdminAuthContextValue = {
    user,
    isAuthenticated,
    loading,
    error,
    login,
    logout,
    clearError,
  };

  return (
    <SuperAdminAuthContext.Provider value={value}>
      {children}
    </SuperAdminAuthContext.Provider>
  );
};

export const useSuperAdminAuth = (): SuperAdminAuthContextValue => {
  const context = useContext(SuperAdminAuthContext);
  if (!context) {
    throw new Error('useSuperAdminAuth must be used within a SuperAdminAuthProvider');
  }
  return context;
};
