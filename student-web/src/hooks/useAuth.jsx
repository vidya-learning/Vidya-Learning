import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getSiblings,
  linkSibling as linkSiblingApi,
  loginStudent,
  logoutStudent,
  switchSibling as switchSiblingApi,
  unlinkSibling as unlinkSiblingApi,
  validateSession,
} from '../services/authService';

const AuthContext = createContext(undefined);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [switchingSibling, setSwitchingSibling] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSiblings = useCallback(async () => {
    try {
      const data = await getSiblings();
      setSiblings(Array.isArray(data?.siblings) ? data.siblings : []);
    } catch {
      // keep existing siblings if request fails
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    validateSession()
      .then(async (u) => {
        if (!mounted) return;
        setUser(u);
        if (u) {
          try {
            const data = await getSiblings();
            if (mounted) setSiblings(Array.isArray(data?.siblings) ? data.siblings : []);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (mounted) setUser(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email, password) => {
    const result = await loginStudent(email, password);
    setUser(result.user);
    await refreshSiblings();
  };

  const switchSibling = async (studentId) => {
    setSwitchingSibling(true);
    try {
      const result = await switchSiblingApi(studentId);
      setUser(result.user);
      setSiblings(result.siblings || []);
      return result;
    } finally {
      setSwitchingSibling(false);
    }
  };

  const linkSibling = async (email, password) => {
    setSwitchingSibling(true);
    try {
      const result = await linkSiblingApi(email, password);
      setUser(result.user);
      setSiblings(result.siblings || []);
      return result;
    } finally {
      setSwitchingSibling(false);
    }
  };

  const unlinkSibling = async (studentId) => {
    const data = await unlinkSiblingApi(studentId);
    setSiblings(Array.isArray(data?.siblings) ? data.siblings : []);
  };

  const logout = async () => {
    await logoutStudent();
    setUser(null);
    setSiblings([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        siblings,
        switchingSibling,
        loading,
        login,
        logout,
        refreshSiblings,
        switchSibling,
        linkSibling,
        unlinkSibling,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

