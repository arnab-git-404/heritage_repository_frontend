import { createContext, useCallback, useContext, useMemo, useState, useEffect } from 'react';
import { toast } from '@/components/ui/use-toast';

export interface User {
  _id: string;
  name: string;
  email: string;
  role?: string;
  country?: string;
  state?: string;
  tribe?: string;
  village?: string;
  avatar?: string;
  bio?: string;
  createdAt: string;
}

interface AuthContextType {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('auth_token'));
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = Boolean(token && user);

  // Fetch user data
  const fetchUser = useCallback(async (authToken: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user || data);
        return true;
      } else {
        throw new Error('Failed to fetch user');
      }
    } catch (error) {
      console.error('Error fetching user:', error);
      setToken(null);
      setUser(null);
      localStorage.removeItem('auth_token');
      return false;
    }
  }, []);

  // Validate token on mount
  useEffect(() => {
    const validateToken = async () => {
      if (!token) {
        setIsLoading(false);
        return;
      }

      // Route guards handle expired sessions. Account recovery and website
      // redirects must remain reachable even when an old token is invalid.
      await fetchUser(token);

      setIsLoading(false);
    };

    validateToken();
  }, [token, fetchUser]);

  const login = useCallback(async (newToken: string) => {
    setToken(newToken);
    localStorage.setItem('auth_token', newToken);
    
    const success = await fetchUser(newToken);
    if (success) {
      const redirect = new URLSearchParams(window.location.search).get('redirect');
      const safeRedirect = redirect && /^\/(?:user\/dashboard(?:\/|$)|admin(?:\/|$))/.test(redirect) && !redirect.includes('\\')
        ? redirect : '/user/dashboard';
      window.location.assign(safeRedirect);
    } else {
      toast({
        title: 'Login Failed',
        description: 'Unable to fetch user data',
        variant: 'destructive',
      });
    }
  }, [fetchUser]);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await fetch(`${import.meta.env.VITE_API_URL || ''}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setToken(null);
      setUser(null);
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
    }
  }, [token]);

  const value = useMemo(
    () => ({ token, user, isAuthenticated, isLoading, login, logout }),
    [token, user, isAuthenticated, isLoading, login, logout]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-foreground/60"></div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
