import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getBaseUrl } from '../api';

interface User {
  id: number;
  username: string;
  role: string;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  is_active: boolean;
  athlete_id?: number | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isCoach: boolean;
  isAthlete: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const login = async (username: string, password: string) => {
    const response = await fetch(`${getBaseUrl()}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Ошибка входа');
    }

    const data = await response.json();

    setToken(data.access_token);
    setUser(data.user);

    localStorage.setItem('token', data.access_token);
    localStorage.setItem('user', JSON.stringify(data.user));

    // Сохраняем тему вместе с пользователем
    if (data.user?.id) {
      const storedTheme = localStorage.getItem(`app-theme-${data.user.id}`);
      if (storedTheme === 'dark' || storedTheme === 'light') {
        try {
          document.documentElement.setAttribute('data-theme', storedTheme);
        } catch {}
      }
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // При выходе возвращаем светлую тему по умолчанию
    try {
      document.documentElement.removeAttribute('data-theme');
      localStorage.removeItem('app-theme');
    } catch {}
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        isAuthenticated: !!token,
        isAdmin: user?.role === 'admin',
        isCoach: user?.role === 'coach',
        isAthlete: user?.role === 'athlete',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
