import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  phase1Token: string | null;
  loginAdmin: (token: string, userData: User) => void;
  verifyUserCommon: (phase1Token: string) => void;
  loginUserPersonal: (token: string, userData: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [phase1Token, setPhase1Token] = useState<string | null>(
    localStorage.getItem('dev_niwas_phase1_token')
  );

  const fetchCurrentUser = async () => {
    const token = localStorage.getItem('dev_niwas_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const response = await api.get('/auth/me');
      setUser(response.data.user);
    } catch (err) {
      console.error('Error restoring session:', err);
      localStorage.removeItem('dev_niwas_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const loginAdmin = (token: string, userData: User) => {
    localStorage.setItem('dev_niwas_token', token);
    setUser(userData);
  };

  const verifyUserCommon = (token: string) => {
    localStorage.setItem('dev_niwas_phase1_token', token);
    setPhase1Token(token);
  };

  const loginUserPersonal = (token: string, userData: User) => {
    localStorage.setItem('dev_niwas_token', token);
    localStorage.removeItem('dev_niwas_phase1_token');
    setPhase1Token(null);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('dev_niwas_token');
    localStorage.removeItem('dev_niwas_phase1_token');
    setUser(null);
    setPhase1Token(null);
  };

  const refreshUser = async () => {
    await fetchCurrentUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        phase1Token,
        loginAdmin,
        verifyUserCommon,
        loginUserPersonal,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
