import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { api } from './api';
import { initWeb3Auth, disconnectWeb3Auth } from './web3auth';

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  emailVerified: boolean;
  hederaAccountId: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (phone: string, pin: string) => Promise<void>;
  register: (data: {
    firstName: string;
    lastName: string;
    email?: string;
    phone: string;
    password: string;
    pin: string;
  }) => Promise<{ emailSent: boolean }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = '3rike_token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate user from stored token on mount
  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    api.auth.me()
      .then((userData) => {
        setUser(userData);
      })
      .catch(() => {
        // Token is invalid/expired
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [token]);

  const login = async (phone: string, pin: string) => {
    const result = await api.auth.login({ phone, pin });
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);

    // Initialize Web3Auth in the background (non-blocking)
    initWeb3Auth().catch((err) => {
      console.warn('[Web3Auth] Initialization failed (non-fatal):', err);
    });
  };

  const register = async (data: {
    firstName: string;
    lastName: string;
    email?: string;
    phone: string;
    password: string;
    pin: string;
  }) => {
    const result = await api.auth.register(data);
    return { emailSent: result.emailSent };
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    disconnectWeb3Auth().catch(() => {});
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
