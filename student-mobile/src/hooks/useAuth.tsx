import React, { createContext, useContext, useEffect, useCallback } from 'react';
import { AuthUser, SiblingProfile } from '../types/auth';
import { useAppDispatch, useAppSelector } from '../store';
import {
  loginUserThunk,
  checkSessionThunk,
  logoutUserThunk,
  forceLogout,
  fetchSiblingsThunk,
  switchSiblingThunk,
  linkSiblingThunk,
  unlinkSiblingThunk,
} from '../store/slices/authSlice';
import { fetchProfileThunk } from '../store/slices/studentSlice';
import { fetchProgressThunk, fetchBookmarksThunk } from '../store/slices/progressSlice';
import { fetchNotificationsThunk } from '../store/slices/notificationsSlice';
import { resetLearningProgressCache } from './useLearningProgress';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  siblings: SiblingProfile[];
  switchingSibling: boolean;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshSiblings: () => Promise<void>;
  switchSibling: (studentId: string) => Promise<void>;
  linkSibling: (email: string, pass: string) => Promise<void>;
  unlinkSibling: (studentId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dispatch = useAppDispatch();
  const { user, token, siblings, switchingSibling, isAuthenticated, isOnboarded, loading, error } =
    useAppSelector((state) => state.auth);

  const hydrateChildData = useCallback(async () => {
    await Promise.allSettled([
      dispatch(fetchProfileThunk()),
      dispatch(fetchProgressThunk()),
      dispatch(fetchBookmarksThunk()),
      dispatch(fetchNotificationsThunk()),
      dispatch(fetchSiblingsThunk()),
    ]);
  }, [dispatch]);

  const initSession = useCallback(async () => {
    const res = await dispatch(checkSessionThunk());
    if (checkSessionThunk.fulfilled.match(res) && res.payload) {
      void hydrateChildData();
    }
  }, [dispatch, hydrateChildData]);

  useEffect(() => {
    initSession();
  }, [initSession]);

  const login = async (email: string, pass: string) => {
    resetLearningProgressCache();
    const result = await dispatch(loginUserThunk({ email, pass }));
    if (loginUserThunk.rejected.match(result)) {
      throw new Error((result.payload as string) || 'Login failed');
    }
    await hydrateChildData();
  };

  const logout = async () => {
    resetLearningProgressCache();
    dispatch(forceLogout());
    await dispatch(logoutUserThunk());
  };

  const refreshSession = async () => {
    await initSession();
  };

  const refreshSiblings = async () => {
    await dispatch(fetchSiblingsThunk());
  };

  const switchSibling = async (studentId: string) => {
    resetLearningProgressCache();
    const result = await dispatch(switchSiblingThunk(studentId));
    if (switchSiblingThunk.rejected.match(result)) {
      throw new Error((result.payload as string) || 'Could not switch child');
    }
    await hydrateChildData();
  };

  const linkSibling = async (email: string, pass: string) => {
    resetLearningProgressCache();
    const result = await dispatch(linkSiblingThunk({ email, pass }));
    if (linkSiblingThunk.rejected.match(result)) {
      throw new Error((result.payload as string) || 'Could not link child');
    }
    await hydrateChildData();
  };

  const unlinkSibling = async (studentId: string) => {
    const result = await dispatch(unlinkSiblingThunk(studentId));
    if (unlinkSiblingThunk.rejected.match(result)) {
      throw new Error((result.payload as string) || 'Could not remove child');
    }
  };

  const value: AuthContextType = {
    user: user as AuthUser | null,
    token,
    siblings,
    switchingSibling,
    isAuthenticated,
    isOnboarded,
    loading,
    error,
    login,
    logout,
    refreshSession,
    refreshSiblings,
    switchSibling,
    linkSibling,
    unlinkSibling,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
