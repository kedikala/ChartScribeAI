import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

interface AuthSession {
  authenticated: boolean;
  patientId?: string | null;
  userId?: string | null;
  missingScopes?: string[];
  expiresAt?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  patientId: string | null;
  missingScopes: string[];
  login: (session: AuthSession) => void;
  logout: () => Promise<void>;
  refreshToken: () => Promise<boolean>;
  clearPatientContext: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isLoading: true,
  patientId: null,
  missingScopes: [],
  login: () => {},
  logout: async () => {},
  refreshToken: async () => false,
  clearPatientContext: () => {},
});

export const useAuth = () => useContext(AuthContext);

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [missingScopes, setMissingScopes] = useState<string[]>([]);

  const applySession = (session: AuthSession | null) => {
    const authenticated = !!session?.authenticated;
    setIsAuthenticated(authenticated);
    setPatientId(authenticated ? session?.patientId || null : null);
    setMissingScopes(authenticated ? session?.missingScopes || [] : []);
  };

  useEffect(() => {
    const verifySession = async () => {
      try {
        const response = await authApi.verifyToken();
        applySession(response.data);
      } catch (_error) {
        applySession(null);
      } finally {
        setIsLoading(false);
      }
    };

    verifySession();
  }, []);

  const login = (session: AuthSession) => {
    applySession(session);
    setIsLoading(false);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (_error) {
      // Ignore logout failures and clear the client state anyway.
    } finally {
      applySession(null);
      setIsLoading(false);
    }
  };

  const clearPatientContext = () => {
    setPatientId(null);
  };

  const refreshToken = async (): Promise<boolean> => {
    try {
      const response = await authApi.refreshToken();
      applySession(response.data);
      return true;
    } catch (_error) {
      applySession(null);
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        patientId,
        missingScopes,
        login,
        logout,
        refreshToken,
        clearPatientContext,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
